import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { unlock } from '../lib/achievements'
import { thesis } from '../content/profile'
import { SectionHead } from '../components/SectionHead'
import { X } from '../components/XRay'

/** Words light up as the paragraph passes the reading line. Direct DOM writes, no re-renders. */
function ScrollWords({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const tokens = text.split(' ').map((w) => ({ w: w.replace(/\*/g, ''), em: w.startsWith('*') }))

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const spans = Array.from(el.querySelectorAll<HTMLSpanElement>('.sw__w'))
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      spans.forEach((s) => s.classList.add('on'))
      return
    }
    let raf = 0
    const update = () => {
      const r = el.getBoundingClientRect()
      const start = innerHeight * 0.85
      const end = innerHeight * 0.35
      const p = Math.max(0, Math.min(1, (start - r.top) / (start - end + r.height * 0.6)))
      const lit = Math.round(p * spans.length)
      spans.forEach((s, i) => s.classList.toggle('on', i < lit))
    }
    const on = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(update)
    }
    update()
    addEventListener('scroll', on, { passive: true })
    addEventListener('resize', on)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('scroll', on)
      removeEventListener('resize', on)
    }
  }, [])

  return (
    <p className="sw" ref={ref}>
      {tokens.map((t, i) => (
        <span key={i} className={`sw__w ${t.em ? 'sw__w--em' : ''}`}>
          {t.w}{' '}
        </span>
      ))}
    </p>
  )
}

type Pt = [number, number]
const D = Math.PI / 180

/** Hankin's construction for one regular n-gon (SVG, y-down). */
function hankin(n: number, cx: number, cy: number, R: number, rot: number, theta: number) {
  const r = R * Math.cos(Math.PI / n)
  const rho = (r * Math.cos(theta)) / Math.cos(theta - Math.PI / n)
  const V: Pt[] = []
  const Q: Pt[] = []
  for (let k = 0; k < n; k++) {
    const a = rot + (2 * Math.PI * k) / n
    V.push([cx + R * Math.cos(a), cy + R * Math.sin(a)])
    Q.push([cx + rho * Math.cos(a), cy + rho * Math.sin(a)])
  }
  const M: Pt[] = V.map((v, k) => {
    const w = V[(k + 1) % n]
    return [(v[0] + w[0]) / 2, (v[1] + w[1]) / 2]
  })
  const star: Pt[] = []
  for (let k = 0; k < n; k++) star.push(M[k], Q[(k + 1) % n])
  return { V, Q, M, star }
}

