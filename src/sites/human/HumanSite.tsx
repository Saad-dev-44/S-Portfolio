'use client'
/**
 * THE HUMAN — a pop-up book on a desk. Scroll turns the pages; each spread
 * raises a paper model of one piece of work, and the caption beside it opens
 * the real thing.
 */
import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { WORK } from '@/content/work'
import { offers, offersNote, profile } from '@/content/profile'
import { openLab } from '@/projects/registry'
import { CHANNELS, prefersReduced, useCommission } from '../shared'
import { BookState, LEAVES } from './BookScene'
import './human.css'

const BookScene = dynamic(() => import('./BookScene'), { ssr: false })

const CHAPTERS = ['Cover', ...WORK.map((w) => w.name), 'Terms', 'Write to me']

export default function HumanSite() {
  const s = useRef<BookState>(null as unknown as BookState)
  if (s.current === null) s.current = new BookState()
  const [at, setAt] = useState(0)
  const contact = useRef<HTMLElement>(null)
  const root = useRef<HTMLElement>(null)
  const [copied, setCopied] = useState('')
  useCommission(contact)

  useEffect(() => {
    const S = s.current
    S.reduced = prefersReduced()
    const onScroll = () => {
      // chapter k is centred when its section is centred
      const mid = window.innerHeight / 2
      let p = 0
      const secs = Array.from(root.current?.querySelectorAll<HTMLElement>('[data-ch]') ?? [])
      for (let k = 0; k < secs.length; k++) {
        const el = secs[k]
        if (!el) continue
        const r = el.getBoundingClientRect()
        const c = r.top + r.height / 2
        if (c <= mid) p = k + Math.min(1, (mid - c) / r.height)
      }
      S.target = Math.max(0, Math.min(LEAVES, p))
      setAt(Math.round(S.target))
    }
    onScroll()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    return () => {
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
    }
  }, [])

  const go = (k: number) =>
    root.current
      ?.querySelector(`[data-ch="${k}"]`)
      ?.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'center' })
  const copy = async (v: string) => {
    try {
      await navigator.clipboard.writeText(v)
      setCopied(v)
      window.setTimeout(() => setCopied(''), 1600)
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <main id="main" className="hb" ref={root}>
      <div className="hb-stage" aria-hidden="true">
        <BookScene s={s} />
        <div className="hb-glow" />
      </div>

      <nav className="hb-ribbons" aria-label="Chapters">
        {CHAPTERS.map((c, k) => (
          <button
            key={c}
            className={at === k ? 'is-on' : ''}
            onClick={() => go(k)}
            aria-current={at === k ? 'true' : undefined}
          >
            <i aria-hidden="true" />
            <span>{c}</span>
          </button>
        ))}
      </nav>

      <section className="hb-ch hb-cover" data-ch="0" aria-labelledby="hb-title">
        <div className="hb-card">
          <p className="hb-kicker">{profile.name} · Casablanca</p>
          <h1 id="hb-title">
            The <em>expert</em>.
          </h1>
          <p className="hb-lede">
            I draw the system, I build the system, and I sell what the system makes. This book holds four working
            pieces: a database that cannot lie, a language model born in your browser, a market that cannot crash, and a
            pricing page that thinks.
          </p>
          <div className="hb-actions">
            <button className="hb-btn hb-btn--ink" onClick={() => go(1)}>
              Open the book
            </button>
            <button className="hb-btn" onClick={() => go(6)}>
              Write to me
            </button>
          </div>
          <p className="hb-hint" aria-hidden="true">
            Scroll to turn the pages
          </p>
        </div>
      </section>

      {WORK.map((w, i) => (
        <section key={w.id} className="hb-ch" data-ch={i + 1} aria-labelledby={`hb-${w.id}`}>
          <article className="hb-card">
            <p className="hb-kicker">
              Chapter {w.n} · {w.discipline}
            </p>
            <h2 id={`hb-${w.id}`}>{w.name}</h2>
            <p className="hb-claim">{w.claim}</p>
            <p>{w.see}</p>
            <dl className="hb-proof">
              {w.proof.map((p) => (
                <div key={p.k}>
                  <dt>{p.k}</dt>
                  <dd>{p.v}</dd>
                </div>
              ))}
            </dl>
            <p className="hb-why">
              <b>Why it pays</b> {w.why}
            </p>
            <div className="hb-actions">
              <button className="hb-btn hb-btn--ink" onClick={() => openLab(w.id)}>
                Open the lab →
              </button>
            </div>
            <details className="hb-how">
              <summary>Under the hood</summary>
              <p>{w.how}</p>
            </details>
          </article>
        </section>
      ))}

      <section className="hb-ch hb-terms" data-ch="5" aria-labelledby="hb-terms">
        <div className="hb-card hb-card--wide">
          <p className="hb-kicker">Chapter 05 · Terms</p>
          <h2 id="hb-terms">Work with me</h2>
          <div className="hb-offers">
            {offers.map((o) => (
              <div key={o.id} className={`hb-offer ${o.featured ? 'is-featured' : ''}`}>
                <h3>{o.name}</h3>
                <p className="hb-price">
                  {o.price} <small>{o.cadence}</small>
                </p>
                <p>{o.pitch}</p>
                <ul>
                  {o.items.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ul>
                <button className={`hb-btn ${o.featured ? 'hb-btn--ink' : ''}`} onClick={() => go(6)}>
                  {o.cta}
                </button>
              </div>
            ))}
          </div>
          <p className="hb-note">
            {offersNote.guarantee} <span>{offersNote.fine}</span>
          </p>
        </div>
      </section>

      <section className="hb-ch hb-letter" ref={contact} data-ch="6" id="contact" aria-labelledby="hb-contact">
        <div className="hb-card hb-paper">
          <p className="hb-kicker">Chapter 06 · Correspondence</p>
          <h2 id="hb-contact">Write to me</h2>
          <p className="hb-claim">
            Tell me what is leaking, breaking or not selling. I answer every letter myself, usually the same day.
          </p>
          <ul className="hb-channels">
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
          <p className="hb-sign">
            {profile.availability} · {profile.location}
            <i className="hb-seal" aria-hidden="true">
              S
            </i>
          </p>
        </div>
      </section>
      <footer className="hb-foot">
        © {new Date().getFullYear()} {profile.name} · Made by hand in {profile.location}
      </footer>
    </main>
  )
}
