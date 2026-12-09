'use client'
/**
 * The world of Episode 01. Four landmarks on a sea of cloud, one per discipline,
 * joined into a single machine:
 *   the Tower        systems architecture, assembled block by block; Relay's rails leave its base
 *   the Observatory  applied AI, a ring with a lens that searches the clouds and finds
 *   the Exchange     markets, a canyon of bids and asks with the price drawn in the sky
 *   the Bridge       business and sales, the span that reaches you, built as you cross it
 * Every animation reads film.at[scene], so the world keeps its state behind you.
 */
import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { ease, film, span } from '../film'
import { glow, ink, rng, toon, world } from './look'

export const P = {
  home: new THREE.Vector3(0, 4, 72),
  hub: new THREE.Vector3(0, 6, -26),
  tower: new THREE.Vector3(-78, 4, -72),
  obs: new THREE.Vector3(58, 6, -124),
  ring: new THREE.Vector3(58, 36, -124),
  exch: new THREE.Vector3(100, 0, 14),
}

const ROCK = { lit: '#e9c6aa', shade: '#b48fa8', deep: '#6d5a8f', rim: '#ffd9a8' }
const GRASS = { lit: '#cfe39a', shade: '#93b49a', deep: '#5e7a86', rim: '#fff0b0' }
const IVORY = { lit: '#fdf4e8', shade: '#c7b6d8', deep: '#7d70a8', rim: '#ffe2b0' }

/* ── a floating island: a rock cone hanging under a cap of grass ─────────── */
function rockGeo(r: number, seed: number) {
  const g = new THREE.ConeGeometry(r, r * 1.5, 9, 4, false)
  g.rotateX(Math.PI)
  g.translate(0, -r * 0.75, 0)
  const pos = g.attributes.position
  const rand = rng(seed)
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const k = 1 + (rand() - 0.5) * 0.28 * (1 - Math.abs(v.y) / (r * 1.6))
    pos.setXYZ(i, v.x * k, v.y + (rand() - 0.5) * r * 0.08, v.z * k)
  }
  g.computeVertexNormals()
  return g
}

export function Island({ at, r, seed = 1 }: { at: THREE.Vector3; r: number; seed?: number }) {
  const { rock, cap, rockM, capM, inkM } = useMemo(
    () => ({
      rock: rockGeo(r, seed),
      cap: new THREE.CylinderGeometry(r * 1.04, r * 0.98, r * 0.16, 18),
      rockM: toon(ROCK),
      capM: toon(GRASS),
      inkM: ink(0.25),
    }),
    [r, seed],
  )
  return (
    <group position={at}>
      <mesh geometry={rock} material={rockM} />
      <mesh geometry={rock} material={inkM} />
      <mesh geometry={cap} material={capM} position-y={r * 0.04} />
      <mesh geometry={cap} material={inkM} position-y={r * 0.04} />
    </group>
  )
}

