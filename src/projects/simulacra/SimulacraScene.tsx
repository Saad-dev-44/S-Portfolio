'use client'
/**
 * Five pillars on a ring are the five machines. Little lights are messages:
 * votes, appends, acknowledgements, answers. A glass bubble is a network cut.
 * Behind the camera, a wall of a thousand universes lights up as they are tested.
 */
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { GLBoundary, hasWebGL } from '@/shell/GLGuard'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { N } from './engine'
import { at, from, NAME } from './story'
import { TILES, tilePos, type SimState } from './state'
import type { Palette } from '../lab/theme'

const RING = 4.2
const nodePos = (i: number): [number, number, number] => {
  const a = -Math.PI / 2 + (i / N) * Math.PI * 2
  return [Math.cos(a) * RING, 0, Math.sin(a) * RING]
}

class Labels {
  els: HTMLDivElement[] = []
  box: HTMLDivElement | null = null
  mount(host: HTMLElement) {
    const box = document.createElement('div')
    box.className = 'sim-labels'
    box.setAttribute('aria-hidden', 'true')
    this.els = NAME.map((n) => {
      const d = document.createElement('div')
      d.className = 'sim-node'
      d.innerHTML = `<span>${n}</span><b>0</b><i>follower</i>`
      box.appendChild(d)
      return d
    })
    host.appendChild(box)
    this.box = box
  }
  unmount() {
    this.box?.remove()
    this.box = null
    this.els = []
  }
  place(i: number, x: number, y: number, role: string, text: string, v: number) {
    const el = this.els[i]
    if (!el) return
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`
    el.dataset.role = role
    el.querySelector('i')!.textContent = text
    el.querySelector('b')!.textContent = `${v}`
  }
  show(on: boolean) {
    if (this.box) this.box.style.visibility = on ? 'visible' : 'hidden'
  }
}

function Cluster({ s, pal }: { s: RefObject<SimState>; pal: Palette }) {
  const pillars = useRef<(THREE.Mesh | null)[]>([])
  const caps = useRef<(THREE.Mesh | null)[]>([])
  const halos = useRef<(THREE.Mesh | null)[]>([])
  const bubbles = useRef<(THREE.Mesh | null)[]>([])
  const labels = useRef<Labels>(null)
  if (labels.current === null) labels.current = new Labels()
  const root = useRef<THREE.Group>(null)
  const gl = useThree((st) => st.gl)
  useEffect(() => {
    const host = gl.domElement.parentElement?.parentElement
    if (!host) return
    const l = labels.current
    l?.mount(host)
    return () => l?.unmount()
  }, [gl])
  const v3 = useMemo(() => new THREE.Vector3(), [])
  const msgs = useRef<THREE.InstancedMesh>(null)
  const links = useRef<THREE.LineSegments>(null)
  const col = useMemo(
    () => ({
      ink: new THREE.Color(pal.ink),
      // node bodies: porcelain on light themes, like the twin's modules; ink on dark ones
      body: new THREE.Color(pal.dark ? pal.ink : '#fbfcfd'),
      dim: new THREE.Color(pal.dim),
      faint: new THREE.Color(pal.faint),
      accent: new THREE.Color(pal.accent),
      accent2: new THREE.Color(pal.accent2),
      warn: new THREE.Color(pal.warn),
      bad: new THREE.Color(pal.bad),
      good: new THREE.Color(pal.good),
    }),
    [pal],
  )
  const linkGeo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos: number[] = []
    for (let a = 0; a < N; a++)
      for (let b = a + 1; b < N; b++) {
        const pa = nodePos(a)
        const pb = nodePos(b)
        pos.push(pa[0], 0.02, pa[2], pb[0], 0.02, pb[2])
      }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3))
    return g
  }, [])
  const tmp = useMemo(() => new THREE.Object3D(), [])
  const c = useMemo(() => new THREE.Color(), [])

  useFrame((state, dt) => {
    const S = s.current
    const tl = S.tl
    const g = root.current
    const hidden = S.view === 'wall'
    if (g) g.visible = !hidden
    labels.current?.show(!hidden)
    if (!tl || hidden) return
    S.advance(dt)
    const t = S.vt
    const time = state.clock.elapsedTime
    const isolated = new Array(N).fill(false)
    const group = new Array(N).fill(0)
    for (const sp of tl.splits)
      if (t >= sp.at && t < sp.until)
        for (const n of sp.side) {
          isolated[n] = true
          group[n] = 1
        }
    for (let i = 0; i < N; i++) {
      const down = tl.down[i].some((d) => t >= d.at && t < d.until)
      const r = at(tl.role[i], t)
      const v = at(tl.value[i], t).v
      const p = pillars.current[i]
      const cap = caps.current[i]
      const halo = halos.current[i]
      const bubble = bubbles.current[i]
      const target = down ? -0.9 : 0
      if (p) {
        p.position.y += (target + 0.6 - p.position.y) * Math.min(1, dt * 6)
        const m = p.material as THREE.MeshStandardMaterial
        m.color.copy(down ? col.faint : col.body)
      }
      if (cap) {
        cap.position.y = (p?.position.y ?? 0.6) + 0.66
        const m = cap.material as THREE.MeshStandardMaterial
        const k = down ? col.faint : r.role === 'L' ? col.accent : r.role === 'C' ? col.warn : col.dim
        m.color.copy(k)
        m.emissive
          .copy(k)
          .multiplyScalar(r.role === 'L' && !down ? 0.55 : r.role === 'C' ? 0.35 + 0.25 * Math.sin(time * 12) : 0.05)
      }
      if (halo) {
        halo.visible = r.role === 'L' && !down
        halo.position.y = (p?.position.y ?? 0.6) + 1.05 + Math.sin(time * 2) * 0.05
        halo.rotation.z = time * 1.4
      }
      if (bubble) {
        const on = isolated[i] ? 1 : 0
        bubble.scale.setScalar(THREE.MathUtils.lerp(bubble.scale.x, on ? 1 : 0.001, Math.min(1, dt * 8)))
      }
      const np = nodePos(i)
      v3.set(np[0], 1.8, np[2]).project(state.camera)
      labels.current?.place(
        i,
        (v3.x * 0.5 + 0.5) * state.size.width,
        (-v3.y * 0.5 + 0.5) * state.size.height,
        down ? 'down' : r.role,
        down ? 'crashed' : r.role === 'L' ? `leader · term ${r.term}` : r.role === 'C' ? 'candidate' : 'follower',
        v,
      )
    }
    // links
    const lc = linkGeo.getAttribute('color') as THREE.BufferAttribute
    let k = 0
    for (let a = 0; a < N; a++)
      for (let b = a + 1; b < N; b++) {
        const cut = group[a] !== group[b]
        c.copy(cut ? col.bad : col.faint)
        if (pal.dark && !cut) c.multiplyScalar(1.6)
        lc.setXYZ(k * 2, c.r, c.g, c.b)
        lc.setXYZ(k * 2 + 1, c.r, c.g, c.b)
        k++
      }
    lc.needsUpdate = true
    // messages in flight
    const im = msgs.current
    if (im) {
      let n = 0
      const ms = tl.msgs
      for (let i = from(ms, t - 20); i < ms.length && ms[i].t <= t && n < im.count; i++) {
        const m = ms[i]
        if (t >= m.arrive) continue
        const f = (t - m.t) / Math.max(1, m.arrive - m.t)
        if (m.lost && f > 0.55) continue
        const a = nodePos(m.from)
        const b = nodePos(m.to)
        const lift = m.kind === 'vote?' || m.kind === 'vote' ? 1.9 : m.kind === 'fwd' || m.kind === 'reply' ? 2.3 : 1.35
        tmp.position.set(a[0] + (b[0] - a[0]) * f, 1.25 + Math.sin(Math.PI * f) * lift, a[2] + (b[2] - a[2]) * f)
        const sz = m.beat ? 0.06 : m.kind === 'ack' ? 0.05 : 0.1
        tmp.scale.setScalar(m.lost ? sz * (1 - f) * 1.6 : sz)
        tmp.updateMatrix()
        im.setMatrixAt(n, tmp.matrix)
        const kc = m.lost
          ? col.bad
          : m.kind === 'vote?' || m.kind === 'vote'
            ? col.warn
            : m.kind === 'fwd' || m.kind === 'reply'
              ? col.accent
              : m.kind === 'append'
                ? m.beat
                  ? col.dim
                  : col.accent2
                : col.dim
        im.setColorAt(n, kc)
        n++
      }
      im.count = n
      im.instanceMatrix.needsUpdate = true
      if (im.instanceColor) im.instanceColor.needsUpdate = true
    }
  })

  return (
    <group ref={root}>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.01} receiveShadow>
        <circleGeometry args={[7.2, 96]} />
        <meshStandardMaterial color={pal.dark ? '#0a0c1c' : pal.bg} roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0}>
        <ringGeometry args={[RING - 0.01, RING + 0.01, 128]} />
        <meshBasicMaterial color={pal.dim} transparent opacity={0.5} />
      </mesh>
      <lineSegments ref={links} geometry={linkGeo}>
        <lineBasicMaterial vertexColors transparent opacity={0.9} />
      </lineSegments>
      {Array.from({ length: N }, (_, i) => {
        const p = nodePos(i)
        return (
          <group key={i} position={[p[0], 0, p[2]]}>
            <mesh ref={(m) => void (pillars.current[i] = m)} position-y={0.6} castShadow>
              <cylinderGeometry args={[0.5, 0.58, 1.2, 40]} />
              <meshStandardMaterial color={pal.dark ? pal.ink : '#fbfcfd'} roughness={0.42} metalness={0.05} />
            </mesh>
            <mesh ref={(m) => void (caps.current[i] = m)} position-y={1.26}>
              <cylinderGeometry args={[0.5, 0.5, 0.12, 40]} />
              <meshStandardMaterial color={pal.dim} roughness={0.4} />
            </mesh>
            <mesh ref={(m) => void (halos.current[i] = m)} position-y={1.7} rotation-x={Math.PI / 2}>
              <torusGeometry args={[0.42, 0.035, 12, 48]} />
              <meshBasicMaterial color={pal.accent} toneMapped={false} />
            </mesh>
            <mesh ref={(m) => void (bubbles.current[i] = m)} position-y={0.8} scale={0.001}>
              <sphereGeometry args={[1.35, 32, 24]} />
              <meshBasicMaterial color={pal.bad} transparent opacity={0.13} depthWrite={false} />
            </mesh>
          </group>
        )
      })}
      <instancedMesh ref={msgs} args={[undefined, undefined, 400]} frustumCulled={false}>
        <sphereGeometry args={[1, 12, 8]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  )
}

function Wall({ s, pal }: { s: RefObject<SimState>; pal: Palette }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const col = useMemo(
    () => ({
      empty: new THREE.Color(pal.bg).lerp(new THREE.Color(pal.ink), pal.dark ? 0.14 : 0.1),
      pass: new THREE.Color(pal.dark ? '#33406e' : pal.dim),
      fail: new THREE.Color(pal.bad),
      live: new THREE.Color(pal.dark ? pal.accent : pal.ink),
      good: new THREE.Color(pal.good),
    }),
    [pal],
  )
  const tmp = useMemo(() => new THREE.Object3D(), [])
  const c = useMemo(() => new THREE.Color(), [])
  useFrame((state, dt) => {
    const S = s.current
    const im = ref.current
    if (!im) return
    S.reveal(dt)
    const shown = Math.floor(S.shown)
    // once a full check is done, turn back to the page holding the universe that used to fail
    const page =
      S.healed >= 0 && S.total > 0 && shown >= S.total
        ? Math.floor(S.healed / TILES)
        : Math.max(0, Math.floor((shown - 1) / TILES))
    const t = state.clock.elapsedTime
    for (let j = 0; j < TILES; j++) {
      const u = page * TILES + j
      const st = u < shown ? S.results[u] : 0
      const [x, y, z] = tilePos(j)
      const head = u === shown - 1
      const isFail = st === 2
      const healed = st !== 0 && u === S.healed
      const pop = isFail || healed
      tmp.position.set(x, y, z + (pop ? 0.25 + Math.sin(t * 4) * 0.05 : head ? 0.15 : 0))
      tmp.scale.setScalar(pop ? 1.3 : 1)
      tmp.updateMatrix()
      im.setMatrixAt(j, tmp.matrix)
      c.copy(st === 0 ? col.empty : isFail ? col.fail : col.pass)
      if (head && !isFail && S.shown < S.total) c.copy(col.live)
      if (healed) c.copy(col.good).multiplyScalar(1.1 + Math.sin(t * 4) * 0.15)
      if (isFail) c.multiplyScalar(1.4 + Math.sin(t * 4) * 0.3)
      im.setColorAt(j, c)
    }
    im.instanceMatrix.needsUpdate = true
    if (im.instanceColor) im.instanceColor.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, TILES]} frustumCulled={false}>
      <boxGeometry args={[0.44, 0.44, 0.08]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}

function Rig({ s }: { s: RefObject<SimState> }) {
  const look = useMemo(() => new THREE.Vector3(0, 0.8, 0), [])
  const want = useMemo(() => new THREE.Vector3(), [])
  const wantLook = useMemo(() => new THREE.Vector3(), [])
  const tmpA = useMemo(() => new THREE.Vector3(), [])
  const tmpB = useMemo(() => new THREE.Vector3(), [])
  const lastLift = useRef(-1)
  const lastW = useRef(-1)
  useFrame((state, dt) => {
    const S = s.current
    const cam = state.camera
    const narrow = state.size.width < 700 || state.size.width < state.size.height
    const pointer = state.pointer
    if (S.view === 'wall') {
      S.approach(dt)
      want.set(pointer.x * 0.8, 3.2 + pointer.y * 0.5, narrow ? 30 : 7)
      wantLook.set(0, 3.2, -30)
      if (S.failIdx >= 0 && S.dive > 0.001) {
        const [x, y, z] = tilePos(S.failIdx % TILES)
        want.lerp(tmpA.set(x * 0.8, y - 0.4, z + 16), S.dive)
        wantLook.lerp(tmpB.set(x, y, z), S.dive)
      }
    } else {
      const r = narrow ? 19 : 15.5
      const a = 0.35 * Math.sin(state.clock.elapsedTime * 0.08) + pointer.x * 0.18
      want.set(Math.sin(a) * r, (narrow ? 12 : 9.2) + pointer.y * 0.6, Math.cos(a) * r)
      wantLook.set(0, narrow ? 1.6 : 0.4, 0)
    }
    // keep the subject clear of the panels: lift the picture on wide screens
    const w = state.size.width
    const h = state.size.height
    const lift = S.view === 'wall' ? 0 : Math.round(h * (narrow ? -0.1 : 0.11))
    if (lastLift.current !== lift || lastW.current !== w) {
      lastLift.current = lift
      lastW.current = w
      const pc = cam as THREE.PerspectiveCamera
      if (lift) pc.setViewOffset(w, h, 0, lift, w, h)
      else pc.clearViewOffset()
    }
    const k = Math.min(1, dt * 2.2)
    cam.position.lerp(want, k)
    look.lerp(wantLook, k)
    cam.lookAt(look)
  })
  return null
}

export default function SimulacraScene({ s, pal }: { s: RefObject<SimState>; pal: Palette }) {
  const [gl] = useState(hasWebGL)
  const flat = (
    <div className="sim-flat" style={{ background: pal.bg, color: pal.dim }}>
      This browser has no WebGL, so the cluster is not drawn. The simulation still runs: every number on the panels is
      live.
    </div>
  )
  if (!gl) return flat
  return (
    <GLBoundary fallback={flat}>
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 9, 15], fov: 40, near: 0.1, far: 200 }}
        gl={{ antialias: true }}
        shadows="percentage"
      >
        <color attach="background" args={[pal.bg]} />
        <fog attach="fog" args={[pal.fog, 22, 60]} />
        <ambientLight intensity={pal.dark ? 0.5 : 1.1 * pal.light} />
        <directionalLight
          position={[6, 12, 5]}
          intensity={pal.dark ? 1.4 : 1.6}
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        <directionalLight
          position={[-8, 4, -6]}
          intensity={pal.dark ? 0.8 : 0.35}
          color={pal.dark ? pal.accent2 : '#ffffff'}
        />
        <Cluster s={s} pal={pal} />
        <Wall s={s} pal={pal} />
        <Rig s={s} />
      </Canvas>
    </GLBoundary>
  )
}
