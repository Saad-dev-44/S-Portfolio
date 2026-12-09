/**
 * The palace, as geometry. Everything here is computed — no models, no
 * textures to download. Dimensions are metres.
 *
 *   corridor   12 m wide, 12 m high; a pointed-arch portal every 9 m
 *   dado       2.2 m of glazed rosette zellige, in 18 m chunks that tile
 *              seamlessly (an exact number of lattice periods), recycled
 *              around the walker
 *   gate       a wall at z = 0 holding the panel, which opens for you
 */
import * as THREE from 'three'
import { buildMesh, TILINGS, type Palette } from '../zellige/geometry'
import { archPolygon, clip, clipLines, offsetConvex, type Arch } from '../zellige/solid'
import { ARCH, FRAME_W, shapeOf } from '../zellige/panel3d'

export const HALF_W = 6
export const HEIGHT = 12
export const PORTAL_STEP = 9
export const CHUNK = 18
export const DADO_H = 2.2

/** The panel is 0.55 of its drawing scale, standing on the floor. */
export const PANEL_SCALE = 0.55
export const PANEL_Y = -(ARCH.y0 - FRAME_W) * PANEL_SCALE

export const PORTAL_ARCH: Arch = { hw: 3.4, spring: 5.0, rise: 3.9, y0: -0.3 }

const WALL_PALETTE: Palette = {
  id: 'palace',
  name: 'Palace',
  ground: '#101012',
  c1: '#d8d0bf',
  c2: '#7a1c13',
  c3: '#a8843a',
  strip: '#050506',
  grout: '#151417',
}

/* ── portals ─────────────────────────────────────────────────────────────── */

export function portalGeometry() {
  const wall = shapeOf([
    [-HALF_W, -0.5],
    [HALF_W, -0.5],
    [HALF_W, HEIGHT],
    [-HALF_W, HEIGHT],
  ])
  const hole = archPolygon(PORTAL_ARCH, 24)
  wall.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))))
  const body = new THREE.ExtrudeGeometry(wall, { depth: 1.4, bevelEnabled: false, curveSegments: 1 })
  body.translate(0, 0, -0.7)

  const ring = shapeOf(offsetConvex(hole, 0.16))
  ring.holes.push(new THREE.Path(offsetConvex(hole, -0.02).map(([x, y]) => new THREE.Vector2(x, y))))
  const trim = new THREE.ExtrudeGeometry(ring, {
    depth: 1.5,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 1,
  })
  trim.translate(0, 0, -0.75)
  return { body, trim, apex: PORTAL_ARCH.spring + PORTAL_ARCH.rise }
}

/* ── the gate wall (z = 0) with the panel's opening ──────────────────────── */

export function gateWallGeometry() {
  const wall = shapeOf([
    [-HALF_W, -0.5],
    [HALF_W, -0.5],
    [HALF_W, HEIGHT],
    [-HALF_W, HEIGHT],
  ])
  const hole = offsetConvex(archPolygon(ARCH, 40), FRAME_W).map(
    ([x, y]) => new THREE.Vector2(x * PANEL_SCALE, y * PANEL_SCALE + PANEL_Y),
  )
  wall.holes.push(new THREE.Path(hole))
  const g = new THREE.ExtrudeGeometry(wall, { depth: 1.2, bevelEnabled: false, curveSegments: 1 })
  g.translate(0, 0, -1.25)
  return g
}

/** The lime bed, split down the middle: the two halves slide away like doors. */
export function bedDoors() {
  const pts = offsetConvex(archPolygon(ARCH, 40), FRAME_W * 0.7)
  let apex = 0
  pts.forEach((p, i) => (p[1] > pts[apex][1] ? (apex = i) : 0))
  const y0 = Math.min(...pts.map((p) => p[1]))
  const arcLeft = pts.slice(apex + 1).filter((p) => p[0] < 0)
  const left: [number, number][] = [[0, y0], [0, pts[apex][1]], ...arcLeft, [pts[0][0], y0]]
  const right = left.map(([x, y]) => [-x, y] as [number, number]).reverse()
  const make = (poly: [number, number][]) => {
    const g = new THREE.ExtrudeGeometry(shapeOf(poly), { depth: 0.45, bevelEnabled: false, curveSegments: 1 })
    g.translate(0, 0, -0.45)
    return g
  }
  return { left: make(left), right: make(right) }
}

