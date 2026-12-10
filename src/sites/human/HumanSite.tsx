'use client'
/**
 * THE HUMAN — the corporate edition. A live 3D model of the system sits beside
 * the text the whole way down: the architecture of a whole company first, then
 * of whichever system you are reading about. Hover any module. Every system has
 * a working version one click away.
 */
import dynamic from 'next/dynamic'
import { useEffect, useRef } from 'react'
import { WORK } from '@/content/work'
import { afterSend, contact, faq, nextOpening, offers, offersNote, profile } from '@/content/profile'
import { openLab } from '@/projects/registry'
import { GRAPHS, type NodeKind } from '@/twin/graphs'
import { SKINS } from '@/twin/TwinScene'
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
import './human.css'

const TwinScene = dynamic(() => import('@/twin/TwinScene'), { ssr: false })

const KINDS: [NodeKind, string][] = [
  ['client', 'Clients'],
  ['edge', 'Edge'],
  ['service', 'Services'],
  ['data', 'Data'],
  ['chain', 'On-chain'],
  ['money', 'Money'],
  ['external', 'External'],
]

/** The graph each section shows, in page order. */
const ORDER = ['company', ...WORK.map((w) => w.graph), 'company', 'company', 'company', 'company'] as const

const METHOD = [
  { k: 'Diagnose', v: 'The X-Ray: where the money, the time or the trust is leaking, ranked by what it costs.' },
  { k: 'Architect', v: 'The system drawn before it is built: modules, flows, failure modes, threat model, cost.' },
  { k: 'Build', v: 'Production code, tests that simulate the bad day, monitoring, documentation. One owner.' },
  { k: 'Grow', v: 'Launch, measure, move budget and roadmap to whatever the numbers say works.' },
]