/* ── the Tower: blocks fly in and lock, level by level ───────────────────── */
const LEVELS = 22
export function Tower() {
  const solid = useRef<THREE.InstancedMesh>(null)
  const line = useRef<THREE.InstancedMesh>(null)
  const crown = useRef<THREE.Mesh>(null)
  const data = useMemo(() => {
    const r = rng(41)
    const blocks: { to: THREE.Vector3; from: THREE.Vector3; s: THREE.Vector3; ry: number }[] = []
    for (let k = 0; k < LEVELS; k++) {
      const taper = 1 - k / (LEVELS * 1.35)
      for (let j = 0; j < 2; j++) {
        const a = k * 0.42 + j * Math.PI
        const off = 3.2 * taper
        const w = (7 + r() * 3) * taper
        const to = new THREE.Vector3(
          P.tower.x + Math.cos(a) * off,
          P.tower.y + 2.6 + k * 2.5,
          P.tower.z + Math.sin(a) * off,
        )
        const dir = new THREE.Vector3(r() - 0.5, 0.2 + r() * 0.6, r() - 0.5).normalize()
        blocks.push({
          to,
          from: to.clone().addScaledVector(dir, 45 + r() * 35),
          s: new THREE.Vector3(w, 2.3, w * (0.55 + r() * 0.3)),
          ry: -a,
        })
      }
    }
    return blocks
  }, [])
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  const mats = useMemo(
    () => ({
      solid: toon({ ...IVORY, windows: 1, glow: '#ffc874' }),
      ink: ink(0.035, true),
      crown: glow('#ffd27a', 3),
    }),
    [],
  )
  const o = useMemo(() => new THREE.Object3D(), [])

  useFrame(() => {
    const s = solid.current
    const l = line.current
    if (!s || !l) return
    // before its chapter the tower stands a third built: a promise in the background
    const A = Math.max(0.34, ease.out(span(film.at.tower, 0.05, 0.8)))
    const n = data.length
    data.forEach((b, i) => {
      const t = ease.out(span(A * 1.25 - (i / n) * 1.0, 0, 0.25))
      o.position.lerpVectors(b.from, b.to, t)
      o.rotation.set((1 - t) * 1.4, b.ry + (1 - t) * 2.2, (1 - t) * 0.8)
      o.scale.copy(b.s).multiplyScalar(t < 0.01 ? 0.0001 : 0.4 + 0.6 * t)
      o.updateMatrix()
      s.setMatrixAt(i, o.matrix)
      l.setMatrixAt(i, o.matrix)
    })
    s.instanceMatrix.needsUpdate = true
    l.instanceMatrix.needsUpdate = true
    if (crown.current) {
      const c = span(A, 0.92, 1)
      crown.current.scale.set(c, c, c)
      crown.current.rotation.y += 0.01
    }
  })

  return (
    <group>
      <Island at={P.tower} r={22} seed={4} />
      <instancedMesh ref={solid} args={[geo, mats.solid, data.length]} frustumCulled={false} />
      <instancedMesh ref={line} args={[geo, mats.ink, data.length]} frustumCulled={false} />
      <mesh ref={crown} position={[P.tower.x, P.tower.y + 2.6 + LEVELS * 2.5 + 4, P.tower.z]} material={mats.crown}>
        <octahedronGeometry args={[2.4, 0]} />
      </mesh>
    </group>
  )
}

