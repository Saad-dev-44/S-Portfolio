'use client'
/**
 * HOW THE ALIEN BUILT IT
 * Not a page: an operating system. It boots, it runs four disciplines as
 * parallel processes, its instruments are apps, and its native script is not
 * yours. A translator is on by default; switch it off to read what it wrote.
 */
import { createElement, lazy, Suspense, useEffect, useRef, useState, type PointerEvent as RPE } from 'react'
import { useStore } from '@/lib/store'
import { computeScore, leads, stageOf } from '@/lib/leads'
import { canGL, tier } from '@/shell/gl'
import { briefLinks, emptyBrief, type Brief } from '@/shell/brief'
import { useToolRoute } from '@/shell/useToolRoute'
import { contact, contactInfo, offers, offersNote, profile } from '@/content/profile'
import { chain, disciplines, method, proof, voice, type DisciplineId } from '@/content/site'
import { META, TOOL_COMPONENTS, TOOL_IDS, type ToolId } from '@/tools/registry'
import { BUILD_COMPONENTS, BUILD_IDS, BUILDS, type BuildId } from '@/builds/registry'
import { proofLines, useProof } from '@/builds/useProof'
import { useBuildRoute } from '@/builds/useBuildRoute'
import { fmtRate } from '@/builds/proof'
import {
  APPS,
  buildOf,
  close,
  focus,
  isBuild,
  isTool,
  open,
  openFrom,
  origins,
  os,
  patch,
  titleOf,
  toolOf,
  topWin,
  transmit,
  widthOf,
  type AppId,
  type Win,
  type WinId,
} from './os'
import { Terminal } from './Terminal'
import { flipScript } from './script'
import './alien.css'

const Organism = lazy(() => import('./Organism'))
const DESK: AppId[] = ['signal', 'specimens', 'channels', 'apps', 'sequence', 'exchange', 'transmit', 'terminal']