const path = (pts: Pt[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(2)},${p[1].toFixed(2)}`).join('') + 'Z'

function RuleDiagram({ active }: { active: string | null }) {
  const wrap = useRef<HTMLDivElement>(null)
  const [theta, setTheta] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 67.5 : 40))
  const manual = useRef(false)
  const drag = useRef<{ x: number; t: number } | null>(null)

  // scroll sweeps θ from 30° to the classic 67.5° — until the visitor takes over
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const update = () => {
      if (manual.current) return
      const r = el.getBoundingClientRect()
      const p = Math.max(0, Math.min(1, (innerHeight * 0.95 - r.top) / (innerHeight * 0.7)))
      setTheta(30 + p * 37.5)
    }
    const on = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(update)
    }
    update()
    addEventListener('scroll', on, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('scroll', on)
    }
  }, [])

  const R = 150
  const s = 2 * R * Math.sin(Math.PI / 8)
  const a = (1 + Math.SQRT2) * s
  const th = theta * D
  const g = useMemo(() => {
    const centre = hankin(8, 0, 0, R, 22.5 * D, th)
    const nbs = [
      ...[[a, 0], [-a, 0], [0, a], [0, -a]].map(([x, y]) => hankin(8, x, y, R, 22.5 * D, th)),
      ...[[a / 2, a / 2], [-a / 2, a / 2], [a / 2, -a / 2], [-a / 2, -a / 2]].map(([x, y]) =>
        hankin(4, x, y, s / Math.SQRT2, 0, th),
      ),
    ]
    return { centre, nbs }
  }, [th, a, s])

  // angle arc at the first midpoint: from the edge (toward V1) to the ray (toward Q1)
  const M0 = g.centre.M[0]
  const V1 = g.centre.V[1]
  const Q1 = g.centre.Q[1]
  const ae = Math.atan2(V1[1] - M0[1], V1[0] - M0[0])
  const ar = Math.atan2(Q1[1] - M0[1], Q1[0] - M0[0])
  const rr = 34
  const delta = ((ar - ae + 3 * Math.PI) % (2 * Math.PI)) - Math.PI
  const arc = `M${M0[0] + rr * Math.cos(ae)},${M0[1] + rr * Math.sin(ae)} A${rr},${rr} 0 0 ${delta > 0 ? 1 : 0} ${M0[0] + rr * Math.cos(ar)},${M0[1] + rr * Math.sin(ar)}`
  const mid = ae + delta / 2
  const lx = M0[0] + (rr + 16) * Math.cos(mid)
  const ly = M0[1] + (rr + 16) * Math.sin(mid)

  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    manual.current = true
    drag.current = { x: e.clientX, t: theta }
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
  }
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag.current) return
    const t = drag.current.t + (e.clientX - drag.current.x) * 0.22
    setTheta(Math.max(18, Math.min(84, t)))
    if (Math.abs(e.clientX - drag.current.x) > 40) unlock('rule')
  }
  const onUp = () => (drag.current = null)

  return (
    <div className={`rule ${active ? `is-${active}` : ''}`} ref={wrap}>
      <svg
        className="rule__svg"
        viewBox="-215 -215 430 430"
        role="img"
        aria-label={`Hankin's method on an octagon. Contact angle ${theta.toFixed(1)} degrees.`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <defs>
          <clipPath id="ruleclip">
            <circle r="212" />
          </clipPath>
          <radialGradient id="rulefade">
            <stop offset="0.55" stopColor="#fff" stopOpacity="1" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <mask id="rulemask">
            <circle r="212" fill="url(#rulefade)" />
          </mask>
        </defs>
        <g clipPath="url(#ruleclip)" mask="url(#rulemask)">
          {g.nbs.map((h, i) => (
            <g key={i}>
              <path className="rule__nb" d={path(h.V)} />
              <path className="rule__nb rule__nb--star" d={path(h.star)} />
            </g>
          ))}
        </g>
        <path className="rule__poly" d={path(g.centre.V)} />
        {g.centre.M.map((m, k) => {
          const q = g.centre.Q[(k + 1) % 8]
          return <line key={k} className="rule__ray" x1={m[0]} y1={m[1]} x2={m[0] + (q[0] - m[0]) * 1.5} y2={m[1] + (q[1] - m[1]) * 1.5} />
        })}
        <path className="rule__star" d={path(g.centre.star)} />
        {g.centre.M.map((m, k) => (
          <circle key={k} className="rule__mid" cx={m[0]} cy={m[1]} r="3.2" />
        ))}
        <path className="rule__arc" d={arc} />
        <text className="rule__theta" x={lx} y={ly + 5} textAnchor="middle">
          θ
        </text>
        <text className="rule__read" x="-205" y="-196">
          θ = {theta.toFixed(1)}°
        </text>
        <text className="rule__label" x="205" y="-196" textAnchor="end">
          DRAG ↔
        </text>
      </svg>
      <p className="rule__caption">
        Fig. 2 — Hankin’s method. From every edge midpoint, two rays at one angle. <em>Same polygon, same rays — the angle decides
        the pattern.</em>
      </p>
    </div>
  )
}

export function Thesis() {
  const [active, setActive] = useState<string | null>(null)
  return (
    <section id="thesis" className="section thesis" data-section="thesis" data-label="01 — The rule">
      <div className="wrap">
        <SectionHead n="01" kicker="The rule" ar="القاعدة" fold={8} title={<>One rule. <em>A thousand pieces.</em></>} />
        <X
          title="Enemy framing"
          note="Positioning by contrast: name two failures the reader has already paid for, then stand above both. The reader picks the category — I own it."
          place="tr"
        >
          <ScrollWords text={thesis.statement} />
        </X>

        <div className="thesis__grid">
          <div data-rv>
            <RuleDiagram active={active} />
          </div>
          <div className="thesis__pillars">
            {thesis.pillars.map((p, i) => (
              <article
                key={p.id}
                className={`pillar ${active === p.id ? 'is-on' : ''}`}
                onPointerEnter={() => setActive(p.id)}
                onPointerLeave={() => setActive(null)}
                data-rv
                style={{ ['--d' as string]: `${i * 90}ms` }}
              >
                <div className="pillar__n">{p.id}</div>
                <div className="pillar__body">
                  <div className="pillar__head">
                    <h3>{p.title}</h3>
                    <span className="pillar__tag">{p.tag}</span>
                  </div>
                  <p>{p.body}</p>
                  <ul>
                    {p.points.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
