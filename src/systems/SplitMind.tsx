import { useLatest } from '../lib/hooks'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Metric, Seg, Slider, Toggle } from '../components/ui'
import { betaLogPdf, betaMean, betaSd, binomial, compare, zTestP } from '../lib/stats'
import { num, pct } from '../lib/format'

interface Arm {
  n: number
  c: number
}
type Mode = 'sim' | 'data'

const W = 520
const H = 200

function Posterior({ A, B }: { A: Arm; B: Arm }) {
  const aA = 1 + A.c
  const bA = 1 + A.n - A.c
  const aB = 1 + B.c
  const bB = 1 + B.n - B.c
  const mA = betaMean(aA, bA)
  const mB = betaMean(aB, bB)
  const sA = betaSd(aA, bA)
  const sB = betaSd(aB, bB)
  const lo = Math.max(0, Math.min(mA - 4.5 * sA, mB - 4.5 * sB))
  const hi = Math.min(1, Math.max(mA + 4.5 * sA, mB + 4.5 * sB))
  const N = 160
  const xs = Array.from({ length: N + 1 }, (_, i) => lo + ((hi - lo) * i) / N)
  const la = xs.map((x) => betaLogPdf(x, aA, bA))
  const lb = xs.map((x) => betaLogPdf(x, aB, bB))
  const peak = Math.max(...la, ...lb)
  const ya = la.map((v) => Math.exp(v - peak))
  const yb = lb.map((v) => Math.exp(v - peak))
  const px = (x: number) => 16 + ((x - lo) / (hi - lo || 1)) * (W - 32)
  const py = (y: number) => H - 28 - y * (H - 48)
  const path = (ys: number[]) => xs.map((x, i) => `${i ? 'L' : 'M'}${px(x).toFixed(1)},${py(ys[i]).toFixed(1)}`).join(' ')
  const area = (ys: number[]) => `${path(ys)} L${px(hi)},${py(0)} L${px(lo)},${py(0)} Z`
  const ticks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart chart--post" role="img" aria-label="Posterior distributions of conversion rate for A and B">
      <line x1={16} x2={W - 16} y1={py(0)} y2={py(0)} className="chart__zero" />
      <path d={area(ya)} className="post__area post__area--a" />
      <path d={path(ya)} className="post__line post__line--a" />
      <path d={area(yb)} className="post__area post__area--b" />
      <path d={path(yb)} className="post__line post__line--b" />
      <line x1={px(mA)} x2={px(mA)} y1={py(0)} y2={py(Math.max(...ya)) - 4} className="post__mean post__mean--a" />
      <line x1={px(mB)} x2={px(mB)} y1={py(0)} y2={py(Math.max(...yb)) - 4} className="post__mean post__mean--b" />
      <text x={px(mA)} y={py(Math.max(...ya)) - 8} className="post__lab post__lab--a" textAnchor="middle">
        A {pct(mA, 2)}
      </text>
      <text x={px(mB)} y={py(Math.max(...yb)) - 8} className="post__lab post__lab--b" textAnchor="middle">
        B {pct(mB, 2)}
      </text>
      {ticks.map((t) => (
        <text key={t} x={px(t)} y={H - 10} className="chart__tick" textAnchor="middle">
          {pct(t, 2)}
        </text>
      ))}
    </svg>
  )
}

function ProbTrace({ trace }: { trace: number[] }) {
  const w = 520
  const h = 70
  const x = (i: number) => (trace.length < 2 ? 0 : (i / (trace.length - 1)) * w)
  const y = (p: number) => 4 + (1 - p) * (h - 8)
  const d = trace.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p).toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="chart chart--trace" preserveAspectRatio="none" role="img" aria-label="Probability B beats A over time">
      <rect x="0" y={y(1)} width={w} height={y(0.95) - y(1)} className="trace__zone" />
      <rect x="0" y={y(0.05)} width={w} height={y(0) - y(0.05)} className="trace__zone trace__zone--a" />
      <line x1="0" x2={w} y1={y(0.5)} y2={y(0.5)} className="chart__zero" />
      {trace.length > 1 && <path d={d} className="trace__line" vectorEffect="non-scaling-stroke" />}
    </svg>
  )
}