/* ── Relay: eight partitions as rails of light, events running along them ─ */
const HUES = ['#7cf0d0', '#8fb4ff', '#ffcf7a', '#ff9bb3']
export function Rails() {
  const pulses = useRef<THREE.InstancedMesh>(null)
  const { curves, tubes, links } = useMemo(() => {
    const curves: THREE.CatmullRomCurve3[] = []
    const from = P.tower.clone().add(new THREE.Vector3(12, 1, 10))
    const to = P.hub.clone().add(new THREE.Vector3(-8, 0, -2))
    for (let i = 0; i < 8; i++) {
      const o = (i - 3.5) * 1.6
      const side = new THREE.Vector3(-0.55, 0, 0.83).multiplyScalar(o)
      const a = from.clone().add(side)
      const b = to.clone().add(side.clone().multiplyScalar(0.6))
      const mid = a
        .clone()
        .lerp(b, 0.5)
        .add(new THREE.Vector3(0, -6 + o * 0.15, 0))
      curves.push(
        new THREE.CatmullRomCurve3([
          a,
          a
            .clone()
            .lerp(mid, 0.5)
            .setY(a.y - 2),
          mid,
          b,
        ]),
      )
    }
    // single links from the hub to the observatory and the exchange
    const links = [
      new THREE.CatmullRomCurve3([
        P.hub.clone().add(new THREE.Vector3(6, 2, -6)),
        new THREE.Vector3(30, 2, -70),
        P.obs.clone().add(new THREE.Vector3(-14, 2, 12)),
      ]),
      new THREE.CatmullRomCurve3([
        P.hub.clone().add(new THREE.Vector3(8, 2, 2)),
        new THREE.Vector3(40, 0, 6),
        P.exch.clone().add(new THREE.Vector3(-40, 4, -2)),
      ]),
    ]
    const tubes = [...curves, ...links].map((c) => new THREE.TubeGeometry(c, 64, 0.14, 5, false))
    return { curves, tubes, links }
  }, [])
  const railM = useMemo(() => glow('#ffd9a8', 1.1, 0.55), [])
  const pulseM = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), [])
  const geo = useMemo(() => new THREE.CapsuleGeometry(0.32, 1.6, 2, 6).rotateZ(Math.PI / 2), [])
  const PER = 5
  const total = (curves.length + links.length) * PER
  const o = useMemo(() => new THREE.Object3D(), [])
  const col = useMemo(() => new THREE.Color(), [])

  useFrame(() => {
    const m = pulses.current
    if (!m) return
    const t = world.uTime.value
    // the chaos script, played in the Tower's chapter: one consumer dies, its partitions stall red, then rebalance
    const u = film.at.tower
    const dead = u > 0.5 && u < 0.72
    const all = [...curves, ...links]
    let k = 0
    all.forEach((c, ci) => {
      const isPart = ci < 8
      const stalled = isPart && dead && (ci === 2 || ci === 3)
      for (let j = 0; j < PER; j++) {
        const speed = isPart ? 0.09 + (ci % 3) * 0.012 : 0.06
        let f = (t * speed + j / PER + ci * 0.137) % 1
        if (stalled) f = Math.min(f, 0.25 + j * 0.02)
        const p = c.getPointAt(f)
        const tan = c.getTangentAt(f)
        o.position.copy(p)
        o.lookAt(p.clone().add(tan))
        o.rotateY(Math.PI / 2)
        o.scale.setScalar(isPart ? 1 : 1.3)
        o.updateMatrix()
        m.setMatrixAt(k, o.matrix)
        const hue = isPart ? HUES[Math.floor(ci / 2) % 4] : '#ffd27a'
        col.set(stalled ? '#ff5a48' : hue).multiplyScalar(stalled ? 2.6 : 2.2)
        m.setColorAt(k, col)
        k++
      }
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })

  return (
    <group>
      {tubes.map((g, i) => (
        <mesh key={i} geometry={g} material={railM} />
      ))}
      <instancedMesh ref={pulses} args={[geo, pulseM, total]} frustumCulled={false} />
    </group>
  )
}

/* ── the Observatory: a ring, a lens, a beam that searches and finds ───────── */
export function Observatory() {
  const outer = useRef<THREE.Group>(null)
  const inner = useRef<THREE.Mesh>(null)
  const beam = useRef<THREE.Group>(null)
  const found = useRef<THREE.Mesh>(null)
  const lens = useRef<THREE.Mesh>(null)
  const mats = useMemo(
    () => ({
      ring: toon({ ...IVORY, glow: '#9fd8ff' }),
      ink: ink(0.28),
      inner: glow('#9fe3ff', 2.4),
      lens: glow('#dff6ff', 2.1),
      beam: glow('#bfe9ff', 1.2, 0.16),
      found: glow('#cdeeff', 2.2, 0.5),
      seg: toon({ lit: '#f6dfae', shade: '#b9a0bd', deep: '#73659a', rim: '#fff0c8' }),
    }),
    [],
  )
  const segs = useMemo(() => Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2), [])
  const beamGeo = useMemo(() => new THREE.ConeGeometry(9, 170, 24, 1, true).translate(0, -85, 0), [])

  useFrame(() => {
    const t = world.uTime.value
    const u = film.at.observatory
    if (outer.current) outer.current.rotation.z = t * 0.12 + u * 2.5
    if (inner.current) inner.current.rotation.z = -t * 0.3
    // search: the beam sweeps the clouds, then locks on what it was asked for
    const lock = ease.inOut(span(u, 0.45, 0.7))
    if (beam.current) {
      const sweep = Math.sin(t * 0.55) * 0.75
      beam.current.rotation.set(0.95 - lock * 0.25, 0, sweep * (1 - lock) + -0.35 * lock)
    }
    if (found.current) {
      const f = span(u, 0.62, 0.8)
      found.current.scale.set(1, Math.max(0.001, f), 1)
      ;(found.current.material as THREE.MeshBasicMaterial).opacity = 0.55 * f
    }
    if (lens.current) lens.current.scale.setScalar(1 + Math.sin(t * 2.4) * 0.06 + lock * 0.25)
  })

  return (
    <group>
      <Island at={P.obs} r={20} seed={9} />
      {/* the pedestal */}
      <mesh position={[P.obs.x, P.obs.y + 8, P.obs.z]} material={mats.ring}>
        <cylinderGeometry args={[2.2, 4, 16, 8]} />
      </mesh>
      <mesh position={[P.obs.x, P.obs.y + 8, P.obs.z]} material={mats.ink}>
        <cylinderGeometry args={[2.2, 4, 16, 8]} />
      </mesh>
      <group position={P.ring}>
        <mesh material={mats.ring}>
          <torusGeometry args={[19, 1.4, 12, 72]} />
        </mesh>
        <mesh material={mats.ink}>
          <torusGeometry args={[19, 1.4, 12, 72]} />
        </mesh>
        <mesh ref={inner} material={mats.inner}>
          <torusGeometry args={[15.5, 0.22, 6, 96]} />
        </mesh>
        <group ref={outer}>
          {segs.map((a, i) => (
            <group key={i} rotation-z={a}>
              <mesh position={[23.5, 0, 0]} material={mats.seg}>
                <boxGeometry args={[2.4, 4.6, 2.4]} />
              </mesh>
              <mesh position={[23.5, 0, 0]} material={mats.ink}>
                <boxGeometry args={[2.6, 4.8, 2.6]} />
              </mesh>
            </group>
          ))}
        </group>
        <mesh ref={lens} material={mats.lens}>
          <sphereGeometry args={[2.8, 24, 16]} />
        </mesh>
        <group ref={beam}>
          <mesh geometry={beamGeo} material={mats.beam} />
        </group>
      </group>
      {/* what it found: a column of light out of the clouds */}
      <mesh ref={found} position={[P.obs.x - 40, 40, P.obs.z + 70]} material={mats.found}>
        <cylinderGeometry args={[2.5, 4, 80, 16, 1, true]} />
      </mesh>
    </group>
  )
}

