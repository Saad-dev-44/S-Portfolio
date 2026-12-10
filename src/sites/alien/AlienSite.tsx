'use client'
/**
 * THE ALIEN — four objects from the fourth dimension. Scrolling moves a 3D
 * slice through each one; every object carries one working system. Text
 * arrives in the visitor's glyphs and decodes to English when it is read.
 */
import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { WORK } from '@/content/work'
import { offers, offersNote, profile } from '@/content/profile'
import { openLab } from '@/projects/registry'
import { CHANNELS, prefersReduced, useCommission } from '../shared'
import { HyperState, SHAPES } from './HyperScene'
import './alien.css'

const HyperScene = dynamic(() => import('./HyperScene'), { ssr: false })

const GLYPHS = '⏃⏚☊⎅⟒⎎☌⊑⟟⟊☍⌰⋔⋏⍜⌿⍾⍀⌇⏁⎍⎐⍙⌖⊬⋉'
const NOISE = '⟟⌖⍜⋔⏁⍀☍⊑⟊⎐'
function cipher(s: string) {
  let o = ''
  for (const ch of s) {
    const i = ch.toLowerCase().charCodeAt(0) - 97
    o += i >= 0 && i < 26 ? GLYPHS[i] : ch
  }
  return o
}

/** Text that arrives encoded and decodes when it is seen, and again when pointed at. */
function Decode({ text, className }: { text: string; className?: string }) {
  const el = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const e = el.current
    if (!e) return
    if (prefersReduced()) {
      e.textContent = text
      return
    }
    const enc = Array.from(cipher(text))
    const plain = Array.from(text)
    e.textContent = enc.join('')
    let raf = 0
    const run = () => {
      cancelAnimationFrame(raf)
      const start = performance.now()
      const dur = 380 + plain.length * 16
      const step = () => {
        const k = Math.min(1, (performance.now() - start) / dur)
        const n = Math.floor(k * plain.length)
        let s = ''
        for (let i = 0; i < plain.length; i++) {
          if (i < n || plain[i] === ' ') s += plain[i]
          else if (i < n + 3) s += NOISE[(i * 7 + Math.floor(performance.now() / 50)) % NOISE.length]
          else s += enc[i]
        }
        e.textContent = s
        if (k < 1) raf = requestAnimationFrame(step)
        else e.textContent = text
      }
      step()
    }
    const io = new IntersectionObserver(
      ([en]) => {
        if (en?.isIntersecting) {
          run()
          io.disconnect()
        }
      },
      { threshold: 0.5 },
    )
    io.observe(e)
    const host = e.closest('[data-decode]') ?? e
    host.addEventListener('pointerenter', run)
    return () => {
      io.disconnect()
      host.removeEventListener('pointerenter', run)
      cancelAnimationFrame(raf)
    }
  }, [text])
  return (
    <>
      <span className="sr-only">{text}</span>
      <span className={className} aria-hidden="true" ref={el} />
    </>
  )
}

