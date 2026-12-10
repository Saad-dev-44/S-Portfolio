'use client'
/**
 * THE ALIEN — first contact. A four-dimensional organism greets the visitor,
 * scans their machine as if it were their body, and shows them five specimens
 * of human systems as holograms. It follows its own protocol: it counts in
 * sixes, its clock runs slower when you rush, its language decodes only when
 * looked at, its text bends toward your attention, and it comes closer when you
 * stop moving. Nothing is transmitted without your hand on the button.
 */
import dynamic from 'next/dynamic'
import { useEffect, useMemo, useRef, useState } from 'react'
import { WORK } from '@/content/work'
import { contact, nextOpening, offers, offersNote, profile } from '@/content/profile'
import { openLab } from '@/projects/registry'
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
import { HyperState } from './HyperScene'
import './alien.css'

const HyperScene = dynamic(() => import('./HyperScene'), { ssr: false })
const TwinScene = dynamic(() => import('@/twin/TwinScene'), { ssr: false })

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

/** Protocol 01: we count in sixes. Hover to translate. */
const SIX = '○◔◑◕●◉'
function six(n: number) {
  const v = Math.max(0, Math.round(n))
  return v
    .toString(6)
    .split('')
    .map((d) => SIX[+d])
    .join('')
}
function Num({ v, unit }: { v: number; unit?: string }) {
  return (
    <span className="xa-num" title={`${Math.round(v).toLocaleString('en-US')}${unit ? ` ${unit}` : ''} (base ten)`} data-ten={`${Math.round(v).toLocaleString('en-US')}${unit ? ` ${unit}` : ''}`}>
      <span aria-hidden="true">{six(v)}</span>
      <span className="sr-only">{Math.round(v)}</span>
    </span>
  )
}

const PROTOCOL = [
  { k: 'We count in sixes.', v: 'Our readings are in base six. Your money we leave in tens, out of courtesy. Point at ours to translate.' },
  { k: 'Time is local.', v: 'Our clock runs slower when you rush. Scroll fast and watch the systems slow down with it.' },
  { k: 'We read machines, not faces.', v: 'Your device told us what you are. We wrote it down below.' },
  { k: 'Language arrives encrypted.', v: 'Our words decode only once you look at them.' },
  { k: 'Attention has gravity.', v: 'Text bends toward wherever you point.' },
  { k: 'Stillness draws us closer.', v: 'Stop moving and the organism approaches.' },
  { k: 'Nothing leaves without consent.', v: 'No signal is sent until your hand presses transmit.' },
] as const

interface Scan {
  k: string
  v: string
  n?: number
  unit?: string
}

