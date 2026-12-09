/**
 * Zellige geometry — Hankin's "polygons in contact" method (E. H. Hankin, 1925).
 *
 * Take an edge-to-edge tiling of regular polygons. From the midpoint of every
 * edge, launch two rays into each polygon at a fixed contact angle θ. Rays from
 * neighbouring midpoints meet on the polygon's vertex bisectors. That's the
 * whole rule — and it produces the star patterns on the walls of Fes.
 *
 * Every region is emitted as a triangle fan whose outer edge is a strapwork
 * line, so the shader gets the exact distance to the nearest line for free
 * (it interpolates linearly across each triangle). Grout, glazed strips and
 * bevels are then pure fragment math — no geometric insetting, no seams.
 */

export type TilingId = '488' | '4612' | '31212' | '666' | '4444' | '3464'
export type Slot = 'ground' | 'c1' | 'c2' | 'c3'

type Poly = { n: number; x: number; y: number; rot: number }
type Tiling = {
  id: TilingId
  name: string
  fold: string
  a: [number, number]
  b: [number, number]
  polys: Poly[]
  theta: number // default contact angle, degrees
  slot: (n: number, i: number, j: number) => Slot
}

const D = Math.PI / 180
const S2 = Math.SQRT2
const S3 = Math.sqrt(3)

const tri3 = (i: number, j: number) => (((i - j) % 3) + 3) % 3

export const TILINGS: Record<TilingId, Tiling> = {
  '488': (() => {
    const s = 1 + S2
    return {
      id: '488',
      name: 'Khatam',
      fold: '8-fold · 4.8.8',
      a: [s, 0],
      b: [0, s],
      polys: [
        { n: 8, x: 0, y: 0, rot: 22.5 * D },
        { n: 4, x: s / 2, y: s / 2, rot: 0 },
      ],
      theta: 67.5,
      slot: (n, i, j) => (n === 8 ? ((i + j) & 1 ? 'c2' : 'c1') : 'c3'),
    }
  })(),
  '4612': (() => {
    const d = 3 + S3
    return {
      id: '4612',
      name: 'Rosette',
      fold: '12-fold · 4.6.12',
      a: [d, 0],
      b: [d / 2, (d * S3) / 2],
      polys: [
        { n: 12, x: 0, y: 0, rot: 15 * D },
        { n: 4, x: d / 2, y: 0, rot: 45 * D },
        { n: 4, x: d / 4, y: (d * S3) / 4, rot: 15 * D },
        { n: 4, x: (3 * d) / 4, y: (d * S3) / 4, rot: 75 * D },
        { n: 6, x: d / 2, y: (d * S3) / 6, rot: 0 },
        { n: 6, x: d, y: (d * S3) / 3, rot: 0 },
      ],
      theta: 62,
      slot: (n) => (n === 12 ? 'c1' : n === 6 ? 'c3' : 'c2'),
    }
  })(),
  '31212': (() => {
    const d = 2 + S3
    return {
      id: '31212',
      name: 'Sunburst',
      fold: '12-fold · 3.12.12',
      a: [d, 0],
      b: [d / 2, (d * S3) / 2],
      polys: [
        { n: 12, x: 0, y: 0, rot: 15 * D },
        { n: 3, x: d / 2, y: (d * S3) / 6, rot: 30 * D },
        { n: 3, x: d, y: (d * S3) / 3, rot: 90 * D },
      ],
      theta: 70,
      slot: (n, i, j) => (n === 12 ? (['c1', 'c2', 'c1'] as Slot[])[tri3(i, j)] : 'c3'),
    }
  })(),
  '666': {
    id: '666',
    name: 'Honeycomb',
    fold: '6-fold · 6.6.6',
    a: [S3, 0],
    b: [S3 / 2, 1.5],
    polys: [{ n: 6, x: 0, y: 0, rot: 30 * D }],
    theta: 60,
    slot: (_n, i, j) => (['c1', 'c2', 'c3'] as Slot[])[tri3(i, j)],
  },
  '4444': {
    id: '4444',
    name: 'Darj',
    fold: '4-fold · 4.4.4.4',
    a: [1, 0],
    b: [0, 1],
    polys: [{ n: 4, x: 0, y: 0, rot: 45 * D }],
    theta: 66,
    slot: (_n, i, j) => ((i + j) & 1 ? 'c1' : 'c2'),
  },
  '3464': (() => {
    const d = 1 + S3
    return {
      id: '3464',
      name: 'Garden',
      fold: '6-fold · 3.4.6.4',
      a: [d, 0],
      b: [d / 2, (d * S3) / 2],
      polys: [
        { n: 6, x: 0, y: 0, rot: 30 * D },
        { n: 4, x: d / 2, y: 0, rot: 45 * D },
        { n: 4, x: d / 4, y: (d * S3) / 4, rot: 15 * D },
        { n: 4, x: (3 * d) / 4, y: (d * S3) / 4, rot: 75 * D },
        { n: 3, x: d / 2, y: (d * S3) / 6, rot: 90 * D },
        { n: 3, x: d, y: (d * S3) / 3, rot: 30 * D },
      ],
      theta: 60,
      slot: (n) => (n === 6 ? 'c1' : n === 4 ? 'c2' : 'c3'),
    }
  })(),
}

