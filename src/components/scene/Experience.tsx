'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import { experience } from '@/lib/experience'
import { createPose, samplePose } from './choreography'
import {
  dustFragment,
  dustVertex,
  haloFragment,
  haloVertex,
  monolithFragment,
  monolithVertex,
} from './shaders'

const ACCENT = new THREE.Color('#d8c3a0')
const damp = THREE.MathUtils.damp

type Props = { quality: 'high' | 'mobile' }

/* ── The rig: one controller drives every object from the scroll pose ───── */

function Rig({ quality }: Props) {
  const root = useRef<THREE.Group>(null)
  const body = useRef<THREE.Mesh>(null)
  const rings = useRef<THREE.Group>(null)
  const material = useRef<THREE.ShaderMaterial>(null)
  const halo = useRef<THREE.ShaderMaterial>(null)
  const ringMats = useRef<THREE.LineBasicMaterial[]>([])

  const sim = useRef({
    target: createPose(),
    current: createPose(),
    motion: { intro: 0, spin: 0, px: 0, py: 0, vel: 0 },
  })
  const { size } = useThree()

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uK: { value: 6 },
      uTwist: { value: 0.3 },
      uAmp: { value: 0.05 },
      uFreq: { value: 0.72 },
      uProportion: { value: new THREE.Vector3(0.74, 1.32, 0.74) },
      uIntro: { value: 0 },
      uDim: { value: 1 },
      uPointer: { value: new THREE.Vector2() },
      uAccent: { value: ACCENT.clone() },
    }),
    [],
  )
  const haloUniforms = useMemo(
    () => ({ uColor: { value: ACCENT.clone() }, uOpacity: { value: 0 } }),
    [],
  )

  const detail = quality === 'high' ? 96 : 48

  useFrame((state, delta) => {
    const dt = Math.min(delta, 1 / 20)
    const t = state.clock.elapsedTime
    const aspect = size.width / Math.max(1, size.height)
    const { target, current, motion } = sim.current

    samplePose(target, size.height, aspect)
    for (const key of Object.keys(target) as (keyof typeof target)[]) {
      current[key] = damp(current[key], target[key], 2.6, dt)
    }

    motion.intro = damp(motion.intro, experience.revealed ? 1 : 0, 1.6, dt)
    motion.px = damp(motion.px, experience.pointer.x, 3, dt)
    motion.py = damp(motion.py, experience.pointer.y, 3, dt)
    motion.vel = damp(motion.vel, Math.min(Math.abs(experience.scroll.velocity), 60), 4, dt)
    motion.spin += dt * (0.09 + motion.vel * 0.004)

    const g = root.current
    if (g) {
      const introScale = 0.82 + 0.18 * motion.intro
      g.position.set(
        current.x + motion.px * 0.18,
        current.y + motion.py * 0.12 + (1 - motion.intro) * -0.35,
        current.z,
      )
      g.scale.setScalar(current.scale * introScale)
    }

    const m = body.current
    if (m) {
      m.rotation.set(current.tiltX - motion.py * 0.22, motion.spin + motion.px * 0.45, current.tiltZ)
    }

    const r = rings.current
    if (r) {
      r.rotation.set(current.ringTilt + motion.py * 0.1, motion.spin * -0.35, 0.18 + motion.px * 0.08)
    }

    const u = material.current?.uniforms
    if (u) {
      u.uTime!.value = t
      u.uK!.value = current.k
      u.uTwist!.value = current.twist
      u.uAmp!.value = current.amp + motion.vel * 0.0016
      u.uIntro!.value = motion.intro
      u.uDim!.value = current.dim
      ;(u.uPointer!.value as THREE.Vector2).set(motion.px, motion.py)
    }

    const h = halo.current?.uniforms
    if (h) h.uOpacity!.value = 0.075 * motion.intro * current.dim

    for (const mat of ringMats.current) {
      const base = (mat.userData.base as number | undefined) ?? 0.1
      mat.opacity = base * current.rings * motion.intro
    }
  })

  const ringGeometries = useMemo(() => buildInstrumentRings(), [])
  useEffect(
    () => () => {
      for (const geo of ringGeometries) geo.geometry.dispose()
    },
    [ringGeometries],
  )

  return (
    <group ref={root}>
      <mesh position={[0, 0, -1.6]} renderOrder={-1}>
        <planeGeometry args={[9, 9]} />
        <shaderMaterial
          ref={halo}
          uniforms={haloUniforms}
          vertexShader={haloVertex}
          fragmentShader={haloFragment}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      <mesh ref={body}>
        <icosahedronGeometry args={[1, detail]} />
        <shaderMaterial
          ref={material}
          uniforms={uniforms}
          vertexShader={monolithVertex}
          fragmentShader={monolithFragment}
          transparent
        />
      </mesh>

      <group ref={rings}>
        {ringGeometries.map((ring, i) => (
          <lineSegments key={i} geometry={ring.geometry}>
            <lineBasicMaterial
              ref={(mat) => {
                if (mat) {
                  mat.userData.base = ring.opacity
                  ringMats.current[i] = mat
                }
              }}
              color={ring.accent ? ACCENT : '#f4f4f6'}
              transparent
              opacity={0}
              depthWrite={false}
            />
          </lineSegments>
        ))}
      </group>
    </group>
  )
}

