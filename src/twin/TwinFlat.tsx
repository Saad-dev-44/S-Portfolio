'use client'
/**
 * The twin without WebGL: the same architecture as a flat diagram. Locked-down
 * company laptops, old phones and remote desktops often have no WebGL, and the
 * people on them are exactly the people this site is for.
 */
import { useEffect, useState, type RefObject } from 'react'
import { GRAPHS, type GraphId, type NodeKind } from './graphs'
import type { TwinState } from './state'

export interface FlatSkin {
  bg: string
  body: string
  ink: string
  dim: string
  edge: string
  kinds: Record<NodeKind, string>
  dark: boolean
}

const W = 640
const ROW = 104
const BOX_W = 132
const BOX_H = 40

export function TwinFlat({ s, skin }: { s: RefObject<TwinState>; skin: FlatSkin }) {
  // the hosts change the graph on a plain object, so follow it by polling
  const [g, setG] = useState<GraphId>(() => s.current.graph)
  const [frame, setFrame] = useState(() => ({ x: s.current.frameX, y: s.current.frameY }))
  useEffect(() => {
    const iv = window.setInterval(() => {
      const S = s.current
      setG((v) => (v === S.graph ? v : S.graph))
      setFrame((f) => (f.x === S.frameX && f.y === S.frameY ? f : { x: S.frameX, y: S.frameY }))
    }, 250)
    return () => window.clearInterval(iv)
  }, [s])

  const graph = GRAPHS[g]
  const H = 40 + graph.layers.length * ROW
  const xs = graph.nodes.map((n) => n.x)
  const span = Math.max(2, Math.max(...xs.map(Math.abs)))
  const pos = new Map(
    graph.nodes.map((n) => [n.id, { x: W / 2 + (n.x / span) * (W / 2 - BOX_W / 2 - 8), y: 48 + n.layer * ROW }]),
  )

  return (
    <div
      className="twin twin--flat"
      style={{ background: skin.bg, ['--fx' as string]: `${frame.x * 100}%`, ['--fy' as string]: `${frame.y * 100}%` }}
    >
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Architecture: ${graph.title}`}>
        {graph.layers.map((l, i) => (
          <g key={l}>
            <line
              x1={0}
              x2={W}
              y1={48 + i * ROW + BOX_H / 2 + 18}
              y2={48 + i * ROW + BOX_H / 2 + 18}
              stroke={skin.dim}
              strokeOpacity={0.18}
            />
            <text
              x={0}
              y={48 + i * ROW - 6}
              fill={skin.dim}
              fontSize={9}
              fontFamily="var(--f-mono)"
              letterSpacing={1.4}
            >
              {l.toUpperCase()}
            </text>
          </g>
        ))}
        {graph.edges.map((e) => {
          const a = pos.get(e.a)
          const b = pos.get(e.b)
          if (!a || !b) return null
          const y1 = a.y + BOX_H / 2
          const y2 = b.y - BOX_H / 2
          const down = y2 > y1
          const d = down
            ? `M${a.x},${y1} C${a.x},${(y1 + y2) / 2} ${b.x},${(y1 + y2) / 2} ${b.x},${y2}`
            : `M${a.x},${a.y - BOX_H / 2} C${a.x},${a.y - 60} ${b.x},${b.y + 60} ${b.x},${b.y + BOX_H / 2}`
          return (
            <path
              key={`${e.a}>${e.b}`}
              className="twin-flat__flow"
              d={d}
              fill="none"
              stroke={skin.edge}
              strokeOpacity={0.5}
              strokeWidth={1.2}
            />
          )
        })}
        {graph.nodes.map((n) => {
          const p = pos.get(n.id)!
          return (
            <g key={n.id} transform={`translate(${p.x - BOX_W / 2},${p.y - BOX_H / 2})`}>
              <title>{`${n.label}: ${n.role} (${n.tech})`}</title>
              <rect width={BOX_W} height={BOX_H} rx={7} fill={skin.body} stroke={skin.dim} strokeOpacity={0.35} />
              <rect x={10} y={BOX_H - 9} width={BOX_W - 20} height={3} rx={1.5} fill={skin.kinds[n.kind]} />
              <text
                x={BOX_W / 2}
                y={18}
                textAnchor="middle"
                fill={skin.ink}
                fontSize={11.5}
                fontWeight={600}
                fontFamily="var(--f-sans)"
              >
                {n.label}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
