/**
 * The ornament kit — the same rule as the hero wall, drawn as SVG.
 *
 * Every star on the site (section marks, system emblems, the process
 * figures, the offers, the brief, the footer band) comes from `hankin()`:
 * one regular polygon, rays from each edge midpoint at a contact angle θ.
 * One rule, used everywhere — that is the whole design system.
 */
import { useId, useMemo, type CSSProperties } from 'react'
import { TILINGS, type TilingId } from './geometry'

type Pt = [number, number]
const D = Math.PI / 180

export const defaultTheta = (n: number) => (n <= 4 ? 66 : n === 5 ? 54 : 90 - 180 / n)

export type Hankin = {
  /** polygon vertices */
  V: Pt[]
  /** edge midpoints (M[k] sits between V[k] and V[k+1]) */
  M: Pt[]
  /** star points, on the vertex bisectors */
  Q: Pt[]
  /** the star outline: M0 Q1 M1 Q2 … */
  star: Pt[]
  /** the kite cut around each vertex: M[k-1] Q[k] M[k] V[k] */
  kites: Pt[][]
  r: number
  rho: number
}

/** One Hankin star inside a regular n-gon of circumradius R. A star point faces `rot`. */
export function hankin(n: number, R = 1, thetaDeg = defaultTheta(n), rot = -Math.PI / 2, cx = 0, cy = 0): Hankin {
  const th = thetaDeg * D
  const r = R * Math.cos(Math.PI / n)
  const rho = (r * Math.cos(th)) / Math.cos(th - Math.PI / n)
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
  const kites: Pt[][] = []
  for (let k = 0; k < n; k++) {
    star.push(M[k], Q[(k + 1) % n])
    kites.push([M[(k + n - 1) % n], Q[k], M[k], V[k]])
  }
  return { V, M, Q, star, kites, r, rho }
}

const f = (x: number) => Math.round(x * 1000) / 1000
export const pathOf = (pts: Pt[], close = true) =>
  pts.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('') + (close ? 'Z' : '')

/* ── Emblem — a single star tile ─────────────────────────────────────────── */

export function Emblem({
  n = 8,
  theta,
  size = 28,
  variant = 'line',
  className = '',
  title,
  style,
}: {
  n?: number
  theta?: number
  size?: number
  /** line: drawn construction · tile: glazed, filled · seal: star in a ring */
  variant?: 'line' | 'tile' | 'seal'
  className?: string
  title?: string
  style?: CSSProperties
}) {
  const h = useMemo(() => hankin(n, 1, theta ?? defaultTheta(n)), [n, theta])
  return (
    <svg
      className={`emb emb--${variant} ${className}`}
      viewBox="-1.12 -1.12 2.24 2.24"
      width={size}
      height={size}
      style={style}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {variant === 'seal' && <circle className="emb__ring" r="1.08" />}
      <path className="emb__poly" d={pathOf(h.V)} />
      {variant !== 'line' &&
        h.kites.map((k, i) => <path key={i} className={`emb__kite emb__kite--${i % 2}`} d={pathOf(k)} />)}
      <path className="emb__star" d={pathOf(h.star)} />
    </svg>
  )
}

/* ── Frieze — a zellige band, computed from the tiling itself ────────────── */

type StrapPoly = { d: string; slot: string }

/** Star outlines of every polygon touching a 2×2 block of cells (colours alternate with period 2). */
function strapCell(id: TilingId, thetaDeg: number): { w: number; h: number; polys: StrapPoly[] } {
  const T = TILINGS[id]
  const out: StrapPoly[] = []
  const [ax] = T.a
  const [, by] = T.b
  for (let j = -1; j <= 2; j++) {
    for (let i = -1; i <= 2; i++) {
      for (const P of T.polys) {
        const R = 1 / (2 * Math.sin(Math.PI / P.n))
        const cx = i * ax + P.x
        const cy = j * by + P.y
        const h = hankin(P.n, R, thetaDeg, P.rot, cx, cy)
        out.push({ d: pathOf(h.star), slot: T.slot(P.n, i, j) })
      }
    }
  }
  return { w: ax * 2, h: by * 2, polys: out }
}

export function Frieze({
  tiling = '488',
  theta,
  height = 48,
  className = '',
  tone = 'glaze',
}: {
  tiling?: '488' | '4444'
  theta?: number
  height?: number
  className?: string
  /** glaze: coloured tiles · line: strapwork only */
  tone?: 'glaze' | 'line'
}) {
  const uid = useId().replace(/[^a-z0-9]/gi, '')
  const th = theta ?? TILINGS[tiling].theta
  const cell = useMemo(() => strapCell(tiling, th), [tiling, th])
  const s = height / (cell.h / 2)
  return (
    <div className={`frieze frieze--${tone} ${className}`} style={{ height }} aria-hidden="true">
      <svg width="100%" height={height}>
        <defs>
          <pattern
            id={`fz${uid}`}
            patternUnits="userSpaceOnUse"
            width={cell.w * s}
            height={cell.h * s}
            patternTransform={`translate(0 ${height / 2})`}
          >
            <g transform={`scale(${s})`}>
              <rect className="frieze__ground" x={-cell.w} y={-cell.h} width={cell.w * 3} height={cell.h * 3} />
              {cell.polys.map((p, i) => (
                <path key={i} className={`frieze__star frieze__star--${p.slot}`} d={p.d} />
              ))}
              {cell.polys.map((p, i) => (
                <path key={`o${i}`} className="frieze__edge" d={p.d} style={{ strokeWidth: 4.2 / s }} />
              ))}
              {cell.polys.map((p, i) => (
                <path key={`l${i}`} className="frieze__strap" d={p.d} style={{ strokeWidth: 2.2 / s }} />
              ))}
            </g>
          </pattern>
        </defs>
        <rect width="100%" height={height} fill={`url(#fz${uid})`} />
      </svg>
    </div>
  )
}

/* ── Field — a whole wall of the pattern, for doors and backdrops ────────── */

export function Field({
  tiling = '488',
  theta,
  cell = 110,
  className = '',
}: {
  tiling?: '488' | '4444'
  theta?: number
  cell?: number
  className?: string
}) {
  const uid = useId().replace(/[^a-z0-9]/gi, '')
  const th = theta ?? TILINGS[tiling].theta
  const c = useMemo(() => strapCell(tiling, th), [tiling, th])
  const s = cell / (c.h / 2)
  return (
    <svg className={`field ${className}`} width="100%" height="100%" aria-hidden="true">
      <defs>
        <pattern id={`fd${uid}`} patternUnits="userSpaceOnUse" width={c.w * s} height={c.h * s}>
          <g transform={`scale(${s})`}>
            <rect className="frieze__ground" x={-c.w} y={-c.h} width={c.w * 3} height={c.h * 3} />
            {c.polys.map((p, i) => (
              <path key={i} className={`frieze__star frieze__star--${p.slot}`} d={p.d} />
            ))}
            {c.polys.map((p, i) => (
              <path key={`o${i}`} className="frieze__edge" d={p.d} style={{ strokeWidth: 5 / s }} />
            ))}
            {c.polys.map((p, i) => (
              <path key={`l${i}`} className="frieze__strap" d={p.d} style={{ strokeWidth: 2.4 / s }} />
            ))}
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#fd${uid})`} />
    </svg>
  )
}
