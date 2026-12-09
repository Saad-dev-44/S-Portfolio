/**
 * Solid zellige — turns the flat Hankin construction into physical pieces.
 *
 * Every fan triangle `buildMesh` emits belongs to one tile (they share a
 * centre). Grouping by centre and chaining the outer (strapwork) edges gives
 * each tile's true outline. From there it is workshop geometry:
 *   outline → mitred inset (grout joint) → bevelled glaze face → vertical body,
 * then the panel is cut to a pointed arch the way a maâlem cuts the border
 * pieces: by clipping, not by dropping tiles.
 *
 * Output is one non-indexed BufferGeometry (flat-shaded facets, like
 * hand-chipped glaze) with per-vertex tile centre, layer and seeds so the
 * vertex shader can assemble / explode every piece independently.
 */
import { buildMesh, hexToLinear, TILINGS, type Palette, type TilingId } from './geometry'

type V2 = [number, number]
type V3 = [number, number, number]

export type Arch = {
  /** half width */
  hw: number
  /** y where the straight jambs end and the arch starts */
  spring: number
  /** total height above y = 0 is spring + rise */
  rise: number
  /** bottom */
  y0: number
}

export type SolidStats = {
  pieces: number
  cut: number
  byLayer: [number, number, number, number]
  triangles: number
}

export type Solid = {
  position: Float32Array
  normal: Float32Array
  color: Float32Array
  center: Float32Array // tile cx, cy, layer
  seed: Float32Array // random, delay
  stats: SolidStats
  outline: V2[] // the arch polygon (for the frame + bed)
}

/* ── the arch ─────────────────────────────────────────────────────────────── */

/** A Moorish pointed arch as a convex polygon, counter-clockwise. */
export function archPolygon(a: Arch, steps = 28): V2[] {
  const { hw, spring, rise, y0 } = a
  // two arcs, each centred on the opposite side, meeting at the apex
  // apex at (0, spring + rise): centre (c, spring) with radius R = hw + c
  // (0 - c)^2 + rise^2 = R^2  →  c^2 + rise^2 = (hw + c)^2  →  c = (rise^2 - hw^2) / (2hw)
  const c = (rise * rise - hw * hw) / (2 * hw)
  const R = hw + c
  const pts: V2[] = [
    [-hw, y0],
    [hw, y0],
  ]
  // right arc: centre (-c, spring), from angle 0 up to the apex
  const aEnd = Math.atan2(rise, c)
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * aEnd
    pts.push([-c + R * Math.cos(t), spring + R * Math.sin(t)])
  }
  // left arc: centre (c, spring), mirrored, apex → spring
  for (let i = steps - 1; i >= 0; i--) {
    const t = (i / steps) * aEnd
    pts.push([c - R * Math.cos(t), spring + R * Math.sin(t)])
  }
  return dedupe(pts)
}

/** Offset a convex CCW polygon outward (d > 0) or inward (d < 0). */
export function offsetConvex(poly: V2[], d: number): V2[] {
  return insetLoop(poly, -d, 8)
}

/* ── small 2D helpers ─────────────────────────────────────────────────────── */

const EPS = 1e-6

function dedupe(p: V2[]): V2[] {
  const out: V2[] = []
  for (const q of p) {
    const l = out[out.length - 1]
    if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 1e-5) out.push(q)
  }
  if (out.length > 2) {
    const a = out[0]
    const b = out[out.length - 1]
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-5) out.pop()
  }
  return out
}

function area(p: V2[]): number {
  let s = 0
  for (let i = 0; i < p.length; i++) {
    const a = p[i]
    const b = p[(i + 1) % p.length]
    s += a[0] * b[1] - b[0] * a[1]
  }
  return s / 2
}