function useScan(): Scan[] {
  const [hz, setHz] = useState(0)
  const [battery, setBattery] = useState<number | null>(null)
  useEffect(() => {
    let n = 0
    let t0 = 0
    let raf = 0
    const f = (t: number) => {
      if (!t0) t0 = t
      n++
      if (t - t0 < 1000) raf = requestAnimationFrame(f)
      else setHz(Math.round((n * 1000) / (t - t0)))
    }
    raf = requestAnimationFrame(f)
    const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number }> }
    void nav.getBattery?.().then((b) => setBattery(b.level)).catch(() => {})
    return () => cancelAnimationFrame(raf)
  }, [])
  return useMemo(() => {
    if (typeof window === 'undefined') return []
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { effectiveType?: string } }
    let gpu = 'withheld'
    try {
      const gl = document.createElement('canvas').getContext('webgl')
      const ext = gl?.getExtension('WEBGL_debug_renderer_info')
      if (gl && ext) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)).replace(/\s*\(.*$/, '').slice(0, 42)
    } catch {
      /* hidden */
    }
    const h = new Date().getHours()
    const fine = matchMedia('(pointer: fine)').matches
    const out: Scan[] = [
      { k: 'Neural cores', v: 'parallel threads of thought', n: nav.hardwareConcurrency || 0 },
      { k: 'Memory', v: nav.deviceMemory ? 'gigabytes of recall' : 'withheld by your species', n: nav.deviceMemory, unit: 'GB' },
      { k: 'Eyes', v: `${screen.width}×${screen.height}, density ${devicePixelRatio}`, n: screen.width * screen.height, unit: 'px' },
      { k: 'Flicker rate', v: hz ? 'frames per second, measured' : 'measuring…', n: hz || undefined, unit: 'Hz' },
      { k: 'Appendage', v: fine ? 'precise: a mouse or a pen' : 'blunt: a finger' },
      { k: 'Dialect', v: navigator.language },
      { k: 'Circadian phase', v: `${String(h).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')} local · ${h >= 20 || h < 6 ? 'nocturnal' : 'diurnal'}` },
      { k: 'Visual cortex', v: gpu },
    ]
    if (battery !== null) out.push({ k: 'Energy reserve', v: 'percent charged', n: battery * 100, unit: '%' })
    if (nav.connection?.effectiveType) out.push({ k: 'Signal link', v: nav.connection.effectiveType })
    return out
  }, [hz, battery])
}

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export default function AlienSite() {
  const s = useRef<HyperState>(null as unknown as HyperState)
  if (s.current === null) s.current = new HyperState()
  const root = useRef<HTMLElement>(null)
  const contactRef = useRef<HTMLElement>(null)
  const hud = useRef<HTMLDivElement>(null)
  const twin = useSiteTwin()
  const wide = useWide()
  const at = useGraphScroll(root, twin)
  const scan = useScan()
  const { b, set, links } = useApply('first contact')
  const { copied, copy } = useCopy()
  const tg = useTelegram()
  const [low, setLow] = useState(false)
  const [near, setNear] = useState(false)
  useCommission(contactRef)

  // sections 0-2 belong to the organism; from 3 on, the holograms
  const holo = at >= 3

  useEffect(() => {
    const T = twin.current
    T.place(wide ? 0.2 : 0, wide ? 0 : 0.06, wide ? 1 : 0.8)
    T.setAmbient(1)
  }, [wide, twin])

  useEffect(() => {
    const S = s.current
    const T = twin.current
    S.reduced = prefersReduced()
    const narrow = () => innerWidth < 900
    const t0 = window.setTimeout(() => setLow(narrow() || (navigator.hardwareConcurrency ?? 8) <= 4), 0)
    let lastY = scrollY
    let lastT = performance.now()
    let v = 0
    let idleAt = performance.now()
    let isNear = false
    const onScroll = () => {
      const now = performance.now()
      v = v * 0.6 + (Math.abs(scrollY - lastY) / Math.max(0.016, (now - lastT) / 1000)) * 0.4
      lastY = scrollY
      lastT = now
      idleAt = now
      const mid = innerHeight / 2
      let p = 0
      const secs = Array.from(root.current?.querySelectorAll<HTMLElement>('[data-graph]') ?? [])
      for (let k = 0; k < Math.min(3, secs.length); k++) {
        const r = secs[k]!.getBoundingClientRect()
        const c = r.top + r.height / 2
        if (c <= mid) p = k + Math.min(1, (mid - c) / r.height)
      }
      S.morphTarget = Math.min(2, p)
      S.wTarget = 0.62 * Math.sin(p * Math.PI)
      const n = narrow()
      S.shiftX = n ? 0 : 1.15
      S.shiftY = n ? 1.25 : 0
    }
    const onMove = (e: PointerEvent) => {
      S.mx = e.clientX / innerWidth - 0.5
      S.my = e.clientY / innerHeight - 0.5
      idleAt = performance.now()
      // Protocol 05: text bends toward attention
      document.documentElement.style.setProperty('--gx', `${(e.clientX / innerWidth - 0.5).toFixed(3)}`)
      document.documentElement.style.setProperty('--gy', `${(e.clientY / innerHeight - 0.5).toFixed(3)}`)
    }
    onScroll()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    addEventListener('pointermove', onMove, { passive: true })
    let raf = 0
    const born = performance.now()
    let ship = 0
    let last = born
    const deg = (a: number) => `${String(Math.round((((a * 180) / Math.PI) % 360) + 360) % 360).padStart(3, '0')}°`
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      v *= Math.pow(0.04, dt)
      // Protocol 02: proper time. c is 5000 px/s of scroll.
      const beta = Math.min(0.995, v / 5000)
      const gamma = 1 / Math.sqrt(1 - beta * beta)
      const scale = S.reduced ? 1 : 1 / gamma
      S.timeScale = scale
      T.setTime(scale)
      ship += dt * scale
      // Protocol 06: stillness draws it closer
      const still = now - idleAt > 9000
      if (still !== isNear) {
        isNear = still
        setNear(still)
      }
      S.dist += ((still ? 4.1 : narrow() ? 9 : 5.6) - S.dist) * Math.min(1, dt * 0.8)
      T.setZoom(T.zoom + ((still ? (narrow() ? 0.62 : 0.78) : narrow() ? 0.8 : 1) - T.zoom) * Math.min(1, dt * 0.8))
      const h = hud.current
      if (h) {
        const put = (k: string, val: string) => {
          const n = h.querySelector(`[data-h="${k}"]`)
          if (n && n.textContent !== val) n.textContent = val
        }
        put('w', `${S.w >= 0 ? '+' : '−'}${Math.abs(S.w).toFixed(3)}`)
        put('rot', `${deg(S.angles[0]!)} ${deg(S.angles[1]!)} ${deg(S.angles[2]!)}`)
        put('you', mmss((now - born) / 1000))
        put('ship', mmss(ship))
        put('g', gamma.toFixed(3))
        h.style.setProperty('--gamma', String(Math.min(1, (gamma - 1) * 3)))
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
  }, [twin])

  const go = (sel: string) =>
    root.current?.querySelector(sel)?.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' })
  const filled = [b.offer, b.need, b.stage, b.timeline, b.name, b.company, b.note].filter(Boolean).length

  return (
    <main id="main" className={`xa ${near ? 'is-near' : ''}`} ref={root}>
      <div className={`xa-stage ${holo ? 'is-off' : ''}`} aria-hidden="true">
        <HyperScene s={s} low={low} active={!holo} />
      </div>
      <div className={`xa-stage xa-stage--holo ${holo ? '' : 'is-off'}`} aria-hidden="true">
        <TwinScene s={twin} skin="holo" active={holo} />
      </div>

      <div className="xa-hud" ref={hud} aria-hidden="true">
        <div>
          <span>Slice</span> w = <b data-h="w">+0.000</b>
        </div>
        <div>
          <span>Rotation</span> <b data-h="rot">000° 000° 000°</b>
        </div>
        <div>
          <span>Your time</span> <b data-h="you">00:00</b>
        </div>
        <div className="xa-hud__ship">
          <span>Ship time</span> <b data-h="ship">00:00</b> <span>γ</span> <b data-h="g">1.000</b>
        </div>
        <div>
          <span>Numerals</span> <b>base six</b>
        </div>
      </div>

      {near && (
        <p className="xa-near" role="status">
          <Decode text="Specimen, you have stopped moving. We came closer to look." />
        </p>
      )}

      {/* Arrival */}
      <section className="xa-sec xa-arrive" data-graph="company" aria-labelledby="xa-title">
        <div className="xa-col" data-decode>
          <p className="xa-kicker">
            <Decode text={`Signal received · ${profile.name}`} />
          </p>
          <h1 id="xa-title">
            <Decode text="the expert" className="xa-iri" />
          </h1>
          <p className="xa-lede">
            We have studied the companies of your species. They leak money, time and trust. One of you builds systems that do
            not. We kept five of them as specimens. They are alive, and they run on the machine you are holding.
          </p>
          <div className="xa-actions">
            <button className="xa-btn xa-btn--on" onClick={() => go('#xa-scan')}>
              Submit to the scan
            </button>
            <button className="xa-btn" onClick={() => go('#contact')}>
              Transmit
            </button>
          </div>
        </div>
        <p className="xa-hint" aria-hidden="true">
          Scroll moves w · rushing slows our time
        </p>
      </section>

      {/* Scan */}
      <section className="xa-sec" id="xa-scan" data-graph="company" aria-labelledby="xa-scan-h">
        <div className="xa-col xa-col--wide" data-decode>
          <p className="xa-kicker">
            <Decode text="Specimen scan · read from your machine, kept on it" />
          </p>
          <h2 id="xa-scan-h">
            <Decode text="This is what you are." />
          </h2>
          <dl className="xa-scan">
            {scan.map((x) => (
              <div key={x.k}>
                <dt>{x.k}</dt>
                <dd>
                  {x.n !== undefined && <Num v={x.n} unit={x.unit} />} <small>{x.v}</small>
                </dd>
              </div>
            ))}
          </dl>
          <p className="xa-note">Numbers in base six. Point at one to see it in yours.</p>
        </div>
      </section>

      {/* Protocol */}
      <section className="xa-sec" data-graph="company" aria-labelledby="xa-proto">
        <div className="xa-col xa-col--wide" data-decode>
          <p className="xa-kicker">
            <Decode text="Contact protocol" />
          </p>
          <h2 id="xa-proto">
            <Decode text="Our rules, not yours." />
          </h2>
          <ol className="xa-proto">
            {PROTOCOL.map((p, i) => (
              <li key={p.k}>
                <span className="xa-n">
                  <Num v={i + 1} />
                </span>
                <div>
                  <b>{p.k}</b>
                  <p>{p.v}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Specimens */}
      {WORK.map((w, i) => (
        <section key={w.id} className="xa-sec" data-graph={w.graph} aria-labelledby={`xa-${w.id}`}>
          <article className="xa-col xa-specimen" data-decode>
            <p className="xa-kicker">
              <Decode text={`Specimen ${i + 1} · ${w.discipline}`} />
            </p>
            <h2 id={`xa-${w.id}`}>
              <Decode text={w.name} className="xa-iri" />
            </h2>
            <p className="xa-claim">{w.claim}</p>
            <dl className="xa-field">
              <div>
                <dt>Habitat</dt>
                <dd>{w.sector}</dd>
              </div>
              <div>
                <dt>Pathology</dt>
                <dd>{w.problem}</dd>
              </div>
              <div>
                <dt>Observed</dt>
                <dd>{w.see}</dd>
              </div>
            </dl>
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
                Revive the specimen →
              </button>
              <button className="xa-btn" onClick={() => startApplication({ offer: 'The Build', need: w.need }, root.current)}>
                We need one
              </button>
            </div>
            <details className="xa-how">
              <summary>Anatomy</summary>
              <p>{w.how}</p>
            </details>
          </article>
        </section>
      ))}

      {/* Exchange */}
      <section className="xa-sec xa-exchange" data-graph="company" aria-labelledby="xa-ex">
        <div className="xa-col xa-col--wide" data-decode>
          <p className="xa-kicker">
            <Decode text="Exchange protocol" />
          </p>
          <h2 id="xa-ex">
            <Decode text="Three ways to make contact" />
          </h2>
          <ol className="xa-offers">
            {offers.map((o, i) => (
              <li key={o.id} className={o.featured ? 'is-featured' : ''}>
                <span className="xa-n">
                  <Num v={i + 1} />
                </span>
                <div>
                  <p className="xa-tag">{o.tag}</p>
                  <h3>{o.name}</h3>
                  <p>{o.promise}</p>
                  <p className="xa-who">{o.who}</p>
                  <ul>
                    {o.items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                </div>
                <div className="xa-go">
                  <button className={`xa-btn ${o.featured ? 'xa-btn--on' : ''}`} onClick={() => startApplication({ offer: o.name }, root.current)}>
                    {o.cta}
                  </button>
                  <small>
                    {o.note}
                    {o.id === 'build' ? ` Next start: ${nextOpening()}.` : ''}
                  </small>
                </div>
              </li>
            ))}
          </ol>
          <p className="xa-note">
            {offersNote.price} {offersNote.guarantee}
          </p>
        </div>
      </section>

      {/* Transmit */}
      <section className="xa-sec xa-contact" data-graph="company" id="contact" ref={contactRef} aria-labelledby="xa-tx">
        <div className="xa-col xa-col--wide" data-decode>
          <p className="xa-kicker">
            <Decode text="Open channel" />
          </p>
          <h2 id="xa-tx">
            <Decode text="Transmit" className="xa-iri" />
          </h2>
          <p className="xa-claim">Describe the shape of your problem. A human answers, usually within one rotation of your planet.</p>
          <form className="xa-form" onSubmit={(e) => e.preventDefault()}>
            <div className="xa-chips" role="group" aria-label="Contact type">
              {offers.map((o) => (
                <button type="button" key={o.id} aria-pressed={b.offer === o.name} onClick={() => set({ offer: b.offer === o.name ? '' : o.name })}>
                  {o.name}
                </button>
              ))}
            </div>
            <div className="xa-chips" role="group" aria-label="What you need">
              {contact.needs.map((n) => (
                <button type="button" key={n} aria-pressed={b.need === n} onClick={() => set({ need: b.need === n ? '' : n })}>
                  {n}
                </button>
              ))}
            </div>
            <div className="xa-chips" role="group" aria-label="Stage and timing">
              {contact.stages.map((n) => (
                <button type="button" key={n} aria-pressed={b.stage === n} onClick={() => set({ stage: b.stage === n ? '' : n })}>
                  {n}
                </button>
              ))}
              {contact.timelines.map((n) => (
                <button type="button" key={n} aria-pressed={b.timeline === n} onClick={() => set({ timeline: b.timeline === n ? '' : n })}>
                  {n}
                </button>
              ))}
            </div>
            <div className="xa-two">
              <input placeholder="Your designation" aria-label="Name" value={b.name} onChange={(e) => set({ name: e.target.value })} autoComplete="name" />
              <input placeholder="Your colony (company)" aria-label="Company" value={b.company} onChange={(e) => set({ company: e.target.value })} autoComplete="organization" />
            </div>
            <textarea rows={3} placeholder="The shape of the problem" aria-label="Message" value={b.note} onChange={(e) => set({ note: e.target.value })} />
            <div className="xa-signal" aria-hidden="true">
              <span>Signal strength</span>
              <i style={{ ['--s' as string]: `${(filled / 7) * 100}%` }} />
              <code>{cipher(links.text).slice(0, 120)}</code>
            </div>
            <div className="xa-actions">
              <a className="xa-btn xa-btn--on" href={links.whatsapp} target="_blank" rel="noreferrer">
                Transmit via WhatsApp
              </a>
              <a className="xa-btn" href={links.mail}>
                Transmit via email
              </a>
              <a className="xa-btn" href={tg.href} target="_blank" rel="noreferrer" onClick={() => tg.send(links.text)}>
                Transmit via Telegram
              </a>
            </div>
            <p className="xa-sent" role="status">
              {tg.sent ? 'Transmission copied. Paste it into the Telegram channel that just opened.' : ''}
            </p>
          </form>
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
        © {new Date().getFullYear()} {profile.name} · Rendered on your GPU · counted in sixes
      </footer>
    </main>
  )
}
