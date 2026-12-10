'use client'
import dynamic from 'next/dynamic'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Lab, Slider, Stat, Toggle, type Step } from '../lab/Lab'
import { PALETTES } from '../lab/theme'
import type { LabProps } from '../registry'
import { work } from '@/content/work'
import { buyers, decoyPrice, evaluate, optimize, SEGMENTS, type Pricing } from './engine'
import { CrowdState } from './state'
import './crowd.css'

const Scene = dynamic(() => import('./CrowdScene'), { ssr: false })

const STEPS: Step[] = [
  {
    title: 'Two thousand buyers walk in',
    body: 'Solo makers, teams and enterprises, each with their own budget and their own idea of what each plan is worth. Every figure is one of them choosing a plan, or walking out of the door on the left. This is a common pricing page: $9, $29, $99.',
  },
  {
    title: 'Show a $499 plan first',
    body: 'Nobody buys the Enterprise plan. It is there so the plans next to it feel cheaper. Anchoring is one of the most replicated effects in behavioural economics; watch the crowd move toward the middle.',
  },
  {
    title: 'Add a plan nobody should buy',
    body: 'Pro Lite costs nearly as much as Pro and gives much less. Almost no one picks it, and that is the job: next to it, Pro looks like a bargain. A decoy, also called asymmetric dominance.',
  },
  {
    title: 'Let the optimizer climb',
    body: 'Every point of this mountain is the revenue per visitor for one pair of Pro and Team prices, computed from the whole crowd. The optimizer climbs it step by step, keeping a sane plan ladder, and the line is the route it took.',
  },
  {
    title: 'Your pricing page',
    body: 'Move the prices yourself and watch who stays, who upgrades and who leaves. Everything on the right is computed from all 2,000 buyers every time you touch a slider.',
  },
]

const BASE: Pricing = { starter: 9, pro: 29, team: 99, decoy: false, anchor: false }

