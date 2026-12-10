'use client'
/**
 * THE ALIEN — an observatory, not a page. Nothing scrolls. A four-dimensional
 * organism holds the centre of the viewport; five specimens of human systems
 * orbit it. Point at one to approach it, and the viewport becomes that system's
 * live architecture. Everything else is reached through the ship's console,
 * which answers typed commands. It follows its own protocol: it counts in sixes,
 * its clock runs slower when you rush, its language decodes only when looked at,
 * and it comes closer when you stop moving. Nothing is transmitted without your
 * hand on the button.
 */
import dynamic from 'next/dynamic'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { WORK, type ProjectId } from '@/content/work'
import { afterSend, contact, nextOpening, offers, offersNote, profile } from '@/content/profile'
import { labs, openLab } from '@/projects/registry'
import { useStore } from '@/lib/store'
import { CHANNELS, prefersReduced, useApply, useCommission, useCopy, useSiteTwin, useTelegram, useWide } from '../shared'
import { HyperState, SHAPES } from './HyperScene'
import { cipher, Decode, Num, numerals, PROTOCOL, useScan } from './parts'
import './alien.css'

const HyperScene = dynamic(() => import('./HyperScene'), { ssr: false })
const TwinScene = dynamic(() => import('@/twin/TwinScene'), { ssr: false })

type View = { k: 'orbit' } | { k: 'specimen'; id: ProjectId } | { k: 'scan' } | { k: 'protocol' } | { k: 'exchange' } | { k: 'transmit' }

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const GLYPH = ['⏃', '⟒', '⍜', '⋔', '⌖']

const HELP = [
  ['1 … 5 or a name', 'approach a specimen'],
  ['scan', 'what your machine told us'],
  ['protocol', 'our rules, not yours'],
  ['exchange', 'three ways to make contact'],
  ['transmit', 'open a channel to the human'],
  ['translate', 'numerals in base ten, or back'],
  ['whoami', 'who we are reading'],
  ['orbit', 'back to the centre · Esc'],
] as const

