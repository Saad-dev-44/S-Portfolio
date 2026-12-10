'use client'
/**
 * THE PSYCHOPATH — a room with rules. The page watches the visitor the way I
 * watch a system: by what it does, not what it says. Eight rules, each enforced
 * live and counted back to them. A prediction sealed with SHA-256 before they
 * choose. Five case files, dissected in red on a live model of each system.
 * Offers with their persuasion levers labelled while they pull. Contact is a
 * confession, signed by hand. Nothing leaves the device.
 */
import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { WORK } from '@/content/work'
import { contact, contactInfo, nextOpening, offers, offersNote, profile } from '@/content/profile'
import { openLab } from '@/projects/registry'
import { useStore } from '@/lib/store'
import {
  CHANNELS,
  prefersReduced,
  startApplication,
  useApply,
  useCommission,
  useCopy,
  useGraphScroll,
  useSiteTwin,
  useTelegram,
  useWide,
} from '../shared'
import { briefLinks } from '@/shell/brief'
import { Traits } from './traits'
import { markRule, room, RULES, useRoom } from './room'
import './psycho.css'

const TwinScene = dynamic(() => import('@/twin/TwinScene'), { ssr: false })

/* ── the sealed prediction ────────────────────────────────────────────────── */
const CARDS = ['circle', 'cross', 'waves', 'square', 'star'] as const
type Card = (typeof CARDS)[number]
/** Where people tend to land in a row of five, as a small head start in ms. */
const PRIOR = [0, 60, 160, 90, 20]

function Glyph({ c }: { c: Card }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 5, strokeLinecap: 'round' as const }
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      {c === 'circle' && <circle cx="50" cy="50" r="28" {...p} />}
      {c === 'cross' && <path d="M50 20v60M20 50h60" {...p} />}
      {c === 'waves' && <path d="M18 36q8-10 16 0t16 0 16 0 16 0M18 52q8-10 16 0t16 0 16 0 16 0M18 68q8-10 16 0t16 0 16 0 16 0" {...p} />}
      {c === 'square' && <rect x="24" y="24" width="52" height="52" {...p} />}
      {c === 'star' && <path d="M50 18l9.4 19.1 21.1 3.1-15.3 14.9 3.6 21L50 66.2 31.2 76.1l3.6-21L19.5 40.2l21.1-3.1z" {...p} strokeLinejoin="round" />}
    </svg>
  )
}

