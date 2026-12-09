'use client'
/**
 * HOW THE GENIUS HUMAN BUILT IT.
 * A monograph with one object on its stage. Ivory, ink and one brass detail; type
 * that does the talking; motion that only ever explains something. The proof is
 * not described here, it runs here.
 */
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import './human.css'
import { contact, contactInfo, offers, offersNote, profile } from '@/content/profile'
import { chain, disciplines, method, voice, type DisciplineId } from '@/content/site'
import { META, TOOL_COMPONENTS, TOOLS, type ToolId } from '@/tools/registry'
import { useToolRoute } from '@/shell/useToolRoute'
import { briefLinks, emptyBrief, type Brief } from '@/shell/brief'
import { canGL, tier } from '@/shell/gl'
import { track } from '@/lib/leads'
import { proofLines, useProof } from '@/builds/useProof'
import { useBuildRoute } from '@/builds/useBuildRoute'
import { scroller, startMotion } from './motion'
import { pose } from './stage'
import Intro from './Intro'
import Cursor from './Cursor'
import Showcase, { BuildSheet, Roll } from './Showcase'

const Gyro = lazy(() => import('./Gyro'))
const v = voice.human

const NAV = [
  { id: 'proof', label: 'Proof' },
  { id: 'practice', label: 'Practice' },
  { id: 'instruments', label: 'Instruments' },
  { id: 'engagements', label: 'Engagements' },
]
const PILLAR: Record<DisciplineId, string> = { arch: 'Architecture', ai: 'AI', markets: 'Markets', growth: 'Growth' }
const MARQUEE = ['Systems architecture', 'Applied AI', 'Markets & Web3', 'Business & sales']