export default function SplitMind() {
  const [mode, setMode] = useState<Mode>('sim')
  const [trueA, setTrueA] = useState(0.03)
  const [trueB, setTrueB] = useState(0.036)
  const [speed, setSpeed] = useState(600)
  const [autoStop, setAutoStop] = useState(true)
  const [running, setRunning] = useState(false)
  const [A, setA] = useState<Arm>({ n: 0, c: 0 })
  const [B, setB] = useState<Arm>({ n: 0, c: 0 })
  const [trace, setTrace] = useState<number[]>([])
  const [data, setData] = useState({ nA: 4800, cA: 142, nB: 4750, cB: 181 })
  const stateRef = useLatest({ A, B })
  const rootRef = useRef<HTMLDivElement>(null)

  // Start streaming traffic the first time the visitor actually sees the system.
  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          if (stateRef.current.A.n === 0) setRunning(true)
          io.disconnect()
        }
      },
      { threshold: 0.35 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [stateRef])

  const armA = mode === 'sim' ? A : { n: data.nA, c: Math.min(data.cA, data.nA) }
  const armB = mode === 'sim' ? B : { n: data.nB, c: Math.min(data.cB, data.nB) }

  const res = useMemo(() => compare(1 + armA.c, 1 + armA.n - armA.c, 1 + armB.c, 1 + armB.n - armB.c, 5000), [armA.n, armA.c, armB.n, armB.c])
  const p = zTestP(armA.n, armA.c, armB.n, armB.c)
  const baseRate = armA.n ? armA.c / armA.n : trueA
  const threshold = Math.max(0.0001, baseRate * 0.01) // risk tolerance: 1% of baseline
  // Guardrail against peeking: no verdict until both arms have a minimum sample.
  const MIN_N = 1500
  const MIN_CONV = 60
  const enough = Math.min(armA.n, armB.n) >= MIN_N && armA.c + armB.c >= MIN_CONV
  const decision = !enough
      ? {
          t: 'Collecting data',
          tone: 'plain',
          d: `Minimum sample not reached (${MIN_N.toLocaleString('en-US')}/arm, ${MIN_CONV} conversions). Deciding earlier is how teams ship noise.`,
        }
      : res.pBbeatsA > 0.95 && res.lossIfB < threshold
        ? { t: 'Ship B', tone: 'good', d: `B wins with ${pct(res.pBbeatsA, 1)} probability. Downside if wrong: ${pct(res.lossIfB, 3)} conversion.` }
        : res.pBbeatsA < 0.05 && res.lossIfA < threshold
          ? { t: 'Keep A', tone: 'bad', d: `B is losing with ${pct(1 - res.pBbeatsA, 1)} probability. Kill it, move on.` }
          : { t: 'Keep testing', tone: 'warn', d: 'Not enough certainty to risk the revenue either way.' }

  // The tick reads the latest posterior and verdict (one tick behind, 100 ms).
  const verdict = useLatest({ p: res.pBbeatsA, t: decision.t, autoStop })

  // traffic simulation
  useEffect(() => {
    if (!running || mode !== 'sim') return
    const id = window.setInterval(() => {
      const per = Math.round(speed / 10)
      const { A, B } = stateRef.current
      const v = verdict.current
      if (A.n > 0) {
        setTrace((t) => [...t, v.p].slice(-300))
        if (v.autoStop && (v.t === 'Ship B' || v.t === 'Keep A')) {
          setRunning(false)
          return
        }
      }
      const nA = { n: A.n + per, c: A.c + binomial(per, trueA) }
      const nB = { n: B.n + per, c: B.c + binomial(per, trueB) }
      setA(nA)
      setB(nB)
    }, 100)
    return () => clearInterval(id)
  }, [running, mode, speed, trueA, trueB, stateRef, verdict])

  const reset = () => {
    setRunning(false)
    setA({ n: 0, c: 0 })
    setB({ n: 0, c: 0 })
    setTrace([])
  }

  return (
    <div className="split" ref={rootRef}>
      <div className="demo__toolbar">
        <Seg
          value={mode}
          onChange={(m) => {
            setMode(m)
            setRunning(false)
          }}
          options={[
            { value: 'sim', label: 'Simulate live traffic' },
            { value: 'data', label: 'Use my numbers' },
          ]}
        />
        <span className={`status status--${decision.tone}`}>
          <span className={`led led--${decision.tone === 'plain' ? 'dim' : decision.tone} ${running ? 'led--pulse' : ''}`} /> {decision.t.toUpperCase()}
        </span>
      </div>

      <div className="split__grid">
        <div className="split__chart">
          <div className="panel">
            <div className="panel__k">
              Posterior conversion rate · <span className="k-a">A</span> vs <span className="k-b">B</span>
            </div>
            {armA.n + armB.n > 0 ? (
              <Posterior A={armA} B={armB} />
            ) : (
              <div className="split__empty">
                <p>
                  Press <b>Run test</b> — traffic streams in and the beliefs sharpen in real time.
                </p>
              </div>
            )}
          </div>
          {mode === 'sim' && (
            <div className="panel">
              <div className="panel__k">P(B &gt; A) over time · ship zone ≥ 95%</div>
              <ProbTrace trace={trace} />
            </div>
          )}
        </div>

        <div className="split__side">
          <div className="metrics metrics--2">
            <Metric label="P(B beats A)" value={armA.n ? pct(res.pBbeatsA, 1) : '—'} tone={res.pBbeatsA > 0.95 ? 'good' : res.pBbeatsA < 0.05 ? 'bad' : undefined} big />
            <Metric
              label="Expected lift"
              value={armA.n ? `${res.liftMed >= 0 ? '+' : ''}${pct(res.liftMed, 1)}` : '—'}
              sub={armA.n ? `95% CI ${pct(res.liftLo, 0)} → ${pct(res.liftHi, 0)}` : undefined}
              big
            />
            <Metric label="Risk if ship B" value={armA.n ? pct(res.lossIfB, 3) : '—'} sub="expected loss" />
            <Metric label="Classic p-value" value={armA.n ? p.toFixed(3) : '—'} sub={p < 0.05 ? 'significant' : 'not significant'} />
          </div>
          <p className={`verdict verdict--${decision.tone}`}>
            <b>{decision.t}.</b> {decision.d}
          </p>

          {mode === 'sim' ? (
            <div className="split__controls">
              <Slider label="True CVR · A" value={trueA} min={0.005} max={0.15} step={0.001} onChange={setTrueA} format={(v) => pct(v, 1)} />
              <Slider label="True CVR · B" value={trueB} min={0.005} max={0.15} step={0.001} onChange={setTrueB} format={(v) => pct(v, 1)} />
              <Slider label="Traffic" value={speed} min={20} max={2000} step={10} onChange={setSpeed} format={(v) => `${num(v)} visitors/s`} log />
              <div className="ctrl-row">
                <Toggle on={autoStop} onChange={setAutoStop} label="Auto-stop on decision" />
              </div>
              <div className="btnrow">
                <button className={`btn btn--sm ${running ? 'btn--on' : 'btn--primary'}`} onClick={() => setRunning((r) => !r)}>
                  {running ? '❚❚ Pause' : '▶ Run test'}
                </button>
                <button className="btn btn--sm btn--ghost" onClick={reset}>
                  Reset
                </button>
              </div>
              <div className="split__counts">
                <span>
                  <i className="k-a">A</i> {num(A.c)} / {num(A.n)}
                </span>
                <span>
                  <i className="k-b">B</i> {num(B.c)} / {num(B.n)}
                </span>
              </div>
            </div>
          ) : (
            <div className="split__data">
              {(
                [
                  ['nA', 'Visitors · A'],
                  ['cA', 'Conversions · A'],
                  ['nB', 'Visitors · B'],
                  ['cB', 'Conversions · B'],
                ] as const
              ).map(([k, l]) => (
                <label key={k} className="field">
                  <span>{l}</span>
                  <input
                    type="number"
                    min={0}
                    value={data[k]}
                    onChange={(e) => setData((d) => ({ ...d, [k]: Math.max(0, Number(e.target.value) || 0) }))}
                  />
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="demo__foot">
        <span>beta-binomial · uniform prior · 5,000 monte-carlo draws per update</span>
        <span>decision: n ≥ 1,500/arm · P &gt; 95% · expected loss &lt; 1% of baseline</span>
      </div>
    </div>
  )
}