export default function AlienSite() {
  const wins = useStore(os, (s) => s.wins)
  const xl = useStore(os, (s) => s.xl)
  const booted = useStore(os, (s) => s.booted)
  const [gl] = useState(canGL)
  const [low] = useState(() => tier() === 'low')
  const [tool, setTool] = useToolRoute()
  const [build, setBuild] = useBuildRoute()
  const rootRef = useRef<HTMLDivElement>(null)

  // a shared #tool- or #build- link opens that app as a window
  useEffect(() => {
    if (tool) open(`tool:${tool}`)
  }, [tool])
  useEffect(() => {
    if (build) open(`build:${build}`)
  }, [build])

  // Esc closes whatever is on top
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const t = topWin()
      if (t) {
        close(t.id)
        if (isTool(t.id) && toolOf(t.id) === tool) setTool(null)
        if (isBuild(t.id) && buildOf(t.id) === build) setBuild(null)
      }
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [tool, setTool, build, setBuild])

  // the OS forgets its windows when you leave it, as an OS would
  useEffect(() => () => os.set({ wins: [], booted: false }), [])

  const topZ = wins.reduce((m, w) => (w.min ? m : Math.max(m, w.z)), 0)
  const raw = xl ? undefined : ''

  return (
    <div className="as" ref={rootRef} data-xl={xl ? 'on' : 'off'}>
      <h1 className="sr-only">
        {profile.name}, the expert: {profile.role}. {voice.alien.sub}
      </h1>
      <p className="sr-only">
        Contact: {contactInfo.email}, phone and WhatsApp {contactInfo.phoneDisplay}.
      </p>

      <div className="as-void" aria-hidden="true">
        <i className="as-void__stars" />
        <i className="as-void__grid" />
      </div>
      <div className="as-organism" aria-hidden="true">
        {gl ? (
          <Suspense fallback={<i className="as-organism__still" />}>
            <Organism low={low} />
          </Suspense>
        ) : (
          <i className="as-organism__still" />
        )}
      </div>

      <Bar />

      <nav className="as-desk" aria-label="Applications" data-xs data-raw={raw}>
        <div className="as-desk__intro">
          <p className="as-k">{voice.alien.kicker}</p>
          <p className="as-desk__h">
            {voice.alien.title[0]}
            <br />
            <span>{voice.alien.title[1]}</span>
          </p>
        </div>
        <ul>
          {DESK.map((id) => (
            <li key={id}>
              <button
                className="as-icon"
                onClick={(e) => openFrom(id, e.currentTarget)}
                aria-label={`${APPS[id].title}: ${APPS[id].hint}`}
              >
                <span className="as-icon__g" aria-hidden="true">
                  {APPS[id].glyph}
                </span>
                <span className="as-icon__t">{APPS[id].title}</span>
                <span className="as-icon__h">{APPS[id].hint}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="as-wins">
        {wins.map((w) => (
          <Window
            key={w.id}
            w={w}
            top={w.z === topZ}
            raw={raw}
            onClose={() => {
              close(w.id)
              if (isTool(w.id) && toolOf(w.id) === tool) setTool(null)
              if (isBuild(w.id) && buildOf(w.id) === build) setBuild(null)
            }}
          />
        ))}
      </div>

      <div className="as-scan" aria-hidden="true" />
      {!booted && <Boot />}
      <FirstContact />
    </div>
  )
}

/* ── boot ─────────────────────────────────────────────────────────────── */
const BOOT = [
  ['XENO/OS', 'build ∞'],
  ['locating operator', profile.name.toLowerCase()],
  ['mounting disciplines', '4 of 4, in parallel'],
  ['handoffs between them', '0'],
  ['instruments', `${TOOL_IDS.length} apps, live`],
  ['translator', 'engaged'],
]

function Boot() {
  const [n, setN] = useState(() => {
    let seen = false
    try {
      seen = sessionStorage.getItem('as.boot') === '1'
    } catch {
      /* private mode */
    }
    return seen || matchMedia('(prefers-reduced-motion: reduce)').matches ? BOOT.length + 2 : 0
  })
  useEffect(() => {
    if (n > BOOT.length + 1) {
      try {
        sessionStorage.setItem('as.boot', '1')
      } catch {
        /* private mode */
      }
      os.set({ booted: true })
      if (!os.get().wins.length) {
        if (innerWidth >= 760) open('signal')
      }
      return
    }
    const t = window.setTimeout(() => setN((x) => x + 1), n === 0 ? 250 : 300)
    return () => clearTimeout(t)
  }, [n])
  const skip = () => setN(BOOT.length + 2)
  return (
    <div
      className="as-boot"
      role="status"
      aria-label="Booting"
      onClick={skip}
      onKeyDown={skip}
      tabIndex={-1}
      data-out={n > BOOT.length ? '' : undefined}
    >
      <ol>
        {BOOT.slice(0, n).map(([k, v], i) => (
          <li key={k} className={i < n - 1 ? 'is-read' : ''}>
            <span>{k}</span>
            <i />
            <b>{v}</b>
          </li>
        ))}
      </ol>
      <p className="as-boot__skip">click to skip</p>
    </div>
  )
}

/* ── top bar ──────────────────────────────────────────────────────────── */
function Bar() {
  const wins = useStore(os, (s) => s.wins)
  const xl = useStore(os, (s) => s.xl)
  const lead = useStore(leads, (s) => s)
  const stage = stageOf(computeScore(lead).total).name
  const [busy, setBusy] = useState(false)
  const toggle = async () => {
    if (busy) return
    setBusy(true)
    await flipScript(!xl)
    setBusy(false)
  }
  return (
    <header className="as-bar" data-xs data-raw={xl ? undefined : ''}>
      <span className="as-bar__brand">
        <b aria-hidden="true">⟁</b> XENO/OS <span>· S. Bhalil, the expert</span>
      </span>
      <ul className="as-bar__procs" aria-label="Running">
        {wins.map((w) => (
          <li key={w.id}>
            <button
              className={w.min ? 'is-min' : ''}
              onClick={() => (w.min ? focus(w.id) : patch(w.id, { min: true }))}
            >
              {titleOf(w.id)}
            </button>
          </li>
        ))}
      </ul>
      <Vitals />
      <span className="as-bar__obs" title="How warm this visit reads to the lead engine">
        observer · {stage.toLowerCase()}
      </span>
      <button
        className="as-bar__xl"
        role="switch"
        aria-checked={xl}
        onClick={toggle}
        title="Switch the translator off to read the OS in its own script. Hover anything to decode it."
      >
        <i aria-hidden="true" />
        translator {xl ? 'on' : 'off'}
      </button>
    </header>
  )
}

/* ── window ───────────────────────────────────────────────────────────── */
function Window({ w, top, raw, onClose }: { w: Win; top: boolean; raw: string | undefined; onClose: () => void }) {
  const ref = useRef<HTMLElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const own = ref.current?.querySelector<HTMLElement>('[data-autofocus]')
    ;(own ?? titleRef.current)?.focus({ preventScroll: true })
  }, [])
  // grow out of whatever summoned it: the icon, the card, the specimen
  useEffect(() => {
    const el = ref.current
    const from = origins.get(w.id)
    origins.delete(w.id)
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const to = el.getBoundingClientRect()
    const kf = from
      ? [
          {
            transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`,
            opacity: 0.2,
            filter: 'blur(6px) hue-rotate(80deg)',
            clipPath: 'inset(0 round 40px)',
          },
          { transform: 'none', opacity: 1, filter: 'blur(0) hue-rotate(0deg)', clipPath: 'inset(0 round 14px)' },
        ]
      : [
          { transform: 'scale(0.94) translateY(14px)', opacity: 0, filter: 'blur(4px)' },
          { transform: 'none', opacity: 1, filter: 'blur(0)' },
        ]
    el.style.transformOrigin = 'top left'
    const a = el.animate(kf, { duration: from ? 520 : 320, easing: 'cubic-bezier(.2,.9,.2,1)' })
    a.onfinish = () => (el.style.transformOrigin = '')
  }, [w.id])

  const drag = (e: RPE<HTMLElement>) => {
    const el = ref.current
    if (!el || w.max || innerWidth < 760 || (e.target as HTMLElement).closest('button')) return
    e.preventDefault()
    const sx = e.clientX - w.x
    const sy = e.clientY - w.y
    const bar = e.currentTarget
    bar.setPointerCapture(e.pointerId)
    el.classList.add('is-drag')
    let x = w.x
    let y = w.y
    const move = (ev: PointerEvent) => {
      x = Math.max(-el.offsetWidth + 120, Math.min(innerWidth - 80, ev.clientX - sx))
      y = Math.max(44, Math.min(innerHeight - 60, ev.clientY - sy))
      el.style.left = `${x}px`
      el.style.top = `${y}px`
    }
    const up = () => {
      bar.removeEventListener('pointermove', move)
      bar.removeEventListener('pointerup', up)
      bar.removeEventListener('pointercancel', up)
      el.classList.remove('is-drag')
      patch(w.id, { x, y })
    }
    bar.addEventListener('pointermove', move)
    bar.addEventListener('pointerup', up)
    bar.addEventListener('pointercancel', up)
  }

  const title = titleOf(w.id)
  const glyph = isTool(w.id) ? META[toolOf(w.id)].code : isBuild(w.id) ? BUILDS[buildOf(w.id)].code : APPS[w.id].glyph
  return (
    <section
      ref={ref}
      className={`as-win ${top ? 'is-top' : ''} ${w.max ? 'is-max' : ''} ${isTool(w.id) || isBuild(w.id) ? 'is-tool' : ''}`}
      style={{
        left: w.x,
        top: w.y,
        width: `min(${widthOf(w.id)}px, calc(100vw - 140px))`,
        maxHeight: `max(280px, calc(100vh - ${w.y + 100}px))`,
        zIndex: w.z,
        display: w.min ? 'none' : undefined,
      }}
      onPointerDown={() => focus(w.id)}
      aria-labelledby={`win-${w.id}`}
    >
      <header className="as-win__bar" onPointerDown={drag} onDoubleClick={() => patch(w.id, { max: !w.max })}>
        <span className="as-win__g" aria-hidden="true">
          {glyph}
        </span>
        <h2 className="as-win__t" id={`win-${w.id}`} ref={titleRef} tabIndex={-1} data-xs data-raw={raw}>
          {title}
        </h2>
        <span className="as-win__pid" aria-hidden="true">
          pid {pid(w.id)}
        </span>
        <div className="as-win__ctl">
          <button onClick={() => patch(w.id, { min: true })} aria-label={`Minimise ${title}`}>
            <i className="m" />
          </button>
          <button
            onClick={() => patch(w.id, { max: !w.max })}
            aria-label={w.max ? `Restore ${title}` : `Maximise ${title}`}
          >
            <i className="x" />
          </button>
          <button onClick={onClose} aria-label={`Close ${title}`}>
            <i className="c" />
          </button>
        </div>
      </header>
      <div className="as-win__body" data-xs data-raw={raw}>
        <Body id={w.id} />
      </div>
    </section>
  )
}

function pid(id: WinId) {
  let h = 7
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 9973
  return String(h).padStart(4, '0')
}

function Body({ id }: { id: WinId }) {
  if (isTool(id)) return <ToolApp id={toolOf(id)} />
  if (isBuild(id)) return <SpecimenApp id={buildOf(id)} />
  switch (id) {
    case 'signal':
      return <SignalApp />
    case 'specimens':
      return <SpecimensApp />
    case 'channels':
      return <ChannelsApp />
    case 'apps':
      return <AppsApp />
    case 'sequence':
      return <SequenceApp />
    case 'exchange':
      return <ExchangeApp />
    case 'transmit':
      return <TransmitHost />
    case 'terminal':
      return <Terminal />
  }
}

/* ── apps ─────────────────────────────────────────────────────────────── */
function SignalApp() {
  return (
    <div className="as-signal">
      <p className="as-k">{voice.alien.kicker}</p>
      <p className="as-signal__h">
        {voice.alien.title[0]}
        <br />
        <span>{voice.alien.title[1]}</span>
      </p>
      <p className="as-signal__sub">{voice.alien.sub}</p>
      <Scope />
      <dl className="as-proof">
        {proof.map((p) => (
          <div key={p.l}>
            <dt>{p.l}</dt>
            <dd>{p.v}</dd>
          </div>
        ))}
      </dl>
      <div className="as-row">
        <button className="as-btn as-btn--on" onClick={() => open('apps')}>
          Launch the apps
        </button>
        <button className="as-btn" onClick={() => open('channels')}>
          Read the channels
        </button>
        <button className="as-btn" onClick={() => transmit(null)}>
          Transmit a brief
        </button>
      </div>
      <p className="as-fine">
        {profile.name} · {profile.role} · {profile.location} · {profile.availability}
      </p>
    </div>
  )
}

const TRACE = ['#3dffd0', '#8f7cff', '#ffb547', '#ff6bd6']

/** Four disciplines as four live processes. Each line has its own temperament. */
function Scope() {
  const ref = useRef<HTMLCanvasElement>(null)
  const [load, setLoad] = useState([71, 64, 38, 82])
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const ctx = c.getContext('2d')
    if (!ctx) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let last = 0
    let walk = 0
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw)
      if (t - last < 33 && !reduce) return
      last = t
      const dpr = Math.min(2, devicePixelRatio || 1)
      const w = c.clientWidth
      const h = c.clientHeight
      if (c.width !== w * dpr) {
        c.width = w * dpr
        c.height = h * dpr
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const lane = h / 4
      const s = t / 1000
      for (let k = 0; k < 4; k++) {
        const mid = lane * k + lane / 2
        ctx.strokeStyle = 'rgba(61,255,208,0.08)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(0, mid)
        ctx.lineTo(w, mid)
        ctx.stroke()
        ctx.strokeStyle = TRACE[k]
        ctx.lineWidth = 1.6
        ctx.shadowColor = TRACE[k]
        ctx.shadowBlur = 8
        ctx.beginPath()
        let rw = walk
        for (let x = 0; x <= w; x += 3) {
          const u = x / w
          const ph = u * 14 - s * 2.2
          let y = 0
          if (k === 0) y = Math.sign(Math.sin(ph)) * 0.55 + Math.sin(ph * 9) * 0.04 // architecture: square, steady
          if (k === 1) y = Math.sin(ph * 1.7) * 0.35 + (Math.sin(ph * 13.1) * Math.sin(ph * 0.7 + s)) ** 3 * 0.9 // AI: bursts
          if (k === 2) {
            rw += Math.sin(x * 12.9898 + Math.floor(s * 6)) * 0.09
            y = Math.max(-1, Math.min(1, rw * 0.5)) // markets: a walk
          }
          if (k === 3) y = ((((u * 3 - s * 0.35) % 1) + 1) % 1) * 1.6 - 0.8 // revenue: a compounding saw
          const py = mid - y * lane * 0.36
          if (x === 0) ctx.moveTo(x, py)
          else ctx.lineTo(x, py)
        }
        ctx.stroke()
        ctx.shadowBlur = 0
      }
      walk = Math.sin(s * 0.3) * 0.6
      if (reduce) cancelAnimationFrame(raf)
    }
    raf = requestAnimationFrame(draw)
    const i = window.setInterval(
      () => setLoad((l) => l.map((v) => Math.max(22, Math.min(97, Math.round(v + (Math.random() - 0.5) * 9))))),
      1400,
    )
    return () => {
      cancelAnimationFrame(raf)
      clearInterval(i)
    }
  }, [])
  return (
    <figure className="as-scope">
      <figcaption className="sr-only">Four disciplines running as parallel processes.</figcaption>
      <ol className="as-scope__labels">
        {disciplines.map((d, i) => (
          <li key={d.id} style={{ ['--c' as string]: TRACE[i] }}>
            <span>{d.n}</span> {d.name}
            <b>{load[i]}%</b>
          </li>
        ))}
      </ol>
      <canvas ref={ref} aria-hidden="true" />
    </figure>
  )
}

function ChannelsApp() {
  const [sel, setSel] = useState<DisciplineId>('arch')
  const d = disciplines.find((x) => x.id === sel) ?? disciplines[0]
  const i = disciplines.indexOf(d)
  return (
    <div className="as-ch">
      <div className="as-ch__list" role="tablist" aria-label="Channels">
        {disciplines.map((x, k) => (
          <button
            key={x.id}
            role="tab"
            aria-selected={x.id === sel}
            onClick={() => setSel(x.id)}
            style={{ ['--c' as string]: TRACE[k] }}
          >
            <span>ch {x.n}</span>
            {x.name}
            <em>{x.level}</em>
          </button>
        ))}
      </div>
      <div className="as-ch__body" role="tabpanel" key={d.id} style={{ ['--c' as string]: TRACE[i] }}>
        <p className="as-k">
          channel {d.n} · clearance: {d.level.toLowerCase()}
        </p>
        <p className="as-ch__promise">{d.promise}</p>
        <ul className="as-list">
          {d.owns.map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ul>
        <p className="as-ch__deliver">
          <span>output</span> {d.deliver}
        </p>
        <div className="as-row">
          {d.tools.map((t) => (
            <button key={t} className="as-btn" onClick={() => open(`tool:${t}`)}>
              <span aria-hidden="true">▸</span> run {META[t].name}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

const PILLARS = ['All', ...Array.from(new Set(TOOL_IDS.map((t) => META[t].pillar)))]

function AppsApp() {
  const [f, setF] = useState('All')
  const ids = TOOL_IDS.filter((t) => f === 'All' || META[t].pillar === f)
  return (
    <div className="as-apps">
      <p className="as-apps__lede">
        Ten instruments that answer real questions with real maths. Each one opens as its own process. Your numbers
        never leave this device.
      </p>
      <div className="as-chips" role="group" aria-label="Filter apps">
        {PILLARS.map((p) => (
          <button key={p} aria-pressed={f === p} onClick={() => setF(p)}>
            {p}
          </button>
        ))}
      </div>
      <ul className="as-apps__grid">
        {ids.map((t) => (
          <li key={t}>
            <button onClick={(e) => openFrom(`tool:${t}`, e.currentTarget)}>
              <Sigil id={t} />
              <span className="as-apps__n">{META[t].name}</span>
              <span className="as-apps__a">{META[t].ask}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Every app gets a sigil drawn from its own name: same name, same mark, on every machine. */
function Sigil({ id }: { id: string }) {
  let h = 2166136261
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const r = (k: number) => ((h >>> (k * 3)) & 7) / 7
  const sides = 3 + Math.round(r(0) * 4)
  const poly = (rad: number, rot: number) =>
    Array.from({ length: sides }, (_, i) => {
      const a = rot + (i / sides) * Math.PI * 2
      return `${(Math.cos(a) * rad).toFixed(1)},${(Math.sin(a) * rad).toFixed(1)}`
    }).join(' ')
  const dots = 2 + Math.round(r(2) * 4)
  return (
    <svg className="as-sigil" viewBox="-30 -30 60 60" aria-hidden="true">
      <circle r="27" className="o" />
      <polygon points={poly(22, r(1) * Math.PI)} />
      <polygon points={poly(12, r(3) * Math.PI + Math.PI / sides)} className="i" />
      {Array.from({ length: dots }, (_, i) => {
        const a = (i / dots) * Math.PI * 2 + r(4)
        return <circle key={i} cx={Math.cos(a) * 27} cy={Math.sin(a) * 27} r="2.2" className="d" />
      })}
      <circle r="3" className="d" />
    </svg>
  )
}

function SequenceApp() {
  const n = chain.steps.length
  return (
    <div className="as-seq">
      <p className="as-seq__lede">
        Most work dies in the handoff. This one never changes hands: the same mind diagnoses, designs, builds, prices
        and sells.
      </p>
      <div className="as-seq__track" style={{ ['--n' as string]: n }}>
        <ol className="as-seq__steps">
          {chain.steps.map((s, i) => (
            <li key={s.k} style={{ ['--i' as string]: i }}>
              <b>{s.k}</b>
              <span>{s.note}</span>
            </li>
          ))}
        </ol>
        {chain.stops.map((s) => (
          <div
            key={s.who}
            className="as-seq__lane"
            style={{ ['--a' as string]: s.from, ['--b' as string]: s.to }}
            aria-label={`${s.who}: stops after ${chain.steps[s.to].k}`}
          >
            <span>{s.who}</span>
            <i aria-hidden="true">✕ stops</i>
          </div>
        ))}
        <div className="as-seq__lane is-me" style={{ ['--a' as string]: 0, ['--b' as string]: n - 1 }}>
          <span>{profile.first}</span>
          <i aria-hidden="true">→ continues</i>
          <em className="as-seq__packet" aria-hidden="true" />
        </div>
      </div>
      <ol className="as-seq__method">
        {method.map((m) => (
          <li key={m.n}>
            <span className="as-k">
              phase {m.n} · {m.time}
            </span>
            <b>{m.title}</b>
            <p>{m.body}</p>
          </li>
        ))}
      </ol>
    </div>
  )
}

function ExchangeApp() {
  return (
    <div className="as-ex">
      <ul className="as-ex__grid">
        {offers.map((o) => (
          <li key={o.id} className={o.featured ? 'is-on' : ''}>
            <p className="as-k">{o.featured ? 'most requested' : 'contract'}</p>
            <p className="as-ex__n">{o.name}</p>
            <p className="as-ex__p">
              {o.price}
              <span>{o.cadence}</span>
            </p>
            <p className="as-ex__pitch">{o.pitch}</p>
            <ul className="as-list">
              {o.items.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
            <button
              className={`as-btn ${o.featured ? 'as-btn--on' : ''}`}
              onClick={() => transmit({ note: `Interested in: ${o.name} (${o.price} ${o.cadence}).` })}
            >
              {o.cta}
            </button>
          </li>
        ))}
      </ul>
      <p className="as-ex__g">{offersNote.guarantee}</p>
      <p className="as-fine">{offersNote.fine}</p>
    </div>
  )
}

function TransmitHost() {
  const n = useStore(os, (s) => s.preset)
  return <Transmit key={n ? JSON.stringify(n) : 'blank'} />
}

const CHOICES: { k: 'need' | 'budget' | 'timeline'; label: string; opts: string[] }[] = [
  { k: 'need', label: 'Objective', opts: contact.needs },
  { k: 'budget', label: 'Energy budget', opts: contact.budgets },
  { k: 'timeline', label: 'Window', opts: contact.timelines },
]

function Transmit() {
  const [b, setB] = useState<Brief>(() => ({ ...emptyBrief, ...(os.get().preset ?? {}) }))
  const set = (k: keyof Brief, v: string) => setB((s) => ({ ...s, [k]: v }))
  const links = briefLinks(b, 'XENO/OS')
  return (
    <div className="as-tx">
      {CHOICES.map((c) => (
        <fieldset key={c.k} className="as-tx__set">
          <legend className="as-k">{c.label}</legend>
          <div className="as-chips">
            {c.opts.map((o) => (
              <button key={o} type="button" aria-pressed={b[c.k] === o} onClick={() => set(c.k, b[c.k] === o ? '' : o)}>
                {o}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="as-tx__fields">
        <label>
          <span className="as-k">Designation</span>
          <input
            value={b.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="Your name"
            autoComplete="name"
          />
        </label>
        <label>
          <span className="as-k">Collective</span>
          <input
            value={b.company}
            onChange={(e) => set('company', e.target.value)}
            placeholder="Company (optional)"
            autoComplete="organization"
          />
        </label>
        <label className="is-wide">
          <span className="as-k">Message</span>
          <textarea
            value={b.note}
            onChange={(e) => set('note', e.target.value)}
            rows={3}
            placeholder="The number you need to move, and what has been tried."
          />
        </label>
      </div>
      <div className="as-tx__payload">
        <span className="as-k">payload preview</span>
        <pre>{links.text}</pre>
      </div>
      <div className="as-row">
        <a className="as-btn as-btn--on" href={links.mail}>
          Transmit by email
        </a>
        <a className="as-btn" href={links.whatsapp} target="_blank" rel="noreferrer">
          WhatsApp
        </a>
        <a className="as-btn" href={links.telegram} target="_blank" rel="noreferrer">
          Telegram
        </a>
      </div>
      <p className="as-fine">
        Direct line: <a href={`mailto:${contactInfo.email}`}>{contactInfo.email}</a> ·{' '}
        <a href={contactInfo.phoneHref}>{contactInfo.phoneDisplay}</a>. Nothing leaves until you press a button.
      </p>
    </div>
  )
}

function ToolApp({ id }: { id: ToolId }) {
  return (
    <div className="as-tool">
      <div className="as-tool__h">
        <p className="as-tool__ask">“{META[id].ask}”</p>
        <button
          className="as-btn"
          onClick={() => transmit({ note: `Ran ${META[id].name}. I want it on our numbers.` })}
        >
          Run it on my numbers
        </button>
      </div>
      <p className="as-fine as-tool__note">
        The translator never touches an instrument: maths reads the same on every planet.
      </p>
      <Suspense fallback={<p className="as-k as-tool__load">spinning up {META[id].name}…</p>}>
        {createElement(TOOL_COMPONENTS[id])}
      </Suspense>
    </div>
  )
}

/* ── vitals: what the specimens measured on this machine ─────────────── */
function Vitals() {
  const p = useProof()
  return (
    <button
      className="as-vitals"
      data-state={p.state}
      onClick={(e) => openFrom('specimens', e.currentTarget)}
      title="Measured on this device by the four builds. Open Specimens."
    >
      <i aria-hidden="true" />
      {p.orders ? (
        <>
          {fmtRate(p.orders)} ord/s · {p.events ? `${fmtRate(p.events)} ev/s` : '…'} ·{' '}
          {p.recall ? `${Math.round(p.recall * 100)}% recall` : '…'}
        </>
      ) : (
        'measuring this machine…'
      )}
    </button>
  )
}

/* ── specimens: the four builds, alive ────────────────────────────────── */
const SPECIMEN_NOTE: Record<BuildId, string> = {
  helm: 'Feeds on orders. Matches them oldest first, at the best price, and refuses anything past its limits.',
  oracle: 'Reads everything on this site and answers questions about it, citing where it read each answer.',
  relay: 'A colony of partitions. Kill one of its consumers and the others absorb the load without losing an event.',
  closer: 'Turns five answers about a business into three priced options and a proposal. It hunts for revenue.',
}

function SpecimensApp() {
  const p = useProof()
  const lines = proofLines(p)
  return (
    <div className="as-spec">
      <p className="as-spec__lede">
        Four builds, kept alive on this machine. They are not screenshots of client work: they are the work, running in
        your browser. Their vital signs were measured on your device a moment ago.
      </p>
      <ul className="as-spec__grid">
        {BUILD_IDS.map((id) => {
          const l = lines.find((x) => x.id === id)!
          return (
            <li key={id}>
              <button onClick={(e) => openFrom(`build:${id}`, e.currentTarget)}>
                <span className="as-spec__top">
                  <Sigil id={`build-${id}`} />
                  <span className="as-spec__vital">
                    <b>{l.value}</b>
                    <span>{l.unit}</span>
                  </span>
                </span>
                <span className="as-spec__n">
                  {BUILDS[id].code} · {BUILDS[id].name}
                </span>
                <span className="as-spec__d">{SPECIMEN_NOTE[id]}</span>
                <span className="as-spec__go">wake it →</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function SpecimenApp({ id }: { id: BuildId }) {
  const b = BUILDS[id]
  return (
    <div className="as-tool">
      <div className="as-tool__h">
        <p className="as-tool__ask">“{b.ask}”</p>
        <button
          className="as-btn"
          onClick={() => transmit({ note: `Woke ${b.name}. I want one of these built for us.` })}
        >
          Grow one for us
        </button>
      </div>
      <div className="as-anat">
        <section>
          <h3 className="as-k">Function</h3>
          <p>{b.what}</p>
          <h3 className="as-k">Why it exists</h3>
          <p>{b.problem}</p>
        </section>
        <section>
          <h3 className="as-k">Anatomy</h3>
          <ol>
            {b.architecture.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ol>
        </section>
        <section>
          <h3 className="as-k">Adaptations</h3>
          {b.decisions.map((d) => (
            <p key={d.d}>
              <b>{d.d}.</b> {d.why}
            </p>
          ))}
          <p className="as-fine">tissue: {b.source}</p>
        </section>
      </div>
      <Suspense fallback={<p className="as-k as-tool__load">waking {b.name}…</p>}>
        {createElement(BUILD_COMPONENTS[id])}
      </Suspense>
    </div>
  )
}

/* ── first contact: once per visit, after the boot ───────────────────── */
const GLYPHS = '⟁⌬◇⌁≋◉⟿⊹⋔⌖⍜⎔⏃⏚⟟⟒'
function FirstContact() {
  const booted = useStore(os, (s) => s.booted)
  const [state, setState] = useState<'wait' | 'on' | 'done'>(() => {
    try {
      return sessionStorage.getItem('as.contact') === '1' ? 'done' : 'wait'
    } catch {
      return 'done'
    }
  })
  useEffect(() => {
    if (!booted || state !== 'wait') return
    const t = window.setTimeout(() => setState('on'), 500)
    return () => clearTimeout(t)
  }, [booted, state])
  useEffect(() => {
    if (state !== 'on') return
    try {
      sessionStorage.setItem('as.contact', '1')
    } catch {
      /* private mode */
    }
    const t = window.setTimeout(() => setState('done'), 6500)
    return () => clearTimeout(t)
  }, [state])
  if (state !== 'on') return null
  return (
    <div className="as-contact" role="status" onClick={() => setState('done')}>
      <p className="as-contact__h">
        <Decode text="Hello, observer." />
      </p>
      <p className="as-contact__s">
        <Decode text="Four specimens are alive on this machine. They measured it while you read this." delay={900} />
      </p>
      <button
        className="as-btn"
        onClick={(e) => {
          e.stopPropagation()
          setState('done')
          openFrom('specimens', e.currentTarget)
        }}
      >
        Show me the specimens
      </button>
    </div>
  )
}

function Decode({ text, delay = 0 }: { text: string; delay?: number }) {
  const [k, setK] = useState(-Math.round(delay / 30))
  useEffect(() => {
    const id = window.setInterval(() => setK((x) => (x > text.length + 8 ? x : x + 1)), 30)
    return () => clearInterval(id)
  }, [text])
  const shown = text
    .split('')
    .map((c, i) => (i < k - 8 || c === ' ' ? c : i < k ? GLYPHS[(i * 7 + k) % GLYPHS.length] : ''))
    .join('')
  return (
    <>
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{text}</span>
    </>
  )
}