export default function AlienSite() {
  const s = useRef<HyperState>(null as unknown as HyperState)
  if (s.current === null) s.current = new HyperState()
  const hud = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const twin = useSiteTwin()
  const wide = useWide()
  const scan = useScan()
  const ten = useStore(numerals, (x) => x.ten)
  const { b, set, links } = useApply('the observatory')
  const { copied, copy } = useCopy()
  const tg = useTelegram()
  const [view, setView] = useState<View>({ k: 'orbit' })
  const [low, setLow] = useState(false)
  const [near, setNear] = useState(false)
  const [hover, setHover] = useState(-1)
  const [cmd, setCmd] = useState('')
  const [log, setLog] = useState<string[]>(['Signal received. Type help, or point at what orbits.'])
  const [toTransmit] = useState(() => () => setView({ k: 'transmit' }))
  useCommission(toTransmit)

  const spec = view.k === 'specimen' ? WORK.find((w) => w.id === view.id)! : null
  const holo = !!spec

  // The organism: centred in orbit, stepped aside when a panel needs the room
  useEffect(() => {
    const S = s.current
    const n = !wide
    S.shiftX = view.k === 'orbit' ? (n ? 0 : 0.6) : n ? 0 : -1.25
    S.shiftY = view.k === 'orbit' ? 0 : n ? 1.3 : 0
    S.dim = view.k === 'orbit' ? 1 : 0.75
  }, [view, wide])

  useEffect(() => {
    const T = twin.current
    // left of the specimen's panel, above the console
    if (wide) T.place(-0.19, -0.035, 1, [0.54, 0.7])
    else T.place(0, -0.32, 1, [0.92, 0.26])
    T.setAmbient(1)
    if (spec) T.setGraph(spec.graph)
  }, [wide, twin, spec])

  // Hovering a specimen in orbit turns the organism into its shape
  useEffect(() => {
    if (view.k !== 'orbit') return
    const S = s.current
    if (hover >= 0) {
      S.morphTarget = hover % SHAPES.length
      S.wTarget = 0.5
      return
    }
    let k = 0
    const iv = window.setInterval(() => {
      k = (k + 1) % SHAPES.length
      S.morphTarget = k
      S.wTarget = 0.6 * Math.sin(k * 1.7)
    }, 7000)
    S.wTarget = 0
    return () => window.clearInterval(iv)
  }, [hover, view.k])

  // The ship: time dilation from how fast the hand moves, stillness, the orbit
  useEffect(() => {
    const S = s.current
    const T = twin.current
    S.reduced = prefersReduced()
    const narrow = () => innerWidth < 900
    const t0 = window.setTimeout(() => setLow(narrow() || (navigator.hardwareConcurrency ?? 8) <= 4), 0)
    let v = 0
    let lx = -1
    let ly = -1
    let lt = performance.now()
    let idleAt = performance.now()
    let isNear = false
    const onMove = (e: PointerEvent) => {
      const now = performance.now()
      if (lx >= 0) v = v * 0.7 + (Math.hypot(e.clientX - lx, e.clientY - ly) / Math.max(0.008, (now - lt) / 1000)) * 0.3
      lx = e.clientX
      ly = e.clientY
      lt = now
      S.mx = e.clientX / innerWidth - 0.5
      S.my = e.clientY / innerHeight - 0.5
      T.point(S.mx * 2, S.my * 2)
      idleAt = now
      // Protocol 05: text bends toward attention
      document.documentElement.style.setProperty('--gx', `${S.mx.toFixed(3)}`)
      document.documentElement.style.setProperty('--gy', `${S.my.toFixed(3)}`)
    }
    const onKey = () => (idleAt = performance.now())
    addEventListener('pointermove', onMove, { passive: true })
    addEventListener('keydown', onKey)
    let raf = 0
    const born = performance.now()
    let ship = 0
    let orbit = 0
    let last = born
    const deg = (a: number) => `${String(Math.round((((a * 180) / Math.PI) % 360) + 360) % 360).padStart(3, '0')}°`
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      v *= Math.pow(0.05, dt)
      // Protocol 02: proper time. c is 4000 px/s of hand.
      const beta = Math.min(0.995, v / 4000)
      const gamma = 1 / Math.sqrt(1 - beta * beta)
      const scale = S.reduced ? 1 : 1 / gamma
      S.timeScale = scale
      T.setTime(scale)
      ship += dt * scale
      orbit += dt * scale * (S.reduced || S.hold ? 0 : 0.07)
      // Protocol 06: stillness draws it closer
      const still = now - idleAt > 9000
      if (still !== isNear) {
        isNear = still
        setNear(still)
      }
      S.dist += ((still ? 4.2 : narrow() ? 8.2 : 5.8) - S.dist) * Math.min(1, dt * 0.8)
      // the specimens, in orbit: an ellipse seen from slightly above, near ones larger and in front
      const r = ring.current
      if (r) {
        const n = narrow()
        const cx = innerWidth * (n ? 0.5 : 0.6)
        const cy = innerHeight * (n ? 0.56 : 0.47)
        const rx = n ? innerWidth * 0.33 : Math.min(innerWidth * 0.27, 440)
        const ry = n ? innerHeight * 0.14 : innerHeight * 0.2
        const items = r.children
        for (let i = 0; i < items.length; i++) {
          const el = items[i] as HTMLElement
          const a = orbit + (i / items.length) * Math.PI * 2
          const z = Math.sin(a)
          const k = 0.78 + 0.22 * (z + 1) * 0.5
          el.style.transform = `translate3d(${(cx + Math.cos(a) * rx).toFixed(1)}px, ${(cy + z * ry).toFixed(1)}px, 0) translate(-50%, -50%) scale(${k.toFixed(3)})`
          el.style.zIndex = String(10 + Math.round(z * 5))
          el.style.opacity = (0.55 + 0.45 * (z + 1) * 0.5).toFixed(2)
        }
      }
      const h = hud.current
      if (h) {
        const put = (key: string, val: string) => {
          const el = h.querySelector(`[data-h="${key}"]`)
          if (el && el.textContent !== val) el.textContent = val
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
      removeEventListener('pointermove', onMove)
      removeEventListener('keydown', onKey)
      cancelAnimationFrame(raf)
    }
  }, [twin])

  // Esc returns to orbit; / or : opens the console
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (labs.get().open) return
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
      if (e.key === 'Escape') {
        setView({ k: 'orbit' })
        input.current?.blur()
      } else if (!typing && (e.key === '/' || e.key === ':')) {
        e.preventDefault()
        input.current?.focus()
      } else if (!typing && /^[1-5]$/.test(e.key)) setView({ k: 'specimen', id: WORK[Number(e.key) - 1]!.id })
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [])

  const say = (...lines: string[]) => setLog((l) => [...l, ...lines].slice(-4))

  const run = (raw: string) => {
    const c = raw.trim().toLowerCase().replace(/^[/:]/, '')
    if (!c) return
    const w = WORK.find(
      (x, i) => c === String(i + 1) || c === x.id || (c.length >= 4 && x.name.toLowerCase().startsWith(c)) || c.includes(x.name.toLowerCase()),
    )
    const to = (v: View, line: string) => {
      setView(v)
      say(`> ${c}`, line)
    }
    if (w) return to({ k: 'specimen', id: w.id }, `Approaching ${w.name}.`)
    if (/^(help|\?|commands)$/.test(c)) return say(`> ${c}`, HELP.map(([k]) => k).join(' · '))
    if (/^(orbit|home|back|exit|centre|center)$/.test(c)) return to({ k: 'orbit' }, 'Back in orbit.')
    if (/^(scan|me|device)$/.test(c)) return to({ k: 'scan' }, 'Scanning the specimen at the controls.')
    if (/^(protocol|rules)$/.test(c)) return to({ k: 'protocol' }, 'Protocol on screen.')
    if (/(price|cost|how much|rate)/.test(c)) return to({ k: 'exchange' }, 'We do not quote before we see the shape. Exchange protocol open.')
    if (/^(exchange|offers?|work together|services?)$/.test(c)) return to({ k: 'exchange' }, 'Exchange protocol open.')
    if (/(transmit|contact|hire|email|whatsapp|telegram|talk)/.test(c)) return to({ k: 'transmit' }, 'Channel open. A human answers.')
    if (/^(translate|ten|base ?10|base ?ten|six|base ?6)$/.test(c)) {
      numerals.set((x) => ({ ten: !x.ten }))
      return say(`> ${c}`, numerals.get().ten ? 'Numerals in your base. We find it crude.' : 'Numerals back in sixes.')
    }
    if (/^(whoami|who|about)$/.test(c)) return say(`> ${c}`, `${profile.name} · ${profile.role} · ${profile.location}`)
    if (/^(revive|run|open)$/.test(c) && spec) {
      say(`> ${c}`, `Reviving ${spec.name}.`)
      return openLab(spec.id)
    }
    if (/(numbers|analy[sz]e|mine|my company)/.test(c) && spec) {
      say(`> ${c}`, `Running ${spec.name} on your colony.`)
      return openLab(spec.id, true)
    }
    say(`> ${c}`, 'Unparsed. Your language has too many words. Try: help')
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    run(cmd)
    setCmd('')
  }

  const filled = [b.offer, b.need, b.stage, b.timeline, b.name, b.company, b.note].filter(Boolean).length
  const chips: [string, string][] =
    view.k === 'specimen'
      ? [
          ['revive', 'Revive'],
          ['analyse', 'On my numbers'],
          ['transmit', 'Transmit'],
          ['orbit', 'Orbit'],
        ]
      : [
          ['scan', 'Scan'],
          ['protocol', 'Protocol'],
          ['exchange', 'Exchange'],
          ['transmit', 'Transmit'],
          ...(view.k === 'orbit' ? [] : ([['orbit', 'Orbit']] as [string, string][])),
        ]

  return (
    <main id="main" className={`xa xa--${view.k} ${near ? 'is-near' : ''}`}>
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
          <span>Numerals</span> <b>{ten ? 'base ten (translated)' : 'base six'}</b>
        </div>
      </div>

      {near && (
        <p className="xa-near" role="status">
          <Decode text="Specimen, you have stopped moving. We came closer to look." />
        </p>
      )}

      {/* The centre: who we are, while in orbit */}
      {view.k === 'orbit' && (
        <header className="xa-title" data-decode>
          <p className="xa-kicker">
            <Decode text={`Signal received · ${profile.name}`} />
          </p>
          <h1>
            <Decode text="the observatory" className="xa-iri" />
          </h1>
          <p className="xa-lede">
            We studied the companies of your species. They leak money, time and trust. One of you builds systems that do not.
            Five of them orbit this ship, alive. Point at one.
          </p>
          <p className="xa-title__tap">Five living systems orbit this ship. Tap one, or speak to the console.</p>
        </header>
      )}

      {/* The specimens in orbit */}
      <nav className={`xa-ring ${view.k === 'orbit' ? '' : 'is-away'}`} aria-label="Specimens in orbit">
        <div ref={ring} onPointerEnter={() => (s.current.hold = true)} onPointerLeave={() => (s.current.hold = false)}>
          {WORK.map((w, i) => (
            <button
              key={w.id}
              className={`xa-beacon ${hover === i ? 'is-on' : ''}`}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(-1)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(-1)}
              onClick={() => run(String(i + 1))}
              tabIndex={view.k === 'orbit' ? 0 : -1}
            >
              <i aria-hidden="true">{GLYPH[i]}</i>
              <span className="xa-beacon__n">
                <Num v={i + 1} />
              </span>
              <b>{w.name}</b>
              <small>{w.claim}</small>
            </button>
          ))}
        </div>
      </nav>

      {/* The panel: whatever the console asked for */}
      {view.k !== 'orbit' && (
        <section className="xa-panel" key={view.k === 'specimen' ? view.id : view.k} aria-live="polite" data-decode>
          {spec && (
            <article>
              <p className="xa-kicker">
                <Decode text={`Specimen ${WORK.indexOf(spec) + 1} · ${spec.discipline}`} />
              </p>
              <h2>
                <Decode text={spec.name} className="xa-iri" />
              </h2>
              <p className="xa-claim">{spec.claim}</p>
              <dl className="xa-field">
                <div>
                  <dt>Habitat</dt>
                  <dd>{spec.sector}</dd>
                </div>
                <div>
                  <dt>Pathology</dt>
                  <dd>{spec.problem}</dd>
                </div>
                <div>
                  <dt>Observed</dt>
                  <dd>{spec.see}</dd>
                </div>
              </dl>
              <dl className="xa-proof">
                {spec.proof.map((p) => (
                  <div key={p.k}>
                    <dt>{p.k}</dt>
                    <dd>{p.v}</dd>
                  </div>
                ))}
              </dl>
              <div className="xa-actions">
                <button className="xa-btn xa-btn--on" onClick={() => openLab(spec.id)}>
                  Revive the specimen →
                </button>
                <button className="xa-btn" onClick={() => openLab(spec.id, true)}>
                  Run it on my colony
                </button>
                <button
                  className="xa-btn"
                  onClick={() => {
                    set({ offer: 'The Build', need: spec.need })
                    setView({ k: 'transmit' })
                  }}
                >
                  We need one
                </button>
              </div>
              <details className="xa-how">
                <summary>Anatomy</summary>
                <p>{spec.how}</p>
              </details>
              <p className="xa-note">The architecture behind this panel is live. Point at a module to read it.</p>
            </article>
          )}

          {view.k === 'scan' && (
            <>
              <p className="xa-kicker">
                <Decode text="Specimen scan · read from your machine, kept on it" />
              </p>
              <h2>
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
              <p className="xa-note">Numbers in base six. Point at one to see it in yours, or type translate.</p>
            </>
          )}

          {view.k === 'protocol' && (
            <>
              <p className="xa-kicker">
                <Decode text="Contact protocol" />
              </p>
              <h2>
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
            </>
          )}

          {view.k === 'exchange' && (
            <>
              <p className="xa-kicker">
                <Decode text="Exchange protocol" />
              </p>
              <h2>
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
                      <div className="xa-go">
                        <button
                          className={`xa-btn ${o.featured ? 'xa-btn--on' : ''}`}
                          onClick={() => {
                            set({ offer: o.name })
                            setView({ k: 'transmit' })
                          }}
                        >
                          {o.cta}
                        </button>
                        <small>
                          {o.note}
                          {o.id === 'build' ? ` Next start: ${nextOpening()}.` : ''}
                        </small>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
              <p className="xa-note">
                {offersNote.price} {offersNote.guarantee}
              </p>
            </>
          )}

          {view.k === 'transmit' && (
            <>
              <p className="xa-kicker">
                <Decode text="Open channel" />
              </p>
              <h2>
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
                    Via email
                  </a>
                  <a className="xa-btn" href={tg.href} target="_blank" rel="noreferrer" onClick={() => tg.send(links.text)}>
                    Via Telegram
                  </a>
                </div>
                <p className="xa-sent" role="status">
                  {tg.sent ? 'Transmission copied. Paste it into the Telegram channel that just opened.' : ''}
                </p>
              </form>
              <ol className="xa-after">
                {afterSend.map((x) => (
                  <li key={x.k}>
                    <b>{x.k}</b> {x.v}
                  </li>
                ))}
              </ol>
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
            </>
          )}
        </section>
      )}

      {/* The console */}
      <form className="xa-console" onSubmit={submit} aria-label="Ship console">
        <ol className="xa-log" aria-live="polite">
          {log.map((l, i) => (
            <li key={`${i}-${l}`} className={l.startsWith('>') ? 'is-you' : ''}>
              {l}
            </li>
          ))}
        </ol>
        <div className="xa-prompt">
          <span aria-hidden="true">⟟</span>
          <input
            ref={input}
            value={cmd}
            onChange={(e) => setCmd(e.target.value)}
            placeholder="speak to the ship · try: help, scan, 3, transmit"
            aria-label="Command"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
          />
          <kbd aria-hidden="true">/</kbd>
        </div>
        <div className="xa-cmds">
          {chips.map(([c, label]) => (
            <button type="button" key={c} onClick={() => run(c)}>
              {label}
            </button>
          ))}
        </div>
      </form>
    </main>
  )
}
