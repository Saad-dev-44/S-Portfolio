import { useEffect, useRef, useState, type RefObject } from 'react'
import { hero, profile } from '../content/profile'
import { useCanvas, useInView, useLoop, useReducedMotion } from '../lib/hooks'
import { ui } from '../lib/store'
import { X } from '../components/XRay'

type N = { x: number; y: number; vx: number; vy: number; hub: boolean; pulse: number; id: number }
type P = { a: number; b: number; t: number; dur: number }

/** A living system graph: nodes drift, connect, and pass "leads" (packets) between hubs. */
function HeroCanvas() {
  const ref = useRef<HTMLCanvasElement>(null)
  const size = useCanvas(ref)
  const visible = useInView(ref)
  const reduced = useReducedMotion()
  const st = useRef<{ nodes: N[]; packets: P[]; w: number; h: number; spawn: number; mx: number; my: number; mOn: boolean }>({
    nodes: [],
    packets: [],
    w: 0,
    h: 0,
    spawn: 0,
    mx: -9999,
    my: -9999,
    mOn: false,
  })

  useEffect(() => {
    const c = ref.current
    if (!c) return
    const move = (e: PointerEvent) => {
      const r = c.getBoundingClientRect()
      st.current.mx = e.clientX - r.left
      st.current.my = e.clientY - r.top
      st.current.mOn = e.clientY >= r.top && e.clientY <= r.bottom
    }
    const leave = () => (st.current.mOn = false)
    addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerleave', leave)
    return () => {
      removeEventListener('pointermove', move)
      document.removeEventListener('pointerleave', leave)
    }
  }, [])

  const init = (w: number, h: number) => {
    const s = st.current
    const count = Math.round(Math.max(28, Math.min(110, (w * h) / 15000)))
    s.nodes = Array.from({ length: count }, (_, i) => {
      const a = Math.random() * Math.PI * 2
      const sp = 4 + Math.random() * 10
      return { x: Math.random() * w, y: Math.random() * h, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, hub: i % 9 === 0, pulse: 0, id: i }
    })
    s.packets = []
    s.w = w
    s.h = h
  }

  const draw = (dt: number) => {
    const c = ref.current
    const ctx = c?.getContext('2d')
    const { w, h } = size.current
    if (!c || !ctx || w === 0) return
    const s = st.current
    if (Math.abs(s.w - w) > 40 || Math.abs(s.h - h) > 40 || s.nodes.length === 0) init(w, h)
    ctx.clearRect(0, 0, w, h)
    const maxD = Math.min(170, 90 + w / 18)
    const nodes = s.nodes

    // physics
    for (const n of nodes) {
      if (s.mOn) {
        const dx = s.mx - n.x
        const dy = s.my - n.y
        const d = Math.hypot(dx, dy)
        if (d < 220 && d > 1) {
          n.vx += (dx / d) * 18 * dt
          n.vy += (dy / d) * 18 * dt
        }
      }
      const sp = Math.hypot(n.vx, n.vy)
      const target = 9
      if (sp > target) {
        n.vx *= 1 - 0.8 * dt
        n.vy *= 1 - 0.8 * dt
      }
      n.x += n.vx * dt
      n.y += n.vy * dt
      if (n.x < 0 || n.x > w) n.vx *= -1
      if (n.y < 0 || n.y > h) n.vy *= -1
      n.x = Math.max(0, Math.min(w, n.x))
      n.y = Math.max(0, Math.min(h, n.y))
      n.pulse = Math.max(0, n.pulse - dt * 0.9)
    }

    // edges
    const edges: [number, number][] = []
    ctx.lineWidth = 1
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i]
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j]
        const dx = a.x - b.x
        const dy = a.y - b.y
        const d2 = dx * dx + dy * dy
        if (d2 < maxD * maxD) {
          const d = Math.sqrt(d2)
          const al = (1 - d / maxD) * 0.2
          ctx.strokeStyle = `rgba(237,237,234,${al})`
          ctx.beginPath()
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
          ctx.stroke()
          edges.push([i, j])
        }
      }
    }

    // cursor links
    if (s.mOn) {
      for (const n of nodes) {
        const d = Math.hypot(n.x - s.mx, n.y - s.my)
        if (d < 200) {
          ctx.strokeStyle = `rgba(255,90,31,${(1 - d / 200) * 0.45})`
          ctx.beginPath()
          ctx.moveTo(s.mx, s.my)
          ctx.lineTo(n.x, n.y)
          ctx.stroke()
        }
      }
    }

    // packets
    s.spawn -= dt
    if (s.spawn <= 0 && edges.length) {
      s.spawn = 0.09 + Math.random() * 0.14
      const [i, j] = edges[(Math.random() * edges.length) | 0]
      const flip = Math.random() < 0.5
      const a = flip ? j : i
      const b = flip ? i : j
      const d = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].y - nodes[b].y)
      s.packets.push({ a, b, t: 0, dur: Math.max(0.35, d / 150) })
    }
    ctx.save()
    for (let k = s.packets.length - 1; k >= 0; k--) {
      const p = s.packets[k]
      p.t += dt / p.dur
      const A = nodes[p.a]
      const B = nodes[p.b]
      if (!A || !B || p.t >= 1) {
        if (B && p.t >= 1) {
          if (B.hub) B.pulse = 1
          // hop onward sometimes — leads travel through the system
          if (Math.random() < 0.55) {
            const nexts = edges.filter(([i, j]) => i === p.b || j === p.b)
            if (nexts.length) {
              const [i, j] = nexts[(Math.random() * nexts.length) | 0]
              const nb = i === p.b ? j : i
              if (nb !== p.a) {
                const d = Math.hypot(nodes[nb].x - B.x, nodes[nb].y - B.y)
                s.packets.push({ a: p.b, b: nb, t: 0, dur: Math.max(0.35, d / 150) })
              }
            }
          }
        }
        s.packets.splice(k, 1)
        continue
      }
      const x = A.x + (B.x - A.x) * p.t
      const y = A.y + (B.y - A.y) * p.t
      const tx = A.x + (B.x - A.x) * Math.max(0, p.t - 0.18)
      const ty = A.y + (B.y - A.y) * Math.max(0, p.t - 0.18)
      const g = ctx.createLinearGradient(tx, ty, x, y)
      g.addColorStop(0, 'rgba(255,90,31,0)')
      g.addColorStop(1, 'rgba(255,90,31,0.9)')
      ctx.strokeStyle = g
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(tx, ty)
      ctx.lineTo(x, y)
      ctx.stroke()
      ctx.fillStyle = '#ff7a45'
      ctx.beginPath()
      ctx.arc(x, y, 1.8, 0, Math.PI * 2)
      ctx.fill()
    }
    if (s.packets.length > 140) s.packets.splice(0, s.packets.length - 140)
    ctx.restore()

    // nodes
    ctx.font = '500 9px "Geist Mono Variable", ui-monospace, monospace'
    for (const n of nodes) {
      if (n.hub) {
        ctx.strokeStyle = 'rgba(255,90,31,0.55)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(n.x - 6, n.y)
        ctx.lineTo(n.x + 6, n.y)
        ctx.moveTo(n.x, n.y - 6)
        ctx.lineTo(n.x, n.y + 6)
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(n.x, n.y, 3.2, 0, Math.PI * 2)
        ctx.fillStyle = '#0a0a0b'
        ctx.fill()
        ctx.stroke()
        if (n.pulse > 0) {
          ctx.strokeStyle = `rgba(255,90,31,${n.pulse * 0.6})`
          ctx.beginPath()
          ctx.arc(n.x, n.y, 3 + (1 - n.pulse) * 22, 0, Math.PI * 2)
          ctx.stroke()
        }
        ctx.fillStyle = 'rgba(237,237,234,0.28)'
        ctx.fillText(`n.${String(n.id).padStart(2, '0')}`, n.x + 8, n.y - 7)
      } else {
        ctx.fillStyle = 'rgba(237,237,234,0.45)'
        ctx.beginPath()
        ctx.arc(n.x, n.y, 1.3, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  useLoop(draw, visible && !reduced)
  useEffect(() => {
    if (reduced) {
      const t = window.setTimeout(() => draw(0), 50)
      return () => clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced])

  return <canvas ref={ref} className="hero__canvas" aria-hidden="true" />
}

/** Architect's dimension line — measures the headline live. */
function Dimension({ target }: { target: RefObject<HTMLElement | null> }) {
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = target.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(Math.round(el.getBoundingClientRect().width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [target])
  return (
    <div className="dim" style={{ width: w || undefined }} aria-hidden="true">
      <span className="dim__tick" />
      <span className="dim__line" />
      <span className="dim__label">W {w}px · live-measured</span>
      <span className="dim__line" />
      <span className="dim__tick" />
    </div>
  )
}

function Marquee({ items }: { items: string[] }) {
  const row = (
    <div className="marquee__row">
      {items.map((t) => (
        <span key={t} className="marquee__item">
          {t}
          <i>✦</i>
        </span>
      ))}
    </div>
  )
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee__track">
        {row}
        {row}
      </div>
    </div>
  )
}

export function Hero() {
  const titleRef = useRef<HTMLHeadingElement>(null)
  return (
    <section id="hero" className="hero" data-section="hero" data-label="Index">
      <HeroCanvas />
      <div className="wrap hero__wrap">
        <div className="hero__meta">
          <span className="hide-sm">Fig. 01 — The thesis</span>
          <span className="hide-sm">{hero.kicker}</span>
          <span className="hero__avail">
            <span className="led led--ok led--pulse" />
            {profile.availability}
          </span>
        </div>

        <X
          title="Pattern interrupt"
          note="Outcome first, job title never. ‘Sells’ is the only word in serif and in colour — the eye lands on the promise before the person."
          place="r"
          className="hero__titlewrap"
        >
          <h1 className="hero__title" ref={titleRef}>
            {hero.lines.map((l, i) => (
              <span className="hero__line" key={l} style={{ ['--i' as string]: i }}>
                <span>{l}</span>
              </span>
            ))}
            <span className="hero__line" style={{ ['--i' as string]: hero.lines.length }}>
              <em>{hero.punch}</em>
            </span>
          </h1>
        </X>
        <Dimension target={titleRef} />

        <div className="hero__bottom">
          <X
            title="Objection killer"
            note="The biggest objection (no degree) is raised by me, in sentence two, and turned into the reason to keep scrolling. Owned objections stop being objections."
            place="r"
            className="xr--fit"
          >
            <p className="hero__sub">{hero.sub}</p>
          </X>
          <div className="hero__ctas">
            <a href="#work" className="btn btn--primary" data-cursor="proof">
              See the proof <span aria-hidden="true">↓</span>
            </a>
            <button className="btn btn--ghost" onClick={() => ui.set({ terminal: true })} data-cursor="shell">
              Open the terminal <kbd>⌘K</kbd>
            </button>
          </div>
        </div>

        <X
          title="Specificity > adjectives"
          note="No ‘passionate’, no ‘innovative’. Countable claims the visitor can verify on this same page — every number here is literally true."
          place="br"
        >
          <dl className="hero__stats">
            {hero.stats.map((s) => (
              <div key={s.label} className="hero__stat">
                <dt>{s.value}</dt>
                <dd>{s.label}</dd>
              </div>
            ))}
          </dl>
        </X>
      </div>
      <Marquee items={hero.marquee} />
    </section>
  )
}