/* ── dado: glazed rosette zellige, one seamless chunk ────────────────────── */

export function dadoChunk(quality: 'high' | 'low') {
  const T = TILINGS['4612']
  const period = T.a[0]
  const k = quality === 'high' ? 16 : 12
  const scale = CHUNK / (period * k)
  const L = period * k
  const Hh = DADO_H / scale
  const flat = buildMesh('4612', T.theta, { x0: 0, y0: 0, x1: L, y1: Hh }, WALL_PALETTE)
  const lines = clipLines([
    [0, 0],
    [L, 0],
    [L, Hh],
    [0, Hh],
  ])
  const P: number[] = []
  const N: number[] = []
  const C: number[] = []
  const g = 0.07
  const d = flat.data
  for (let v = 0; v < flat.vertices; v += 3) {
    const i0 = v * 12
    const cx = d[i0 + 2]
    const cy = d[i0 + 3]
    const s = d[i0 + 10]
    // grout: pull the strapwork edge toward the tile centre
    const tri: [number, number, number][] = []
    for (let k2 = 0; k2 < 3; k2++) {
      const o = (v + k2) * 12
      let x = d[o]
      let y = d[o + 1]
      if (k2 > 0) {
        const dx = cx - x
        const dy = cy - y
        const l = Math.hypot(dx, dy) || 1
        x += (dx / l) * g
        y += (dy / l) * g
      }
      tri.push([x, y, 0])
    }
    const poly = clip(tri, lines)
    if (poly.length < 3) continue
    // every piece sits at its own angle in the mortar → its own glint
    const jx = (((s * 91.7) % 1) - 0.5) * 0.22
    const jy = (((s * 57.3) % 1) - 0.5) * 0.22
    const nl = Math.hypot(jx, jy, 1)
    const r = d[i0 + 7]
    const gg = d[i0 + 8]
    const b = d[i0 + 9]
    const tint = 0.88 + ((s * 13.1) % 1) * 0.24
    for (let t = 1; t + 1 < poly.length; t++) {
      for (const p of [poly[0], poly[t], poly[t + 1]]) {
        P.push(p[0] * scale, p[1] * scale, 0)
        N.push(jx / nl, jy / nl, 1 / nl)
        C.push(r * tint, gg * tint, b * tint)
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3))
  geo.computeBoundingSphere()
  return geo
}

/* ── lantern ─────────────────────────────────────────────────────────────── */

export function lanternGeometry() {
  // a pierced brass lantern, turned on a lathe: cap, bulb, finial
  const prof: [number, number][] = [
    [0, -0.62],
    [0.05, -0.6],
    [0.06, -0.48],
    [0.2, -0.36],
    [0.27, -0.12],
    [0.24, 0.12],
    [0.12, 0.3],
    [0.16, 0.36],
    [0.06, 0.46],
    [0.02, 0.62],
    [0, 0.64],
  ]
  return new THREE.LatheGeometry(
    prof.map(([x, y]) => new THREE.Vector2(x, y)),
    8,
  )
}

/* ── vitrine emblem: the system's n-fold star ────────────────────────────── */

export function starGeometry(n: number) {
  const pts: [number, number][] = []
  const R = 0.34
  const r = R * (n <= 4 ? 0.5 : 0.62)
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2
    const rr = i % 2 ? r : R
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr])
  }
  const g = new THREE.ExtrudeGeometry(shapeOf(pts), {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  })
  g.center()
  return g
}

