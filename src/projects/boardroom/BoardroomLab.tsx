'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Lab, Slider, Stat, Toggle, type Step } from '../lab/Lab'
import { flash, TwinStage, useTwin } from '../lab/TwinStage'
import type { LabProps } from '../registry'
import { BoardroomYours } from './BoardroomYours'
import { work } from '@/content/work'
import { BASE_LEVERS, COMPANY, MONTHS, RUNS, run, type Levers, type Outcome } from './engine'

const STEPS: Step[] = [
  {
    title: 'The company, as it is',
    body: 'Ninety-five thousand a month in revenue, two point six million in the bank, three sales reps, and a burn the board is nervous about. A thousand possible futures, each with its own win rates, churn and lead costs. Read the band, not the line.',
  },
  {
    title: 'The obvious fix makes it worse',
    body: 'Halve marketing to save cash. Burn drops this month, but so does every month of revenue after it. The odds of running out of money go up, not down. Spreadsheets with one future never show this.',
  },
  {
    title: 'Hiring is a loan from the future',
    body: 'Add three reps. Each costs a full salary from day one and takes four months to sell at full speed. The extra revenue arrives after the cash has gone. Right move, wrong order.',
  },
  {
    title: 'Fix the leak first',
    body: 'A retention programme cuts churn by a third for a small monthly cost, and a fifteen percent price rise loses a few deals but earns more on each. Neither feels heroic. Together they move more futures into the green than any hire.',
  },
  {
    title: 'Then grow, with a bridge',
    body: 'Now hire, with a bridge round in month six to carry the ramp. Same company, same market: the share of futures that run out of cash falls to a few percent, and revenue three years out is the highest of any plan.',
  },
]

const k = (v: number) => {
  const a = Math.abs(v)
  const s = v < 0 ? '−' : ''
  return a >= 1e6 ? `${s}$${(a / 1e6).toFixed(2)}M` : `${s}$${Math.round(a / 1000)}k`
}

const PRESETS: Levers[] = [
  BASE_LEVERS,
  { ...BASE_LEVERS, marketing: -0.5 },
  { ...BASE_LEVERS, hires: 3 },
  { ...BASE_LEVERS, retention: true, price: 0.15 },
  { ...BASE_LEVERS, retention: true, price: 0.15, hires: 3, bridge: true },
]

function Fan({ o, base }: { o: Outcome; base: Outcome }) {
  const W = 600
  const H = 150
  const max = Math.max(...o.cash.map((c) => c[2]), ...base.cash.map((c) => c[1]), COMPANY.cash) * 1.05
  const min = Math.min(0, ...o.cash.map((c) => c[0]), ...base.cash.map((c) => c[1])) * 1.05
  const x = (i: number) => (i / MONTHS) * W
  const y = (v: number) => H - ((v - min) / (max - min)) * H
  const line = (sel: (c: [number, number, number]) => number, arr = o.cash) =>
    arr.map((c, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(sel(c)).toFixed(1)}`).join('')
  const band =
    o.cash.map((c, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(c[2]).toFixed(1)}`).join('') +
    [...o.cash]
      .reverse()
      .map((c, i) => `L${x(MONTHS - i).toFixed(1)},${y(c[0]).toFixed(1)}`)
      .join('') +
    'Z'
  return (
    <svg className="cx-fan" viewBox={`0 0 ${W} ${H + 18}`} role="img" aria-label="Cash over 36 months, P10 to P90">
      <path d={band} className="cx-fan__band" />
      <line x1={0} x2={W} y1={y(0)} y2={y(0)} className="cx-fan__zero" />
      <path d={line((c) => c[1], base.cash)} className="cx-fan__base" />
      <path d={line((c) => c[1])} className="cx-fan__mid" />
      {[0, 12, 24, 36].map((m) => (
        <text key={m} x={Math.min(W - 18, x(m))} y={H + 14}>
          {m ? `M${m}` : 'now'}
        </text>
      ))}
      <text x={4} y={Math.max(10, y(0) - 4)} className="cx-fan__zl">
        $0
      </text>
    </svg>
  )
}