/* ── the Exchange: bids on one side, asks on the other, the price in the sky ─ */
const COLS = 26
export function Exchange() {
  const solid = useRef<THREE.InstancedMesh>(null)
  const line = useRef<THREE.InstancedMesh>(null)
  const caps = useRef<THREE.InstancedMesh>(null)
  const ribbon = useRef<THREE.Mesh>(null)
  const head = useRef<THREE.Mesh>(null)
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  const mats = useMemo(
    () => ({
      solid: toon({ lit: '#f1e8f6', shade: '#ab9fcc', deep: '#5d5690', rim: '#ffe2b8', windows: 1, glow: '#9fd8ff' }),
      ink: ink(0.03, true),
      caps: new THREE.MeshBasicMaterial({ toneMapped: false }),
      ribbon: glow('#ffc15c', 1.25),
      head: glow('#fff1c9', 4),
    }),
    [],
  )
  const seeds = useMemo(() => {
    const r = rng(77)
    return Array.from({ length: COLS * 2 }, () => r())
  }, [])
  // the price: a seeded walk drawn as a tube, revealed as the camera flies along it
  const { path, tube } = useMemo(() => {
    const r = rng(5)
    const pts: THREE.Vector3[] = []
    let y = 24
    for (let i = 0; i <= 120; i++) {
      y += (r() - 0.5) * 1.5 + (24 - y) * 0.05
      pts.push(new THREE.Vector3(P.exch.x - 44 + i * 0.85, y, P.exch.z + Math.sin(i * 0.12) * 2.5))
    }
    const path = new THREE.CatmullRomCurve3(pts)
    return { path, tube: new THREE.TubeGeometry(path, 240, 0.28, 6, false) }
  }, [])
  const o = useMemo(() => new THREE.Object3D(), [])
  const col = useMemo(() => new THREE.Color(), [])

  useFrame(() => {
    const s = solid.current
    const l = line.current
    const c = caps.current
    if (!s || !l || !c) return
    const t = world.uTime.value
    const u = film.at.exchange
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < COLS; i++) {
        const k = side * COLS + i
        const sd = seeds[k]
        // depth of book: thick near the touch, trading flickers the levels
        const base = 10 + sd * 22 + Math.sin(t * (0.6 + sd) + sd * 9) * 3
        const h = base * (0.35 + 0.65 * ease.out(span(u * 1.6 - i / COLS, 0, 0.4)))
        const x = P.exch.x - 40 + i * 3.4
        const z = P.exch.z + (side ? 11 : -11)
        o.position.set(x, -2 + h / 2, z)
        o.rotation.set(0, 0, 0)
        o.scale.set(2.5, h, 3.4 + sd * 2)
        o.updateMatrix()
        s.setMatrixAt(k, o.matrix)
        l.setMatrixAt(k, o.matrix)
        o.position.set(x, -2 + h + 0.35, z)
        o.scale.set(2.7, 0.5, 3.6 + sd * 2)
        o.updateMatrix()
        c.setMatrixAt(k, o.matrix)
        col.set(side ? '#5ef0c4' : '#ff7a6b').multiplyScalar(1.6 + Math.max(0, Math.sin(t * 3 + sd * 40)) * 1.2)
        c.setColorAt(k, col)
      }
    }
    s.instanceMatrix.needsUpdate = true
    l.instanceMatrix.needsUpdate = true
    c.instanceMatrix.needsUpdate = true
    if (c.instanceColor) c.instanceColor.needsUpdate = true
    // the price is drawn as far as the story has got
    const reveal = Math.max(0.18, span(u, 0.05, 0.9))
    if (ribbon.current) ribbon.current.geometry.setDrawRange(0, Math.floor(240 * reveal) * 6 * 6)
    if (head.current) head.current.position.copy(path.getPointAt(Math.min(0.999, reveal)))
  })

  return (
    <group>
      <instancedMesh ref={solid} args={[geo, mats.solid, COLS * 2]} frustumCulled={false} />
      <instancedMesh ref={line} args={[geo, mats.ink, COLS * 2]} frustumCulled={false} />
      <instancedMesh ref={caps} args={[geo, mats.caps, COLS * 2]} frustumCulled={false} />
      <mesh ref={ribbon} geometry={tube} material={mats.ribbon} frustumCulled={false} />
      <mesh ref={head} material={mats.head}>
        <sphereGeometry args={[0.9, 16, 12]} />
      </mesh>
    </group>
  )
}

