'use client'
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { Lab, Slider, Stat, Toggle, type Step } from '../lab/Lab'
import { PALETTES } from '../lab/theme'
import type { LabProps } from '../registry'
import { work } from '@/content/work'
import { CHARS, separation, show } from './vocab'
import { GenState } from './state'
import './genesis.css'

const Scene = dynamic(() => import('./GenesisScene'), { ssr: false })

const STEPS: Step[] = [
  {
    title: 'Born knowing nothing',
    body: 'Sixty thousand numbers, all random. It has never seen a word. Ask it to write and you get noise, and every letter floats in its memory at random.',
  },
  {
    title: 'Watch it learn',
    body: 'It reads my notes, guesses each next letter, measures how wrong it was and nudges every number to be a little less wrong. Many times a second, on your device. Watch the noise turn into words.',
  },
  {
    title: 'Letters find their places',
    body: 'Nobody told it what a vowel is. Letters it uses in the same places drift together: vowels with vowels, punctuation with punctuation. The grouping score on the right measures it.',
  },
  {
    title: 'Where it looks',
    body: 'To write the next letter it looks back at the ones before. Each arc is how much attention the newest letter pays to an earlier one. The letters above grow with how likely it thinks each comes next.',
  },
  {
    title: 'Talk to it',
    body: 'Type the start of a sentence. It finishes it in my voice, one letter at a time, and the line traces every choice through its memory.',
  },
]

const PROBE = 'a queue is a promise with a d'
const PROMPTS = ['the expert is', 'a queue is', 'price', 'i build']
const MARKS = [0, 120, 300, 600, 1200, 2400]

interface Snap {
  step: number
  loss: number
  hist: number[]
  sample: string
  sampleStep: number
  rate: number
  seen: number
  training: boolean
}
interface Probe {
  ctx: string
  probs: number[]
  rows: number[][][]
}

