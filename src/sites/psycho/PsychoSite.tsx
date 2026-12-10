'use client'
/**
 * THE PSYCHOLOGIST — "The Subject". A white observation room. The page studies
 * the visitor the way I study a market: by what they do, not what they say.
 * A sealed prediction they can verify, a pricing trick revealed on them, and
 * four case files that open the real work. Everything is computed locally.
 */
import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { WORK } from '@/content/work'
import { contactInfo, offers, offersNote, profile } from '@/content/profile'
import { openLab } from '@/projects/registry'
import { CHANNELS, prefersReduced, useCommission } from '../shared'
import { Traits } from './traits'
import './psycho.css'

const SubjectScene = dynamic(() => import('./SubjectScene'), { ssr: false })

/* ── Test 01: Zener cards ─────────────────────────────────────────────────── */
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

/* ── Test 02: the Economist subscription, as reported by Ariely (2008) ───── */
const DECOY = [
  { k: 'Web only', p: '$59', with: 16, without: 68 },
  { k: 'Print only', p: '$125', with: 0, without: null },
  { k: 'Print + Web', p: '$125', with: 84, without: 32 },
]

interface Snap {
  id: string
  time: number
  speed: number
  straight: number
  pauses: number
  read: number
  clicks: number
  verdict: string
  fine: boolean
}
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export default function PsychoSite() {
  const t = useRef<Traits>(null as unknown as Traits)
  if (t.current === null) t.current = new Traits()
  const pr = useRef<Predictor>(null as unknown as Predictor)
  if (pr.current === null) pr.current = new Predictor()
  const root = useRef<HTMLElement>(null)
  const contact = useRef<HTMLElement>(null)
  const ghost = useRef<HTMLDivElement>(null)
  useCommission(contact)

  const [snap, setSnap] = useState<Snap>({
    id: '----',
    time: 0,
    speed: 0,
    straight: 1,
    pauses: 0,
    read: 0,
    clicks: 0,
    verdict: 'Still reading you.',
    fine: true,
  })
  const [wide, setWide] = useState(true)
  const [order, setOrder] = useState<Card[]>([...CARDS])
  const [hash, setHash] = useState('')
  const [reseals, setReseals] = useState(0)
  const [result, setResult] = useState<null | { pick: Card; s: Seal; ago: number }>(null)
  const [tally, setTally] = useState({ hit: 0, n: 0 })
  const [choice, setChoice] = useState<number | null>(null)
  const [noDecoy, setNoDecoy] = useState(false)
  const [copied, setCopied] = useState('')

  // Measure: pointer, scroll, clicks. Ghost cursor runs ahead of the hand.
  useEffect(() => {
    const T = t.current
    const id = String(1000 + Math.floor(Math.random() * 9000))
    const fine = matchMedia('(pointer: fine)').matches
    const reduced = prefersReduced()
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') T.move(e.clientX, e.clientY)
    }
    const onScroll = () => T.scroll(scrollY, document.documentElement.scrollHeight - innerHeight)
    const onClick = () => T.clicks++
    const onResize = () => setWide(innerWidth > 900)
    addEventListener('pointermove', onMove, { passive: true })
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('click', onClick)
    addEventListener('resize', onResize)
    onResize()
    let raf = 0
    const loop = () => {
      const g = ghost.current
      if (g && T.moved && fine && !reduced) {
        const a = T.ahead(260)
        const on = T.speed > 140
        g.style.transform = `translate3d(${a.x}px, ${a.y}px, 0)`
        g.style.opacity = on ? '1' : '0'
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const iv = window.setInterval(() => {
      setSnap({
        id,
        time: (performance.now() - T.started) / 1000,
        speed: T.speed,
        straight: T.straight,
        pauses: T.pauses,
        read: T.maxScroll,
        clicks: T.clicks,
        verdict: T.verdict(),
        fine,
      })
    }, 250)
    return () => {
      removeEventListener('pointermove', onMove)
      removeEventListener('scroll', onScroll)
      removeEventListener('click', onClick)
      removeEventListener('resize', onResize)
      cancelAnimationFrame(raf)
      window.clearInterval(iv)
    }
  }, [])

  // The sealed prediction: re-sealed whenever the guess changes, so the
  // hash on screen is always one made before the click.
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
    const { s } = r
    const c = P.order[i]!
    setResult({ pick: c, s, ago: r.ago })
    setTally((x) => ({ hit: x.hit + (s.card === c ? 1 : 0), n: x.n + 1 }))
  }
  const again = () => {
    pr.current.shuffle()
    setOrder([...pr.current.order])
    setResult(null)
    setHash('')
    setReseals(0)
  }

  const copy = async (v: string) => {
    try {
      await navigator.clipboard.writeText(v)
      setCopied(v)
      window.setTimeout(() => setCopied(''), 1600)
    } catch {
      /* clipboard blocked */
    }
  }

  const download = () => {
    const c = document.createElement('canvas')
    c.width = 1200
    c.height = 1500
    const g = c.getContext('2d')
    if (!g) return
    g.fillStyle = '#f2f2f0'
    g.fillRect(0, 0, 1200, 1500)
    g.fillStyle = '#0b0b0c'
    g.fillRect(0, 0, 1200, 170)
    g.fillStyle = '#f2f2f0'
    g.font = '600 30px "Geist Mono Variable", monospace'
    g.fillText(`SUBJECT FILE ${snap.id}`, 80, 100)
    g.fillStyle = '#e10600'
    g.fillRect(1040, 70, 80, 40)
    g.fillStyle = '#0b0b0c'
    g.font = '600 76px "Geist Variable", sans-serif'
    wrap(g, snap.verdict, 80, 310, 1040, 88)
    const rows: [string, string][] = [
      ['Time observed', mmss(snap.time)],
      ['Peak hand speed', `${Math.round(t.current.peak)} px/s`],
      ['Path straightness', snap.straight.toFixed(2)],
      ['Hesitations', String(snap.pauses)],
      ['Page read', `${Math.round(snap.read * 100)}%`],
      ['Prediction test', tally.n ? `${tally.hit} of ${tally.n} called before you chose` : 'not taken'],
      ['Subscription test', choice === null ? 'not taken' : `chose ${DECOY[choice]!.k}`],
    ]
    g.font = '400 30px "Geist Mono Variable", monospace'
    rows.forEach(([k, v], i) => {
      const y = 620 + i * 86
      g.fillStyle = 'rgba(11,11,12,0.16)'
      g.fillRect(80, y + 26, 1040, 2)
      g.fillStyle = '#6b6b6b'
      g.fillText(k.toUpperCase(), 80, y)
      g.fillStyle = '#0b0b0c'
      g.textAlign = 'right'
      g.fillText(v, 1120, y)
      g.textAlign = 'left'
    })
    g.fillStyle = '#0b0b0c'
    g.font = '400 26px "Geist Mono Variable", monospace'
    g.fillText(`THE EXPERT · ${profile.name.toUpperCase()}`, 80, 1380)
    g.fillStyle = '#6b6b6b'
    g.fillText(contactInfo.email, 80, 1424)
    c.toBlob((b) => {
      if (!b) return
      const a = document.createElement('a')
      a.href = URL.createObjectURL(b)
      a.download = `subject-${snap.id}.png`
      a.click()
      window.setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    })
  }

  const go = (sel: string) =>
    root.current?.querySelector(sel)?.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' })

  const bars = noDecoy ? DECOY.filter((d) => d.without !== null) : DECOY
  const hit = result && result.s.card === result.pick

  return (
    <main id="main" className="ps" ref={root}>
      <div className="ps-stage" aria-hidden="true">
        <SubjectScene t={t} wide={wide} />
      </div>
      <div className="ps-ghost" ref={ghost} aria-hidden="true">
        <span>you, in 0.26 s</span>
      </div>

      <header className="ps-top">
        <span>The expert · Observation room</span>
        <span>
          Subject {snap.id} · <b className="ps-rec">REC</b> {mmss(snap.time)}
        </span>
      </header>

      {/* Intake */}
      <section className="ps-sec ps-intake" aria-labelledby="ps-title">
        <div className="ps-col">
          <p className="ps-kicker">Intake · {profile.name}</p>
          <h1 id="ps-title">
            You are the <em>subject</em>.
          </h1>
          <p className="ps-lede">
            I study systems by what they do, not what they say: databases, markets, buyers. For the next few minutes I
            will study you the same way. The black form is grown from your hand: speed sharpens it, hesitation makes it
            restless. Nothing leaves your device.
          </p>
          <dl className="ps-read" aria-live="off">
            <div>
              <dt>Hand speed</dt>
              <dd>{snap.fine ? `${Math.round(snap.speed)} px/s` : 'touch'}</dd>
            </div>
            <div>
              <dt>Straightness</dt>
              <dd>{snap.straight.toFixed(2)}</dd>
            </div>
            <div>
              <dt>Hesitations</dt>
              <dd>{snap.pauses}</dd>
            </div>
            <div>
              <dt>Read so far</dt>
              <dd>{Math.round(snap.read * 100)}%</dd>
            </div>
          </dl>
          <p className="ps-verdict">
            <span>First reading</span> {snap.verdict}
          </p>
          <div className="ps-actions">
            <button className="ps-btn ps-btn--ink" onClick={() => go('#ps-test1')}>
              Begin the tests
            </button>
            <button className="ps-btn" onClick={() => go('#contact')}>
              Book a session
            </button>
          </div>
        </div>
      </section>

      {/* Test 01 */}
      <section className="ps-sec" id="ps-test1" aria-labelledby="ps-t1">
        <div className="ps-col ps-col--wide">
          <p className="ps-kicker">Test 01 · Prediction</p>
          <h2 id="ps-t1">Pick a card. I have already written down which one.</h2>
          <p>
            My guess is sealed with SHA-256 before you click, and re-sealed every time I change my mind. When you choose,
            I open the newest seal made at least 0.3 s earlier, so you can check I never peeked.
          </p>
          <div className="ps-seal" aria-live="polite">
            <span>Sealed note {reseals > 0 && <small>· re-sealed {reseals}×</small>}</span>
            <code>{hash ? `${hash.slice(0, 32)}…` : 'sealing…'}</code>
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
                {hit ? 'Called it.' : 'Missed.'}{' '}
                <span>
                  I sealed <b>{result.s.card}</b> {result.ago.toFixed(1)} s before you chose <b>{result.pick}</b>.
                </span>
              </p>
              <p className="ps-proofline">
                sha256(&quot;{result.s.card}:{result.s.salt}&quot;) = <code>{result.s.hash}</code>
              </p>
              <p className="ps-small">
                Paste the quoted text into any SHA-256 tool to check it. {snap.fine ? '' : 'On a phone I cannot see your hand, so I guessed from where people usually tap. '}
                Score so far: {tally.hit} of {tally.n}.
              </p>
              <button className="ps-btn" onClick={again}>
                Again, new order
              </button>
            </div>
          ) : (
            <p className="ps-small">Your hand gives you away. Hover before you choose, as you normally would.</p>
          )}
        </div>
      </section>

      {/* Test 02 */}
      <section className="ps-sec" aria-labelledby="ps-t2">
        <div className="ps-col ps-col--wide">
          <p className="ps-kicker">Test 02 · Preference</p>
          <h2 id="ps-t2">Which subscription would you buy?</h2>
          <div className="ps-offers3" role="group" aria-label="Subscriptions">
            {DECOY.map((d, i) => (
              <button
                key={d.k}
                className={`ps-sub ${choice === i ? 'is-on' : ''}`}
                onClick={() => setChoice(i)}
                aria-pressed={choice === i}
              >
                <span>{d.k}</span>
                <b>{d.p}</b>
                <small>per year</small>
              </button>
            ))}
          </div>
          {choice !== null && (
            <div className="ps-reveal">
              <p className="ps-big">
                {choice === 2 ? 'Most people choose that one.' : 'You resisted it. Most people do not.'}{' '}
                <span>
                  Nobody wants “Print only”. It is there to make “Print + Web” look free. Take it away and the favourite
                  loses half its buyers.
                </span>
              </p>
              <div className="ps-bars">
                {bars.map((d) => {
                  const v = (noDecoy ? d.without : d.with) ?? 0
                  return (
                    <div key={d.k} className="ps-bar">
                      <span>{d.k}</span>
                      <i style={{ ['--w' as string]: `${v}%` }} className={d.k === 'Print + Web' ? 'is-red' : ''} />
                      <b>{v}%</b>
                    </div>
                  )
                })}
              </div>
              <div className="ps-actions">
                <button className="ps-btn" onClick={() => setNoDecoy((x) => !x)} aria-pressed={noDecoy}>
                  {noDecoy ? 'Put the decoy back' : 'Remove the decoy'}
                </button>
                <button className="ps-btn ps-btn--ink" onClick={() => openLab('crowd')}>
                  Run it on 260 buyers →
                </button>
              </div>
              <p className="ps-small">
                100 MIT students, The Economist’s real offer, as reported by Dan Ariely in Predictably Irrational (2008).
                The Crowd lab reproduces the effect on a simulated crowd and searches for better prices.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Case files */}
      <section className="ps-sec ps-cases" aria-labelledby="ps-cases">
        <div className="ps-col ps-col--wide">
          <p className="ps-kicker">Case files · Four systems, observed live</p>
          <h2 id="ps-cases">The same method, pointed at harder subjects.</h2>
          <div className="ps-files">
            {WORK.map((w) => (
              <article key={w.id} className="ps-file">
                <header>
                  <span>Case {w.n}</span>
                  <span>{w.discipline}</span>
                </header>
                <h3>{w.name}</h3>
                <p className="ps-claim">{w.claim}</p>
                <p className="ps-why">{w.why}</p>
                <dl>
                  {w.proof.map((p) => (
                    <div key={p.k}>
                      <dt>{p.k}</dt>
                      <dd>{p.v}</dd>
                    </div>
                  ))}
                </dl>
                <button className="ps-btn ps-btn--ink" onClick={() => openLab(w.id)}>
                  Open the case →
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Terms */}
      <section className="ps-sec" aria-labelledby="ps-terms">
        <div className="ps-col ps-col--wide">
          <p className="ps-kicker">Treatment plans</p>
          <h2 id="ps-terms">Work with me</h2>
          <div className="ps-plans">
            {offers.map((o) => (
              <div key={o.id} className={`ps-plan ${o.featured ? 'is-featured' : ''}`}>
                <h3>{o.name}</h3>
                <p className="ps-price">
                  {o.price} <small>{o.cadence}</small>
                </p>
                <p>{o.pitch}</p>
                <ul>
                  {o.items.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ul>
                <button className={`ps-btn ${o.featured ? 'ps-btn--ink' : ''}`} onClick={() => go('#contact')}>
                  {o.cta}
                </button>
              </div>
            ))}
          </div>
          <p className="ps-small">
            {offersNote.guarantee} {offersNote.fine}
          </p>
        </div>
      </section>

      {/* Contact */}
      <section className="ps-sec ps-contact" id="contact" ref={contact} aria-labelledby="ps-contact">
        <div className="ps-col">
          <p className="ps-kicker">Book a session</p>
          <h2 id="ps-contact">Tell me what your system does, not what it says.</h2>
          <p>I answer every message myself, usually the same day. {profile.availability}.</p>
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
          <div className="ps-file-out">
            <p>
              <span>Your file</span> {snap.verdict} {mmss(snap.time)} observed, {snap.pauses} hesitations
              {tally.n ? `, ${tally.hit} of ${tally.n} called` : ''}.
            </p>
            <button className="ps-btn" onClick={download}>
              Take your file (PNG)
            </button>
          </div>
        </div>
      </section>

      <footer className="ps-foot">
        © {new Date().getFullYear()} {profile.name} · {profile.location} · Nothing on this page was sent anywhere.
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