/* ── the Bridge: from your island to the hub, built under your feet ─────── */
const PLANKS = 34
export function Bridge() {
  const solid = useRef<THREE.InstancedMesh>(null)
  const line = useRef<THREE.InstancedMesh>(null)
  const lamps = useRef<THREE.InstancedMesh>(null)
  const arches = useRef<THREE.Group>(null)
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  const lampGeo = useMemo(() => new THREE.SphereGeometry(0.55, 12, 8), [])
  const mats = useMemo(
    () => ({
      solid: toon({ lit: '#f8e7cf', shade: '#c4a6b8', deep: '#7c6898', rim: '#ffe0aa' }),
      ink: ink(0.04, true),
      lamp: glow('#ffc874', 3.2),
      arch: toon({ ...IVORY, glow: '#ffb85c' }),
      archInk: ink(0.22),
    }),
    [],
  )
  const plankAt = (i: number) => {
    const f = i / (PLANKS - 1)
    return new THREE.Vector3(
      0,
      THREE.MathUtils.lerp(P.home.y, P.hub.y, f) + Math.sin(f * Math.PI) * 7 + 1,
      THREE.MathUtils.lerp(P.home.z - 14, P.hub.z + 14, f),
    )
  }
  const o = useMemo(() => new THREE.Object3D(), [])

  useFrame(() => {
    const s = solid.current
    const l = line.current
    const lp = lamps.current
    if (!s || !l || !lp) return
    // a third of the span exists before the chapter; the rest is built while you cross it
    const A = Math.max(0.3, span(film.at.bridge, 0.0, 0.75))
    let li = 0
    for (let i = 0; i < PLANKS; i++) {
      const t = ease.out(span(A * 1.2 - i / PLANKS, 0, 0.2))
      const p = plankAt(i)
      o.position.set(p.x, p.y - (1 - t) * 30, p.z)
      o.rotation.set((1 - t) * 1.2, 0, (1 - t) * (i % 2 ? 0.6 : -0.6))
      o.scale.set(t < 0.01 ? 0.0001 : 7, 0.7, 2.55)
      o.updateMatrix()
      s.setMatrixAt(i, o.matrix)
      l.setMatrixAt(i, o.matrix)
      if (i % 3 === 0) {
        for (const side of [-1, 1]) {
          o.position.set(side * 3.9, p.y + 1.6 - (1 - t) * 30, p.z)
          o.rotation.set(0, 0, 0)
          o.scale.setScalar(t < 0.01 ? 0.0001 : 1)
          o.updateMatrix()
          lp.setMatrixAt(li++, o.matrix)
        }
      }
    }
    s.instanceMatrix.needsUpdate = true
    l.instanceMatrix.needsUpdate = true
    lp.instanceMatrix.needsUpdate = true
    // three arches: the three priced options, each one raised when the deal reaches it
    arches.current?.children.forEach((g, i) => {
      const a = ease.out(span(film.at.bridge, 0.25 + i * 0.18, 0.4 + i * 0.18))
      g.scale.setScalar(Math.max(0.0001, a))
    })
  })

  const lampCount = Math.ceil(PLANKS / 3) * 2
  return (
    <group>
      <Island at={P.home} r={16} seed={2} />
      <Island at={P.hub} r={18} seed={6} />
      <instancedMesh ref={solid} args={[geo, mats.solid, PLANKS]} frustumCulled={false} />
      <instancedMesh ref={line} args={[geo, mats.ink, PLANKS]} frustumCulled={false} />
      <instancedMesh ref={lamps} args={[lampGeo, mats.lamp, lampCount]} frustumCulled={false} />
      <group ref={arches}>
        {[0.32, 0.55, 0.78].map((f, i) => {
          const p = plankAt(Math.round(f * (PLANKS - 1)))
          return (
            <group key={i} position={[0, p.y, p.z]}>
              <mesh material={mats.arch}>
                <torusGeometry args={[6 + i * 0.4, 0.32 + i * 0.06, 8, 40, Math.PI]} />
              </mesh>
              <mesh material={mats.archInk}>
                <torusGeometry args={[6 + i * 0.4, 0.32 + i * 0.06, 8, 40, Math.PI]} />
              </mesh>
            </group>
          )
        })}
      </group>
      {/* the hub's spire: where every rail and the bridge arrive */}
      <mesh position={[P.hub.x, P.hub.y + 14, P.hub.z]} material={mats.arch}>
        <cylinderGeometry args={[0.6, 2.6, 28, 6]} />
      </mesh>
      <mesh position={[P.hub.x, P.hub.y + 14, P.hub.z]} material={mats.archInk}>
        <cylinderGeometry args={[0.6, 2.6, 28, 6]} />
      </mesh>
      <mesh position={[P.hub.x, P.hub.y + 31, P.hub.z]} material={mats.lamp}>
        <octahedronGeometry args={[1.6, 0]} />
      </mesh>
    </group>
  )
}

