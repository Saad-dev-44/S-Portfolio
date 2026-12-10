'use client'
/**
 * The order book as land. Time runs left to right, price runs into the
 * distance, height is how much is resting to buy or sell there. The price
 * walks a valley; under it, glowing, the prices where borrowed money will be
 * sold by force — the fault line.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import type { LabTheme, Palette } from '../lab/theme'
import { COLS, HI, LO, ROWS, ROW_W, type FaultState } from './state'

const W = 17
const DZ = 15
const X0 = -11.5
const xOf = (c: number) => X0 + (c / (COLS - 1)) * W
const zOf = (p: number) => -((p - (LO + HI) / 2) / (HI - LO)) * DZ
const hOf = (q: number) => Math.min(2.2, 1.15 * Math.sqrt(q / 90))
const MAXP = 500

class World {
  root = new THREE.Group()
  terrain: THREE.Mesh
  geo: THREE.BufferGeometry
  line: THREE.Mesh
  lineGeo: THREE.BufferGeometry
  ghost: THREE.Mesh
  ghostGeo: THREE.BufferGeometry
  head: THREE.Mesh
  halo: THREE.Mesh
  pts: THREE.Points
  pPos = new Float32Array(MAXP * 3)
  pVel = new Float32Array(MAXP * 3)
  pLife = new Float32Array(MAXP)
  pNext = 0
  rev = -1
  c = {
    low: new THREE.Color(),
    high: new THREE.Color(),
    bid: new THREE.Color(),
    ask: new THREE.Color(),
    liq: new THREE.Color(),
    halt: new THREE.Color(),
    tmp: new THREE.Color(),
  }
  box: HTMLDivElement | null = null
  tags: Record<'price' | 'fault' | 'halt', HTMLDivElement | null> = { price: null, fault: null, halt: null }
  axis: HTMLDivElement[] = []
  v = new THREE.Vector3()
  pal: Palette

  constructor(pal: Palette, theme: LabTheme) {
    this.pal = pal
    const dark = pal.dark
    this.c.low.set(dark ? '#0b0e22' : theme === 'clinic' ? '#ffffff' : '#f4eee2')
    this.c.high.set(dark ? '#e8ecff' : theme === 'clinic' ? '#0b0b0c' : '#1f1b16')
    this.c.bid.set(dark ? '#2f8f7a' : theme === 'clinic' ? '#555555' : '#5d8a6c')
    this.c.ask.set(dark ? '#5a4fb0' : theme === 'clinic' ? '#b5b5b2' : '#7d93ab')
    this.c.liq.set(pal.bad)
    this.c.halt.set(pal.warn)

    // the land
    const n = COLS * ROWS
    const pos = new Float32Array(n * 3)
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c
        pos[i * 3] = xOf(c)
        pos[i * 3 + 2] = zOf(LO + (r + 0.5) * ROW_W)
      }
    const idx: number[] = []
    for (let r = 0; r < ROWS - 1; r++)
      for (let c = 0; c < COLS - 1; c++) {
        const a = r * COLS + c
        idx.push(a, a + 1, a + COLS, a + 1, a + COLS + 1, a + COLS)
      }
    this.geo = new THREE.BufferGeometry()
    this.geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    this.geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    this.geo.setIndex(idx)
    this.terrain = new THREE.Mesh(
      this.geo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        roughness: 0.92,
        metalness: 0,
        emissive: dark ? '#0a0f2a' : '#000000',
      }),
    )
    this.terrain.frustumCulled = false

    // the price, and the other timeline's price
    const ribbon = (width: number) => {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COLS * 2 * 3), 3))
      const ix: number[] = []
      for (let c = 0; c < COLS - 1; c++) {
        const a = c * 2
        ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
      g.setIndex(ix)
      g.userData.width = width
      return g
    }
    this.lineGeo = ribbon(0.09)
    this.ghostGeo = ribbon(0.05)
    const lm = new THREE.MeshBasicMaterial({ color: dark ? '#ffffff' : pal.ink, side: THREE.DoubleSide })
    lm.toneMapped = false
    this.line = new THREE.Mesh(this.lineGeo, lm)
    this.line.frustumCulled = false
    const gm = new THREE.MeshBasicMaterial({
      color: pal.bad,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    })
    gm.toneMapped = false
    this.ghost = new THREE.Mesh(this.ghostGeo, gm)
    this.ghost.frustumCulled = false
    this.head = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 24, 16),
      new THREE.MeshBasicMaterial({ color: dark ? '#ffffff' : pal.ink }),
    )
    this.halo = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.27, 48),
      new THREE.MeshBasicMaterial({ color: pal.accent, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    )
    this.halo.rotation.x = -Math.PI / 2

    // forced sales, thrown up out of the land
    const pg = new THREE.BufferGeometry()
    pg.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3))
    const dot = document.createElement('canvas')
    dot.width = dot.height = 64
    const g2 = dot.getContext('2d')!
    const rg = g2.createRadialGradient(32, 32, 0, 32, 32, 32)
    rg.addColorStop(0, '#ffffff')
    rg.addColorStop(0.4, '#ffffffcc')
    rg.addColorStop(1, '#ffffff00')
    g2.fillStyle = rg
    g2.fillRect(0, 0, 64, 64)
    const pm = new THREE.PointsMaterial({
      color: pal.bad,
      size: 0.22,
      map: new THREE.CanvasTexture(dot),
      transparent: true,
      depthWrite: false,
      blending: dark ? THREE.AdditiveBlending : THREE.NormalBlending,
    })
    this.pts = new THREE.Points(pg, pm)
    this.pts.frustumCulled = false
    for (let i = 0; i < MAXP; i++) this.pPos[i * 3 + 1] = -99

    this.root.add(this.terrain, this.line, this.ghost, this.head, this.halo, this.pts)
  }

  mount(host: HTMLElement) {
    const box = document.createElement('div')
    box.className = 'fl-labels'
    box.setAttribute('aria-hidden', 'true')
    const mk = (cls: string) => {
      const d = document.createElement('div')
      d.className = cls
      box.appendChild(d)
      return d
    }
    this.tags.price = mk('fl-tag fl-tag--price')
    this.tags.fault = mk('fl-tag fl-tag--fault')
    this.tags.halt = mk('fl-tag fl-tag--halt')
    this.tags.halt.textContent = 'Circuit breaker · paused'
    for (let p = 75; p <= 105; p += 5) {
      const d = mk('fl-axis')
      d.textContent = `$${p}`
      d.dataset.p = String(p)
      this.axis.push(d)
    }
    host.appendChild(box)
    this.box = box
  }

  place(
    el: HTMLElement | null,
    x: number,
    y: number,
    z: number,
    cam: THREE.Camera,
    size: { width: number; height: number },
  ) {
    if (!el) return
    this.v.set(x, y, z).project(cam)
    const off = this.v.z > 1
    el.style.transform = `translate(${((this.v.x * 0.5 + 0.5) * size.width).toFixed(1)}px, ${((-this.v.y * 0.5 + 0.5) * size.height).toFixed(1)}px)`
    if (off) el.style.opacity = '0'
  }

  heightAt(c: number, p: number, S: FaultState) {
    const r = Math.max(0, Math.min(ROWS - 1, Math.floor((p - LO) / ROW_W)))
    return hOf(S.depth[c * ROWS + r])
  }

  update(S: FaultState, dt: number, time: number, cam: THREE.Camera, size: { width: number; height: number }) {
    const pos = this.geo.getAttribute('position') as THREE.BufferAttribute
    const col = this.geo.getAttribute('color') as THREE.BufferAttribute
    const P = pos.array as Float32Array
    const C = col.array as Float32Array
    const { low, high, bid, ask, liq, halt, tmp } = this.c
    if (S.rev !== this.rev) {
      this.rev = S.rev
      const glow = S.faultGlow
      for (let c = 0; c < COLS; c++) {
        const halted = S.halted[c]
        for (let r = 0; r < ROWS; r++) {
          const k = c * ROWS + r
          const i = r * COLS + c
          const q = S.depth[k]
          const h = hOf(q)
          P[i * 3 + 1] = h
          const t = Math.min(1, h / 1.5)
          tmp.copy(low).lerp(S.bidSide[k] ? bid : ask, 0.25 + 0.6 * t)
          tmp.lerp(high, 0.25 * t * t)
          const l = S.liq[k]
          if (l > 50) tmp.lerp(liq, Math.min(0.9, ((l - 50) / 160) * glow))
          if (halted) tmp.lerp(halt, 0.28)
          C[i * 3] = tmp.r
          C[i * 3 + 1] = tmp.g
          C[i * 3 + 2] = tmp.b
        }
      }
      pos.needsUpdate = true
      col.needsUpdate = true

      const ribbon = (g: THREE.BufferGeometry, price: (c: number) => number, lift: number) => {
        const a = g.getAttribute('position') as THREE.BufferAttribute
        const A = a.array as Float32Array
        const w = g.userData.width as number
        let any = false
        for (let c = 0; c < COLS; c++) {
          const p = price(c)
          const ok = Number.isFinite(p)
          const pp = ok ? Math.max(LO, Math.min(HI, p)) : NaN
          const x = xOf(c)
          const z = ok ? zOf(pp) : 0
          const y = ok ? this.heightAt(c, pp, S) + lift : -50
          A[c * 6] = x
          A[c * 6 + 1] = y + w
          A[c * 6 + 2] = z
          A[c * 6 + 3] = x
          A[c * 6 + 4] = y - w
          A[c * 6 + 5] = z
          any ||= ok
        }
        a.needsUpdate = true
        return any
      }
      ribbon(this.lineGeo, (c) => S.price[c], 0.22)
      const gh = S.ghost
      this.ghost.visible =
        !!gh && ribbon(this.ghostGeo, (c) => (gh && S.colStep[c] >= 0 ? (gh[S.colStep[c]] ?? NaN) : NaN), 0.2)
    }

    // the head of the price
    const pNow = S.price[COLS - 1]
    if (Number.isFinite(pNow)) {
      const pp = Math.max(LO, Math.min(HI, pNow))
      const y = this.heightAt(COLS - 1, pp, S) + 0.22
      this.head.position.set(xOf(COLS - 1), y, zOf(pp))
      this.halo.position.copy(this.head.position)
      const pulse = 1 + 0.25 * Math.sin(time * 3)
      this.halo.scale.setScalar(pulse)
      ;(this.halo.material as THREE.MeshBasicMaterial).color.set(S.m.halted ? this.pal.warn : this.pal.accent)
      this.place(this.tags.price, this.head.position.x, y + 0.35, this.head.position.z, cam, size)
      if (this.tags.price) {
        this.tags.price.textContent = `$${pNow.toFixed(2)}`
        this.tags.price.style.opacity = '1'
      }
      if (this.tags.halt) {
        this.place(this.tags.halt, this.head.position.x, y + 1.25, this.head.position.z, cam, size)
        this.tags.halt.style.opacity = S.m.halted ? '1' : '0'
      }
    }

    // the fault line tag, at the densest forced selling
    const f = S.fault()
    if (this.tags.fault) {
      const show = S.faultGlow > 0.8 && f.size > 30 && Number.isFinite(f.price)
      if (show) {
        const h = this.heightAt(COLS - 1, f.price, S)
        this.place(this.tags.fault, xOf(COLS - 1) - 0.4, h + 0.3, zOf(f.price), cam, size)
        this.tags.fault.innerHTML = `<b>Fault line</b> ${Math.round(f.total).toLocaleString()} units sold by force if price reaches $${f.price.toFixed(0)}`
      }
      this.tags.fault.style.opacity = show ? '1' : '0'
    }

    // the price axis along the edge of now
    for (const d of this.axis) {
      const p = +d.dataset.p!
      this.place(d, xOf(COLS - 1) + 0.9, 0.05, zOf(p), cam, size)
      d.style.opacity = '1'
    }

    // forced sales burst up from the land
    for (const b of S.bursts) {
      const pp = Math.max(LO, Math.min(HI, b.price))
      const y = this.heightAt(COLS - 1, pp, S)
      for (let k = 0; k < b.n; k++) {
        const i = this.pNext
        this.pNext = (this.pNext + 1) % MAXP
        this.pPos[i * 3] = xOf(COLS - 1) + (Math.random() - 0.5) * 0.3
        this.pPos[i * 3 + 1] = y + 0.1
        this.pPos[i * 3 + 2] = zOf(pp) + (Math.random() - 0.5) * 0.6
        this.pVel[i * 3] = (Math.random() - 0.7) * 1.2
        this.pVel[i * 3 + 1] = 1.5 + Math.random() * 2.5
        this.pVel[i * 3 + 2] = (Math.random() - 0.5) * 1.2
        this.pLife[i] = 1
      }
    }
    S.bursts = []
    const pa = this.pts.geometry.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < MAXP; i++) {
      if (this.pLife[i] <= 0) continue
      this.pLife[i] -= dt * 0.7
      this.pVel[i * 3 + 1] -= dt * 3.2
      this.pPos[i * 3] += this.pVel[i * 3] * dt - dt * 0.8
      this.pPos[i * 3 + 1] += this.pVel[i * 3 + 1] * dt
      this.pPos[i * 3 + 2] += this.pVel[i * 3 + 2] * dt
      if (this.pLife[i] <= 0 || this.pPos[i * 3 + 1] < -1) this.pPos[i * 3 + 1] = -99
    }
    pa.needsUpdate = true
  }

  dispose() {
    this.box?.remove()
    this.geo.dispose()
    this.lineGeo.dispose()
    this.ghostGeo.dispose()
    this.pts.geometry.dispose()
  }
}

function Stage({ s, pal, theme }: { s: RefObject<FaultState>; pal: Palette; theme: LabTheme }) {
  const world = useRef<World | null>(null)
  const scene = useThree((st) => st.scene)
  const gl = useThree((st) => st.gl)
  useEffect(() => {
    const w = new World(pal, theme)
    world.current = w
    scene.add(w.root)
    const host = gl.domElement.parentElement?.parentElement
    if (host) w.mount(host)
    return () => {
      scene.remove(w.root)
      w.dispose()
      world.current = null
    }
  }, [scene, gl, pal, theme])

  const look = useRef(new THREE.Vector3(1, 0.4, 0))
  const lastW = useRef(-1)
  useFrame((state, dt) => {
    const S = s.current
    const w = world.current
    if (!S || !w) return
    S.advance(dt)
    w.update(S, dt, state.clock.elapsedTime, state.camera, state.size)
    const narrow = state.size.width < 700 || state.size.width < state.size.height
    const cam = state.camera as THREE.PerspectiveCamera
    // follow the price: the camera leans toward where it is now
    const pNow = S.price[COLS - 1]
    const z = Number.isFinite(pNow) ? zOf(Math.max(LO, Math.min(HI, pNow))) : 0
    const px = state.pointer.x
    const py = state.pointer.y
    const want = narrow
      ? new THREE.Vector3(-1.5 + px * 0.6, 15 + py * 0.4, z + 11)
      : new THREE.Vector3(-2.6 + px * 0.9, 10.5 + py * 0.5, z + 9.8)
    const k = Math.min(1, dt * 1.4)
    cam.position.lerp(want, k)
    look.current.lerp(new THREE.Vector3(narrow ? 1.6 : 1.4, 0.3, z - 1.2), k)
    cam.lookAt(look.current)
    const Wd = state.size.width
    if (lastW.current !== Wd) {
      lastW.current = Wd
      const H = state.size.height
      // keep "now" clear of the right-hand panel on wide screens
      if (!narrow) cam.setViewOffset(Wd, H, Math.round(Wd * 0.06), Math.round(H * 0.04), Wd, H)
      else cam.clearViewOffset()
    }
  })
  return null
}

export default function FaultScene({ s, pal, theme }: { s: RefObject<FaultState>; pal: Palette; theme: LabTheme }) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [-3, 7.4, 10.6], fov: 42, near: 0.1, far: 200 }}
      gl={{ antialias: true }}
    >
      <color attach="background" args={[pal.bg]} />
      <fog attach="fog" args={[pal.fog, 16, 38]} />
      <hemisphereLight
        args={[pal.dark ? '#8fa0ff' : '#ffffff', pal.dark ? '#05060d' : '#c9bea8', pal.dark ? 0.7 : 1.1]}
      />
      <directionalLight
        position={[6, 10, 4]}
        intensity={pal.dark ? 1.6 : 1.9}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight
        position={[-8, 3, -6]}
        intensity={pal.dark ? 0.9 : 0.35}
        color={pal.dark ? pal.accent2 : '#ffffff'}
      />
      <Stage s={s} pal={pal} theme={theme} />
    </Canvas>
  )
}
