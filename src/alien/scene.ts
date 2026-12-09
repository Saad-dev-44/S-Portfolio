/**
 * The alien's world: the same zellige panel, received as a hologram from
 * somewhere with better tools. Scroll flies you down a tunnel of eight-pointed
 * rings toward an eclipse. Additive light only: no lamps, no shadows, cheap.
 */
import * as THREE from 'three'
import type { RootState } from '@react-three/fiber'
import { makePanelGeometry, makeSolid, MID_Y } from '../zellige/panel3d'

const MINT = new THREE.Color('#3dffd0')
const VIOLET = new THREE.Color('#9d7bff')
const RING_STEP = 12
const SCALE = 0.5

export const alienState = { started: false, pointer: { x: 0, y: 0, active: false } }

function holoMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntro: { value: 0 },
      uOpen: { value: 0 },
      uMint: { value: MINT },
      uViolet: { value: VIOLET },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aCenter;
      attribute vec2 aSeed;
      uniform float uTime;
      uniform float uIntro;
      uniform float uOpen;
      varying float vRim;
      varying float vLayer;
      varying float vY;
      varying float vFade;
      varying float vSeed;
      void main() {
        vec3 p = position;
        vec2 away = aCenter.xy - vec2(0.0, ${MID_Y.toFixed(3)});
        float tl = clamp(uIntro * 1.6 - aSeed.y * 0.6, 0.0, 1.0);
        float e = 1.0 - (1.0 - pow(1.0 - tl, 3.0));
        // layers float apart a little, always: a hologram is never quite solid
        p.z += aCenter.z * (0.9 + 0.35 * sin(uTime * 0.7 + aSeed.x * 6.0));
        p.xy += away * e * 1.6;
        p.z += e * (aSeed.x - 0.5) * 30.0;
        // the walker passes: the pieces stream outward like particles in a wake
        p.xy += normalize(away + 0.0001) * uOpen * (8.0 + aSeed.x * 14.0);
        p.z += uOpen * (aSeed.x * 18.0);
        // a glitch now and then, row by row
        float g = step(0.985, fract(sin(floor(p.y * 3.0) * 91.7 + floor(uTime * 9.0)) * 4375.85));
        p.x += g * 0.6 * sin(uTime * 50.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vRim = 1.0 - abs(dot(n, normalize(-mv.xyz)));
        vLayer = aCenter.z;
        vY = (modelMatrix * vec4(p, 1.0)).y;
        vFade = (1.0 - e) * (1.0 - uOpen * 0.85);
        vSeed = aSeed.x;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uMint;
      uniform vec3 uViolet;
      varying float vRim;
      varying float vLayer;
      varying float vY;
      varying float vFade;
      varying float vSeed;
      void main() {
        float scan = 0.72 + 0.28 * sin(vY * 38.0 - uTime * 5.0);
        float sweep = smoothstep(0.0, 0.08, 0.08 - abs(fract(vY * 0.06 - uTime * 0.18) - 0.5));
        vec3 c = mix(uMint, uViolet, step(2.5, vLayer) * 0.7 + step(1.5, vLayer) * 0.15);
        float star = step(1.5, vLayer);
        float a = (0.3 + star * 0.42 + pow(vRim, 1.4) * 0.8) * scan + sweep * 0.5;
        a *= (0.75 + 0.25 * sin(uTime * 3.0 + vSeed * 40.0));
        a *= vFade;
        gl_FragColor = vec4(c * a, a);
      }`,
  })
}

function starRing() {
  // an eight-pointed star (two squares) and an outer circle with ticks
  const pts: number[] = []
  const R = 9
  const seg = (a: THREE.Vector3, b: THREE.Vector3) => pts.push(a.x, a.y, a.z, b.x, b.y, b.z)
  for (let k = 0; k < 2; k++) {
    const sq: THREE.Vector3[] = []
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + (k * Math.PI) / 4
      sq.push(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0))
    }
    for (let i = 0; i < 4; i++) seg(sq[i], sq[(i + 1) % 4])
  }
  const N = 96
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2
    const a1 = ((i + 1) / N) * Math.PI * 2
    const r = R * 1.12
    seg(
      new THREE.Vector3(Math.cos(a0) * r, Math.sin(a0) * r, 0),
      new THREE.Vector3(Math.cos(a1) * r, Math.sin(a1) * r, 0),
    )
    if (i % 4 === 0) {
      const t = i % 12 === 0 ? 0.6 : 0.3
      seg(
        new THREE.Vector3(Math.cos(a0) * r, Math.sin(a0) * r, 0),
        new THREE.Vector3(Math.cos(a0) * (r + t), Math.sin(a0) * (r + t), 0),
      )
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  return g
}

function stars(count: number) {
  const pos = new Float32Array(count * 3)
  const seed = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2
    const r = 6 + Math.pow(Math.random(), 0.6) * 60
    pos[i * 3] = Math.cos(a) * r
    pos[i * 3 + 1] = Math.sin(a) * r
    pos[i * 3 + 2] = Math.random() * 260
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
    uniforms: { uCam: { value: 0 }, uSpeed: { value: 0 }, uPx: { value: 1 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uCam;
      uniform float uSpeed;
      uniform float uPx;
      uniform float uTime;
      varying float vA;
      varying float vS;
      void main() {
        vec3 p = position;
        p.z = uCam + 10.0 - mod(uCam + 10.0 - p.z, 260.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        vS = aSeed;
        vA = clamp(1.0 - d / 200.0, 0.0, 1.0) * (0.4 + 0.6 * fract(aSeed * 13.7)) * (0.7 + 0.3 * sin(uTime * 2.0 + aSeed * 50.0));
        gl_PointSize = uPx * (1.0 + 2.0 * fract(aSeed * 7.1)) * (1.0 + uSpeed * 2.5) * clamp(30.0 / d, 0.6, 3.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      varying float vS;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = (1.0 - smoothstep(0.0, 1.0, d)) * vA;
        vec3 c = mix(vec3(0.75, 1.0, 0.95), vec3(0.7, 0.6, 1.0), step(0.8, vS));
        gl_FragColor = vec4(c * a, a);
      }`,
  })
  return { geo, mat }
}

function gridMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uCam: { value: 0 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uCam;
      uniform float uTime;
      varying vec3 vW;
      float line(float x, float w) {
        float f = abs(fract(x) - 0.5);
        return smoothstep(w, 0.0, f - (0.5 - w));
      }
      void main() {
        vec2 g = vW.xz / 4.0;
        float l = max(line(g.x, 0.02), line(g.y, 0.02));
        float d = length(vW.xz - vec2(0.0, uCam));
        float fade = exp(-d * 0.028) * smoothstep(2.0, 12.0, abs(vW.x));
        float pulse = smoothstep(0.96, 1.0, sin(vW.z * 0.15 + uTime * 2.0)) * 0.8;
        float a = l * fade * (0.35 + pulse);
        gl_FragColor = vec4(vec3(0.24, 1.0, 0.82) * a, a);
      }`,
  })
}

function eclipseMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uTime: { value: 0 }, uVis: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uVis;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float rim = pow(1.0 - max(dot(vN, vV), 0.0), 5.0);
        vec3 c = vec3(0.24, 1.0, 0.82) * rim * (1.6 + 0.3 * sin(uTime * 0.8));
        gl_FragColor = vec4((c + vec3(0.004, 0.01, 0.015)) * uVis, uVis);
      }`,
  })
}

export type Alien = ReturnType<typeof buildAlien>

export function buildAlien(high: boolean) {
  const root = new THREE.Group()
  const solid = makeSolid()
  const holo = holoMaterial()
  const panel = new THREE.Mesh(makePanelGeometry(solid), holo)
  panel.frustumCulled = false
  const art = new THREE.Group()
  art.scale.setScalar(SCALE)
  art.position.set(0, -MID_Y * SCALE, 0)
  art.add(panel)
  // the outline of the arch, as a bright drafting line
  const pts = solid.outline.map(([x, y]) => new THREE.Vector3(x, y, 0))
  const outline = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: MINT, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending }),
  )
  art.add(outline)
  root.add(art)

  const ringGeo = starRing()
  const ringMat = new THREE.LineBasicMaterial({
    color: MINT,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const ringMatV = ringMat.clone()
  ringMatV.color = VIOLET.clone()
  const rings: THREE.LineSegments[] = []
  const NR = high ? 22 : 14
  for (let i = 0; i < NR; i++) {
    const r = new THREE.LineSegments(ringGeo, i % 3 === 2 ? ringMatV : ringMat)
    rings.push(r)
    root.add(r)
  }

  const s = stars(high ? 3200 : 1300)
  const field = new THREE.Points(s.geo, s.mat)
  field.frustumCulled = false
  root.add(field)

  const gridMat = gridMaterial()
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(160, 320), gridMat)
  grid.rotation.x = -Math.PI / 2
  grid.position.y = -8
  grid.frustumCulled = false
  root.add(grid)

  const eclipse = new THREE.Mesh(new THREE.SphereGeometry(34, 64, 32), eclipseMaterial())
  root.add(eclipse)

  return {
    root,
    art,
    panel,
    holo,
    outline,
    rings,
    stars: s.mat,
    grid,
    gridMat,
    eclipse,
    stats: solid.stats,
    cam: { z: 40, vz: 0, intro0: -1, center: 0.72, viewW: 0, viewH: 0, viewC: 0, look: new THREE.Vector2() },
    docH: 1,
    zEnd: -300,
    scrim: null as HTMLElement | null,
  }
}

export function measureAlien(a: Alien) {
  const doc = document.documentElement.scrollHeight - innerHeight
  a.docH = Math.max(1, doc)
  a.zEnd = zOf(a.docH)
  a.eclipse.position.set(0, 4, a.zEnd - 75)
}

