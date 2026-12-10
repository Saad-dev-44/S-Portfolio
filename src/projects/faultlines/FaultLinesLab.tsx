'use client'
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Lab, Slider, Stat, Toggle, type Step } from '../lab/Lab'
import { PALETTES } from '../lab/theme'
import type { LabProps } from '../registry'
import { work } from '@/content/work'
import type { Params } from './engine'
import { FaultState, pricePath, STORY_SEED, WHALE_AT } from './state'
import './faultlines.css'

const Scene = dynamic(() => import('./FaultScene'), { ssr: false })

const STEPS: Step[] = [
  {
    title: 'A calm market',
    body: 'The land is the order book: the higher the ground, the more people are waiting to buy or sell at that price. The white line is the price, walking a valley between buyers and sellers. Nothing is happening, and that is the point.',
  },
  {
    title: 'Borrowed money draws a fault line',
    body: 'Traders borrow ten times their money to buy. Each of those positions has a price where the exchange sells it by force. They pile up under the market, glowing red: everything that will be dumped at once if the price gets there.',
  },
  {
    title: 'One whale sells',
    body: 'A single seller dumps 3,200 units at market. The price falls into the fault line, forced sales push it further, market makers pull their quotes, and each liquidation triggers the next. That is a cascade.',
  },
  {
    title: 'Same second, my risk engine',
    body: 'Rewind. Same market, same whale, same second. This time margin tightens as volatility rises, forced sales are fed to the book in slices it can carry, and a circuit breaker pauses trading so buyers can come back. The red line is what happened before.',
  },
  {
    title: 'Your market now',
    body: 'Turn leverage up, scare the market makers away, send whales, switch the engine off and on. Every run is a real simulation, not an animation.',
  },
]

const BASE: Params = { leverage: 10, makers: 1, riskEngine: false }
const STEPS_TOTAL = 560

interface Result {
  fall: number
  liqs: number
}

