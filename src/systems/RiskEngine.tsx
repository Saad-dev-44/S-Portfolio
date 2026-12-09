import { useMemo, useState } from 'react'
import { Metric, Seg, Slider } from '../components/ui'
import { money, num, pct } from '../lib/format'

/**
 * SYS-09 · Risk Engine — conviction, sized by risk.
 *
 * Size comes from the invalidation, never from the leverage slider. Leverage
 * only decides how much margin you post and where the exchange can take you
 * out. Then a Monte Carlo runs the same edge a few hundred times, because one
 * equity curve is an anecdote.
 */

const FEE = 0.0006 // taker, per side
const MMR = 0.005 // maintenance margin rate
const PATHS = 320
const W = 520
const H = 230

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Sim = {
  q: { p5: number[]; p25: number[]; p50: number[]; p75: number[]; p95: number[] }
  samples: number[][]
  ruin: number
  ddMed: number
  lo: number
  hi: number
}

function simulate(seed: number, trades: number, p: number, rr: number, r: number, feeR: number): Sim {
  const rnd = mulberry32(seed)
  const all: Float64Array[] = []
  let ruined = 0
  const dds: number[] = []
  for (let k = 0; k < PATHS; k++) {
    const path = new Float64Array(trades + 1)
    let e = 1
    let peak = 1
    let dd = 0
    path[0] = 1
    for (let t = 1; t <= trades; t++) {
      e *= rnd() < p ? 1 + r * (rr - feeR) : 1 - r * (1 + feeR)
      if (e > peak) peak = e
      dd = Math.max(dd, 1 - e / peak)
      path[t] = e
    }
    if (dd >= 0.5) ruined++
    dds.push(dd)
    all.push(path)
  }
  const q = { p5: [] as number[], p25: [] as number[], p50: [] as number[], p75: [] as number[], p95: [] as number[] }
  const col = new Float64Array(PATHS)
  for (let t = 0; t <= trades; t++) {
    for (let k = 0; k < PATHS; k++) col[k] = all[k][t]
    col.sort()
    const at = (f: number) => col[Math.min(PATHS - 1, Math.floor(f * PATHS))]
    q.p5.push(at(0.05))
    q.p25.push(at(0.25))
    q.p50.push(at(0.5))
    q.p75.push(at(0.75))
    q.p95.push(at(0.95))
  }
  dds.sort((a, b) => a - b)
  const samples = all.slice(0, 22).map((a) => Array.from(a))
  const lo = Math.min(0.45, ...q.p5, ...samples.map((s) => Math.min(...s)))
  const hi = Math.max(1.6, ...q.p95)
  return { q, samples, ruin: ruined / PATHS, ddMed: dds[Math.floor(PATHS / 2)], lo, hi }
}