export default function HumanSite() {
  const root = useRef<HTMLElement>(null)
  const contactRef = useRef<HTMLElement>(null)
  const twin = useSiteTwin()
  const wide = useWide()
  const at = useGraphScroll(root, twin)
  const { b, set, links } = useApply('the corporate site')
  const { copied, copy } = useCopy()
  const tg = useTelegram()
  useCommission(contactRef)

  useEffect(() => {
    const T = twin.current
    // on a phone the stage is the top of the screen: the model sits under the header and the live tag
    if (wide) T.place(0.21, 0.03)
    else T.place(0, 0.12, 1, [0.94, 0.68])
    T.setAmbient(0.9)
  }, [wide, twin])

  const go = (sel: string) =>
    root.current?.querySelector(sel)?.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' })
  const graphTitle = GRAPHS[ORDER[at] ?? 'company'].title

  return (
    <main id="main" className="hu" ref={root}>
      <div className="hu-stage" aria-hidden="true">
        <TwinScene s={twin} skin="steel" />
      </div>
      <div className="hu-now" aria-hidden="true">
        <span>Live model</span>
        <b>{graphTitle}</b>
        <small>Hover a module · every flow is moving</small>
      </div>
      <ul className="hu-legend" aria-hidden="true">
        {KINDS.map(([k, l]) => (
          <li key={k}>
            <i style={{ background: SKINS.steel.kinds[k] }} />
            {l}
          </li>
        ))}
      </ul>

      <header className="hu-top">
        <a className="hu-logo" href="#main" onClick={(e) => (e.preventDefault(), window.scrollTo({ top: 0, behavior: 'smooth' }))}>
          <b>{profile.initials}</b> {profile.name}
        </a>
        <nav aria-label="Sections">
          <button onClick={() => go('#systems')}>Systems</button>
          <button onClick={() => go('#method')}>Method</button>
          <button onClick={() => go('#offers')}>Engagements</button>
        </nav>
        <button className="hu-btn hu-btn--ink hu-btn--sm" onClick={() => startApplication({ offer: 'The X-Ray' }, root.current)}>
          Request an X-Ray
        </button>
      </header>

      {/* Hero */}
      <section className="hu-sec hu-hero" data-graph="company" aria-labelledby="hu-title">
        <div className="hu-col">
          <p className="hu-pill">
            <i aria-hidden="true" /> {profile.availability}
          </p>
          <h1 id="hu-title">I build the systems companies run on.</h1>
          <p className="hu-lede">
            Settlement rails on-chain. Multi-tenant SaaS platforms. Marketing that knows which dollar works. Operating
            models that see the cliff before the company reaches it. Designed, built and grown by one owner.
          </p>
          <div className="hu-actions">
            <button className="hu-btn hu-btn--ink" onClick={() => startApplication({ offer: 'The X-Ray' }, root.current)}>
              Find my biggest leak
            </button>
            <button className="hu-btn" onClick={() => go('#systems')}>
              See five systems, running
            </button>
          </div>
          <p className="hu-note">
            The model beside this text is the architecture of a whole company, from the first ad to the board pack. It is
            not a picture: flows move at the rate the system runs. Scroll, and it becomes each system below.
          </p>
          <ul className="hu-fields" aria-label="Fields">
            {WORK.map((w) => (
              <li key={w.id}>
                <button onClick={() => go(`#hu-${w.id}`)}>
                  <span>{w.n}</span>
                  {w.discipline}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Systems */}
      <div id="systems" />
      {WORK.map((w) => (
        <section key={w.id} className="hu-sec hu-sys" data-graph={w.graph} id={`hu-${w.id}`} aria-labelledby={`hu-h-${w.id}`}>
          <article className="hu-col hu-card">
            <p className="hu-kicker">
              <span>{w.n}</span> {w.discipline}
            </p>
            <h2 id={`hu-h-${w.id}`}>{w.name}</h2>
            <p className="hu-claim">{w.claim}</p>
            <p className="hu-sector">{w.sector}</p>
            <div className="hu-prob">
              <b>The problem</b>
              <p>{w.problem}</p>
            </div>
            <dl className="hu-proof">
              {w.proof.map((p) => (
                <div key={p.k}>
                  <dd>{p.v}</dd>
                  <dt>{p.k}</dt>
                </div>
              ))}
            </dl>
            <p className="hu-see">{w.see}</p>
            <div className="hu-actions">
              <button className="hu-btn hu-btn--ink" onClick={() => openLab(w.id)}>
                Run it live →
              </button>
              <button
                className="hu-btn"
                onClick={() => startApplication({ offer: 'The Build', need: w.need }, root.current)}
              >
                I need this
              </button>
            </div>
            <div className="hu-ships">
              <b>A client walks away with</b>
              <ul>
                {w.ships.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
            <ul className="hu-stack" aria-label="Stack">
              {w.stack.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
            <details className="hu-how">
              <summary>Under the hood</summary>
              <p>{w.how}</p>
            </details>
          </article>
        </section>
      ))}

      {/* Method */}
      <section className="hu-sec" id="method" data-graph="company" aria-labelledby="hu-method">
        <div className="hu-col hu-card">
          <p className="hu-kicker">
            <span>06</span> Method
          </p>
          <h2 id="hu-method">One owner, from diagnosis to growth.</h2>
          <p className="hu-claim">No agency layers, no hand-offs, nobody in the middle translating. The person who draws it builds it, and stays to make it pay.</p>
          <ol className="hu-method">
            {METHOD.map((m, i) => (
              <li key={m.k}>
                <span>{String(i + 1).padStart(2, '0')}</span>
                <b>{m.k}</b>
                <p>{m.v}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Offers */}
      <section className="hu-sec hu-offers-sec" id="offers" data-graph="company" aria-labelledby="hu-offers">
        <div className="hu-col hu-col--wide hu-card">
          <p className="hu-kicker">
            <span>07</span> Engagements
          </p>
          <h2 id="hu-offers">Three ways in. Most start with the first.</h2>
          <div className="hu-offers">
            {offers.map((o) => (
              <div key={o.id} className={`hu-offer ${o.featured ? 'is-featured' : ''}`}>
                <span className="hu-tag">{o.tag}</span>
                <h3>{o.name}</h3>
                <p className="hu-promise">{o.promise}</p>
                <p className="hu-who">{o.who}</p>
                <ul>
                  {o.items.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ul>
                <button
                  className={`hu-btn ${o.featured ? 'hu-btn--ink' : ''}`}
                  onClick={() => startApplication({ offer: o.name }, root.current)}
                >
                  {o.cta}
                </button>
                <small>
                  {o.note}
                  {o.id === 'build' ? ` Next start: ${nextOpening()}.` : ''}
                </small>
              </div>
            ))}
          </div>
          <div className="hu-terms">
            <p>
              <b>On price.</b> {offersNote.price}
            </p>
            <p>
              <b>On waiting.</b> {offersNote.delay}
            </p>
            <p>
              <b>On risk.</b> {offersNote.guarantee}
            </p>
          </div>
        </div>
      </section>

      {/* Questions */}
      <section className="hu-sec" id="questions" data-graph="company" aria-labelledby="hu-faq">
        <div className="hu-col hu-card">
          <p className="hu-kicker">
            <span>08</span> Questions
          </p>
          <h2 id="hu-faq">Before you write.</h2>
          <div className="hu-faq">
            {faq.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Contact */}
      <section className="hu-sec hu-contact" id="contact" ref={contactRef} data-graph="company" aria-labelledby="hu-contact">
        <div className="hu-col hu-col--wide hu-card">
          <p className="hu-kicker">
            <span>09</span> Application
          </p>
          <h2 id="hu-contact">Tell me what is leaking.</h2>
          <p className="hu-claim">Four questions, thirty seconds. I read every one myself and answer the same day, with a first idea, not a sales sequence.</p>
          <ol className="hu-next" aria-label="What happens after you send">
            {afterSend.map((a, i) => (
              <li key={a.k}>
                <span>{String(i + 1).padStart(2, '0')}</span>
                <b>{a.k}</b>
                <p>{a.v}</p>
              </li>
            ))}
          </ol>
          <form className="hu-form" onSubmit={(e) => e.preventDefault()}>
            <fieldset>
              <legend>I am interested in</legend>
              <div className="hu-chips">
                {offers.map((o) => (
                  <button type="button" key={o.id} aria-pressed={b.offer === o.name} onClick={() => set({ offer: b.offer === o.name ? '' : o.name })}>
                    {o.name}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>What we need</legend>
              <div className="hu-chips">
                {contact.needs.map((n) => (
                  <button type="button" key={n} aria-pressed={b.need === n} onClick={() => set({ need: b.need === n ? '' : n })}>
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="hu-two">
              <fieldset>
                <legend>Where we are</legend>
                <div className="hu-chips">
                  {contact.stages.map((n) => (
                    <button type="button" key={n} aria-pressed={b.stage === n} onClick={() => set({ stage: b.stage === n ? '' : n })}>
                      {n}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>When</legend>
                <div className="hu-chips">
                  {contact.timelines.map((n) => (
                    <button type="button" key={n} aria-pressed={b.timeline === n} onClick={() => set({ timeline: b.timeline === n ? '' : n })}>
                      {n}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>
            <div className="hu-two">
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
              <span>What is leaking, breaking or not selling? (optional)</span>
              <textarea rows={3} value={b.note} onChange={(e) => set({ note: e.target.value })} />
            </label>
            <div className="hu-actions">
              <a className="hu-btn hu-btn--ink" href={links.whatsapp} target="_blank" rel="noreferrer">
                Send on WhatsApp
              </a>
              <a className="hu-btn" href={links.mail}>
                Send by email
              </a>
              <a className="hu-btn" href={tg.href} target="_blank" rel="noreferrer" onClick={() => tg.send(links.text)}>
                Send on Telegram
              </a>
            </div>
            <p className="hu-sent" role="status">
              {tg.sent ? 'Your message is copied. Paste it in the Telegram chat that just opened.' : ''}
            </p>
          </form>
          <ul className="hu-channels">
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
      <footer className="hu-foot">
        © {new Date().getFullYear()} {profile.name} · {profile.location} · Every system on this page runs on your device.
      </footer>
    </main>
  )
}
