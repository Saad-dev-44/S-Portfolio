'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Lab, Slider, Stat, type Step } from '../lab/Lab'
import { flash, TwinStage, useTwin } from '../lab/TwinStage'
import type { LabProps } from '../registry'
import { SignalYours } from './SignalYours'
import { work } from '@/content/work'
import {
  AOV,
  attribute,
  CHANNELS,
  Crowd,
  holdout,
  LABEL,
  METHODS,
  optimise,
  share,
  simulate,
  START_SPEND,
  truth,
  type Method,
  type Spend,
} from './engine'

const STEPS: Step[] = [
  {
    title: 'Forty thousand journeys',
    body: 'Forty thousand visitors meet your brand through five channels. Each sees some ads, in some order, and some of them buy. Because this world is simulated, we know what each channel really caused. Your analytics never will.',
  },
  {
    title: 'What last click tells you',
    body: 'Last click hands each sale to the final channel before checkout. Search and affiliates sit at the end of journeys, so they look like heroes. This is the report most budgets are set from.',
  },
  {
    title: 'What actually happened',
    body: 'Switch each channel off for the same visitors and count the sales that disappear: that is the truth. Search was mostly catching people that social and video had already convinced. Last click got the biggest channels backwards.',
  },
  {
    title: 'Better maths is not enough',
    body: 'A Markov removal model reads the whole path instead of the last touch. It is closer, but it still learns from correlation: affiliates that show up late still look valuable. A model of the data cannot see what the data never shows.',
  },
  {
    title: 'Test, do not guess',
    body: 'One holdout test per channel: half an audience does not see it, and the gap in sales is the channel’s real effect. Noisy, honest and close to the truth. This is how serious teams measure, and what the budget should follow.',
  },
  {
    title: 'Move the money',
    body: 'Same total budget. The optimiser moves it, step by step, to whichever channel returns the most sales for the next dollar, until no move helps. Then the new plan is pushed back to the ad platforms and the loop starts again next week.',
  },
]

const money = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`
const pct = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`
const NODE: Record<(typeof CHANNELS)[number], string> = {
  search: 'search',
  social: 'social',
  email: 'email',
  affil: 'affil',
  display: 'display',
}

/** Below this share of real effect, a relative error means nothing. */
const MIN_TRUTH = 0.03

