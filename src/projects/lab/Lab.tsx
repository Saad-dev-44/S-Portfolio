'use client'
/**
 * The frame every project opens in. One promise, a story you can play or step
 * through, live numbers, controls to break it yourself, and one line on why a
 * business would pay for it. The scene underneath belongs to the project.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { LabTheme } from './theme'
import { labs } from '../registry'
import './lab.css'

export interface Step {
  title: string
  body: string
}

interface Props {
  theme: LabTheme
  kicker: string
  name: string
  claim: string
  steps: Step[]
  step: number
  onStep: (i: number) => void
  /** The current step has finished what it shows; autoplay may move on. */
  ready: boolean
  readout: ReactNode
  controls: ReactNode
  why: string
  scene: ReactNode
  overlay?: ReactNode
  onClose: () => void
  onCommission: () => void
  /** "Run it on your numbers": the same engine on the reader's own company. */
  yours?: { label: string; title: string; body: ReactNode }
}

export function Lab(p: Props) {
  const [auto, setAuto] = useState(() => !labs.get().mine)
  const [tab, setTab] = useState<'story' | 'try'>('story')
  const [mine, setMine] = useState(() => !!p.yours && labs.get().mine)
  const title = useRef<HTMLHeadingElement>(null)
  const { step, ready, onStep, steps, onClose } = p

  useEffect(() => {
    if (labs.get().mine) labs.set({ mine: false })
    title.current?.focus({ preventScroll: true })
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  // autoplay: once a step has done its thing, give the reader time, then move on
  useEffect(() => {
    if (!auto || !ready || step >= steps.length - 1) return
    const words = steps[step].body.split(/\s+/).length
    const t = window.setTimeout(() => onStep(step + 1), 2200 + words * 190)
    return () => window.clearTimeout(t)
  }, [auto, ready, step, steps, onStep])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'Escape') {
        if (mine) setMine(false)
        else onClose()
      }
      if (e.key === 'ArrowRight' && step < steps.length - 1) {
        setAuto(false)
        onStep(step + 1)
      }
      if (e.key === 'ArrowLeft' && step > 0) {
        setAuto(false)
        onStep(step - 1)
      }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [step, steps.length, onStep, onClose, mine])

  const pick = (i: number) => {
    setAuto(false)
    onStep(i)
  }

  return (
    <div className={`lab lab--${p.theme}`} role="dialog" aria-modal="true" aria-labelledby="lab-title">
      <div className="lab__scene">{p.scene}</div>
      {p.overlay}
      <header className="lab__top">
        <div className="lab__id">
          <span className="lab__kicker">{p.kicker}</span>
          <h2 id="lab-title" ref={title} tabIndex={-1}>
            {p.name}
          </h2>
          <p className="lab__claim">{p.claim}</p>
        </div>
        {p.yours && (
          <button
            className={`lab__mine ${mine ? 'is-on' : ''}`}
            onClick={() => {
              setAuto(false)
              setMine(!mine)
            }}
            aria-expanded={mine}
          >
            <i aria-hidden="true" />
            {p.yours.label}
          </button>
        )}
        <button className="lab__close" onClick={onClose} aria-label="Close the lab">
          <span aria-hidden="true">×</span>
          <small>Esc</small>
        </button>
      </header>

      <nav className="lab__tabs" aria-label="Lab panels">
        <button className={tab === 'story' ? 'is-on' : ''} onClick={() => setTab('story')}>
          The story
        </button>
        <button className={tab === 'try' ? 'is-on' : ''} onClick={() => setTab('try')}>
          Try it
        </button>
      </nav>

      <section className={`lab__story ${tab === 'story' ? 'is-tab' : ''}`} aria-label="The story">
        <div className="lab__story-head">
          <span>
            Step {step + 1} / {steps.length}
          </span>
          <button
            className={`lab__play ${auto ? 'is-on' : ''}`}
            onClick={() => {
              if (!auto && step >= steps.length - 1) onStep(0)
              setAuto(!auto)
            }}
          >
            {auto ? 'Pause story' : step >= steps.length - 1 ? 'Replay story' : 'Play story'}
          </button>
        </div>
        <ol className="lab__steps">
          {steps.map((s, i) => (
            <li key={s.title} className={i === step ? 'is-now' : i < step ? 'is-done' : ''}>
              <button onClick={() => pick(i)} aria-current={i === step ? 'step' : undefined}>
                <b>{String(i + 1).padStart(2, '0')}</b>
                <span>{s.title}</span>
              </button>
              {i === step && (
                <p>
                  {s.body}
                  {auto && !ready && <i className="lab__wait" aria-hidden="true" />}
                </p>
              )}
            </li>
          ))}
        </ol>
        <div className="lab__nav">
          <button onClick={() => pick(Math.max(0, step - 1))} disabled={step === 0}>
            ← Back
          </button>
          <button onClick={() => pick(Math.min(steps.length - 1, step + 1))} disabled={step === steps.length - 1}>
            Next →
          </button>
        </div>
      </section>

      <section className={`lab__side ${tab === 'try' ? 'is-tab' : ''}`} aria-label="Live numbers and controls">
        <div className="lab__readout">{p.readout}</div>
        <div className="lab__controls">
          <h3>Break it yourself</h3>
          {p.controls}
        </div>
      </section>

      {p.yours && mine && (
        <aside className="lab-yours" aria-label={p.yours.title}>
          <div className="lab-yours__head">
            <span className="lab__kicker">Your numbers</span>
            <h3>{p.yours.title}</h3>
            <button className="lab-yours__x" onClick={() => setMine(false)} aria-label="Back to the demo">
              ←
            </button>
          </div>
          {p.yours.body}
        </aside>
      )}

      <footer className="lab__why">
        <p>
          <b>Why a business pays for this</b>
          {p.why}
        </p>
        <button className="lab__cta" onClick={p.onCommission}>
          Build this for me →
        </button>
      </footer>
    </div>
  )
}

/** A big live number with a label. */
export function Stat({
  k,
  v,
  tone,
  sub,
}: {
  k: string
  v: ReactNode
  tone?: 'good' | 'bad' | 'warn' | 'accent'
  sub?: ReactNode
}) {
  return (
    <div className={`lab-stat ${tone ? `is-${tone}` : ''}`}>
      <span>{k}</span>
      <b>{v}</b>
      {sub && <small>{sub}</small>}
    </div>
  )
}

export function Slider(p: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  fmt?: (v: number) => string
  onChange: (v: number) => void
}) {
  return (
    <label className="lab-slider">
      <span>
        {p.label}
        <b>{p.fmt ? p.fmt(p.value) : p.value}</b>
      </span>
      <input
        type="range"
        min={p.min}
        max={p.max}
        step={p.step ?? 1}
        value={p.value}
        onChange={(e) => p.onChange(+e.target.value)}
      />
    </label>
  )
}

export function Toggle(p: { label: string; on: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <button
      className={`lab-toggle ${p.on ? 'is-on' : ''}`}
      role="switch"
      aria-checked={p.on}
      onClick={() => p.onChange(!p.on)}
    >
      <i aria-hidden="true" />
      <span>
        {p.label}
        {p.hint && <small>{p.hint}</small>}
      </span>
    </button>
  )
}