/** Mitred inward offset of a CCW loop. Sharp star points are clamped. */
function insetLoop(p: V2[], d: number, maxMiter = 3.2): V2[] {
  const n = p.length
  const out: V2[] = []
  for (let i = 0; i < n; i++) {
    const a = p[(i - 1 + n) % n]
    const b = p[i]
    const c = p[(i + 1) % n]
    let e1x = b[0] - a[0]
    let e1y = b[1] - a[1]
    let e2x = c[0] - b[0]
    let e2y = c[1] - b[1]
    const l1 = Math.hypot(e1x, e1y) || 1
    const l2 = Math.hypot(e2x, e2y) || 1
    e1x /= l1
    e1y /= l1
    e2x /= l2
    e2y /= l2
    // inward normals of a CCW loop
    const n1x = -e1y
    const n1y = e1x
    const n2x = -e2y
    const n2y = e2x
    let mx = n1x + n2x
    let my = n1y + n2y
    const ml = Math.hypot(mx, my)
    if (ml < 1e-6) {
      mx = n1x
      my = n1y
    } else {
      mx /= ml
      my /= ml
    }
    const cos = mx * n1x + my * n1y
    const k = Math.min(1 / Math.max(cos, 1e-3), maxMiter)
    out.push([b[0] + mx * d * k, b[1] + my * d * k])
  }
  return out
}

/* ── clipping (Sutherland–Hodgman, convex clip region, 3D polygons) ──────── */

type Line = { nx: number; ny: number; c: number } // inside when nx*x + ny*y + c >= 0

export function clipLines(poly: V2[]): Line[] {
  const L: Line[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const ex = b[0] - a[0]
    const ey = b[1] - a[1]
    const l = Math.hypot(ex, ey) || 1
    const nx = -ey / l
    const ny = ex / l // inward for CCW
    L.push({ nx, ny, c: -(nx * a[0] + ny * a[1]) })
  }
  return L
}

const side = (l: Line, p: V3) => l.nx * p[0] + l.ny * p[1] + l.c

export function clip(poly: V3[], lines: Line[]): V3[] {
  let out = poly
  for (const l of lines) {
    if (out.length < 3) return []
    const inp = out
    out = []
    for (let i = 0; i < inp.length; i++) {
      const a = inp[i]
      const b = inp[(i + 1) % inp.length]
      const da = side(l, a)
      const db = side(l, b)
      if (da >= -EPS) out.push(a)
      if (da >= -EPS !== db >= -EPS) {
        const t = da / (da - db)
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t])
      }
    }
  }
  return out
}

const insideAll = (lines: Line[], p: V3) => lines.every((l) => side(l, p) >= -EPS)
const onSameLine = (lines: Line[], p: V3, q: V3) =>
  lines.some((l) => Math.abs(side(l, p)) < 1e-4 && Math.abs(side(l, q)) < 1e-4)

/* ── build ────────────────────────────────────────────────────────────────── */

export type SolidOptions = {
  tiling: TilingId
  theta?: number
  palette: Palette
  arch: Arch
  /** half the grout joint, in tile units */
  grout?: number
  /** glaze chamfer width */
  bevel?: number
  /** body thickness */
  depth?: number
}