/* ── the finale: every landmark sends up a beam, and arcs join them into one ─ */
export function Constellation() {
  const group = useRef<THREE.Group>(null)
  const { beams, arcs } = useMemo(() => {
    const tops = [P.tower.clone().setY(70), P.ring.clone().setY(60), P.exch.clone().setY(40), P.hub.clone().setY(44)]
    const beams = [P.tower, P.obs, P.exch, P.hub]
    const arcs = tops.flatMap((a, i) =>
      tops.slice(i + 1).map((b) => {
        const mid = a.clone().lerp(b, 0.5)
        mid.y += 30
        return new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 48, 0.25, 5, false)
      }),
    )
    return { beams, arcs }
  }, [])
  const mats = useMemo(() => ({ beam: glow('#cfe6ff', 1.6, 0), arc: glow('#ffe0a0', 2.4, 0) }), [])
  useFrame(() => {
    const g = group.current
    if (!g) return
    const f = span(film.at.finale, 0.3, 0.75)
    const a = span(film.at.finale, 0.5, 0.9)
    g.visible = f > 0.001
    // the materials are shared, so setting them through the first of each kind sets them all
    const [beam, arc] = [g.children[0], g.children[beams.length]] as THREE.Mesh[]
    ;(beam.material as THREE.MeshBasicMaterial).opacity = 0.35 * f
    ;(arc.material as THREE.MeshBasicMaterial).opacity = a
  })
  return (
    <group ref={group}>
      {beams.map((b, i) => (
        <mesh key={i} position={[b.x, 120, b.z]} material={mats.beam}>
          <cylinderGeometry args={[1.8, 3.2, 240, 12, 1, true]} />
        </mesh>
      ))}
      {arcs.map((g, i) => (
        <mesh key={i} geometry={g} material={mats.arc} />
      ))}
    </group>
  )
}