/** Scroll → z: a fast first pass through the hologram, then the long flight. */
function zOf(y: number) {
  const vh = innerHeight
  const pass = vh * 0.9
  if (y < pass) return 23 - (y / pass) * 29
  return -6 - (y - pass) * 0.011
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function tickAlien(a: Alien, state: RootState, dtRaw: number) {
  const dt = Math.min(dtRaw, 0.1)
  const now = state.clock.elapsedTime
  const cam = state.camera as THREE.PerspectiveCamera
  const c = a.cam
  const y = scrollY

  if (alienState.started && c.intro0 < 0) c.intro0 = now
  const intro = c.intro0 < 0 ? 0 : Math.min(1, (now - c.intro0) / 2.6)
  const entry = 1 - smooth(0, 1, intro)
  const target = zOf(y) + entry * 14
  const z0 = c.z
  c.z += (target - c.z) * (1 - Math.exp(-dt * 3.6))
  c.vz = Math.abs(c.z - z0) / Math.max(dt, 1e-3)

  const pt = alienState.pointer
  const lx = pt.active ? pt.x : Math.sin(now * 0.17) * 0.4
  const ly = pt.active ? pt.y : Math.cos(now * 0.13) * 0.3
  c.look.x += (lx - c.look.x) * (1 - Math.exp(-dt * 2.2))
  c.look.y += (ly - c.look.y) * (1 - Math.exp(-dt * 2.2))
  const roll = Math.sin(now * 0.1) * 0.03 + c.look.x * 0.02
  cam.position.set(c.look.x * 0.8, c.look.y * 0.5, c.z)
  cam.rotation.set(c.look.y * 0.05, -c.look.x * 0.08, roll, 'YXZ')

  // vanishing point to the right of the copy on wide screens
  const W = state.size.width
  const H = state.size.height
  const open = smooth(0, innerHeight * 0.9, y)
  const centre = W >= 900 ? 0.72 - 0.1 * open : 0.5
  c.center += (centre - c.center) * (1 - Math.exp(-dt * 3))
  const cq = Math.round(c.center * 200) / 200
  if (c.viewW !== W || c.viewH !== H || c.viewC !== cq) {
    c.viewW = W
    c.viewH = H
    c.viewC = cq
    const full = 2 * Math.max(cq, 1 - cq) * W
    if (Math.abs(cq - 0.5) < 0.004) cam.clearViewOffset()
    else cam.setViewOffset(full, H, cq > 0.5 ? 0 : full - W, 0, W, H)
    cam.updateProjectionMatrix()
  }

  a.holo.uniforms.uTime.value = now
  a.holo.uniforms.uIntro.value = intro
  a.holo.uniforms.uOpen.value = open
  a.art.rotation.y = Math.sin(now * 0.25) * 0.22 + c.look.x * 0.15
  a.art.rotation.x = Math.sin(now * 0.19) * 0.05
  a.art.visible = open < 0.995
  ;(a.outline.material as THREE.LineBasicMaterial).opacity = 0.8 * intro * (1 - open)

  // rings: recycled down the tunnel, each turning its own way
  const k0 = Math.floor((-c.z + 6) / RING_STEP)
  a.rings.forEach((r, i) => {
    const k = k0 + i
    r.position.z = -6 - k * RING_STEP
    r.rotation.z = now * (k % 2 ? 0.06 : -0.045) + k * 0.4
    const near = smooth(-4, 10, c.z - r.position.z)
    r.scale.setScalar(1 + 0.04 * Math.sin(now * 1.3 + k))
    r.visible = near > 0.01 && open > 0.05
  })

  a.stars.uniforms.uCam.value = c.z
  a.stars.uniforms.uTime.value = now
  a.stars.uniforms.uSpeed.value += (Math.min(1, c.vz / 25) - a.stars.uniforms.uSpeed.value) * 0.1
  a.grid.position.z = Math.round(c.z / 4) * 4 - 100
  a.gridMat.uniforms.uCam.value = c.z
  a.gridMat.uniforms.uTime.value = now
  const em = (a.eclipse.material as THREE.ShaderMaterial).uniforms
  em.uTime.value = now
  // the eclipse rises out of the dark only on the last stretch of the flight
  em.uVis.value = smooth(170, 90, c.z - a.eclipse.position.z)

  if (a.scrim) a.scrim.style.setProperty('--veil', (0.12 * open).toFixed(3))
}

export function setStarPx(a: Alien, px: number) {
  a.stars.uniforms.uPx.value = px
}
export function attachAlienScrim(a: Alien, el: HTMLElement | null) {
  a.scrim = el
}

export function disposeAlien(a: Alien) {
  a.root.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.geometry) m.geometry.dispose()
    const mat = m.material as THREE.Material | undefined
    mat?.dispose()
  })
}
