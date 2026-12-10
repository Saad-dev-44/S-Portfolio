'use client'
/**
 * A pricing page you can stand in: three plans as podiums, an exit, and the
 * people. Each figure is one simulated visitor walking to what they chose.
 * Beside it, the revenue mountain the optimizer climbs.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import type { LabTheme, Palette } from '../lab/theme'
import { decoyPrice } from './engine'
import { SPOTS, WALKERS, type CrowdState } from './state'

const MX = 22 // the mountain sits to the right of the plaza
const SIZE = 9
const NAMES = ['Leave', 'Starter', 'Pro', 'Team', 'Pro Lite']

class World {
  root = new THREE.Group()
  people: THREE.InstancedMesh
  podiums: THREE.Mesh[] = []
  door: THREE.Group
  anchor: THREE.Mesh
  floor: THREE.Mesh
  mountain: THREE.Mesh | null = null
  mGeo: THREE.BufferGeometry | null = null
  path: THREE.Mesh | null = null
  ball: THREE.Mesh
  tmp = new THREE.Object3D()
  segCol: THREE.Color[]
  box: HTMLDivElement | null = null
  tags: HTMLDivElement[] = []
  anchorTag: HTMLDivElement | null = null
  peakTags: HTMLDivElement[] = []
  v = new THREE.Vector3()
  pal: Palette
  surfRev = -1
  pathRev = -1
  scaleZ = 1
  zMin = 0

  constructor(pal: Palette, theme: LabTheme) {
    this.pal = pal
    const dark = pal.dark
    this.segCol = [
      new THREE.Color(dark ? '#cfd6ff' : pal.ink),
      new THREE.Color(pal.accent2 === pal.ink ? pal.dim : pal.accent2),
      new THREE.Color(pal.accent),
    ]
    this.floor = new THREE.Mesh(
      new THREE.CircleGeometry(30, 64),
      new THREE.MeshStandardMaterial({ color: pal.bg, roughness: 1 }),
    )
    this.floor.rotation.x = -Math.PI / 2
    this.floor.receiveShadow = true
    this.root.add(this.floor)

    const body = new THREE.CapsuleGeometry(0.11, 0.32, 4, 10)
    body.translate(0, 0.27, 0)
    this.people = new THREE.InstancedMesh(
      body,
      new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: dark ? '#111833' : '#000000' }),
      WALKERS,
    )
    this.people.castShadow = true
    this.people.frustumCulled = false
    this.root.add(this.people)

    const pm = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: dark ? 0.3 : 0.05 })
    const podCol = [
      pal.dim,
      dark ? '#2a3366' : theme === 'clinic' ? '#ffffff' : '#fbf7ee',
      pal.accent,
      dark ? '#2a3366' : theme === 'clinic' ? '#ffffff' : '#fbf7ee',
      pal.faint,
    ]
    for (let k = 1; k < 5; k++) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 1, 48), pm(podCol[k]))
      m.position.set(SPOTS[k][0], 0, SPOTS[k][1] - 1.7)
      m.castShadow = true
      m.receiveShadow = true
      this.podiums[k] = m
      this.root.add(m)
    }
    // the exit
    this.door = new THREE.Group()
    const dm = pm(pal.ink)
    for (const sx of [-0.7, 0.7]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.6, 0.14), dm)
      post.position.set(sx, 1.3, 0)
      this.door.add(post)
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.14, 0.14), dm)
    lintel.position.y = 2.6
    this.door.add(lintel)
    this.door.position.set(SPOTS[0][0] - 0.4, 0, SPOTS[0][1] - 1.6)
    this.door.rotation.y = 0.5
    this.root.add(this.door)
    // the $499 anchor: a tall plan you see first
    this.anchor = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.2, 0.4), pm(dark ? '#d4a6ff' : pal.ink))
    this.anchor.position.set(7.4, -4.3, -6.5)
    this.anchor.castShadow = true
    this.root.add(this.anchor)

    this.ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 24, 16),
      new THREE.MeshBasicMaterial({ color: pal.accent }),
    )
    this.ball.visible = false
    this.root.add(this.ball)
  }

  mount(host: HTMLElement) {
    const box = document.createElement('div')
    box.className = 'cr-labels'
    box.setAttribute('aria-hidden', 'true')
    for (let k = 0; k < 5; k++) {
      const d = document.createElement('div')
      d.className = 'cr-tag'
      d.dataset.k = String(k)
      box.appendChild(d)
      this.tags.push(d)
    }
    const a = document.createElement('div')
    a.className = 'cr-tag cr-tag--anchor'
    a.innerHTML = '<b>Enterprise</b><span>$499 / mo</span>'
    box.appendChild(a)
    this.anchorTag = a
    for (let k = 0; k < 2; k++) {
      const d = document.createElement('div')
      d.className = 'cr-tag cr-tag--peak'
      box.appendChild(d)
      this.peakTags.push(d)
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
    on: boolean,
  ) {
    if (!el) return
    this.v.set(x, y, z).project(cam)
    const vis = on && this.v.z < 1 && Math.abs(this.v.x) < 1.1 && Math.abs(this.v.y) < 1.1
    el.style.opacity = vis ? '1' : '0'
    if (vis)
      el.style.transform = `translate(${((this.v.x * 0.5 + 0.5) * size.width).toFixed(1)}px, ${((-this.v.y * 0.5 + 0.5) * size.height).toFixed(1)}px)`
  }

  mountainPoint(pro: number, team: number, rpv: number, S: CrowdState) {
    const s = S.surf!
    const x = MX + (pro / s.maxPro - 0.5) * SIZE
    const z = (0.5 - team / s.maxTeam) * SIZE
    const y = (rpv - this.zMin) * this.scaleZ
    return new THREE.Vector3(x, y, z)
  }

  buildMountain(S: CrowdState) {
    const s = S.surf
    if (!s) return
    if (this.mountain) {
      this.root.remove(this.mountain)
      this.mGeo?.dispose()
    }
    const n = s.n
    let lo = Infinity
    let hi = -Infinity
    for (const v of s.z) {
      lo = Math.min(lo, v)
      hi = Math.max(hi, v)
    }
    this.zMin = lo
    this.scaleZ = 4 / Math.max(1e-6, hi - lo)
    const pos = new Float32Array(n * n * 3)
    const col = new Float32Array(n * n * 3)
    const a = new THREE.Color(this.pal.dark ? '#141a3a' : this.pal.faint)
    const b = new THREE.Color(this.pal.accent)
    const c = new THREE.Color()
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const k = i * n + j
        const t = (s.z[k] - lo) / Math.max(1e-6, hi - lo)
        pos[k * 3] = MX + (i / (n - 1) - 0.5) * SIZE
        pos[k * 3 + 1] = t * 4
        pos[k * 3 + 2] = (0.5 - j / (n - 1)) * SIZE
        c.copy(a).lerp(b, Math.pow(t, 2.2))
        col[k * 3] = c.r
        col[k * 3 + 1] = c.g
        col[k * 3 + 2] = c.b
      }
    const idx: number[] = []
    for (let i = 0; i < n - 1; i++)
      for (let j = 0; j < n - 1; j++) {
        const k = i * n + j
        idx.push(k, k + 1, k + n, k + 1, k + n + 1, k + n)
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    this.mGeo = g
    this.mountain = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide, flatShading: true }),
    )
    this.mountain.castShadow = true
    this.mountain.receiveShadow = true
    this.root.add(this.mountain)
  }

  buildPath(S: CrowdState) {
    if (this.path) {
      this.root.remove(this.path)
      this.path.geometry.dispose()
      this.path = null
    }
    if (!S.surf || S.path.length < 2) return
    const pts = S.path.map((p) => this.mountainPoint(p.pro, p.team, p.rpv, S).add(new THREE.Vector3(0, 0.12, 0)))
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.3)
    const m = new THREE.MeshBasicMaterial({ color: this.pal.dark ? '#ffffff' : this.pal.ink })
    this.path = new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 8, 0.05, 6, false), m)
    this.path.userData.curve = curve
    this.root.add(this.path)
  }

  update(
    S: CrowdState,
    dt: number,
    time: number,
    cam: THREE.Camera,
    size: { width: number; height: number },
    share: number[],
  ) {
    S.step(dt)
    const t = this.tmp
    const c = new THREE.Color()
    for (let i = 0; i < WALKERS; i++) {
      const moving = Math.hypot(S.tx[i] - S.x[i], S.tz[i] - S.z[i]) > 0.06
      t.position.set(S.x[i], moving ? Math.abs(Math.sin(time * 9 + i)) * 0.05 : 0, S.z[i])
      const fade = Math.min(1, S.life[i] * 2)
      t.scale.setScalar(S.seg[i] === 2 ? 1.25 * fade : S.seg[i] === 1 ? 1.08 * fade : fade)
      t.rotation.y = Math.atan2(S.tx[i] - S.x[i], S.tz[i] - S.z[i])
      t.updateMatrix()
      this.people.setMatrixAt(i, t.matrix)
      c.copy(this.segCol[S.seg[i]])
      if (S.pick[i] === 0 && !moving) c.lerp(new THREE.Color(this.pal.bg), 0.55)
      this.people.setColorAt(i, c)
    }
    this.people.instanceMatrix.needsUpdate = true
    if (this.people.instanceColor) this.people.instanceColor.needsUpdate = true

    const p = S.pricing
    const prices = [0, p.starter, p.pro, p.team, decoyPrice(p)]
    for (let k = 1; k < 5; k++) {
      const m = this.podiums[k]
      const on = k !== 4 || p.decoy
      const h = on ? 0.25 + share[k] * 4.2 : 0.001
      m.scale.y += (h - m.scale.y) * Math.min(1, dt * 3)
      m.position.y = m.scale.y / 2
      m.scale.x = m.scale.z = k === 4 ? 0.62 : 1
      m.visible = m.scale.y > 0.01
    }
    this.anchor.position.y += ((p.anchor ? 1.6 : -4.4) - this.anchor.position.y) * Math.min(1, dt * 2.5)

    const plaza = S.view === 'plaza'
    for (let k = 0; k < 5; k++) {
      const el = this.tags[k]
      const on = plaza && (k !== 4 || p.decoy)
      const m = this.podiums[k]
      const y = k === 0 ? 3 : (m?.scale.y ?? 0) + 0.55
      const x = k === 0 ? this.door.position.x : SPOTS[k][0]
      const z = k === 0 ? this.door.position.z : SPOTS[k][1] - 1.7
      el.innerHTML = `<b>${NAMES[k]}</b><span>${k === 0 ? '' : `$${prices[k]} · `}${Math.round(share[k] * 100)}%</span>`
      this.place(el, x, y, z, cam, size, on)
    }
    this.place(
      this.anchorTag,
      this.anchor.position.x,
      this.anchor.position.y + 1.9,
      this.anchor.position.z,
      cam,
      size,
      plaza && p.anchor && this.anchor.position.y > 1.5,
    )

    // the mountain
    if (S.surfRev !== this.surfRev) {
      this.surfRev = S.surfRev
      this.buildMountain(S)
      this.pathRev = -1
    }
    if (S.pathRev !== this.pathRev && S.surf) {
      this.pathRev = S.pathRev
      this.buildPath(S)
    }
    const curve = this.path?.userData.curve as THREE.CatmullRomCurve3 | undefined
    if (curve && S.view === 'mountain') {
      S.pathT = Math.min(1, S.pathT + dt / 5)
      const e = 1 - Math.pow(1 - S.pathT, 2)
      this.ball.position.copy(curve.getPoint(e))
      this.ball.position.y += 0.15
      this.ball.visible = true
      const geo = this.path!.geometry as THREE.TubeGeometry
      const total = geo.index ? geo.index.count : 0
      geo.setDrawRange(0, Math.floor((total * e) / 6) * 6)
      const first = S.path[0]
      const last = S.path[S.path.length - 1]
      const a = this.mountainPoint(first.pro, first.team, first.rpv, S)
      const b = this.mountainPoint(last.pro, last.team, last.rpv, S)
      this.peakTags[0].innerHTML = `<b>Today</b><span>$${first.rpv.toFixed(2)} per visitor</span>`
      this.peakTags[1].innerHTML = `<b>Best found</b><span>$${last.rpv.toFixed(2)} per visitor</span>`
      this.place(this.peakTags[0], a.x, a.y + 0.6, a.z, cam, size, true)
      this.place(this.peakTags[1], b.x, b.y + 0.7, b.z, cam, size, e > 0.98)
    } else {
      this.ball.visible = false
      this.peakTags.forEach((d) => (d.style.opacity = '0'))
    }
  }

  dispose() {
    this.box?.remove()
    this.mGeo?.dispose()
    this.path?.geometry.dispose()
    this.people.geometry.dispose()
  }
}

function Stage({
  s,
  pal,
  theme,
  share,
}: {
  s: RefObject<CrowdState>
  pal: Palette
  theme: LabTheme
  share: RefObject<number[]>
}) {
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
  const look = useRef(new THREE.Vector3(0, 0.5, -1.5))
  const lastW = useRef(-1)
  useFrame((state, dt) => {
    const S = s.current
    const w = world.current
    if (!S || !w) return
    w.update(S, Math.min(dt, 0.05), state.clock.elapsedTime, state.camera, state.size, share.current ?? [0, 0, 0, 0, 0])
    const narrow = state.size.width < 700
    const px = state.pointer.x
    const py = state.pointer.y
    const mountain = S.view === 'mountain'
    const a = state.clock.elapsedTime * 0.12
    const want = mountain
      ? new THREE.Vector3(MX - 6 + Math.sin(a) * 3, 11 + py * 0.4, 15.5 + Math.cos(a) * 1.5)
      : narrow
        ? new THREE.Vector3(px * 0.8, 18.5 + py * 0.5, 23)
        : new THREE.Vector3(px * 1.2, 11.5 + py * 0.5, 17.5)
    const k = Math.min(1, dt * 1.5)
    state.camera.position.lerp(want, k)
    look.current.lerp(mountain ? new THREE.Vector3(MX, 1.2, 0) : new THREE.Vector3(0, 0.4, narrow ? -1 : -1.6), k)
    state.camera.lookAt(look.current)
    const W = state.size.width
    if (lastW.current !== W) {
      lastW.current = W
      const H = state.size.height
      const cam = state.camera as THREE.PerspectiveCamera
      // narrow: push the plaza down so the podium tags clear the title
      cam.setViewOffset(W, H, 0, Math.round(H * (narrow ? -0.16 : 0.07)), W, H)
    }
  })
  return null
}

export default function CrowdScene({
  s,
  pal,
  theme,
  share,
}: {
  s: RefObject<CrowdState>
  pal: Palette
  theme: LabTheme
  share: RefObject<number[]>
}) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 9, 14], fov: 40, near: 0.1, far: 200 }}
      gl={{ antialias: true }}
      shadows="percentage"
    >
      <color attach="background" args={[pal.bg]} />
      <fog attach="fog" args={[pal.fog, 24, 60]} />
      <hemisphereLight
        args={[pal.dark ? '#8fa0ff' : '#ffffff', pal.dark ? '#05060d' : '#cfc4ae', pal.dark ? 0.6 : 1]}
      />
      <directionalLight
        position={[6, 14, 8]}
        intensity={pal.dark ? 1.5 : 1.8}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-34}
        shadow-camera-right={34}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
      />
      <Stage s={s} pal={pal} theme={theme} share={share} />
    </Canvas>
  )
}