/** Precision-instrument rings: hairline circles with graduated tick marks. */
function buildInstrumentRings() {
  const ring = (radius: number, segments: number, ticks: number, tickLen: number) => {
    const pts: number[] = []
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2
      const a1 = ((i + 1) / segments) * Math.PI * 2
      pts.push(Math.cos(a0) * radius, Math.sin(a0) * radius, 0, Math.cos(a1) * radius, Math.sin(a1) * radius, 0)
    }
    for (let i = 0; i < ticks; i++) {
      const a = (i / ticks) * Math.PI * 2
      const len = i % 10 === 0 ? tickLen * 2.4 : i % 5 === 0 ? tickLen * 1.6 : tickLen
      pts.push(Math.cos(a) * radius, Math.sin(a) * radius, 0, Math.cos(a) * (radius + len), Math.sin(a) * (radius + len), 0)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    return geometry
  }
  const arc = (radius: number, from: number, to: number) => {
    const pts: number[] = []
    const n = 64
    for (let i = 0; i < n; i++) {
      const a0 = from + ((to - from) * i) / n
      const a1 = from + ((to - from) * (i + 1)) / n
      pts.push(Math.cos(a0) * radius, Math.sin(a0) * radius, 0, Math.cos(a1) * radius, Math.sin(a1) * radius, 0)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    return geometry
  }
  return [
    { geometry: ring(2.05, 192, 120, 0.035), opacity: 0.16, accent: false },
    { geometry: ring(2.55, 192, 0, 0), opacity: 0.07, accent: false },
    { geometry: arc(2.3, -0.4, 0.9), opacity: 0.55, accent: true },
  ]
}

/* ── Dust: a slow field of fine particles that gives the void depth ─────── */

function Dust({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null)
  const mat = useRef<THREE.ShaderMaterial>(null)
  const dpr = useThree((s) => s.viewport.dpr)

  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const seeds = new Float32Array(count)
    let s = 1337
    const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < count; i++) {
      const r = 3 + rand() * 9
      const th = rand() * Math.PI * 2
      const ph = Math.acos(2 * rand() - 1)
      positions[i * 3] = r * Math.sin(ph) * Math.cos(th)
      positions[i * 3 + 1] = (r * Math.cos(ph)) * 0.6
      positions[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th) - 3
      seeds[i] = rand()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
    return g
  }, [count])
  useEffect(() => () => geometry.dispose(), [geometry])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSize: { value: 2.2 },
      uPixelRatio: { value: 1 },
      uColor: { value: new THREE.Color('#e9e2d6') },
      uOpacity: { value: 0 },
    }),
    [],
  )

  useFrame((state, delta) => {
    const u = mat.current?.uniforms
    if (u) {
      u.uTime!.value = state.clock.elapsedTime
      u.uPixelRatio!.value = dpr
      u.uOpacity!.value = damp(u.uOpacity!.value as number, experience.revealed ? 0.55 : 0, 1.2, delta)
    }
    const p = ref.current
    if (p) {
      p.rotation.y += delta * 0.012
      p.position.y = experience.scroll.progress * 2.2
    }
  })

  return (
    <points ref={ref} geometry={geometry}>
      <shaderMaterial
        ref={mat}
        uniforms={uniforms}
        vertexShader={dustVertex}
        fragmentShader={dustFragment}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

/* ── Canvas ──────────────────────────────────────────────────────────────── */

export default function Experience({ quality }: Props) {
  const [dpr, setDpr] = useState<number>(quality === 'high' ? 1.75 : 1.25)
  const max = quality === 'high' ? 2 : 1.5

  return (
    <Canvas
      dpr={[1, dpr]}
      camera={{ position: [0, 0, 7], fov: 35, near: 0.1, far: 60 }}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        stencil: false,
      }}
      flat
      linear
      style={{ position: 'absolute', inset: 0 }}
    >
      <PerformanceMonitor
        onIncline={() => setDpr(max)}
        onDecline={() => setDpr(1)}
        flipflops={3}
        onFallback={() => setDpr(1)}
      />
      <Rig quality={quality} />
      <Dust count={quality === 'high' ? 900 : 380} />
    </Canvas>
  )
}