export default function SignalLab({ theme, onClose, onCommission }: LabProps) {
  const w = work('signal')
  const twin = useTwin('signal')
  const crowd = useMemo(() => new Crowd(40_000, 11), [])
  const test = useMemo(() => new Crowd(160_000, 111), [])
  const [step, setStepRaw] = useState(0)
  const [ready, setReady] = useState(false)
  const [method, setMethod] = useState<Method>('last')
  const [spend, setSpend] = useState<Spend>(START_SPEND)
  const [plan, setPlan] = useState<'yours' | 'optimised'>('yours')
  const [showTruth, setShowTruth] = useState(false)
  const [res, setRes] = useState<{
    sales: number
    shares: Record<Method, number[]>
    truth: number[]
    reach: number[]
  } | null>(null)
  const [base] = useState(() => simulate(crowd, START_SPEND).sales)

  const setStep = useCallback((i: number) => {
    setReady(false)
    setStepRaw(i)
  }, [])

  // recompute everything for this spend plan, a beat after the last change
  useEffect(() => {
    const t = window.setTimeout(() => {
      const r = simulate(crowd, spend, true)
      const shares = {} as Record<Method, number[]>
      for (const m of METHODS) shares[m.id] = m.id === 'holdout' ? share(holdout(test, spend, crowd.n)) : share(attribute(r.paths, m.id))
      const reach = [0, 0, 0, 0, 0]
      for (const j of r.paths) for (const k of j.path) reach[k]! += 1
      setRes({ sales: r.sales, shares, truth: share(truth(crowd, spend)), reach: reach.map((x) => x / crowd.n) })
    }, 90)
    return () => window.clearTimeout(t)
  }, [spend, crowd, test])

  // the twin reads the results
  useEffect(() => {
    if (!res) return
    const T = twin.current
    const s = res.shares[method]
    CHANNELS.forEach((c, i) => {
      const err = res.truth[i]! < MIN_TRUTH ? 0 : s[i]! / res.truth[i]! - 1
      T.flow(NODE[c], c === 'email' ? 'cdp' : 'tag', 0.4 + res.reach[i]! * 9)
      T.setHeat(NODE[c], Math.min(1, s[i]! * 2.2))
      // once the truth is on screen, the liars glow red and the hidden winners green
      T.tone(NODE[c], !showTruth ? 'ok' : err > 0.35 ? 'bad' : err < -0.25 ? 'guard' : 'ok')
      T.setStat(NODE[c], `${METHODS.find((m) => m.id === method)!.name}: ${Math.round(s[i]! * 100)}% · truth ${Math.round(res.truth[i]! * 100)}% · ${money(spend[c])}/mo`)
    })
    const sales = res.sales
    T.flow('tag', 'cdp', 3)
    T.flow('cdp', 'idg', 3)
    T.flow('crm', 'idg', 0.4 + sales / 600)
    T.flow('idg', 'attr', 2)
    T.flow('attr', 'curves', 1.5)
    T.flow('curves', 'opt', 1.2)
    T.flow('opt', 'ads', plan === 'optimised' ? 3 : 0.6)
    T.setStat('attr', `model: ${METHODS.find((m) => m.id === method)!.name}`)
    T.setStat('crm', `${sales.toLocaleString('en-US')} sales · ${money(sales * AOV)} revenue`)
    T.setStat('opt', plan === 'optimised' ? `${pct(sales / base - 1)} sales, same budget` : 'waiting')
  }, [res, method, showTruth, plan, spend, twin, base])

  const runOptimiser = useCallback(() => {
    const o = optimise(crowd, spend)
    setSpend(o)
    setPlan('optimised')
    const T = twin.current
    flash(T, 'opt', 'good', 2600)
    T.pulse('curves', 'opt', 'good', 4)
    T.pulse('opt', 'ads', 'good', 6)
  }, [crowd, spend, twin])

  // the story sets the model and the plan
  useEffect(() => {
    const T = twin.current
    T.setFocus(['idg', 'attr', 'search', 'attr', 'curves', 'opt'][step] ?? null)
    let t = 0
    const done = (ms: number) => (t = window.setTimeout(() => setReady(true), ms))
    if (step <= 4) {
      setSpend(START_SPEND)
      setPlan('yours')
    }
    if (step === 0) {
      setMethod('last')
      setShowTruth(false)
      done(1500)
    }
    if (step === 1) {
      setMethod('last')
      setShowTruth(false)
      done(1500)
    }
    if (step === 2) {
      setMethod('last')
      setShowTruth(true)
      done(1500)
    }
    if (step === 3) {
      setMethod('markov')
      setShowTruth(true)
      done(1500)
    }
    if (step === 4) {
      setMethod('holdout')
      setShowTruth(true)
      done(1500)
    }
    if (step === 5) {
      setMethod('holdout')
      setShowTruth(true)
      t = window.setTimeout(() => {
        setSpend(optimise(crowd, START_SPEND))
        setPlan('optimised')
        flash(T, 'opt', 'good', 2600)
        T.pulse('opt', 'ads', 'good', 8)
        setReady(true)
      }, 600)
    }
    return () => window.clearTimeout(t)
  }, [step, twin, crowd])

  const s = res?.shares[method]
  const total = CHANNELS.reduce((a, c) => a + spend[c], 0)
  const worst = useMemo(() => {
    if (!res || !s) return null
    let k = 0
    let e = 0
    CHANNELS.forEach((_, i) => {
      // a channel with almost no real effect has no meaningful relative error
      if (res.truth[i]! < MIN_TRUTH) return
      const x = s[i]! / res.truth[i]! - 1
      if (Math.abs(x) > Math.abs(e)) {
        e = x
        k = i
      }
    })
    return { c: CHANNELS[k]!, e }
  }, [res, s])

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
      yours={{ label: 'Model my spend', title: 'Your marketing mix', body: <SignalYours onSend={onCommission} /> }}
      scene={<TwinStage s={twin} theme={theme} />}
      overlay={
        <div className="lab-strip cx-strip">
          <div className="cx-methods" role="radiogroup" aria-label="Attribution model">
            {METHODS.map((m) => (
              <button key={m.id} role="radio" aria-checked={method === m.id} className={method === m.id ? 'is-on' : ''} onClick={() => setMethod(m.id)}>
                {m.name}
              </button>
            ))}
            <label className="cx-check">
              <input type="checkbox" checked={showTruth} onChange={(e) => setShowTruth(e.target.checked)} /> Truth
            </label>
          </div>
          <div className="cx-bars">
            {CHANNELS.map((c, i) => {
              const v = s?.[i] ?? 0
              const tr = res?.truth[i] ?? 0
              const err = tr >= MIN_TRUTH ? v / tr - 1 : null
              return (
                <div key={c} className="cx-bar">
                  <span>{LABEL[c]}</span>
                  <div>
                    <i style={{ ['--w' as string]: `${v * 100 * 2}%` }} />
                    {showTruth && <em style={{ ['--w' as string]: `${tr * 100 * 2}%` }} />}
                  </div>
                  <b className={showTruth && err !== null ? (Math.abs(err) > 0.3 ? 'is-bad' : 'is-good') : ''}>
                    {Math.round(v * 100)}%{showTruth ? ` · ${err === null ? 'no real effect' : pct(err)}` : ''}
                  </b>
                </div>
              )
            })}
          </div>
        </div>
      }
      readout={
        res && (
          <>
            <Stat
              k="Sales this month"
              v={res.sales.toLocaleString('en-US')}
              tone={plan === 'optimised' ? 'good' : undefined}
              sub={`${pct(res.sales / base - 1)} vs your plan · ${money(res.sales * AOV)} revenue`}
            />
            <Stat k="Cost per sale" v={money(total / res.sales)} sub={`${money(total)} budget · ${(res.sales * AOV / total).toFixed(2)}× ROAS`} />
            {worst && showTruth && (
              <Stat
                k="Biggest error in this model"
                v={pct(worst.e)}
                tone={Math.abs(worst.e) > 0.3 ? 'bad' : 'good'}
                sub={`${LABEL[worst.c]}: ${Math.round((s?.[CHANNELS.indexOf(worst.c)] ?? 0) * 100)}% of credit, ${Math.round(res.truth[CHANNELS.indexOf(worst.c)]! * 100)}% of real effect`}
              />
            )}
            <Stat
              k="Budget split"
              v={plan === 'optimised' ? 'Moved' : 'Yours'}
              tone={plan === 'optimised' ? 'accent' : undefined}
              sub={plan === 'optimised' ? 'by the optimiser, same total' : 'same total budget either way'}
            />
          </>
        )
      }
      controls={
        <>
          {CHANNELS.map((c) => (
            <Slider
              key={c}
              label={LABEL[c]}
              value={Math.round(spend[c] / 500) * 500}
              min={0}
              max={80_000}
              step={500}
              fmt={money}
              onChange={(v) => {
                setSpend((x) => ({ ...x, [c]: v }))
                setPlan('yours')
              }}
            />
          ))}
          <div className="lab-row">
            <button className="lab-btn lab-btn--ink" onClick={runOptimiser}>
              Optimise this budget
            </button>
            <button
              className="lab-btn"
              onClick={() => {
                setSpend(START_SPEND)
                setPlan('yours')
              }}
            >
              Reset
            </button>
          </div>
          <p className="lab-note">
            {crowd.n.toLocaleString('en-US')} visitors, average order {money(AOV)}. Truth: every channel switched off in turn for the same visitors. Holdout tests: 160,000 fresh visitors, half held out per channel.
          </p>
        </>
      }
    />
  )
}