/* ── light motes: dust in the sunset, fireflies at night ─────────────────── */
export function Motes({ count }: { count: number }) {
  const { geo, mat } = useMemo(() => {
    const r = rng(19)
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (r() - 0.5) * 420
      pos[i * 3 + 1] = r() * 90
      pos[i * 3 + 2] = (r() - 0.5) * 420 - 20
      seed[i] = r()
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: world.uTime, uNight: world.uNight },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        varying float vA;
        void main() {
          vec3 p = position;
          p.y = mod(p.y + uTime * (0.6 + aSeed * 1.2), 90.0);
          p.x += sin(uTime * 0.3 + aSeed * 40.0) * 3.0;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (2.0 + aSeed * 3.0) * 260.0 / -mv.z;
          vA = 0.4 + 0.6 * sin(uTime * (1.0 + aSeed * 2.0) + aSeed * 30.0) * 0.5 + 0.3;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uNight;
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          vec3 c = mix(vec3(1.4, 1.05, 0.7), vec3(0.8, 1.3, 1.1), uNight);
          gl_FragColor = vec4(c * a * vA, a * vA);
        }
      `,
    })
    return { geo, mat }
  }, [count])
  return <points geometry={geo} material={mat} frustumCulled={false} />
}

/* ── birds: a flock that crosses the title shot ─────────────────────────── */
export function Birds() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    // a chevron: two wings
    const v = new Float32Array([0, 0, 0.6, -1.4, 0.25, -0.2, 0, 0, -0.4, 0, 0, 0.6, 1.4, 0.25, -0.2, 0, 0, -0.4])
    g.setAttribute('position', new THREE.BufferAttribute(v, 3))
    return g
  }, [])
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#2a2450', side: THREE.DoubleSide }), [])
  const N = 14
  const r = useMemo(() => rng(8), [])
  const offs = useMemo(() => Array.from({ length: N }, () => [r() * 14 - 7, r() * 6, r() * 14 - 7, r()]), [r])
  const o = useMemo(() => new THREE.Object3D(), [])
  useLayoutEffect(() => {
    if (ref.current) ref.current.count = N
  }, [])
  useFrame(() => {
    const m = ref.current
    if (!m) return
    const t = world.uTime.value
    const lead = new THREE.Vector3(-90 + ((t * 9) % 260), 34 + Math.sin(t * 0.4) * 3, 10)
    offs.forEach(([x, y, z, s], i) => {
      o.position.set(lead.x + x - i * 1.6, lead.y + y, lead.z + z)
      o.rotation.set(0, Math.PI / 2, Math.sin(t * 9 + s * 20) * 0.35)
      o.scale.set(1, 1 + Math.sin(t * 9 + s * 20) * 0.6, 1)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[geo, mat, N]} frustumCulled={false} />
}
