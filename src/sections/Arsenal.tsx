import { useMemo, useState } from 'react'
import { skills } from '../content/profile'
import { SectionHead } from '../components/SectionHead'
import { X } from '../components/XRay'
import { hankin, pathOf } from '../zellige/ornament'

const GROUPS = {
  arch: { label: 'Architecture', cls: 'g-arch' },
  eng: { label: 'Engineering', cls: 'g-eng' },
  growth: { label: 'Growth', cls: 'g-growth' },
  sales: { label: 'Sales', cls: 'g-sales' },
  data: { label: 'Data', cls: 'g-data' },
} as const
type G = keyof typeof GROUPS

/** Each discipline is drawn as its own star — the bench is one pattern, four symmetries. */
const FOLDS: Record<G, number> = { arch: 8, eng: 6, growth: 5, sales: 4, data: 12 }
const NODE = Object.fromEntries(
  (Object.keys(FOLDS) as G[]).map((g) => [g, pathOf(hankin(FOLDS[g], 8.5).star)]),
) as Record<G, string>
const ROSE = Object.fromEntries(
  (Object.keys(FOLDS) as G[]).map((g) => {
    const h = hankin(FOLDS[g], g === 'data' ? 150 : 132)
    return [g, `${pathOf(h.V)}${pathOf(h.star)}`]
  }),
) as Record<G, string>

const W = 1000
const H = 780
const CORE_IN = 118 // data nodes live inside the r=170 ring
const CORE_OUT = 214 // everything else stays clear of it
const ANCHORS: Record<G, [number, number]> = {
  arch: [200, 165],
  eng: [200, 615],
  growth: [800, 165],
  sales: [800, 615],
  data: [500, 390],
}

/** Deterministic force layout — computed once, rendered as static SVG. */
function layout() {
  const anchors = ANCHORS
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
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
        const f = (6400 / d2) * alpha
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
      // the core stays inside its ring; every other discipline stays outside it
      const cx = n.x - W / 2
      const cy = n.y - H / 2
      const r = Math.hypot(cx, cy) || 1
      const lim = n.group === 'data' ? CORE_IN : CORE_OUT
      if (n.group === 'data' ? r > lim : r < lim) {
        // soft while the layout is hot, hard once it settles
        const k = it > 300 ? 1 : 0.35
        const to = r + (lim - r) * k
        n.x = W / 2 + (cx / r) * to
        n.y = H / 2 + (cy / r) * to
      }
    }
  }
  return { nodes, idx }
}

export function Arsenal() {
  const { nodes, idx } = useMemo(() => layout(), [])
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
          ar="العُدّة"
          fold={6}
          kicker="The arsenal"
          title={
            <>
              Not a list of tools.
              <br />
              <em>A bench of them.</em>
            </>
          }
          sub="An expert’s tools are few, sharp and connected. Five disciplines, with data at the core — every skill here is wired to one in another discipline. Knowing how a stream changes a funnel, or how a headline changes server load, is the whole advantage. Hover any node."
        />
        <X
          title="Show, don't list"
          note="A logo wall says ‘I’ve heard of these’. A graph says ‘I know how they affect each other’ — which is the actual skill clients pay for."
          place="tr"
        >
          <div className="graph" data-rv>
            <div className="graph__scroll">
              <svg
                viewBox={`0 0 ${W} ${H}`}
                role="img"
                aria-label="Skill graph: data at the core, wired to architecture, engineering, growth and sales"
              >
                <g className="graph__quad">
                  <line x1={W / 2} x2={W / 2} y1={20} y2={H / 2 - 178} />
                  <line x1={W / 2} x2={W / 2} y1={H / 2 + 178} y2={H - 20} />
                  <line x1={20} x2={W / 2 - 178} y1={H / 2} y2={H / 2} />
                  <line x1={W / 2 + 178} x2={W - 20} y1={H / 2} y2={H / 2} />
                  <circle cx={W / 2} cy={H / 2} r={170} />
                  <text x={W / 2} y={H / 2 - 150} textAnchor="middle">
                    E · DATA — THE CORE
                  </text>
                  <text x={30} y={34}>
                    A · ARCHITECTURE
                  </text>
                  <text x={30} y={H - 22}>
                    B · ENGINEERING
                  </text>
                  <text x={W - 30} y={34} textAnchor="end">
                    C · GROWTH
                  </text>
                  <text x={W - 30} y={H - 22} textAnchor="end">
                    D · SALES
                  </text>
                </g>
                {(Object.keys(FOLDS) as G[]).map((g) => {
                  const at = ANCHORS[g]
                  return (
                    <path
                      key={g}
                      className={`graph__rose ${GROUPS[g].cls}`}
                      d={ROSE[g]}
                      transform={`translate(${at[0]},${at[1]})`}
                    />
                  )
                })}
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
                    <path className="graph__star" d={NODE[n.group as G]} />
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
                  <span className="graph__g">
                    {skills.nodes.length} nodes · {skills.links.length} connections
                  </span>
                  <b>Hover a skill to trace its connections.</b>
                  <p>
                    Dashed lines cross disciplines. There are{' '}
                    {skills.links.filter(([a, b]) => nodes[idx[a]].group !== nodes[idx[b]].group).length} of them —
                    that’s where the leverage lives.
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