export default function BoardroomLab({ theme, onClose, onCommission }: LabProps) {
  const w = work('boardroom')
  const twin = useTwin('boardroom')
  const [step, setStepRaw] = useState(0)
  const [ready, setReady] = useState(false)
  const [L, setL] = useState<Levers>(PRESETS[0] ?? BASE_LEVERS)
  const base = useMemo(() => run(BASE_LEVERS), [])
  const o = useMemo(() => run(L), [L])

  const setStep = useCallback((i: number) => {
    setReady(false)
    setStepRaw(i)
    setL(PRESETS[i] ?? BASE_LEVERS)
  }, [])

  useEffect(() => {
    twin.current.setFocus(['board', 'mkt', 'ae', 'churn', 'cash'][step] ?? null)
    const t = window.setTimeout(() => setReady(true), 1800)
    return () => window.clearTimeout(t)
  }, [step, twin])

  // the machine, in motion: month one of this plan
  useEffect(() => {
    const T = twin.current
    const f = (v: number, s: number) => Math.min(9, 0.3 + v / s)
    T.flow('mkt', 'leads', f(o.leads, 60))
    T.flow('leads', 'sdr', f(o.leads, 60))
    T.flow('sdr', 'ae', f(o.opps, 18))
    T.flow('ae', 'won', f(o.deals, 3))
    T.flow('won', 'cust', f(o.deals, 3))
    T.flow('cust', 'cs', 1.2)
    T.flow('cs', 'churn', f(o.churnMrr, 900))
    T.flow('cust', 'rev', 2.5)
    T.flow('rev', 'cash', 2.5)
    T.flow('opex', 'cash', f(o.netBurn, 40_000))
    T.flow('cash', 'board', 1.5)
    T.setHeat('ae', Math.min(1, o.capacityUse))
    T.setHeat('churn', L.retention ? 0.2 : 0.7)
    T.tone('ae', o.capacityUse > 1.05 ? 'hot' : 'ok')
    T.tone('churn', L.retention ? 'guard' : 'bad')
    T.tone('cash', o.pDead > 0.5 ? 'down' : o.pDead > 0.1 ? 'hot' : 'good')
    T.tone('board', o.pDead <= 0.1 ? 'guard' : 'ok')
    T.setStat('cash', `${Math.round(o.pDead * 100)}% of futures run out`)
    T.setStat('board', `P50 cash in 3 years: ${k(o.cash[MONTHS]![1])}`)
    T.setStat('ae', `${Math.round(o.capacityUse * 100)}% of sales capacity wanted`)
    T.setStat('churn', `${k(o.churnMrr)} MRR lost in month one`)
    T.setStat('mkt', `${k(COMPANY.marketing * (1 + L.marketing))}/month`)
    T.setStat('opex', `net burn ${k(o.netBurn)}/month`)
    if (o.pDead <= 0.1) flash(T, 'board', 'guard', 2000)
  }, [o, L, twin])

  const alive = o.pDead <= 0.1
  const set = (p: Partial<Levers>) => setL((x) => ({ ...x, ...p }))

  return (
    <Lab
      theme={theme}
      kicker={`${w.discipline} · ${w.sector}`}
      name={w.name}
      claim={w.claim}
      steps={STEPS}
      step={step}
      onStep={setStep}
      ready={ready}
      why={w.why}
      onClose={onClose}
      onCommission={onCommission}
      yours={{ label: 'Run my runway', title: 'Your next 36 months', body: <BoardroomYours onSend={onCommission} /> }}
      scene={<TwinStage s={twin} theme={theme} />}
      overlay={
        <div className="lab-strip cx-strip">
          <div className="cx-fanhead">
            <b>Cash, 36 months</b>
            <span>
              <i className="cx-key cx-key--band" /> P10–P90 · <i className="cx-key cx-key--mid" /> median ·{' '}
              <i className="cx-key cx-key--base" /> today’s plan
            </span>
          </div>
          <Fan o={o} base={base} />
        </div>
      }
      readout={
        <>
          <Stat
            k="Futures that run out of cash"
            v={`${Math.round(o.pDead * 100)}%`}
            tone={alive ? 'good' : o.pDead > 0.5 ? 'bad' : 'warn'}
            sub={alive ? 'default alive' : `median runway ${o.runway === Infinity ? '36+' : o.runway} months`}
          />
          <Stat k="Cash in 3 years (median)" v={k(o.cash[MONTHS]![1])} sub={`P10 ${k(o.cash[MONTHS]![0])} · P90 ${k(o.cash[MONTHS]![2])}`} />
          <Stat k="MRR in 3 years (median)" v={k(o.mrr[MONTHS]![1])} sub={`today ${k(COMPANY.mrr)}`} />
          <Stat k="Burn multiple, year one" v={`${o.burnMultiple.toFixed(2)}×`} tone={o.burnMultiple < 1.5 ? 'good' : 'warn'} sub="cash burned per $ of new ARR" />
          <Stat k="Futures computed" v={RUNS.toLocaleString('en-US')} sub={`in ${Math.round(o.ms)} ms, on this device`} />
        </>
      }
      controls={
        <>
          <Slider label="Reps hired (next 6 months)" value={L.hires} min={0} max={8} onChange={(v) => set({ hires: v })} />
          <Slider
            label="Price on new deals"
            value={Math.round(L.price * 100)}
            min={-20}
            max={40}
            fmt={(v) => `${v > 0 ? '+' : ''}${v}%`}
            onChange={(v) => set({ price: v / 100 })}
          />
          <Slider
            label="Marketing budget"
            value={Math.round(L.marketing * 100)}
            min={-80}
            max={100}
            step={5}
            fmt={(v) => `${v > 0 ? '+' : ''}${v}%`}
            onChange={(v) => set({ marketing: v / 100 })}
          />
          <Toggle label="Retention programme" on={L.retention} onChange={(v) => set({ retention: v })} hint="churn −35% for $8k/month" />
          <Toggle label="Bridge round in month 6" on={L.bridge} onChange={(v) => set({ bridge: v })} hint="+$1.5M" />
          <div className="lab-row">
            <button className="lab-btn" onClick={() => setL(BASE_LEVERS)}>
              Reset
            </button>
          </div>
          <p className="lab-note">
            Uncertain in every future: win rate (20% ± 3.5), churn (3.0% ± 0.6 a month), cost per lead (±15%), sales cycle (2–4
            months), lead volume (±12% a month). Reps ramp over 4 months; price elasticity of win rate 0.7.
          </p>
        </>
      }
    />
  )
}