export default function HumanSite() {
  const root = useRef<HTMLDivElement>(null)
  const [tool, setTool] = useToolRoute()
  const [build, setBuild] = useBuildRoute()
  const [gl] = useState(canGL)
  const [low] = useState(() => tier() === 'low')
  const p = useProof()

  useEffect(() => (root.current ? startMotion(root.current) : undefined), [])
  useEffect(() => {
    if (tool || build) scroller.stop()
    else scroller.start()
  }, [tool, build])

  const go = (e: React.MouseEvent, id: string) => {
    e.preventDefault()
    scroller.to(`#${id}`)
  }

  return (
    <div className="hs" ref={root}>
      <Intro />
      <Cursor root={root} />
      <div className="hs-stage" data-stage aria-hidden="true">
        {gl ? (
          <Suspense fallback={<GyroStill />}>
            <Gyro low={low} />
          </Suspense>
        ) : (
          <GyroStill />
        )}
      </div>
      <i className="hs-grain" aria-hidden="true" />

      <header className="hs-nav" data-nav>
        <a className="hs-brand" href="#top" onClick={(e) => go(e, 'top')}>
          <span className="hs-brand__n">{profile.name}</span>
          <span className="hs-brand__r">The Expert</span>
        </a>
        <nav className="hs-nav__links" aria-label="Sections">
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} onClick={(e) => go(e, n.id)}>
              <Roll t={n.label} />
            </a>
          ))}
        </nav>
        <a className="hs-btn hs-btn--ink hs-btn--sm" href="#brief" onClick={(e) => go(e, 'brief')} data-magnet>
          <Roll t="Start a brief" />
        </a>
      </header>

      <main id="main">
        {/* ── hero ─────────────────────────────────────────────── */}
        <section className="hs-hero" id="top">
          <div className="hs-hero__meta" data-hero-fade>
            <p className="hs-kicker">
              <i className="hs-live" aria-hidden="true" />
              {profile.availability}
            </p>
            <p className="hs-hero__geo">
              {profile.coordinates} · <Clock />
            </p>
          </div>
          <h1 className="hs-hero__title" data-split>
            {v.title[0]} <em>{v.title[1]}</em>
          </h1>
          <div className="hs-hero__low">
            <p className="hs-hero__sub" data-hero-fade>
              {v.sub}
            </p>
            <div className="hs-hero__cta" data-hero-fade>
              <a className="hs-btn hs-btn--ink" href="#proof" onClick={(e) => go(e, 'proof')} data-magnet>
                <Roll t="Run the work" /> <span aria-hidden="true">↓</span>
              </a>
              <a className="hs-btn hs-btn--line" href="#engagements" onClick={(e) => go(e, 'engagements')} data-magnet>
                <Roll t={`Engagements from ${offers[0].price}`} />
              </a>
            </div>
            <ul className="hs-hero__legend" data-hero-fade>
              {disciplines.map((d, i) => (
                <li
                  key={d.id}
                  onPointerEnter={() => (pose.focus = i)}
                  onPointerLeave={() => (pose.focus = -1)}
                  data-cursor="Look"
                >
                  <span>{d.n}</span>
                  {d.name}
                </li>
              ))}
            </ul>
          </div>
          <div className="hs-proof" data-state={p.state} data-hero-fade>
            <p className="hs-proof__cap">
              <i className="hs-live" aria-hidden="true" />
              {p.state === 'done'
                ? 'Measured on your device, just now. Nothing here is typed in.'
                : 'Measuring on your device…'}
            </p>
            {proofLines(p).map((l) => (
              <a key={l.id} href={`#case-${l.id}`} onClick={(e) => go(e, `case-${l.id}`)} data-cursor="See it">
                <b>{l.value}</b>
                <span>{l.unit}</span>
                <small>{l.note}</small>
              </a>
            ))}
          </div>
        </section>

        {/* ── manifesto ─────────────────────────────────────────── */}
        <section className="hs-manifesto" data-manifesto>
          <span className="hs-eyebrow">Manifesto</span>
          <p data-read>
            Most people work in one silo: they build, or they sell. A system that makes money needs both, decided by the
            same head. I design the architecture, test the intelligence inside it, size the risk, and engineer the
            demand that pays for all of it.
          </p>
          <p className="hs-manifesto__sig">— {profile.name}</p>
        </section>

        {/* ── practice: pinned, one discipline at a time ────────── */}
        <section className="hs-practice" id="practice" data-practice>
          <div className="hs-practice__pin">
            <header className="hs-practice__head">
              <span className="hs-eyebrow">Practice</span>
              <h2>
                Four disciplines.
                <br />
                <em>One accountable head.</em>
              </h2>
            </header>
            <div className="hs-practice__panels">
              {disciplines.map((d, i) => (
                <article key={d.id} className="hs-pp" data-pp style={{ ['--i' as string]: i }}>
                  <div className="hs-pp__top">
                    <span className="hs-pp__n">{d.n}</span>
                    <span className="hs-pp__lvl">{d.level}</span>
                  </div>
                  <h3>{d.name}</h3>
                  <p className="hs-pp__promise">{d.promise}</p>
                  <ul className="hs-pp__owns">
                    {d.owns.map((o) => (
                      <li key={o}>{o}</li>
                    ))}
                  </ul>
                  <div className="hs-pp__foot">
                    <p>
                      <span className="hs-eyebrow">You hold</span>
                      {d.deliver}
                    </p>
                    <div className="hs-chips">
                      {d.tools.map((t) => (
                        <button key={t} className="hs-chip" onClick={() => setTool(t)} data-cursor="Open">
                          {META[t].name} <span aria-hidden="true">↗</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <ol className="hs-practice__prog" aria-hidden="true">
              {disciplines.map((d) => (
                <li key={d.id}>
                  <i data-seg />
                  <span>{d.name}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── marquee ───────────────────────────────────────────── */}
        <div className="hs-marquee" aria-hidden="true" data-marquee>
          <div className="hs-marquee__row" data-row>
            {[0, 1].map((k) => (
              <span key={k} className="hs-marquee__set">
                {MARQUEE.map((m, i) => (
                  <span key={m}>
                    {i % 2 ? <em>{m}</em> : m}
                    <i>✦</i>
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>

        {/* ── proof: the four builds ────────────────────────────── */}
        <Showcase p={p} open={setBuild} />

        {/* ── the chain ─────────────────────────────────────────── */}
        <section className="hs-sec hs-sec--tint" id="range">
          <header className="hs-head" data-rise>
            <span className="hs-eyebrow">Range</span>
            <h2>
              Where others hand off, <em>I keep going.</em>
            </h2>
            <p>
              Every handoff loses context, time and money. One owner from the diagnosis to the signed contract removes
              all three.
            </p>
          </header>
          <div className="hs-chain" data-chain>
            <ol className="hs-chain__steps">
              {chain.steps.map((s, i) => (
                <li key={s.k} style={{ ['--i' as string]: i }}>
                  <b>{s.k}</b>
                  <span>{s.note}</span>
                </li>
              ))}
            </ol>
            <div className="hs-chain__rows">
              {chain.stops.map((s) => (
                <div key={s.who} className="hs-chain__row">
                  <span className="hs-chain__who">{s.who}</span>
                  <div className="hs-chain__track">
                    <i
                      data-run
                      style={{
                        left: `${(s.from / chain.steps.length) * 100}%`,
                        width: `${((s.to - s.from + 1) / chain.steps.length) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
              <div className="hs-chain__row hs-chain__row--me">
                <span className="hs-chain__who">{profile.first}</span>
                <div className="hs-chain__track">
                  <i data-me style={{ left: 0, width: '100%' }} />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── instruments ───────────────────────────────────────── */}
        <Instruments open={setTool} />

        {/* ── method ────────────────────────────────────────────── */}
        <section className="hs-sec hs-sec--tint" id="method">
          <header className="hs-head" data-rise>
            <span className="hs-eyebrow">Method</span>
            <h2>
              Four steps. <em>Each one ends with something you can hold.</em>
            </h2>
          </header>
          <ol className="hs-method" data-stagger>
            {method.map((m) => (
              <li key={m.n}>
                <span className="hs-method__n">{m.n}</span>
                <h3>{m.title}</h3>
                <span className="hs-method__t">{m.time}</span>
                <p>{m.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ── engagements ───────────────────────────────────────── */}
        <section className="hs-sec" id="engagements">
          <header className="hs-head" data-rise>
            <span className="hs-eyebrow">Engagements</span>
            <h2>
              Priced in public. <em>Scoped in writing.</em>
            </h2>
          </header>
          <div className="hs-offers" data-stagger>
            {offers.map((o) => (
              <article key={o.id} className={`hs-offer ${o.featured ? 'is-featured' : ''}`}>
                {o.featured && <span className="hs-offer__flag">Most chosen</span>}
                <h3>{o.name}</h3>
                <p className="hs-offer__pitch">{o.pitch}</p>
                <p className="hs-offer__price">
                  <b>{o.price}</b>
                  <span>{o.cadence}</span>
                </p>
                <ul>
                  {o.items.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ul>
                <a
                  className={`hs-btn ${o.featured ? 'hs-btn--light' : 'hs-btn--line'}`}
                  href="#brief"
                  onClick={(e) => {
                    track.flag(`offer-${o.id}`, `Chose ${o.name}`)
                    go(e, 'brief')
                  }}
                >
                  <Roll t={o.cta} />
                </a>
              </article>
            ))}
          </div>
          <button className="hs-own" onClick={() => setBuild('closer')} data-rise data-cursor="Price it">
            <span className="hs-eyebrow">Or price it yourself</span>
            <b>
              Answer five questions in Closer and get three priced options, their return and a proposal you can print.
            </b>
            <span aria-hidden="true">→</span>
          </button>
          <p className="hs-guarantee" data-rise>
            <span aria-hidden="true">✓</span> {offersNote.guarantee} <small>{offersNote.fine}</small>
          </p>
        </section>

        {/* ── brief ─────────────────────────────────────────────── */}
        <BriefForm />
      </main>

      <footer className="hs-end" data-end>
        <span className="hs-eyebrow">Next step</span>
        <a className="hs-end__cta" href={`mailto:${contactInfo.email}`} data-cursor="Write">
          Have a number
          <br />
          <em>that needs moving?</em>
        </a>
        <ul className="hs-end__lines">
          <li>
            <span>Email</span>
            <a href={`mailto:${contactInfo.email}`}>{contactInfo.email}</a>
          </li>
          <li>
            <span>Phone · WhatsApp</span>
            <a href={contactInfo.whatsappHref} target="_blank" rel="noreferrer">
              {contactInfo.phoneDisplay}
            </a>
          </li>
          <li>
            <span>Telegram</span>
            <a href={contactInfo.telegramHref} target="_blank" rel="noreferrer">
              @{contactInfo.telegram}
            </a>
          </li>
        </ul>
        <p className="hs-end__name" data-bigname aria-hidden="true">
          {profile.name}
        </p>
        <div className="hs-end__row">
          <span>{profile.role}</span>
          <span>
            {profile.location} · <Clock />
          </span>
          <a href="#top" onClick={(e) => go(e, 'top')}>
            <Roll t="Back to top ↑" />
          </a>
        </div>
      </footer>

      <ToolSheet id={tool} onClose={() => setTool(null)} />
      <BuildSheet
        id={build}
        onClose={() => setBuild(null)}
        onBrief={() => window.setTimeout(() => scroller.to('#brief'), 60)}
      />
    </div>
  )
}

function GyroStill() {
  return (
    <svg className="hs-gyro-still" viewBox="-100 -100 200 200" aria-hidden="true">
      {[86, 69, 52, 36].map((r, i) => (
        <ellipse key={r} rx={r} ry={r * (i % 2 ? 0.42 : 1)} transform={`rotate(${i * 32 - 20})`} />
      ))}
      <circle r="10" className="core" />
    </svg>
  )
}

/** The ten instruments as an index: one line each, a card that follows the hand. */
function Instruments({ open }: { open: (id: ToolId) => void }) {
  const [f, setF] = useState<'all' | DisciplineId>('all')
  const [peek, setPeek] = useState<ToolId | null>(null)
  const card = useRef<HTMLDivElement>(null)
  const list = TOOLS.filter((t) => f === 'all' || t.pillar === PILLAR[f])

  useEffect(() => {
    const el = card.current
    if (!el || !matchMedia('(pointer: fine)').matches) return
    const x = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' })
    const y = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' })
    const move = (e: PointerEvent) => {
      // beside the pointer, flipped near the right edge, never on the row you read
      x(e.clientX + 384 > innerWidth ? e.clientX - 384 : e.clientX + 64)
      y(Math.min(e.clientY + 36, innerHeight - 260))
    }
    addEventListener('pointermove', move, { passive: true })
    return () => removeEventListener('pointermove', move)
  }, [])

  return (
    <section className="hs-sec" id="instruments">
      <header className="hs-head hs-head--row" data-rise>
        <div>
          <span className="hs-eyebrow">Instruments</span>
          <h2>
            Ten tools I built to answer <em>expensive questions.</em>
          </h2>
        </div>
        <p>
          Each one runs real models in your browser: queueing theory, Monte Carlo, Bayesian statistics. Open one, load a
          scenario, export the result.
        </p>
      </header>
      <div className="hs-filter" role="tablist" aria-label="Filter by discipline" data-rise>
        {(['all', 'arch', 'ai', 'markets', 'growth'] as const).map((k) => (
          <button key={k} role="tab" aria-selected={f === k} className={f === k ? 'is-on' : ''} onClick={() => setF(k)}>
            {k === 'all' ? 'All ten' : PILLAR[k]}
          </button>
        ))}
      </div>
      <ul className="hs-index" key={f} data-stagger onPointerLeave={() => setPeek(null)}>
        {list.map((t) => (
          <li key={t.id}>
            <button
              className="hs-row"
              onClick={() => open(t.id as ToolId)}
              onPointerEnter={() => setPeek(t.id as ToolId)}
              data-cursor="Open"
            >
              <span className="hs-row__code">{t.code}</span>
              <span className="hs-row__name">{t.name}</span>
              <span className="hs-row__ask">{t.ask}</span>
              <span className="hs-row__pillar">{t.pillar}</span>
              <span className="hs-row__go" aria-hidden="true">
                ↗
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className={`hs-peek ${peek ? 'is-on' : ''}`} ref={card} aria-hidden="true">
        {peek && (
          <>
            <span className="hs-eyebrow">
              {META[peek].code} · {META[peek].pillar}
            </span>
            <p className="hs-peek__ask">“{META[peek].ask}”</p>
            <p className="hs-peek__line">{META[peek].line}</p>
            <span className="hs-peek__go">Runs in your browser · click to open</span>
          </>
        )}
      </div>
    </section>
  )
}

function ToolSheet({ id, onClose }: { id: ToolId | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (id && !d.open) d.showModal()
    if (!id && d.open) d.close()
  }, [id])
  const C = id ? TOOL_COMPONENTS[id] : null
  return (
    <dialog
      ref={ref}
      className="hs-sheet"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      aria-label={id ? META[id].name : 'Instrument'}
    >
      {id && C && (
        <div className="hs-sheet__in">
          <header className="hs-sheet__h">
            <div>
              <span className="hs-eyebrow">{META[id].pillar}</span>
              <p className="hs-sheet__ask">“{META[id].ask}”</p>
            </div>
            <button className="hs-sheet__x" onClick={onClose} aria-label="Close">
              ×
            </button>
          </header>
          <Suspense fallback={<div className="hs-tool-loading">Loading {META[id].name}…</div>}>
            <C />
          </Suspense>
          <footer className="hs-sheet__f">
            <p>Need this answered with your real numbers?</p>
            <a
              className="hs-btn hs-btn--ink hs-btn--sm"
              href="#brief"
              onClick={(e) => {
                e.preventDefault()
                onClose()
                window.setTimeout(() => scroller.to('#brief'), 50)
              }}
            >
              Bring me the question
            </a>
          </footer>
        </div>
      )}
    </dialog>
  )
}

function BriefForm() {
  const [b, setB] = useState<Brief>(emptyBrief)
  const set = (k: keyof Brief) => (x: string) => setB((s) => ({ ...s, [k]: x }))
  const links = briefLinks(b, 'the Human site')
  const ready = b.need && b.name
  return (
    <section className="hs-sec hs-brief" id="brief">
      <div className="hs-brief__grid">
        <header className="hs-head" data-rise>
          <span className="hs-eyebrow">Brief</span>
          <h2>
            Tell me the problem. <em>I reply within a working day.</em>
          </h2>
          <p>Thirty seconds of context saves a week of calls. Nothing is sent until you choose a channel.</p>
          <ul className="hs-lines">
            <li>
              <span>Email</span>
              <a href={`mailto:${contactInfo.email}`}>{contactInfo.email}</a>
            </li>
            <li>
              <span>Phone · WhatsApp</span>
              <a href={contactInfo.whatsappHref} target="_blank" rel="noreferrer">
                {contactInfo.phoneDisplay}
              </a>
            </li>
            <li>
              <span>Telegram</span>
              <a href={contactInfo.telegramHref} target="_blank" rel="noreferrer">
                @{contactInfo.telegram}
              </a>
            </li>
          </ul>
        </header>
        <form className="hs-form" onSubmit={(e) => e.preventDefault()} data-rise>
          <Pick b={b} set={set} k="need" label="What do you need?" opts={contact.needs} />
          <Pick b={b} set={set} k="budget" label="Budget" opts={contact.budgets} />
          <Pick b={b} set={set} k="timeline" label="Timeline" opts={contact.timelines} />
          <div className="hs-form__two">
            <label>
              <span>Your name</span>
              <input value={b.name} onChange={(e) => set('name')(e.target.value)} autoComplete="name" />
            </label>
            <label>
              <span>Company</span>
              <input value={b.company} onChange={(e) => set('company')(e.target.value)} autoComplete="organization" />
            </label>
          </div>
          <label>
            <span>Anything I should know</span>
            <textarea
              rows={3}
              value={b.note}
              onChange={(e) => set('note')(e.target.value)}
              placeholder="The number you want to move, the deadline, what has been tried."
            />
          </label>
          <div className="hs-form__send">
            <a
              className={`hs-btn hs-btn--ink ${ready ? '' : 'is-dim'}`}
              href={links.mail}
              onClick={() => track.flag('brief-mail', 'Sent a brief by email')}
            >
              Send by email
            </a>
            <a
              className={`hs-btn hs-btn--line ${ready ? '' : 'is-dim'}`}
              href={links.whatsapp}
              target="_blank"
              rel="noreferrer"
              onClick={() => track.flag('brief-wa', 'Sent a brief on WhatsApp')}
            >
              WhatsApp
            </a>
            <a className="hs-btn hs-btn--line" href={links.telegram} target="_blank" rel="noreferrer">
              Telegram
            </a>
            {!ready && <small>Pick a need and add your name to send a complete brief.</small>}
          </div>
        </form>
      </div>
    </section>
  )
}

function Pick({
  b,
  set,
  k,
  label,
  opts,
}: {
  b: Brief
  set: (k: keyof Brief) => (x: string) => void
  k: 'need' | 'budget' | 'timeline'
  label: string
  opts: string[]
}) {
  return (
    <fieldset className="hs-pick">
      <legend>{label}</legend>
      <div>
        {opts.map((o) => (
          <button
            type="button"
            key={o}
            className={b[k] === o ? 'is-on' : ''}
            aria-pressed={b[k] === o}
            onClick={() => set(k)(b[k] === o ? '' : o)}
          >
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function Clock() {
  const [t, setT] = useState(() => now())
  useEffect(() => {
    const i = window.setInterval(() => setT(now()), 20000)
    return () => clearInterval(i)
  }, [])
  return <>{t}</>
}
function now() {
  return (
    new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: profile.timezone }) +
    ' local'
  )
}