const compact = (n: number) =>
  n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3).toLocaleString()}k` : `${n}`

export default function GenesisLab({ theme, onClose, onCommission }: LabProps) {
  const pal = PALETTES[theme]
  const w = work('genesis')
  const gRef = useRef<GenState>(null as unknown as GenState)
  if (gRef.current === null) gRef.current = new GenState()
  const [step, setStepRaw] = useState(0)
  const [ready, setReady] = useState(false)
  const [meta, setMeta] = useState({ params: 0 })
  const [snap, setSnap] = useState<Snap | null>(null)
  const [sep, setSep] = useState({ now: 0, birth: 0 })
  const [marks, setMarks] = useState<{ step: number; text: string }[]>([])
  const [probe, setProbe] = useState<Probe | null>(null)
  const [head, setHead] = useState(-1)
  const [temp, setTemp] = useState(0.7)
  const [prompt, setPrompt] = useState('the expert is')
  const [out, setOut] = useState({ prompt: '', text: '', running: false })
  const worker = useRef<Worker | null>(null)
  const genId = useRef(0)
  const probeId = useRef(0)
  const stepRef = useRef(0)
  const birthSep = useRef(0)
  const lastMark = useRef(-1)
  const lastSample = useRef(-1)
  const headRef = useRef(-1)
  const tempRef = useRef(0.7)
  const stepNow = useRef(0)

  const setStep = useCallback((i: number) => {
    setReady(false)
    stepRef.current = i
    setStepRaw(i)
  }, [])

  const applyProbe = useCallback((p: Probe, h: number) => {
    const G = gRef.current
    const L = p.rows.length - 1
    const rows = h < 0 ? p.rows[L] : [p.rows[L][h]]
    const n = rows[0]?.length ?? 0
    const avg = Array.from({ length: n }, (_, j) => rows.reduce((s, r) => s + r[j], 0) / rows.length)
    G.setAttention(p.ctx, avg)
    G.probs = Float32Array.from(p.probs)
  }, [])

  useEffect(() => {
    const wk = new Worker(new URL('./train.worker.ts', import.meta.url), { type: 'module' })
    worker.current = wk
    const G = gRef.current
    wk.onmessage = (e) => {
      const m = e.data
      if (m.type === 'meta') setMeta({ params: m.params })
      else if (m.type === 'snap') {
        G.setPositions(m.pos)
        const s = separation(m.pos)
        if (m.step === 0) birthSep.current = s
        setSep({ now: s, birth: birthSep.current })
        setSnap(m)
        stepNow.current = m.step
        // keep one sample per milestone, so the strip reads as a growth record
        if (m.sampleStep !== lastSample.current) {
          lastSample.current = m.sampleStep
          let due = -1
          MARKS.forEach((k, i) => {
            if (m.sampleStep >= k) due = i
          })
          if (due > lastMark.current) {
            lastMark.current = due
            setMarks((xs) => [...xs, { step: m.sampleStep, text: m.sample }].slice(-4))
          }
        }
      } else if (m.type === 'probe' && m.id === probeId.current) {
        setProbe(m)
        applyProbe(m, headRef.current)
      } else if (m.type === 'gen' && m.id === genId.current) {
        G.probs = Float32Array.from(m.probs)
        G.write(m.pick, performance.now() / 1000)
        setOut((o) => ({ ...o, text: o.text + m.ch }))
      } else if (m.type === 'gen-done' && m.id === genId.current) {
        setOut((o) => ({ ...o, running: false }))
      }
    }
    wk.postMessage({ type: 'init', seed: 1 + Math.floor(Math.random() * 1e6) })
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) G.spin = false
    return () => wk.terminate()
  }, [applyProbe])

  const train = useCallback((on: boolean) => worker.current?.postMessage({ type: 'train', on }), [])
  const askProbe = useCallback((text: string) => {
    const id = ++probeId.current
    worker.current?.postMessage({ type: 'probe', id, text })
  }, [])
  const generate = useCallback((p: string) => {
    const G = gRef.current
    const id = ++genId.current
    const clean = [...p.toLowerCase()].filter((c) => CHARS.includes(c)).join('')
    const start = clean.endsWith(' ') || !clean ? clean : clean + ' '
    G.trail = []
    setOut({ prompt: start, text: '', running: true })
    worker.current?.postMessage({ type: 'generate', id, prompt: start, n: 90, temp: tempRef.current })
  }, [])
  const stopGen = useCallback(() => {
    genId.current++
    worker.current?.postMessage({ type: 'stop-gen' })
  }, [])
  const forget = useCallback(() => {
    genId.current++
    lastMark.current = -1
    lastSample.current = -1
    setMarks([])
    setOut({ prompt: '', text: '', running: false })
    gRef.current.trail = []
    worker.current?.postMessage({ type: 'reset', seed: 1 + Math.floor(Math.random() * 1e6) })
    if (stepRef.current >= 1) train(true)
  }, [train])

  // each step does one thing
  useEffect(() => {
    const G = gRef.current
    const timers: number[] = []
    const later = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms))
    G.probs = null
    if (step === 0) {
      G.mode = 'cloud'
      later(4200, () => setReady(true))
    } else if (step === 1) {
      G.mode = 'cloud'
      train(true)
      const t0 = performance.now()
      const iv = window.setInterval(() => {
        // ready once the words are clearly words, or after 45 s whatever happens
        if (stepRef.current !== 1) return
        if (stepNow.current >= 650 || performance.now() - t0 > 45000) {
          window.clearInterval(iv)
          setReady(true)
        }
      }, 400)
      timers.push(iv)
    } else if (step === 2) {
      G.mode = 'groups'
      train(true)
      later(7000, () => setReady(true))
    } else if (step === 3) {
      G.mode = 'attend'
      askProbe(PROBE)
      const iv = window.setInterval(() => askProbe(PROBE), 900)
      timers.push(iv)
      later(8000, () => setReady(true))
    } else if (step === 4) {
      G.mode = 'talk'
      later(80, () => {
        generate('the expert is')
        setReady(true)
      })
    }
    return () => {
      timers.forEach((t) => {
        window.clearTimeout(t)
        window.clearInterval(t)
      })
      if (step === 4) stopGen()
    }
  }, [step, train, askProbe, generate, stopGen])

  const pickHead = (h: number) => {
    setHead(h)
    headRef.current = h
    if (probe) applyProbe(probe, h)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (stepRef.current !== 4) setStep(4)
    window.setTimeout(() => generate(prompt), stepRef.current !== 4 ? 50 : 0)
  }

  const training = snap?.training ?? false
  const ratio = sep.birth ? sep.now / sep.birth : 1
  const top = probe
    ? probe.probs
        .map((p, i) => ({ p, c: CHARS[i] }))
        .sort((a, b) => b.p - a.p)
        .slice(0, 5)
    : []

  const readout = (
    <>
      <Stat k="Parameters" v={meta.params ? meta.params.toLocaleString() : '—'} sub="trained from zero" />
      <Stat k="Training step" v={(snap?.step ?? 0).toLocaleString()} tone={training ? 'accent' : undefined} />
      <Stat
        k="Loss"
        v={snap && snap.step > 0 ? snap.loss.toFixed(2) : '—'}
        sub="surprise per letter"
        tone={snap && snap.step > 0 && snap.loss < 1.2 ? 'good' : undefined}
      />
      <Stat k="Speed" v={training ? `${Math.round(snap?.rate ?? 0)}/s` : 'paused'} sub="steps, on your device" />
      <Stat k="Letters read" v={compact(snap?.seen ?? 0)} />
      <Stat
        k="Grouping"
        v={sep.now ? sep.now.toFixed(2) : '—'}
        sub={snap && snap.step > 0 ? `×${ratio.toFixed(1)} since birth` : 'random at birth'}
        tone={ratio > 2 ? 'good' : undefined}
      />
    </>
  )

  const controls = (
    <>
      <Toggle
        label="Training"
        hint={training ? 'Learning from my notes' : 'Paused'}
        on={training}
        onChange={(v) => train(v)}
      />
      <Slider
        label="Boldness"
        value={temp}
        min={0.2}
        max={1.4}
        step={0.05}
        fmt={(v) => v.toFixed(2)}
        onChange={(v) => {
          setTemp(v)
          tempRef.current = v
        }}
      />
      <div className="lab-row">
        {PROMPTS.map((p) => (
          <button
            key={p}
            className="lab-btn"
            onClick={() => {
              setPrompt(p)
              if (stepRef.current !== 4) setStep(4)
              else generate(p)
            }}
          >
            {p}…
          </button>
        ))}
      </div>
      <div className="gen-heads" role="group" aria-label="Attention head">
        <span>Attention</span>
        {[-1, 0, 1, 2, 3].map((h) => (
          <button key={h} className={head === h ? 'is-on' : ''} onClick={() => pickHead(h)}>
            {h < 0 ? 'all' : `head ${h + 1}`}
          </button>
        ))}
      </div>
      <button className="lab-btn lab-btn--bad" onClick={forget}>
        Forget everything
      </button>
      <p className="lab-note">
        Low boldness copies my notes closely. High boldness invents. Forget wipes the 60k numbers back to random; it
        relearns in about a minute.
      </p>
    </>
  )

  const curve = snap?.hist ?? []
  const maxL = Math.max(3.6, ...curve.slice(0, 4))
  const path = curve
    .map(
      (l, i) =>
        `${i ? 'L' : 'M'}${((i / Math.max(1, curve.length - 1)) * 200).toFixed(1)},${(56 - (l / maxL) * 52).toFixed(1)}`,
    )
    .join(' ')

  const overlay = (
    <div className="lab-strip gen-strip" aria-live="polite">
      {step <= 2 && (
        <div className="gen-learn">
          <div className="gen-curve">
            <svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true">
              <path d={path} />
            </svg>
            <span>
              loss <b>{snap && snap.step > 0 ? snap.loss.toFixed(2) : '—'}</b>
            </span>
          </div>
          <ol className="gen-marks">
            {marks.map((m) => (
              <li key={m.step}>
                <i>step {m.step.toLocaleString()}</i>
                <span>the {m.text.replace(/\n/g, ' ↵ ')}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
      {step === 3 && probe && (
        <div className="gen-probe">
          <p className="gen-ctx">
            {[...probe.ctx].map((c, i) => (
              <span key={i} className={i === probe.ctx.length - 1 ? 'is-last' : ''}>
                {c === ' ' ? ' ' : c}
              </span>
            ))}
            <span className="is-next">?</span>
          </p>
          <ul className="gen-bars">
            {top.map((t) => (
              <li key={t.c}>
                <b>{show(t.c)}</b>
                <i style={{ '--p': t.p } as CSSProperties} />
                <span>{Math.round(t.p * 100)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {step === 4 && (
        <div className="gen-talk">
          <form onSubmit={submit}>
            <input
              value={prompt}
              maxLength={40}
              onChange={(e) => setPrompt(e.target.value)}
              aria-label="Start a sentence"
              placeholder="start a sentence…"
              spellCheck={false}
            />
            <button className="lab-btn lab-btn--ink" type="submit">
              Write
            </button>
          </form>
          <p className="gen-out">
            <b>{out.prompt}</b>
            {out.text.replace(/\n/g, ' / ')}
            {out.running && <i className="gen-caret" aria-hidden="true" />}
          </p>
        </div>
      )}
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
      scene={<Scene g={gRef} pal={pal} theme={theme} />}
      overlay={overlay}
      onClose={onClose}
      onCommission={onCommission}
    />
  )
}