export function buildSolid(o: SolidOptions): Solid {
  const { tiling, palette, arch } = o
  const theta = o.theta ?? TILINGS[tiling].theta
  const g = o.grout ?? 0.045
  const b = o.bevel ?? 0.07
  const H = o.depth ?? 0.32

  const outline = archPolygon(arch)
  const lines = clipLines(outline)
  const top = arch.spring + arch.rise
  const flat = buildMesh(
    tiling,
    theta,
    { x0: -arch.hw - 0.5, y0: arch.y0 - 0.5, x1: arch.hw + 0.5, y1: top + 0.5 },
    palette,
  )

  // colour → layer (ground kites sit lowest in the exploded view, stars highest)
  const layerOf = new Map<string, number>()
  const key3 = (r: number, g2: number, b2: number) => `${r.toFixed(4)},${g2.toFixed(4)},${b2.toFixed(4)}`
  const lin = (h: string) => key3(...hexToLinear(h))
  layerOf.set(lin(palette.ground), 1)
  layerOf.set(lin(palette.c3), 2)
  layerOf.set(lin(palette.c1), 3)
  layerOf.set(lin(palette.c2), 3)

  // 1 — group fan edges by tile centre
  type Tile = { cx: number; cy: number; col: V3; s: number; edges: [V2, V2][] }
  const tiles = new Map<string, Tile>()
  const d = flat.data
  for (let v = 0; v < flat.vertices; v += 3) {
    const i0 = v * 12
    const cx = d[i0 + 2]
    const cy = d[i0 + 3]
    const k = `${Math.round(cx * 1024)},${Math.round(cy * 1024)}`
    let t = tiles.get(k)
    if (!t) {
      t = {
        cx,
        cy,
        col: [d[i0 + 7], d[i0 + 8], d[i0 + 9]],
        s: d[i0 + 10],
        edges: [],
      }
      tiles.set(k, t)
    }
    const i1 = (v + 1) * 12
    const i2 = (v + 2) * 12
    t.edges.push([
      [d[i1], d[i1 + 1]],
      [d[i2], d[i2 + 1]],
    ])
  }

  const P: number[] = []
  const C: number[] = []
  const CEN: number[] = []
  const SEED: number[] = []
  const stats: SolidStats = {
    pieces: 0,
    cut: 0,
    byLayer: [0, 0, 0, 0],
    triangles: 0,
  }

  const pk = (p: V2) => `${Math.round(p[0] * 4096)},${Math.round(p[1] * 4096)}`
  const archBottom = arch.y0

  for (const t of tiles.values()) {
    // 2 — chain edges into a loop (incomplete tiles at the mesh rim are dropped)
    const adj = new Map<string, { p: V2; n: string[] }>()
    for (const [p, q] of t.edges) {
      const a = pk(p)
      const c = pk(q)
      if (a === c) continue
      if (!adj.has(a)) adj.set(a, { p, n: [] })
      if (!adj.has(c)) adj.set(c, { p: q, n: [] })
      adj.get(a)!.n.push(c)
      adj.get(c)!.n.push(a)
    }
    if (adj.size < 3 || [...adj.values()].some((x) => x.n.length !== 2)) continue
    const startK = adj.keys().next().value as string
    const loop: V2[] = []
    let prev = ''
    let cur = startK
    for (let guard = 0; guard < 400; guard++) {
      const node = adj.get(cur)!
      loop.push(node.p)
      const next = node.n[0] === prev ? node.n[1] : node.n[0]
      prev = cur
      cur = next
      if (cur === startK) break
    }
    if (loop.length !== adj.size) continue
    let L = dedupe(loop)
    if (area(L) < 0) L = L.reverse()

    // quick reject: tile entirely outside the arch
    const anyIn = L.some((p) => insideAll(lines, [p[0], p[1], 0])) || insideAll(lines, [t.cx, t.cy, 0])
    if (!anyIn) continue

    // 3 — the piece: body outline (grout inset) and glaze face (grout + bevel)
    const body = insetLoop(L, g)
    const face = insetLoop(L, g + b)
    const layer = layerOf.get(key3(...t.col)) ?? 1

    // hand-made: every piece sits a hair differently in the mortar
    const r1 = fract(t.s * 91.7)
    const r2 = fract(t.s * 57.3)
    const r3 = fract(t.s * 13.1)
    const tx = (r1 - 0.5) * 0.05
    const ty = (r2 - 0.5) * 0.05
    const h0 = H + (r3 - 0.5) * 0.03
    const zTop = (x: number, y: number) => h0 + tx * (x - t.cx) + ty * (y - t.cy)
    const zShoulder = (x: number, y: number) => zTop(x, y) - b * 0.85

    // glaze tint jitter — no two pieces fired the same
    const j = 0.9 + r1 * 0.2
    const col: V3 = [t.col[0] * j, t.col[1] * j, t.col[2] * (0.92 + r2 * 0.16)]
    // assembly order: laid from the bottom centre outward, like a real panel
    const delay = Math.min(1, ((t.cy - archBottom) / (top - archBottom)) * 0.75 + (Math.abs(t.cx) / arch.hw) * 0.25)

    let wasCut = false
    let tris = 0
    const emit = (poly: V3[]) => {
      // poly is convex (clipped convex primitive) → fan triangulate
      for (let i = 1; i + 1 < poly.length; i++) {
        const a = poly[0]
        const bb = poly[i]
        const c = poly[i + 1]
        // skip slivers
        const ar = (bb[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (bb[1] - a[1])
        if (Math.abs(ar) < 1e-9 && Math.abs(a[2] - bb[2]) + Math.abs(a[2] - c[2]) < 1e-9) continue
        for (const p of [a, bb, c]) {
          P.push(p[0], p[1], p[2])
          C.push(col[0], col[1], col[2])
          CEN.push(t.cx, t.cy, layer)
          SEED.push(t.s, delay)
        }
        tris++
      }
    }
    /** Clip a planar convex primitive; walls go down wherever the cut runs. */
    const prim = (poly: V3[], wallsOnCut: boolean) => {
      const allIn = poly.every((p) => insideAll(lines, p))
      const c = allIn ? poly : clip(poly, lines)
      if (c.length < 3) return
      emit(c)
      if (allIn || !wallsOnCut) return
      for (let i = 0; i < c.length; i++) {
        const p = c[i]
        const q = c[(i + 1) % c.length]
        if (onSameLine(lines, p, q) && Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-5) {
          wasCut = true
          // outward-facing vertical quad (p→q runs CCW along the clip edge)
          emit([
            [p[0], p[1], 0],
            [q[0], q[1], 0],
            [q[0], q[1], q[2]],
            [p[0], p[1], p[2]],
          ])
        }
      }
    }

    const n = L.length
    // glaze face: fan from the tile centre (tiles are star-shaped about it)
    const cz = zTop(t.cx, t.cy)
    for (let i = 0; i < n; i++) {
      const a = face[i]
      const c = face[(i + 1) % n]
      prim(
        [
          [t.cx, t.cy, cz],
          [a[0], a[1], zTop(a[0], a[1])],
          [c[0], c[1], zTop(c[0], c[1])],
        ],
        true,
      )
    }
    // chamfer ring + body walls
    for (let i = 0; i < n; i++) {
      const i1 = (i + 1) % n
      const fa = face[i]
      const fb = face[i1]
      const ba = body[i]
      const bb = body[i1]
      // chamfer quad (face edge → shoulder)
      prim(
        [
          [ba[0], ba[1], zShoulder(ba[0], ba[1])],
          [bb[0], bb[1], zShoulder(bb[0], bb[1])],
          [fb[0], fb[1], zTop(fb[0], fb[1])],
          [fa[0], fa[1], zTop(fa[0], fa[1])],
        ],
        true,
      )
      // body wall (shoulder → bed)
      prim(
        [
          [ba[0], ba[1], 0],
          [bb[0], bb[1], 0],
          [bb[0], bb[1], zShoulder(bb[0], bb[1])],
          [ba[0], ba[1], zShoulder(ba[0], ba[1])],
        ],
        false,
      )
    }
    if (tris === 0) continue
    stats.pieces++
    if (wasCut) stats.cut++
    stats.byLayer[layer]++
    stats.triangles += tris
  }

  const position = new Float32Array(P)
  return {
    position,
    normal: flatNormals(position),
    color: new Float32Array(C),
    center: new Float32Array(CEN),
    seed: new Float32Array(SEED),
    stats,
    outline,
  }
}

function fract(x: number) {
  return x - Math.floor(x)
}

/** Face normals for a non-indexed triangle soup (faceted glaze). */
function flatNormals(p: Float32Array): Float32Array {
  const n = new Float32Array(p.length)
  for (let i = 0; i < p.length; i += 9) {
    const ux = p[i + 3] - p[i]
    const uy = p[i + 4] - p[i + 1]
    const uz = p[i + 5] - p[i + 2]
    const vx = p[i + 6] - p[i]
    const vy = p[i + 7] - p[i + 1]
    const vz = p[i + 8] - p[i + 2]
    let x = uy * vz - uz * vy
    let y = uz * vx - ux * vz
    let z = ux * vy - uy * vx
    const l = Math.hypot(x, y, z) || 1
    x /= l
    y /= l
    z /= l
    for (let k = 0; k < 3; k++) {
      n[i + k * 3] = x
      n[i + k * 3 + 1] = y
      n[i + k * 3 + 2] = z
    }
  }
  return n
}