/* ── the last room ───────────────────────────────────────────────────────── */

export function tableGeometry() {
  const parts: THREE.BufferGeometry[] = []
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const b = new THREE.BoxGeometry(w, h, d)
    b.translate(x, y, z)
    parts.push(b)
  }
  box(2.6, 0.07, 1.3, 0, 0.78, 0)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.07, 0.78, 0.07, sx * 1.2, 0.39, sz * 0.55)
  return mergeAll(parts)
}

export function chairGeometry() {
  const parts: THREE.BufferGeometry[] = []
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const b = new THREE.BoxGeometry(w, h, d)
    b.translate(x, y, z)
    parts.push(b)
  }
  box(0.5, 0.05, 0.5, 0, 0.46, 0)
  box(0.5, 0.62, 0.05, 0, 0.8, -0.23)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.04, 0.46, 0.04, sx * 0.22, 0.23, sz * 0.22)
  return mergeAll(parts)
}

/** Minimal merge for non-indexed / indexed box parts (no extra dependency). */
function mergeAll(parts: THREE.BufferGeometry[]) {
  const P: number[] = []
  const N: number[] = []
  for (const g of parts) {
    const ng = g.index ? g.toNonIndexed() : g
    P.push(...(ng.getAttribute('position').array as Float32Array))
    N.push(...(ng.getAttribute('normal').array as Float32Array))
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3))
  out.computeBoundingSphere()
  return out
}

/* ── soft glow: a camera-facing additive disc, instanced ─────────────────── */

export function glowMaterial(color: string) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(color) }, uSize: { value: 1.6 } },
    vertexShader: /* glsl */ `
      uniform float uSize;
      varying vec2 vUv;
      varying float vFade;
      void main() {
        vUv = uv;
        vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        c.xy += position.xy * uSize;
        vFade = clamp(1.0 - (-c.z - 4.0) / 46.0, 0.0, 1.0);
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec2 vUv;
      varying float vFade;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float a = pow(max(0.0, 1.0 - d), 2.6) * vFade;
        gl_FragColor = vec4(uColor * a, a);
      }`,
  })
}

/* ── dust in the lantern light ───────────────────────────────────────────── */

export function dust(count: number) {
  const pos = new Float32Array(count * 3)
  const seed = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * HALF_W * 1.8
    pos[i * 3 + 1] = 0.2 + Math.random() * 10
    pos[i * 3 + 2] = Math.random() * 40
    seed[i] = Math.random()
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6)
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uCam: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uCam;
      uniform float uTime;
      uniform float uPx;
      varying float vA;
      void main() {
        vec3 p = position;
        p.z = uCam + 4.0 - mod(uCam + 4.0 - p.z, 40.0);
        p.x += sin(uTime * 0.21 + aSeed * 40.0) * 0.35;
        p.y += sin(uTime * 0.17 + aSeed * 23.0) * 0.45;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        vA = clamp(1.0 - d / 30.0, 0.0, 1.0) * clamp(d / 1.5, 0.0, 1.0) * (0.35 + 0.65 * fract(aSeed * 7.3));
        gl_PointSize = uPx * (1.2 + 2.6 * fract(aSeed * 3.1)) * (12.0 / max(d, 1.0));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = (1.0 - smoothstep(0.2, 1.0, d)) * vA * 0.55;
        gl_FragColor = vec4(vec3(1.0, 0.82, 0.6) * a, a);
      }`,
  })
  return { geo, mat }
}

/* ── the lamp's beam over the table ──────────────────────────────────────── */

export function beamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uI: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uI;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float edge = pow(abs(dot(vN, vV)), 1.6);
        float a = edge * smoothstep(0.0, 0.85, vUv.y) * 0.16 * uI;
        gl_FragColor = vec4(vec3(1.0, 0.9, 0.75) * a, a);
      }`,
  })
}