interface Seal {
  card: Card
  salt: string
  hash: string
  t: number
}
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('')
async function seal(card: Card): Promise<Seal> {
  const salt = hex(crypto.getRandomValues(new Uint8Array(4)).buffer)
  const hash = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${card}:${salt}`)))
  return { card, salt, hash, t: performance.now() }
}

class Predictor {
  dwell = [0, 0, 0, 0, 0]
  over = -1
  last = performance.now()
  seals: Seal[] = []
  order: Card[] = [...CARDS]
  busy = false
  guess(): number {
    const t = performance.now()
    const dt = t - this.last
    this.last = t
    for (let i = 0; i < 5; i++) this.dwell[i]! *= 0.985
    if (this.over >= 0) this.dwell[this.over]! += dt
    let best = 0
    for (let i = 1; i < 5; i++) if (this.dwell[i]! + PRIOR[i]! > this.dwell[best]! + PRIOR[best]!) best = i
    return best
  }
  /** The newest seal made at least 300 ms before the click: never a seal made by the click itself. */
  sealedNow() {
    const t = performance.now()
    let s = this.seals[0]
    for (const x of this.seals) if (x.t <= t - 300) s = x
    return s ? { s, ago: (t - s.t) / 1000 } : null
  }
  shuffle() {
    const a = [...CARDS]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j]!, a[i]!]
    }
    this.order = a
    this.dwell = [0, 0, 0, 0, 0]
    this.seals = []
  }
}

interface Snap {
  id: string
  time: number
  speed: number
  pauses: number
  read: number
  verdict: string
  fine: boolean
}
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** Typed, one letter at a time, like someone is writing it as you watch. */
function Typed({ text }: { text: string }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (prefersReduced()) {
      const t = window.setTimeout(() => setN(text.length), 0)
      return () => window.clearTimeout(t)
    }
    let i = 0
    const iv = window.setInterval(() => {
      i++
      setN(i)
      if (i >= text.length) window.clearInterval(iv)
    }, 28)
    return () => window.clearInterval(iv)
  }, [text])
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{text.slice(0, n)}</span>
    </>
  )
}

/** The heartbeat of the subject: rate rises with how fast they move. */
function Pulse({ t }: { t: React.RefObject<Traits> }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const bpm = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const c = cv.current
    if (!c) return
    const g = c.getContext('2d')!
    const W = (c.width = 220)
    const H = (c.height = 44)
    const ys = new Array(W).fill(H / 2)
    let phase = 0
    let raf = 0
    let last = performance.now()
    let shown = 62
    const beat = (p: number) => {
      // a crude QRS complex
      if (p < 0.04) return -p * 60
      if (p < 0.07) return 18 - (p - 0.04) * 900
      if (p < 0.1) return -9 + (p - 0.07) * 300
      if (p > 0.3 && p < 0.42) return -Math.sin(((p - 0.3) / 0.12) * Math.PI) * 5
      return 0
    }
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const T = t.current
      const target = 62 + Math.min(90, (T?.speed ?? 0) / 40 + (T?.scrollSpeed ?? 0) / 120)
      shown += (target - shown) * Math.min(1, dt * 1.5)
      phase = (phase + dt * (shown / 60)) % 1
      ys.shift()
      ys.push(H / 2 - beat(phase))
      g.clearRect(0, 0, W, H)
      g.strokeStyle = '#ff1f1f'
      g.lineWidth = 1.5
      g.shadowColor = '#ff1f1f'
      g.shadowBlur = 6
      g.beginPath()
      ys.forEach((y, x) => (x ? g.lineTo(x, y) : g.moveTo(x, y)))
      g.stroke()
      if (bpm.current) bpm.current.textContent = String(Math.round(shown))
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [t])
  return (
    <div className="ps-pulse">
      <canvas ref={cv} aria-hidden="true" />
      <span>
        <b ref={bpm}>62</b> bpm
      </span>
    </div>
  )
}

/** Sign here. */
function Signature({ onChange }: { onChange: (data: string) => void }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const [signed, setSigned] = useState(false)
  useEffect(() => {
    const c = cv.current
    if (!c) return
    const r = c.getBoundingClientRect()
    const d = Math.min(2, devicePixelRatio || 1)
    c.width = r.width * d
    c.height = r.height * d
    const g = c.getContext('2d')!
    g.scale(d, d)
    g.strokeStyle = '#ff1f1f'
    g.lineWidth = 2.2
    g.lineCap = 'round'
    g.lineJoin = 'round'
    let down = false
    const pos = (e: PointerEvent) => {
      const b = c.getBoundingClientRect()
      return [e.clientX - b.left, e.clientY - b.top] as const
    }
    const start = (e: PointerEvent) => {
      down = true
      c.setPointerCapture(e.pointerId)
      const [x, y] = pos(e)
      g.beginPath()
      g.moveTo(x, y)
    }
    const move = (e: PointerEvent) => {
      if (!down) return
      const [x, y] = pos(e)
      g.lineTo(x, y)
      g.stroke()
    }
    const end = () => {
      if (!down) return
      down = false
      setSigned(true)
      onChange(c.toDataURL('image/png'))
    }
    c.addEventListener('pointerdown', start)
    c.addEventListener('pointermove', move)
    c.addEventListener('pointerup', end)
    c.addEventListener('pointercancel', end)
    return () => {
      c.removeEventListener('pointerdown', start)
      c.removeEventListener('pointermove', move)
      c.removeEventListener('pointerup', end)
      c.removeEventListener('pointercancel', end)
    }
  }, [onChange])
  const clear = () => {
    const c = cv.current
    if (!c) return
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height)
    setSigned(false)
    onChange('')
  }
  return (
    <div className={`ps-sign ${signed ? 'is-signed' : ''}`}>
      <canvas ref={cv} aria-label="Signature pad: draw your signature" role="img" />
      <span className="ps-sign__x" aria-hidden="true">
        ✕ sign here
      </span>
      {signed && (
        <button type="button" onClick={clear}>
          Clear
        </button>
      )}
    </div>
  )
}

export default function PsychoSite() {
  const t = useRef<Traits>(null as unknown as Traits)
  if (t.current === null) t.current = new Traits()
  const pr = useRef<Predictor>(null as unknown as Predictor)
  if (pr.current === null) pr.current = new Predictor()
  const root = useRef<HTMLElement>(null)
  const contactRef = useRef<HTMLElement>(null)
  const ghost = useRef<HTMLDivElement>(null)
  const reticle = useRef<HTMLDivElement>(null)
  const twin = useSiteTwin()
  const wide = useWide()
  useGraphScroll(root, twin)
  useCommission(contactRef)
  const [reduced] = useState(prefersReduced)
  const { whisper, exit, closeExit, flash } = useRoom(t, reduced)
  const counts = useStore(room, (s) => s.counts)
  const roomStats = useStore(room, (s) => s)
  const { b, set, links } = useApply('the room')
  const { copied, copy } = useCopy()
  const tg = useTelegram()
  const [sig, setSig] = useState('')

  const [snap, setSnap] = useState<Snap>({ id: '----', time: 0, speed: 0, pauses: 0, read: 0, verdict: 'Still reading you.', fine: true })
  const [order, setOrder] = useState<Card[]>([...CARDS])
  const [hash, setHash] = useState('')
  const [reseals, setReseals] = useState(0)
  const [result, setResult] = useState<null | { pick: Card; s: Seal; ago: number }>(null)
  const [tally, setTally] = useState({ hit: 0, n: 0 })

  useEffect(() => {
    const T = twin.current
    T.place(wide ? 0.22 : 0, wide ? 0.02 : 0.05, wide ? 0.98 : 0.8)
    T.setAmbient(1.1)
  }, [wide, twin])

  // Watch: pointer, scroll, clicks. The reticle sits on the hand; the ghost runs ahead of it.
  useEffect(() => {
    const T = t.current
    const id = String(1000 + Math.floor(Math.random() * 9000))
    const fine = matchMedia('(pointer: fine)').matches
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') T.move(e.clientX, e.clientY)
    }
    const onScroll = () => T.scroll(scrollY, document.documentElement.scrollHeight - innerHeight)
    const onClick = () => T.clicks++
    addEventListener('pointermove', onMove, { passive: true })
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('click', onClick)
    let raf = 0
    const loop = () => {
      T.tick()
      const g = ghost.current
      const r = reticle.current
      if (r && T.moved && fine) r.style.transform = `translate3d(${T.x}px, ${T.y}px, 0)`
      if (g && T.moved && fine && !reduced) {
        const a = T.ahead(260)
        g.style.transform = `translate3d(${a.x}px, ${a.y}px, 0)`
        g.style.opacity = T.speed > 160 ? '1' : '0'
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const iv = window.setInterval(() => {
      setSnap({
        id,
        time: (performance.now() - T.started) / 1000,
        speed: T.speed,
        pauses: T.pauses,
        read: T.maxScroll,
        verdict: T.verdict(),
        fine,
      })
    }, 300)
    return () => {
      removeEventListener('pointermove', onMove)
      removeEventListener('scroll', onScroll)
      removeEventListener('click', onClick)
      cancelAnimationFrame(raf)
      window.clearInterval(iv)
    }
  }, [reduced])

  // Where they linger: the offers, and the case they stop on longest
  useEffect(() => {
    const el = root.current
    if (!el) return
    const dwell = new Map<string, number>()
    let on: string | null = null
    let since = 0
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es) {
          const k = (e.target as HTMLElement).dataset.dwell!
          if (e.isIntersecting && e.intersectionRatio > 0.5) {
            on = k
            since = performance.now()
          } else if (on === k) {
            dwell.set(k, (dwell.get(k) ?? 0) + performance.now() - since)
            on = null
          }
        }
      },
      { threshold: [0, 0.5] },
    )
    el.querySelectorAll('[data-dwell]').forEach((n) => io.observe(n))
    const iv = window.setInterval(() => {
      if (on) {
        dwell.set(on, (dwell.get(on) ?? 0) + performance.now() - since)
        since = performance.now()
      }
      let best = ''
      let bestMs = 4000
      dwell.forEach((ms, k) => {
        if (k !== 'offers' && ms > bestMs) {
          best = k
          bestMs = ms
        }
      })
      room.set({ offersMs: dwell.get('offers') ?? 0, caseStop: best })
    }, 1000)
    return () => {
      io.disconnect()
      window.clearInterval(iv)
    }
  }, [])

  // The sealed prediction: re-sealed whenever the guess changes
  useEffect(() => {
    const P = pr.current
    if (!crypto?.subtle) return
    const iv = window.setInterval(() => {
      if (P.busy) return
      const g = P.order[P.guess()]!
      const last = P.seals[P.seals.length - 1]
      if (last && last.card === g) return
      P.busy = true
      void seal(g).then((s) => {
        P.seals.push(s)
        P.busy = false
        setHash(s.hash)
        setReseals(P.seals.length)
      })
    }, 200)
    return () => window.clearInterval(iv)
  }, [order])

  const pick = (i: number) => {
    const P = pr.current
    if (result) return
    const r = P.sealedNow()
    if (!r) return
    const c = P.order[i]!
    setResult({ pick: c, s: r.s, ago: r.ago })
    setTally((x) => ({ hit: x.hit + (r.s.card === c ? 1 : 0), n: x.n + 1 }))
    markRule('seal')
    const T = twin.current
    if (r.s.card === c) T.pulse('api', 'db', 'bad', 6)
  }
  const again = () => {
    pr.current.shuffle()
    setOrder([...pr.current.order])
    setResult(null)
    setHash('')
    setReseals(0)
  }

  const go = (sel: string) =>
    root.current?.querySelector(sel)?.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' })

  const download = () => {
    const c = document.createElement('canvas')
    c.width = 1200
    c.height = 1500
    const g = c.getContext('2d')
    if (!g) return
    g.fillStyle = '#050303'
    g.fillRect(0, 0, 1200, 1500)
    g.fillStyle = '#ff1f1f'
    g.fillRect(0, 0, 1200, 12)
    g.font = '700 30px "Geist Mono Variable", monospace'
    g.fillText(`SUBJECT FILE ${snap.id}`, 80, 110)
    g.fillStyle = '#f3eded'
    g.font = '800 70px "Unbounded Variable", sans-serif'
    wrap(g, snap.verdict.toUpperCase(), 80, 260, 1040, 84)
    const rows: [string, string][] = [
      ['Time observed', mmss(snap.time)],
      ['Peak hand speed', `${Math.round(t.current.peak)} px/s`],
      ['Hesitations', String(snap.pauses)],
      ['Scrolled back up', String(roomStats.scrollBacks)],
      ['Left the room', String(roomStats.away)],
      ['Almost clicked', String(roomStats.almost)],
      ['Predictions', tally.n ? `${tally.hit} of ${tally.n} called before you chose` : 'not taken'],
    ]
    g.font = '400 28px "Geist Mono Variable", monospace'
    rows.forEach(([k, v], i) => {
      const y = 600 + i * 76
      g.fillStyle = 'rgba(255,31,31,0.3)'
      g.fillRect(80, y + 24, 1040, 2)
      g.fillStyle = '#9a8585'
      g.fillText(k.toUpperCase(), 80, y)
      g.fillStyle = '#f3eded'
      g.textAlign = 'right'
      g.fillText(v, 1120, y)
      g.textAlign = 'left'
    })
    const finish = () => {
      g.fillStyle = '#f3eded'
      g.font = '400 24px "Geist Mono Variable", monospace'
      g.fillText(`${profile.name.toUpperCase()} · ${contactInfo.email}`, 80, 1440)
      c.toBlob((bl) => {
        if (!bl) return
        const a = document.createElement('a')
        a.href = URL.createObjectURL(bl)
        a.download = `subject-${snap.id}.png`
        a.click()
        window.setTimeout(() => URL.revokeObjectURL(a.href), 2000)
      })
    }
    if (sig) {
      const im = new Image()
      im.onload = () => {
        g.fillStyle = '#9a8585'
        g.font = '400 22px "Geist Mono Variable", monospace'
        g.fillText('SIGNED', 80, 1200)
        g.drawImage(im, 80, 1210, 520, (520 * im.height) / im.width)
        finish()
      }
      im.src = sig
    } else finish()
  }

  const hit = result && result.s.card === result.pick
  const signed = briefLinks({ ...b, note: `${b.note}${b.note ? '\n\n' : ''}Signed by hand in the room.` }, 'the room')
  const lever = (k: string) => <span className="ps-lever">[ lever: {k} ]</span>

  return (
    <main id="main" className="ps" ref={root}>
      <div className="ps-stage" aria-hidden="true">
        <TwinScene s={twin} skin="blood" />
      </div>
      <div className="ps-crt" aria-hidden="true" />
      {flash > 0 && <div className="ps-flash" key={flash} aria-hidden="true" />}
      <div className="ps-reticle" ref={reticle} aria-hidden="true" />
      <div className="ps-ghost" ref={ghost} aria-hidden="true">
        <span>you, in 0.26 s</span>
      </div>

      <header className="ps-top">
        <span>
          <b className="ps-rec">● REC</b> CAM 02<i className="ps-top__room"> · The room</i>
        </span>
        <span>
          Subject {snap.id} · {mmss(snap.time)}
        </span>
      </header>

      <aside className="ps-file" aria-label="Your file, live">
        <p className="ps-file__k">Subject {snap.id}</p>
        <Pulse t={t} />
        <dl>
          <div>
            <dt>Hand</dt>
            <dd>{snap.fine ? `${Math.round(snap.speed)} px/s` : 'touch'}</dd>
          </div>
          <div>
            <dt>Hesitations</dt>
            <dd>{snap.pauses}</dd>
          </div>
          <div>
            <dt>Scroll-backs</dt>
            <dd>{roomStats.scrollBacks}</dd>
          </div>
          <div>
            <dt>Left the room</dt>
            <dd>{roomStats.away}</dd>
          </div>
          <div>
            <dt>Almost clicked</dt>
            <dd>{roomStats.almost}</dd>
          </div>
          <div>
            <dt>Read</dt>
            <dd>{Math.round(snap.read * 100)}%</dd>
          </div>
        </dl>
        <p className="ps-file__v">{snap.verdict}</p>
      </aside>

      {whisper && (
        <p className="ps-whisper" key={whisper.id} role="status">
          {whisper.rule && <span>Rule {String(RULES.findIndex((r) => r.id === whisper.rule) + 1).padStart(2, '0')}</span>}
          <Typed text={whisper.text} />
        </p>
      )}

      {exit && (
        <div className="ps-exit" role="alertdialog" aria-labelledby="ps-exit-h" onClick={closeExit}>
          <div>
            <p className="ps-k">Rule 01</p>
            <h2 id="ps-exit-h" className="ps-glitch" data-text="NOT YET.">
              NOT YET.
            </h2>
            <p>
              You reached for the door. You leave when I am done with you. Your file so far: <b>{snap.verdict}</b>{' '}
              {mmss(snap.time)} observed, {snap.pauses} hesitations.
            </p>
            <button className="ps-btn ps-btn--red" onClick={closeExit} autoFocus>
              Fine. Show me the rest.
            </button>
          </div>
        </div>
      )}

      {/* Intake */}
      <section className="ps-sec ps-intake" data-graph="company" aria-labelledby="ps-title">
        <div className="ps-col">
          <p className="ps-k">Intake · {profile.name}</p>
          <h1 id="ps-title" className="ps-glitch" data-text="You are not reading this.">
            You are not reading this.
          </h1>
          <p className="ps-h1b">I am reading you.</p>
          <p className="ps-lede">
            I take companies apart the way this room takes you apart: by what they do, not what they say. Every system has a
            leak. I find it, I cut it out, and I build what replaces it. The red model behind this text is a whole company
            on the table. Hover a part. Then read the rules.
          </p>
          <div className="ps-actions">
            <button className="ps-btn ps-btn--red" data-cta onClick={() => go('#ps-rules')}>
              Read the rules
            </button>
            <button className="ps-btn" data-cta onClick={() => startApplication({ offer: 'The X-Ray' }, root.current)}>
              Skip to the confession
            </button>
          </div>
        </div>
      </section>

      {/* Rules */}
      <section className="ps-sec" id="ps-rules" data-graph="company" aria-labelledby="ps-rules-h">
        <div className="ps-col ps-col--wide">
          <p className="ps-k">House rules · enforced on you, live</p>
          <h2 id="ps-rules-h">The rules of this room.</h2>
          <ol className="ps-rules">
            {RULES.map((r, i) => {
              const n = counts[r.id] ?? 0
              return (
                <li key={r.id} className={n ? 'is-hit' : ''}>
                  <span className="ps-rules__n">{String(i + 1).padStart(2, '0')}</span>
                  <div>
                    <b>{r.k}</b>
                    <p>{r.v}</p>
                  </div>
                  <span className="ps-rules__c">{n ? `enforced ×${n}` : 'armed'}</span>
                </li>
              )
            })}
          </ol>
        </div>
      </section>

      {/* Test */}
      <section className="ps-sec" id="ps-test" data-graph="company" aria-labelledby="ps-t1">
        <div className="ps-col ps-col--wide">
          <p className="ps-k">Rule 07 · I decide before you do</p>
          <h2 id="ps-t1">Pick a card. I already wrote down which one.</h2>
          <p className="ps-body">
            My guess is sealed with SHA-256 before you click, and re-sealed every time your hand changes my mind. When you
            choose, I open the newest seal made at least 0.3 s earlier. You can verify I never peeked.
          </p>
          <div className="ps-seal" aria-live="polite">
            <span>Sealed note {reseals > 0 && <small>· re-sealed {reseals}×</small>}</span>
            <code>{hash ? `${hash.slice(0, 40)}…` : 'sealing…'}</code>
          </div>
          <div className="ps-cards" role="group" aria-label="Five cards">
            {order.map((c, i) => (
              <button
                key={c}
                className={`ps-card ${result?.pick === c ? 'is-pick' : ''} ${result && result.s.card === c ? 'is-sealed' : ''}`}
                onPointerEnter={() => (pr.current.over = i)}
                onPointerLeave={() => (pr.current.over = -1)}
                onFocus={() => (pr.current.over = i)}
                onClick={() => pick(i)}
                aria-label={c}
                disabled={!!result}
              >
                <Glyph c={c} />
              </button>
            ))}
          </div>
          {result ? (
            <div className={`ps-result ${hit ? 'is-hit' : 'is-miss'}`}>
              <p className="ps-big">
                {hit ? 'Called it.' : 'You got away. This time.'}{' '}
                <span>
                  I sealed <b>{result.s.card}</b> {result.ago.toFixed(1)} s before you chose <b>{result.pick}</b>.
                </span>
              </p>
              <p className="ps-proofline">
                sha256(&quot;{result.s.card}:{result.s.salt}&quot;) = <code>{result.s.hash}</code>
              </p>
              <p className="ps-small">
                Paste the quoted text into any SHA-256 tool. {snap.fine ? '' : 'On a phone I cannot see your hand, so I guessed from where people usually tap. '}
                Score: {tally.hit} of {tally.n}.
              </p>
              <button className="ps-btn" onClick={again}>
                Again. New order.
              </button>
            </div>
          ) : (
            <p className="ps-small">Hover before you choose, the way you normally would. Your hand gives you away.</p>
          )}
        </div>
      </section>

      {/* Case files */}
      <section className="ps-sec ps-cases-h" data-graph="company" aria-labelledby="ps-cases">
        <div className="ps-col ps-col--wide">
          <p className="ps-k">Case files · five systems, opened up</p>
          <h2 id="ps-cases">The same method, pointed at things that cost money.</h2>
          <p className="ps-body">Each file below is a working system. The red model behind it is its anatomy: hover a part to see what it does. Open the case and it runs.</p>
        </div>
      </section>
      {WORK.map((w) => (
        <section key={w.id} className="ps-sec ps-case" data-graph={w.graph} data-dwell={w.name} aria-labelledby={`ps-${w.id}`}>
          <article className="ps-col ps-dossier">
            <header>
              <span>Case {w.n}</span>
              <span>{w.discipline}</span>
            </header>
            <h2 id={`ps-${w.id}`} className="ps-glitch" data-text={w.name}>
              {w.name}
            </h2>
            <p className="ps-claim">{w.claim}</p>
            <div className="ps-ev">
              <b>The victims</b>
              <p>{w.sector}</p>
            </div>
            <div className="ps-ev">
              <b>Cause of death</b>
              <p>{w.problem}</p>
            </div>
            <div className="ps-ev">
              <b>What I did to it</b>
              <p>{w.see}</p>
            </div>
            <dl className="ps-evidence">
              {w.proof.map((p) => (
                <div key={p.k}>
                  <dd>{p.v}</dd>
                  <dt>{p.k}</dt>
                </div>
              ))}
            </dl>
            <div className="ps-actions">
              <button className="ps-btn ps-btn--red" data-cta onClick={() => openLab(w.id)}>
                Open the case
              </button>
              <button className="ps-btn" data-cta onClick={() => startApplication({ offer: 'The Build', need: w.need }, root.current)}>
                This is my problem
              </button>
            </div>
          </article>
        </section>
      ))}

      {/* Levers */}
      <section className="ps-sec ps-levers" data-graph="company" data-dwell="offers" aria-labelledby="ps-terms">
        <div className="ps-col ps-col--wide">
          <p className="ps-k">Rule 08 · every lever labelled while it pulls</p>
          <h2 id="ps-terms" className="ps-glitch" data-text="I am about to manipulate you.">
            I am about to manipulate you.
          </h2>
          <p className="ps-body">
            Below are three ways to work with me. Each one is built to make you reach out, and I have labelled exactly how.
            Read the labels. It will still work. It works on me too.
          </p>
          <div className="ps-plans">
            {offers.map((o) => (
              <div key={o.id} className={`ps-plan ${o.featured ? 'is-featured' : ''}`}>
                {lever(o.lever.k)}
                <h3>{o.name}</h3>
                <p className="ps-promise">{o.promise}</p>
                <p className="ps-who">{o.who}</p>
                <ul>
                  {o.items.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ul>
                <p className="ps-why">{o.lever.v}</p>
                <button className={`ps-btn ${o.featured ? 'ps-btn--red' : ''}`} data-cta onClick={() => startApplication({ offer: o.name }, root.current)}>
                  {o.cta}
                </button>
                <small>
                  {o.note}
                  {o.id === 'build' ? ` Next start: ${nextOpening()}.` : ''}
                </small>
              </div>
            ))}
          </div>
          <div className="ps-other">
            <p className="ps-k">Other levers on this page</p>
            <ul>
              {offersNote.levers.map((l) => (
                <li key={l.k}>
                  {lever(l.k)} {l.v}
                </li>
              ))}
            </ul>
            <p className="ps-small">
              {offersNote.price} {offersNote.guarantee}
            </p>
          </div>
        </div>
      </section>

      {/* Confession */}
      <section className="ps-sec ps-contact" id="contact" ref={contactRef} data-graph="company" aria-labelledby="ps-contact">
        <div className="ps-col ps-col--wide">
          <p className="ps-k">The confession</p>
          <h2 id="ps-contact">Tell me what is leaking. Then sign it.</h2>
          <p className="ps-body">I read every confession myself and answer the same day. {profile.availability}.</p>
          <form className="ps-form" onSubmit={(e) => e.preventDefault()}>
            <fieldset>
              <legend>I want</legend>
              <div className="ps-chips">
                {offers.map((o) => (
                  <button type="button" key={o.id} aria-pressed={b.offer === o.name} onClick={() => set({ offer: b.offer === o.name ? '' : o.name })}>
                    {o.name}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>The problem</legend>
              <div className="ps-chips">
                {contact.needs.map((n) => (
                  <button type="button" key={n} aria-pressed={b.need === n} onClick={() => set({ need: b.need === n ? '' : n })}>
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Where the body is</legend>
              <div className="ps-chips">
                {contact.stages.map((n) => (
                  <button type="button" key={n} aria-pressed={b.stage === n} onClick={() => set({ stage: b.stage === n ? '' : n })}>
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>How long you can let it bleed</legend>
              <div className="ps-chips">
                {contact.timelines.map((n) => (
                  <button type="button" key={n} aria-pressed={b.timeline === n} onClick={() => set({ timeline: b.timeline === n ? '' : n })}>
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="ps-two">
              <label>
                <span>Name</span>
                <input value={b.name} onChange={(e) => set({ name: e.target.value })} autoComplete="name" />
              </label>
              <label>
                <span>Company</span>
                <input value={b.company} onChange={(e) => set({ company: e.target.value })} autoComplete="organization" />
              </label>
            </div>
            <label>
              <span>The confession (optional)</span>
              <textarea rows={3} value={b.note} onChange={(e) => set({ note: e.target.value })} />
            </label>
            <Signature onChange={setSig} />
            <div className="ps-actions">
              <a
                className="ps-btn ps-btn--red"
                data-cta
                href={sig ? signed.whatsapp : links.whatsapp}
                target="_blank"
                rel="noreferrer"
              >
                {sig ? 'Confess on WhatsApp' : 'Confess unsigned (WhatsApp)'}
              </a>
              <a className="ps-btn" data-cta href={links.mail}>
                By email
              </a>
              <a
                className="ps-btn"
                data-cta
                href={tg.href}
                target="_blank"
                rel="noreferrer"
                onClick={() => tg.send(sig ? signed.text : links.text)}
              >
                On Telegram
              </a>
              <button type="button" className="ps-btn" onClick={download}>
                Take your file (PNG)
              </button>
            </div>
            <p className="ps-sent" role="status">
              {tg.sent ? 'Your confession is copied. Paste it in the Telegram chat that just opened.' : ''}
            </p>
          </form>
          <ul className="ps-channels">
            {CHANNELS.map((c) => (
              <li key={c.id}>
                <span>{c.k}</span>
                <a href={c.href} target={c.id === 'email' ? undefined : '_blank'} rel="noreferrer">
                  {c.v}
                </a>
                <button onClick={() => copy(c.v)} aria-label={`Copy ${c.k}`}>
                  {copied === c.v ? 'Copied' : 'Copy'}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <footer className="ps-foot">
        © {new Date().getFullYear()} {profile.name} · {profile.location} · Everything I learned about you stayed on your device. I did not.
      </footer>
    </main>
  )
}

function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, lh: number) {
  let line = ''
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (g.measureText(next).width > w && line) {
      g.fillText(line, x, y)
      y += lh
      line = word
    } else line = next
  }
  g.fillText(line, x, y)
}