export default function CrowdLab({ theme, onClose, onCommission }: LabProps) {
  const pal = PALETTES[theme]
  const w = work('crowd')
  const bs = useMemo(() => buyers(), [])
  const base = useMemo(() => evaluate(bs, BASE), [bs])
  const sRef = useRef<CrowdState>(null as unknown as CrowdState)
  if (sRef.current === null) sRef.current = new CrowdState(BASE)
  const shareRef = useRef<number[]>(base.share)
  const [step, setStepRaw] = useState(0)
  const [ready, setReady] = useState(false)
  const [p, setP] = useState<Pricing>(BASE)
  const [busy, setBusy] = useState(false)
  const out = useMemo(() => evaluate(bs, p), [bs, p])

  useEffect(() => {
    shareRef.current = out.share
    sRef.current.setPricing(p)
  }, [out, p])

  const setStep = (i: number) => {
    setReady(false)
    setStepRaw(i)
  }

  const climb = (from: Pricing) => {
    const S = sRef.current
    const o = optimize(bs, from)
    S.buildSurface(bs, o.best)
    S.setPath(o.path.map((x) => ({ pro: x.p.pro, team: x.p.team, rpv: x.rpv })))
    S.view = 'mountain'
    return o
  }

  useEffect(() => {
    const S = sRef.current
    const timers: number[] = []
    const later = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms))
    if (step === 0) {
      S.view = 'plaza'
      later(0, () => setP(BASE))
      later(7000, () => setReady(true))
    } else if (step === 1) {
      S.view = 'plaza'
      later(0, () => setP({ ...BASE, anchor: true }))
      later(7000, () => setReady(true))
    } else if (step === 2) {
      S.view = 'plaza'
      later(0, () => setP({ ...BASE, anchor: true, decoy: true }))
      later(7000, () => setReady(true))
    } else if (step === 3) {
      later(30, () => {
        const o = climb({ ...BASE, anchor: true, decoy: true })
        setP(o.best)
      })
      later(6500, () => setReady(true))
    } else if (step === 4) {
      S.view = 'plaza'
      later(0, () => setReady(true))
    }
    return () => timers.forEach((t) => window.clearTimeout(t))
    // climb only reads the buyers, which never change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

  const edit = (q: Partial<Pricing>) => {
    sRef.current.view = 'plaza'
    setP((x) => ({ ...x, ...q }))
    if (step < 4) setStep(4)
  }
  const runOpt = () => {
    setBusy(true)
    window.setTimeout(() => {
      const o = climb(p)
      setP(o.best)
      setBusy(false)
      window.setTimeout(() => {
        sRef.current.view = 'plaza'
      }, 6500)
    }, 30)
  }

  const lift = out.rpv / base.rpv - 1
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`
  const readout = (
    <>
      <Stat
        k="Revenue / visitor"
        v={`$${out.rpv.toFixed(2)}`}
        tone={lift > 0.02 ? 'good' : lift < -0.02 ? 'bad' : undefined}
        sub="per month"
      />
      <Stat
        k="Versus $9 / $29 / $99"
        v={`${lift >= 0 ? '+' : ''}${(lift * 100).toFixed(0)}%`}
        tone={lift > 0.02 ? 'good' : lift < -0.02 ? 'bad' : undefined}
      />
      <Stat k="Buy something" v={pct(out.conversion)} />
      <Stat k="Average plan" v={`$${out.arpu.toFixed(0)}`} sub="of those who buy" />
      <Stat k="Choose Pro" v={pct(out.share[2])} tone="accent" />
      <Stat k="Walk out" v={pct(out.share[0])} />
    </>
  )

  const controls = (
    <>
      <Slider
        label="Starter"
        value={p.starter}
        min={3}
        max={49}
        fmt={(v) => `$${v}`}
        onChange={(v) => edit({ starter: v })}
      />
      <Slider label="Pro" value={p.pro} min={5} max={120} fmt={(v) => `$${v}`} onChange={(v) => edit({ pro: v })} />
      <Slider label="Team" value={p.team} min={10} max={300} fmt={(v) => `$${v}`} onChange={(v) => edit({ team: v })} />
      <Toggle
        label="Anchor"
        hint="Show a $499 Enterprise plan first"
        on={p.anchor}
        onChange={(v) => edit({ anchor: v })}
      />
      <Toggle
        label="Decoy"
        hint={`Pro Lite at $${decoyPrice(p)}, less in it`}
        on={p.decoy}
        onChange={(v) => edit({ decoy: v })}
      />
      <div className="lab-row">
        <button className="lab-btn lab-btn--ink" onClick={runOpt} disabled={busy}>
          {busy ? 'Climbing…' : 'Find the best prices'}
        </button>
        <button className="lab-btn" onClick={() => edit(BASE)}>
          Reset
        </button>
      </div>
      <p className="lab-note">
        Buyers are simulated, not surveyed: the effects are documented in the research, the sizes here are assumptions
        you would replace with your own test data.
      </p>
    </>
  )

  const labels = ['Walk out', 'Starter', 'Pro', 'Team', 'Pro Lite']
  const prices = [0, p.starter, p.pro, p.team, decoyPrice(p)]
  const overlay = (
    <div className="lab-strip cr-strip">
      <ul className="cr-bars">
        {labels.map((l, k) =>
          k === 4 && !p.decoy ? null : (
            <li key={l} className={k === 0 ? 'is-out' : k === 2 ? 'is-pro' : ''}>
              <span>
                {l}
                {k > 0 && <em>${prices[k]}</em>}
              </span>
              <i style={{ '--p': out.share[k] } as CSSProperties} />
              <b>{pct(out.share[k])}</b>
            </li>
          ),
        )}
      </ul>
      <div className="cr-segs">
        {SEGMENTS.map((s, i) => (
          <p key={s.id}>
            <i data-seg={i} />
            {s.name}
            <b>${out.bySeg[i].toFixed(2)}</b>
          </p>
        ))}
        <small>revenue per visitor, by segment</small>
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
      scene={<Scene s={sRef} pal={pal} theme={theme} share={shareRef} />}
      overlay={overlay}
      onClose={onClose}
      onCommission={onCommission}
    />
  )
}
