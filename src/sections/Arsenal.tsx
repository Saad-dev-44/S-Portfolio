import { useMemo, useState } from 'react'
import { skills } from '../content/profile'
import { SectionHead } from '../components/SectionHead'
import { X } from '../components/XRay'

const GROUPS = {
  arch: { label: 'Architecture', cls: 'g-arch' },
  eng: { label: 'Engineering', cls: 'g-eng' },
  growth: { label: 'Growth', cls: 'g-growth' },
  sales: { label: 'Sales', cls: 'g-sales' },
} as const
type G = keyof typeof GROUPS

const W = 960
const H = 560

/** Deterministic force layout — computed once, rendered as static SVG. */
function layout() {
  const anchors: Record<G, [number, number]> = { arch: [250, 160], eng: [250, 400], growth: [710, 160], sales: [710, 400] }
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const nodes = skills.nodes.map((n) => {
    const [ax, ay] = anchors[n.group as G]
    return { ...n, x: ax + (rnd() - 0.5) * 160, y: ay + (rnd() - 0.5) * 120, vx: 0, vy: 0 }
  })
  const idx = Object.fromEntries(nodes.map((n, i) => [n.id, i]))
  for (let it = 0; it < 360; it++) {
    const alpha = 1 - it / 360
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i]
        const b = nodes[j]
        let dx = a.x - b.x
        let dy = a.y - b.y
        const d2 = dx * dx + dy * dy || 0.01
        const f = (5200 / d2) * alpha
        const d = Math.sqrt(d2)
        dx /= d
        dy /= d
        a.vx += dx * f
        a.vy += dy * f
        b.vx -= dx * f
        b.vy -= dy * f
      }
    }
    for (const [s, t] of skills.links) {
      const a = nodes[idx[s]]
      const b = nodes[idx[t]]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const d = Math.sqrt(dx * dx + dy * dy) || 1
      const f = (d - 120) * 0.012 * alpha
      a.vx += (dx / d) * f
      a.vy += (dy / d) * f
      b.vx -= (dx / d) * f
      b.vy -= (dy / d) * f
    }
    for (const n of nodes) {
      const [ax, ay] = anchors[n.group as G]
      n.vx += (ax - n.x) * 0.012 * alpha
      n.vy += (ay - n.y) * 0.012 * alpha
      n.x += n.vx
      n.y += n.vy
      n.vx *= 0.55
      n.vy *= 0.55
      n.x = Math.max(70, Math.min(W - 70, n.x))
      n.y = Math.max(40, Math.min(H - 40, n.y))
    }
  }
  return { nodes, idx }
}

export function Arsenal() {
  const { nodes, idx } = useMemo(layout, [])
  const [active, setActive] = useState<string | null>(null)
  const neighbors = useMemo(() => {
    const m: Record<string, Set<string>> = {}
    for (const [a, b] of skills.links) {
      ;(m[a] ??= new Set()).add(b)
      ;(m[b] ??= new Set()).add(a)
    }
    return m
  }, [])
  const focus = active ? nodes[idx[active]] : null
  const isLit = (id: string) => !active || id === active || neighbors[active]?.has(id)

  return (
    <section id="arsenal" className="section arsenal" data-section="arsenal" data-label="03 — The arsenal">
      <div className="wrap">
        <SectionHead
          n="03"
          kicker="The arsenal"
          title={
            <>
              Not a list of skills.
              <br />
              <em>A system of them.</em>
            </>
          }
          sub="Every skill is connected to one in another discipline. That’s the architect’s advantage: knowing how a database schema changes a funnel, or how a headline changes server load. Hover any node."
        />
        <X
          title="Show, don't list"
          note="A logo wall says ‘I’ve heard of these’. A graph says ‘I know how they affect each other’ — which is the actual skill clients pay for."
          place="tr"
        >
          <div className="graph" data-rv>
            <div className="graph__scroll">
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Skill graph connecting architecture, engineering, growth and sales">
              <g className="graph__quad">
                <line x1={W / 2} x2={W / 2} y1={20} y2={H - 20} />
                <line x1={20} x2={W - 20} y1={H / 2} y2={H / 2} />
                <text x={30} y={34}>A · ARCHITECTURE</text>
                <text x={30} y={H - 22}>B · ENGINEERING</text>
                <text x={W - 30} y={34} textAnchor="end">C · GROWTH</text>
                <text x={W - 30} y={H - 22} textAnchor="end">D · SALES</text>
              </g>
              {skills.links.map(([a, b]) => {
                const A = nodes[idx[a]]
                const B = nodes[idx[b]]
                const on = active && (a === active || b === active)
                const cross = A.group !== B.group
                return (
                  <line
                    key={`${a}-${b}`}
                    x1={A.x}
                    y1={A.y}
                    x2={B.x}
                    y2={B.y}
                    className={`graph__edge ${on ? 'is-on' : ''} ${active && !on ? 'is-dim' : ''} ${cross ? 'is-cross' : ''}`}
                  />
                )
              })}
              {nodes.map((n) => (
                <g
                  key={n.id}
                  className={`graph__node ${GROUPS[n.group as G].cls} ${active === n.id ? 'is-on' : ''} ${isLit(n.id) ? '' : 'is-dim'}`}
                  transform={`translate(${n.x.toFixed(1)},${n.y.toFixed(1)})`}
                  onPointerEnter={() => setActive(n.id)}
                  onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive(n.id)}
                  onBlur={() => setActive(null)}
                  tabIndex={0}
                  data-cursor="connections"
                >
                  <circle r={active === n.id ? 9 : 6} />
                  <text y={-14} textAnchor="middle">
                    {n.label}
                  </text>
                </g>
              ))}
            </svg>
            </div>
            <div className="graph__info">
              {focus ? (
                <>
                  <span className={`graph__g ${GROUPS[focus.group as G].cls}`}>{GROUPS[focus.group as G].label}</span>
                  <b>{focus.label}</b>
                  <p>{focus.note}</p>
                  <span className="graph__links">
                    connects to: {[...(neighbors[focus.id] ?? [])].map((id) => nodes[idx[id]].label).join(' · ')}
                  </span>
                </>
              ) : (
                <>
                  <span className="graph__g">{skills.nodes.length} nodes · {skills.links.length} connections</span>
                  <b>Hover a skill to trace its connections.</b>
                  <p>
                    Dashed lines cross disciplines. There are{' '}
                    {skills.links.filter(([a, b]) => nodes[idx[a]].group !== nodes[idx[b]].group).length} of them — that’s where the
                    leverage lives.
                  </p>
                </>
              )}
            </div>
          </div>
        </X>
      </div>
    </section>
  )
}