function Fan({ sim, trades }: { sim: Sim; trades: number }) {
  const ll = Math.log(sim.lo)
  const lh = Math.log(sim.hi)
  const x = (t: number) => 40 + (t / trades) * (W - 52)
  const y = (v: number) => 12 + (1 - (Math.log(v) - ll) / (lh - ll)) * (H - 36)
  const line = (a: number[]) => a.map((v, t) => `${t ? 'L' : 'M'}${x(t).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const band = (a: number[], b: number[]) =>
    `${line(a)} ${b
      .map((v, t) => [t, v] as const)
      .reverse()
      .map(([t, v]) => `L${x(t).toFixed(1)},${y(v).toFixed(1)}`)
      .join(' ')} Z`
  const ticks = [0.5, 1, 2, 4, 8, 16].filter((v) => v >= sim.lo && v <= sim.hi)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart rk__fan" role="img" aria-label="Monte Carlo equity fan">
      {ticks.map((v) => (
        <g key={v}>
          <line
            x1={40}
            x2={W - 12}
            y1={y(v)}
            y2={y(v)}
            className={v === 1 ? 'rk__one' : v === 0.5 ? 'rk__ruinline' : 'rk__grid'}
          />
          <text x={34} y={y(v) + 3} textAnchor="end" className="chart__tick">
            {v}×
          </text>
        </g>
      ))}
      <path d={band(sim.q.p5, sim.q.p95)} className="rk__band rk__band--90" />
      <path d={band(sim.q.p25, sim.q.p75)} className="rk__band rk__band--50" />
      {sim.samples.map((s, i) => (
        <path key={i} d={line(s)} className="rk__path" />
      ))}
      <path d={line(sim.q.p50)} className="rk__med" />
      <text x={W - 12} y={y(sim.q.p50[trades]) - 6} textAnchor="end" className="rk__lab">
        median {sim.q.p50[trades].toFixed(2)}×
      </text>
      <text x={40} y={H - 6} className="chart__tick">
        trade 0
      </text>
      <text x={W - 12} y={H - 6} textAnchor="end" className="chart__tick">
        trade {trades}
      </text>
    </svg>
  )
}

/** Where each level sits: entry, invalidation, liquidation, target. */
function Ladder({ side, s, rr, liq }: { side: 'long' | 'short'; s: number; rr: number; liq: number }) {
  const dir = side === 'long' ? 1 : -1
  const lv = [
    { k: 'target', v: 100 * (1 + dir * s * rr) },
    { k: 'entry', v: 100 },
    { k: 'stop', v: 100 * (1 - dir * s) },
    { k: 'liq', v: 100 * (1 - dir * liq) },
  ]
  const vals = lv.map((l) => l.v)
  const lo = Math.min(...vals)
  const hi = Math.max(...vals)
  const pad = (hi - lo) * 0.12 || 1
  const y = (v: number) => 14 + (1 - (v - lo + pad) / (hi - lo + 2 * pad)) * 172
  const liqFirst = liq <= s
  return (
    <svg viewBox="0 0 200 200" className="rk__ladder" role="img" aria-label="Price levels">
      <line x1={58} x2={58} y1={8} y2={192} className="rk__rail" />
      <rect
        x={54}
        width={8}
        y={Math.min(y(lv[1].v), y(lv[2].v))}
        height={Math.abs(y(lv[1].v) - y(lv[2].v))}
        className="rk__risk"
      />
      <rect
        x={54}
        width={8}
        y={Math.min(y(lv[0].v), y(lv[1].v))}
        height={Math.abs(y(lv[0].v) - y(lv[1].v))}
        className="rk__reward"
      />
      {lv.map((l) => (
        <g key={l.k} className={`rk__lv rk__lv--${l.k} ${l.k === 'liq' && liqFirst ? 'is-danger' : ''}`}>
          <line x1={46} x2={70} y1={y(l.v)} y2={y(l.v)} />
          <text x={78} y={y(l.v) + 3.5}>
            {l.k === 'liq' ? 'liquidation' : l.k} · {l.v.toFixed(2)}
          </text>
        </g>
      ))}
    </svg>
  )
}

export default function RiskEngine() {
  const [equity, setEquity] = useState(25000)
  const [risk, setRisk] = useState(0.01)
  const [stop, setStop] = useState(0.025)
  const [lev, setLev] = useState(50)
  const [side, setSide] = useState<'long' | 'short'>('long')
  const [win, setWin] = useState(0.42)
  const [rr, setRr] = useState(2.2)
  const [trades, setTrades] = useState(120)
  const [seed, setSeed] = useState(7)

  const riskUsd = equity * risk
  const notional = riskUsd / stop
  const margin = notional / lev
  const effLev = notional / equity
  const executable = margin <= equity
  const liq = Math.max(0.0001, 1 / lev - MMR)
  const liqFirst = liq <= stop
  const feeR = (2 * FEE) / stop
  const expR = win * rr - (1 - win) - feeR
  const kelly = win - (1 - win) / rr
  const sim = useMemo(() => simulate(seed, trades, win, rr, risk, feeR), [seed, trades, win, rr, risk, feeR])

  const tone = !executable || liqFirst ? 'bad' : expR <= 0 ? 'bad' : sim.ruin > 0.1 ? 'warn' : 'good'
  const verdict = !executable
    ? {
        t: 'Not executable',
        d: `This size needs ${money(margin)} margin at ${lev}× — more than the account. Widen the stop or cut the risk; do not add leverage to make it fit.`,
      }
    : liqFirst
      ? {
          t: 'Liquidated first',
          d: `At ${lev}× the exchange closes you at −${pct(liq, 2)}, before your invalidation at −${pct(stop, 2)}. The thesis can be right and the trade still dies. Lower the leverage — the risk stays ${money(riskUsd)} either way.`,
        }
      : expR <= 0
        ? {
            t: 'No edge',
            d: `Expectancy ${expR.toFixed(2)}R per trade after fees. No position size fixes a negative edge; it only changes how fast.`,
          }
        : sim.ruin > 0.1
          ? {
              t: 'Edge, oversized',
              d: `Positive edge (+${expR.toFixed(2)}R), but ${pct(sim.ruin, 0)} of runs see a 50% drawdown. Kelly says ${pct(Math.max(0, kelly), 1)}; most professionals run a fraction of it.`,
            }
          : {
              t: 'Sized to survive',
              d: `+${expR.toFixed(2)}R per trade after fees, ${pct(sim.ruin, 1)} chance of a 50% drawdown. Leverage ${lev}× is only margin efficiency here — the risk is ${money(riskUsd)}.`,
            }

  return (
    <div className="rk">
      <div className="demo__toolbar">
        <Seg
          value={side}
          onChange={setSide}
          options={[
            { value: 'long', label: 'Long' },
            { value: 'short', label: 'Short' },
          ]}
        />
        <span className={`status status--${tone}`}>
          <span className={`led led--${tone}`} /> {verdict.t.toUpperCase()}
        </span>
      </div>

      <div className="rk__grid">
        <div className="rk__main">
          <div className="metrics metrics--4">
            <Metric label="Position" value={money(notional)} sub={`${effLev.toFixed(1)}× equity`} />
            <Metric label="Margin" value={money(margin)} sub={`at ${lev}×`} tone={executable ? undefined : 'bad'} />
            <Metric label="At risk" value={money(riskUsd)} sub={`${pct(risk, 2)} equity`} tone="accent" />
            <Metric label="Fees" value={`${feeR.toFixed(2)}R`} sub={`${money(notional * FEE * 2)} / trade`} />
          </div>
          <div className="panel">
            <div className="panel__k">
              {PATHS} futures · {trades} trades each · fixed-fraction compounding · log scale · bands 50% / 90%
            </div>
            <Fan sim={sim} trades={trades} />
          </div>
          <div className="metrics metrics--4">
            <Metric
              label="Expectancy"
              value={`${expR >= 0 ? '+' : ''}${expR.toFixed(2)}R`}
              sub="after fees"
              tone={expR > 0 ? 'good' : 'bad'}
            />
            <Metric
              label="Kelly f*"
              value={pct(Math.max(0, kelly), 1)}
              sub={kelly > 0 ? `you ${(risk / kelly).toFixed(2)}×` : 'no edge'}
            />
            <Metric
              label="P(−50% DD)"
              value={pct(sim.ruin, 1)}
              sub="of futures"
              tone={sim.ruin > 0.1 ? 'bad' : sim.ruin > 0.02 ? 'warn' : 'good'}
            />
            <Metric label="Max DD" value={pct(sim.ddMed, 0)} sub="median pain" />
          </div>
        </div>

        <div className="rk__side">
          <div className="panel rk__ladderwrap">
            <div className="panel__k">Levels · entry indexed to 100</div>
            <Ladder side={side} s={stop} rr={rr} liq={liq} />
          </div>
          <p className={`verdict verdict--${tone}`}>
            <b>{verdict.t}.</b> {verdict.d}
          </p>
          <div className="split__controls">
            <Slider
              label="Equity"
              value={equity}
              min={1000}
              max={1000000}
              step={500}
              onChange={setEquity}
              format={(v) => money(v)}
              log
            />
            <Slider
              label="Risk per trade"
              value={risk}
              min={0.0025}
              max={0.1}
              step={0.0025}
              onChange={setRisk}
              format={(v) => pct(v, 2)}
            />
            <Slider
              label="Invalidation distance"
              value={stop}
              min={0.004}
              max={0.2}
              step={0.001}
              onChange={setStop}
              format={(v) => pct(v, 1)}
            />
            <Slider label="Leverage" value={lev} min={1} max={100} step={1} onChange={setLev} format={(v) => `${v}×`} />
            <Slider
              label="Win rate"
              value={win}
              min={0.2}
              max={0.8}
              step={0.01}
              onChange={setWin}
              format={(v) => pct(v, 0)}
            />
            <Slider
              label="Reward : risk"
              value={rr}
              min={0.5}
              max={6}
              step={0.1}
              onChange={setRr}
              format={(v) => `${v.toFixed(1)} : 1`}
            />
            <Slider
              label="Trades"
              value={trades}
              min={20}
              max={400}
              step={10}
              onChange={setTrades}
              format={(v) => num(v)}
            />
          </div>
        </div>
      </div>

      <div className="demo__foot">
        <span>
          taker fee {pct(FEE, 2)}/side · maintenance {pct(MMR, 1)} · isolated margin · not financial advice
        </span>
        <button className="btn btn--sm btn--ghost" onClick={() => setSeed((v) => v + 1)}>
          ↻ Re-roll futures
        </button>
      </div>
    </div>
  )
}