export const TILING_ORDER: TilingId[] = ['488', '4612', '31212', '3464', '666', '4444']

/* ── palettes (sRGB) ─────────────────────────────────────────────────────── */

export type Palette = {
  id: string
  name: string
  ground: string
  c1: string
  c2: string
  c3: string
  strip: string
  grout: string
}

export const PALETTES: Palette[] = [
  {
    id: 'fes',
    name: 'Fès',
    ground: '#ece4d2',
    c1: '#0d6a55',
    c2: '#1d3c86',
    c3: '#c48a2c',
    strip: '#16191c',
    grout: '#b7ae9c',
  },
  {
    id: 'majorelle',
    name: 'Majorelle',
    ground: '#f1ece2',
    c1: '#4b3fd0',
    c2: '#2b7a5c',
    c3: '#e2bb39',
    strip: '#14143a',
    grout: '#c3bcae',
  },
  {
    id: 'tetouan',
    name: 'Tétouan',
    ground: '#eeece6',
    c1: '#2f7d4f',
    c2: '#111614',
    c3: '#c9a44b',
    strip: '#0f1412',
    grout: '#bdb8ac',
  },
  {
    id: 'sahara',
    name: 'Sahara',
    ground: '#e8d8bc',
    c1: '#a9502f',
    c2: '#5d3324',
    c3: '#d6a243',
    strip: '#2a211c',
    grout: '#b9a587',
  },
  {
    id: 'indigo',
    name: 'Chefchaouen',
    ground: '#e9eef3',
    c1: '#2d5fa8',
    c2: '#7ea6d8',
    c3: '#1b2c4f',
    strip: '#162036',
    grout: '#b6bfca',
  },
]

export const hexToLinear = (hex: string): [number, number, number] => {
  const v = parseInt(hex.slice(1), 16)
  const c = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((x) => x / 255)
  return c.map((x) => (x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4))) as [number, number, number]
}

/* ── mesh ────────────────────────────────────────────────────────────────── */

/** Floats per vertex: pos2 center2 edgeD1 edgeN2 color3 seed2 */
export const STRIDE = 12

export type Mesh = {
  data: Float32Array
  vertices: number
  lines: Float32Array // construction lines (underlying tiling), pairs of xy
  lineVertices: number
  tiles: number
  polygons: number
}

export type Bounds = { x0: number; y0: number; x1: number; y1: number }