export default function AlienSite() {
  const s = useRef<HyperState>(null as unknown as HyperState)
  if (s.current === null) s.current = new HyperState()
  const root = useRef<HTMLElement>(null)
  const contact = useRef<HTMLElement>(null)
  const hud = useRef<HTMLDivElement>(null)
  const [low, setLow] = useState(false)
  const [copied, setCopied] = useState('')
  useCommission(contact)

  useEffect(() => {
    const S = s.current
    S.reduced = prefersReduced()
    const narrow = () => innerWidth < 900
    const t0 = window.setTimeout(() => setLow(narrow() || (navigator.hardwareConcurrency ?? 8) <= 4), 0)
    const onScroll = () => {
      const mid = innerHeight / 2
      let p = 0
      const secs = Array.from(root.current?.querySelectorAll<HTMLElement>('[data-s]') ?? [])
      for (let k = 0; k < secs.length; k++) {
        const r = secs[k]!.getBoundingClientRect()
        const c = r.top + r.height / 2
        if (c <= mid) p = k + Math.min(1, (mid - c) / r.height)
      }
      // sections 1-4 are the four objects; morph only near the boundaries
      const m = Math.max(0, Math.min(3, p - 1))
      const base = Math.floor(m)
      const f = m - base
      S.morphTarget = Math.min(3, base + (f < 0.75 ? 0 : (f - 0.75) / 0.25))
      // the slice sweeps through w as each section passes
      S.wTarget = 0.62 * Math.sin(p * Math.PI)
      const n = narrow()
      S.shiftX = n ? 0 : p >= 4.6 ? 1.6 : 1.15
      S.shiftY = n ? 1.25 : 0
      S.dist = n ? 9 : 5.6
      S.dim = p >= 4.6 ? 0.4 : 1
    }
    const onMove = (e: PointerEvent) => {
      S.mx = e.clientX / innerWidth - 0.5
      S.my = e.clientY / innerHeight - 0.5
    }
    onScroll()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    addEventListener('pointermove', onMove, { passive: true })
    let raf = 0
    const deg = (a: number) => `${String(Math.round((((a * 180) / Math.PI) % 360) + 360) % 360).padStart(3, '0')}°`
    const loop = () => {
      const h = hud.current
      if (h) {
        const i = Math.min(3, Math.round(S.morph))
        const set = (k: string, v: string) => {
          const n = h.querySelector(`[data-h="${k}"]`)
          if (n && n.textContent !== v) n.textContent = v
        }
        set('w', `${S.w >= 0 ? '+' : '−'}${Math.abs(S.w).toFixed(3)}`)
        set('xw', deg(S.angles[0]!))
        set('yw', deg(S.angles[1]!))
        set('zw', deg(S.angles[2]!))
        set('obj', `${String(i + 1).padStart(2, '0')} / 04 · ${SHAPES[i]}`)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      window.clearTimeout(t0)
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
      removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [])

  const go = (sel: string) =>
    root.current?.querySelector(sel)?.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' })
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
    <main id="main" className="xa" ref={root}>
      <div className="xa-stage" aria-hidden="true">
        <HyperScene s={s} low={low} />
      </div>

      <div className="xa-hud" ref={hud} aria-hidden="true">
        <div>
          <span>Slice</span> w = <b data-h="w">+0.000</b>
        </div>
        <div>
          <span>Rotation</span> xw <b data-h="xw">000°</b> yw <b data-h="yw">000°</b> zw <b data-h="zw">000°</b>
        </div>
        <div>
          <span>Object</span> <b data-h="obj">01 / 04 · Tesseract</b>
        </div>
      </div>

      <section className="xa-sec xa-arrive" data-s="0" aria-labelledby="xa-title">
        <div className="xa-col" data-decode>
          <p className="xa-kicker">
            <Decode text={`Signal received · ${profile.name}`} />
          </p>
          <h1 id="xa-title">
            <Decode text="the expert" className="xa-iri" />
          </h1>
          <p className="xa-lede">
            You are looking at a shadow. The object behind it has four dimensions; your screen can only show a 3D slice.
            Scroll and the slice moves along the fourth axis. Four objects, four working systems inside them.
          </p>
          <div className="xa-actions">
            <button className="xa-btn xa-btn--on" onClick={() => go('[data-s="1"]')}>
              Enter the first object
            </button>
            <button className="xa-btn" onClick={() => go('#contact')}>
              Transmit
            </button>
          </div>
        </div>
        <p className="xa-hint" aria-hidden="true">
          Scroll moves w
        </p>
      </section>

      {WORK.map((w, i) => (
        <section key={w.id} className="xa-sec" data-s={i + 1} aria-labelledby={`xa-${w.id}`}>
          <article className="xa-col" data-decode>
            <p className="xa-kicker">
              <Decode text={`Object ${w.n} · ${SHAPES[i]} · ${w.discipline}`} />
            </p>
            <h2 id={`xa-${w.id}`}>
              <Decode text={w.name} />
            </h2>
            <p className="xa-claim">{w.claim}</p>
            <p>{w.see}</p>
            <dl className="xa-proof">
              {w.proof.map((p) => (
                <div key={p.k}>
                  <dt>{p.k}</dt>
                  <dd>{p.v}</dd>
                </div>
              ))}
            </dl>
            <div className="xa-actions">
              <button className="xa-btn xa-btn--on" onClick={() => openLab(w.id)}>
                Open the system →
              </button>
            </div>
            <details className="xa-how">
              <summary>Under the hood</summary>
              <p>{w.how}</p>
            </details>
          </article>
        </section>
      ))}

      <section className="xa-sec xa-exchange" data-s="5" aria-labelledby="xa-ex">
        <div className="xa-col xa-col--wide" data-decode>
          <p className="xa-kicker">
            <Decode text="Exchange protocol" />
          </p>
          <h2 id="xa-ex">
            <Decode text="Terms of contact" />
          </h2>
          <ol className="xa-offers">
            {offers.map((o, i) => (
              <li key={o.id} className={o.featured ? 'is-featured' : ''}>
                <span className="xa-n">0{i + 1}</span>
                <div>
                  <h3>{o.name}</h3>
                  <p>{o.pitch}</p>
                  <ul>
                    {o.items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                </div>
                <div className="xa-price">
                  <b>{o.price}</b>
                  <small>{o.cadence}</small>
                  <button className={`xa-btn ${o.featured ? 'xa-btn--on' : ''}`} onClick={() => go('#contact')}>
                    {o.cta}
                  </button>
                </div>
              </li>
            ))}
          </ol>
          <p className="xa-note">
            {offersNote.guarantee} <span>{offersNote.fine}</span>
          </p>
        </div>
      </section>

      <section className="xa-sec xa-contact" data-s="6" id="contact" ref={contact} aria-labelledby="xa-tx">
        <div className="xa-col" data-decode>
          <p className="xa-kicker">
            <Decode text="Open channel" />
          </p>
          <h2 id="xa-tx">
            <Decode text="Transmit" className="xa-iri" />
          </h2>
          <p className="xa-claim">Send the shape of your problem. A human answers, usually the same day.</p>
          <ul className="xa-channels">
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
          <p className="xa-note">
            {profile.availability} · {profile.location} · {profile.coordinates}
          </p>
        </div>
      </section>
      <footer className="xa-foot">
        © {new Date().getFullYear()} {profile.name} · Rendered on your GPU, one slice at a time
      </footer>
    </main>
  )
}