export default function FaultLinesLab({ theme, onClose, onCommission }: LabProps) {
  const pal = PALETTES[theme]
  const w = work('faultlines')
  const sRef = useRef<FaultState>(null as unknown as FaultState)
  if (sRef.current === null) sRef.current = new FaultState(STORY_SEED, BASE, 170)
  const [step, setStepRaw] = useState(0)
  const [ready, setReady] = useState(false)
  const [params, setParams] = useState<Params>(BASE)
  const [ui, setUi] = useState({
    price: 100,
    fall: 0,
    liqs: 0,
    oi: 0,
    halted: false,
    queue: 0,
    fault: NaN,
    faultSize: 0,
  })
  const [raw, setRaw] = useState<Result | null>(null)
  const [eng, setEng] = useState<Result | null>(null)
  const [hist, setHist] = useState<{ now: number[]; ghost: number[] }>({ now: [], ghost: [] })
  const stepRef = useRef(0)
  const rawPath = useRef<Float32Array | null>(null)

  const setStep = useCallback((i: number) => {
    setReady(false)
    stepRef.current = i
    setStepRaw(i)
  }, [])

  // the raw run, once: the ghost for the rewind, and the yardstick for the comparison
  const ensureRaw = useCallback(() => {
    if (!rawPath.current) {
      const r = pricePath(STORY_SEED, BASE, WHALE_AT, STEPS_TOTAL)
      rawPath.current = r.path
      setRaw({ fall: r.fall, liqs: r.liqs })
    }
    return rawPath.current
  }, [])

  // numbers for the panels, a few times a second
  useEffect(() => {
    const t = window.setInterval(() => {
      const S = sRef.current
      const s = S.last
      if (!s) return
      const f = S.fault()
      const run = S.whaleAt >= 0 && S.m.step >= S.whaleAt
      setUi({
        price: s.mid,
        fall: run && S.before ? Math.min(0, S.low / S.before - 1) : 0,
        liqs: run ? S.liqs : 0,
        oi: s.openInterest,
        halted: s.halted,
        queue: s.queue,
        fault: f.price,
        faultSize: f.total,
      })
      // the price on screen, and the ghost over the same ticks
      const now: number[] = []
      const ghost: number[] = []
      const g = S.ghost
      for (let c = 0; c < 170; c++) {
        const p = S.price[c]
        if (Number.isFinite(p)) now.push(p)
        if (g && S.colStep[c] >= 0) ghost.push(g[S.colStep[c]])
      }
      setHist({ now, ghost })
    }, 160)
    return () => window.clearInterval(t)
  }, [])

  // each step sets the market up, then says it is ready
  useEffect(() => {
    const S = sRef.current
    const timers: number[] = []
    const later = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms))
    const until = (cond: () => boolean, f: () => void) => {
      const iv = window.setInterval(() => {
        if (cond()) {
          window.clearInterval(iv)
          f()
        }
      }, 200)
      timers.push(iv)
    }
    if (step === 0) {
      S.faultGlow = 0.35
      if (S.params.riskEngine || S.whaleAt >= 0) S.reset(STORY_SEED, BASE, { warm: 170 })
      later(0, () => setParams(BASE))
      later(6500, () => setReady(true))
    } else if (step === 1) {
      S.faultGlow = 1.6
      later(7000, () => setReady(true))
    } else if (step === 2) {
      S.faultGlow = 1.3
      S.reset(STORY_SEED, BASE, { whaleAt: WHALE_AT, warm: WHALE_AT - 26 })
      S.stopAt = STEPS_TOTAL
      later(0, () => {
        setParams(BASE)
        ensureRaw()
      })
      until(
        () => S.m.step >= WHALE_AT + 130,
        () => setReady(true),
      )
    } else if (step === 3) {
      S.faultGlow = 1.3
      const ghost = ensureRaw()
      const on = { ...BASE, riskEngine: true }
      S.reset(STORY_SEED, on, { whaleAt: WHALE_AT, warm: WHALE_AT - 26, ghost })
      S.stopAt = STEPS_TOTAL
      later(0, () => setParams(on))
      until(
        () => S.m.step >= WHALE_AT + 150,
        () => {
          setEng({ fall: S.before ? S.low / S.before - 1 : 0, liqs: S.liqs })
          setReady(true)
        },
      )
    } else if (step === 4) {
      S.faultGlow = 1
      S.stopAt = Infinity
      S.ghost = null
      later(0, () => setReady(true))
    }
    return () =>
      timers.forEach((t) => {
        window.clearTimeout(t)
        window.clearInterval(t)
      })
  }, [step, ensureRaw])

  const change = (p: Partial<Params>) => {
    const next = { ...params, ...p }
    setParams(next)
    const S = sRef.current
    S.set(p)
    S.stopAt = Infinity
    if (stepRef.current < 4) setStep(4)
  }
  const whale = () => {
    const S = sRef.current
    S.stopAt = Infinity
    S.ghost = null
    S.whale(4)
    if (stepRef.current < 4) setStep(4)
  }

  const down = ui.fall < -0.05
  const readout = (
    <>
      <Stat k="Price" v={`$${ui.price.toFixed(2)}`} tone={down ? 'bad' : undefined} />
      <Stat
        k="Fall"
        v={ui.fall ? `${(ui.fall * 100).toFixed(1)}%` : '—'}
        tone={ui.fall < -0.15 ? 'bad' : ui.fall < -0.05 ? 'warn' : undefined}
        sub="since the whale"
      />
      <Stat k="Forced sales" v={ui.liqs.toLocaleString()} tone={ui.liqs > 40 ? 'bad' : undefined} sub="liquidations" />
      <Stat k="Borrowed positions" v={Math.round(ui.oi).toLocaleString()} sub="units at risk" />
      <Stat
        k="Risk engine"
        v={params.riskEngine ? (ui.halted ? 'paused' : 'on') : 'off'}
        tone={params.riskEngine ? 'good' : 'bad'}
        sub={
          ui.queue > 1
            ? `${Math.round(ui.queue)} units queued`
            : params.riskEngine
              ? 'bands · slices · breaker'
              : 'no protection'
        }
      />
      <Stat
        k="Fault line"
        v={Number.isFinite(ui.fault) ? `$${ui.fault.toFixed(0)}` : '—'}
        sub={`${Math.round(ui.faultSize).toLocaleString()} units waiting`}
      />
    </>
  )

  const controls = (
    <>
      <button className="lab-btn lab-btn--ink" onClick={whale}>
        Send a whale · 3,200 units
      </button>
      <Toggle
        label="Risk engine"
        hint="Volatility margin, sliced liquidations, circuit breaker"
        on={params.riskEngine}
        onChange={(v) => change({ riskEngine: v })}
      />
      <Slider
        label="Leverage"
        value={params.leverage}
        min={2}
        max={25}
        fmt={(v) => `${v}×`}
        onChange={(v) => change({ leverage: v })}
      />
      <Slider
        label="Market makers"
        value={params.makers}
        min={0.1}
        max={1.5}
        step={0.05}
        fmt={(v) => `${Math.round(v * 100)}%`}
        onChange={(v) => change({ makers: v })}
      />
      <p className="lab-note">
        Higher leverage moves the fault line closer to the price. Fewer makers means a thinner valley. With the engine
        off and leverage high, the market can break without any whale at all.
      </p>
    </>
  )

  const all = [...hist.now, ...hist.ghost]
  const lo = Math.min(...all, 90)
  const hi = Math.max(...all, 104)
  const line = (xs: number[]) =>
    xs
      .map(
        (p, i) =>
          `${i ? 'L' : 'M'}${((i / Math.max(1, xs.length - 1)) * 300).toFixed(1)},${(4 + (1 - (p - lo) / (hi - lo)) * 52).toFixed(1)}`,
      )
      .join(' ')
  const pctf = (x: number) => `${(x * 100).toFixed(1)}%`

  const overlay = (
    <div className="lab-strip fl-strip">
      <svg viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true">
        {hist.ghost.length > 1 && <path className="fl-ghost" d={line(hist.ghost)} />}
        <path className="fl-now" d={line(hist.now)} />
      </svg>
      <div className="fl-compare">
        <p className={raw ? '' : 'is-empty'}>
          <i className="fl-key fl-key--raw" />
          <span>Without the engine</span>
          <b>{raw ? pctf(raw.fall) : '—'}</b>
          <em>{raw ? `${raw.liqs} forced sales` : 'run step 3'}</em>
        </p>
        <p className={eng ? '' : 'is-empty'}>
          <i className="fl-key fl-key--eng" />
          <span>With my risk engine</span>
          <b>{eng ? pctf(eng.fall) : '—'}</b>
          <em>{eng ? `${eng.liqs} forced sales` : 'run step 4'}</em>
        </p>
      </div>
    </div>
  )

  return (
    <Lab
      theme={theme}
      kicker={`${w.n} · ${w.discipline}`}
      name={w.name}
      claim={w.claim}
      steps={STEPS}
      step={step}
      onStep={setStep}
      ready={ready}
      readout={readout}
      controls={controls}
      why={w.why}
      scene={<Scene s={sRef} pal={pal} theme={theme} />}
      overlay={overlay}
      onClose={onClose}
      onCommission={onCommission}
    />
  )
}