const hash2 = (x: number, y: number) => {
  // stable across rebuilds: geometry keyed to rounded world position
  const xi = Math.round(x * 512)
  const yi = Math.round(y * 512)
  let h = Math.imul(xi, 0x27d4eb2d) ^ Math.imul(yi, 0x165667b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export function buildMesh(tilingId: TilingId, thetaDeg: number, bounds: Bounds, palette: Palette): Mesh {
  const T = TILINGS[tilingId]
  const theta = Math.min(Math.max(thetaDeg, 8), 88) * D
  const col: Record<Slot, [number, number, number]> = {
    ground: hexToLinear(palette.ground),
    c1: hexToLinear(palette.c1),
    c2: hexToLinear(palette.c2),
    c3: hexToLinear(palette.c3),
  }

  const maxR = Math.max(...T.polys.map((p) => 1 / (2 * Math.sin(Math.PI / p.n))))
  const m = maxR + 0.5
  const [ax] = T.a
  const [bx, by] = T.b

  const out: number[] = []
  const lines: number[] = []
  const vertexKeys = new Set<string>()
  let polygons = 0

  const push = (
    x: number,
    y: number,
    cx: number,
    cy: number,
    ed: number,
    nx: number,
    ny: number,
    c: [number, number, number],
    s0: number,
    s1: number,
  ) => {
    out.push(x, y, cx, cy, ed, nx, ny, c[0], c[1], c[2], s0, s1)
  }

  /** Fan triangle: apex `o`, outer (strapwork) edge p→q. */
  const fan = (
    ox: number,
    oy: number,
    px: number,
    py: number,
    qx: number,
    qy: number,
    cx: number,
    cy: number,
    c: [number, number, number],
    seed: number,
  ) => {
    const ex = qx - px
    const ey = qy - py
    const len = Math.hypot(ex, ey) || 1
    let nx = ey / len
    let ny = -ex / len
    let h = (ox - px) * nx + (oy - py) * ny
    if (h > 0) {
      nx = -nx
      ny = -ny
      h = -h
    }
    h = -h // distance from apex to the strapwork line
    const s1 = hash2((px + qx) / 2, (py + qy) / 2) // shared by both sides of a strip
    push(ox, oy, cx, cy, h, nx, ny, c, seed, s1)
    push(px, py, cx, cy, 0, nx, ny, c, seed, s1)
    push(qx, qy, cx, cy, 0, nx, ny, c, seed, s1)
  }

  const j0 = Math.floor((bounds.y0 - m) / by) - 1
  const j1 = Math.ceil((bounds.y1 + m) / by) + 1
  for (let j = j0; j <= j1; j++) {
    const i0 = Math.floor((bounds.x0 - m - j * bx) / ax) - 2
    const i1 = Math.ceil((bounds.x1 + m - j * bx) / ax) + 2
    for (let i = i0; i <= i1; i++) {
      for (const P of T.polys) {
        const cx = i * ax + j * bx + P.x
        const cy = j * by + P.y
        const n = P.n
        const R = 1 / (2 * Math.sin(Math.PI / n))
        if (cx < bounds.x0 - R || cx > bounds.x1 + R || cy < bounds.y0 - R || cy > bounds.y1 + R) continue
        polygons++

        const r = R * Math.cos(Math.PI / n)
        const rho = (r * Math.cos(theta)) / Math.cos(theta - Math.PI / n)
        const V: [number, number][] = []
        const Mx: number[] = []
        const My: number[] = []
        const Q: [number, number][] = []
        for (let k = 0; k < n; k++) {
          const a = P.rot + (2 * Math.PI * k) / n
          V.push([cx + R * Math.cos(a), cy + R * Math.sin(a)])
          Q.push([cx + rho * Math.cos(a), cy + rho * Math.sin(a)])
        }
        for (let k = 0; k < n; k++) {
          const k1 = (k + 1) % n
          Mx.push((V[k][0] + V[k1][0]) / 2)
          My.push((V[k][1] + V[k1][1]) / 2)
          lines.push(V[k][0], V[k][1], V[k1][0], V[k1][1])
        }

        // the star inside the polygon
        const starCol = col[T.slot(n, i, j)]
        const starSeed = hash2(cx, cy)
        for (let k = 0; k < n; k++) {
          const k1 = (k + 1) % n
          fan(cx, cy, Mx[k], My[k], Q[k1][0], Q[k1][1], cx, cy, starCol, starSeed)
          fan(cx, cy, Q[k1][0], Q[k1][1], Mx[k1], My[k1], cx, cy, starCol, starSeed)
        }

        // kites around each polygon vertex — they merge with their neighbours'
        // kites into one tile, because they share the vertex as their "center"
        for (let k = 0; k < n; k++) {
          const v = (k + 1) % n
          const [vx, vy] = V[v]
          const vSeed = hash2(vx, vy)
          vertexKeys.add(`${Math.round(vx * 256)},${Math.round(vy * 256)}`)
          fan(vx, vy, Mx[k], My[k], Q[v][0], Q[v][1], vx, vy, col.ground, vSeed)
          fan(vx, vy, Q[v][0], Q[v][1], Mx[v], My[v], vx, vy, col.ground, vSeed)
        }
      }
    }
  }

  return {
    data: new Float32Array(out),
    vertices: out.length / STRIDE,
    lines: new Float32Array(lines),
    lineVertices: lines.length / 2,
    tiles: polygons + vertexKeys.size,
    polygons,
  }
}
