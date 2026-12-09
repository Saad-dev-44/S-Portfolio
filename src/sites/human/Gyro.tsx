'use client'
/**
 * The human's one object: a glass gyroscope. Four rings, one per discipline, each
 * turning on its own axis around a single brass core. It lives behind the whole
 * page and scroll moves it: beside the headline, exploded behind the manifesto,
 * then each ring in turn faces you as its discipline is read.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { useEffect, useRef } from 'react'
import type { Group } from 'three'
import { pose } from './stage'

const RINGS = [
  { r: 1.62, t: 0.05, axis: 'x', speed: 0.21, tint: '#ffffff' },
  { r: 1.3, t: 0.055, axis: 'y', speed: -0.29, tint: '#f6ece0' },
  { r: 0.98, t: 0.06, axis: 'x', speed: 0.37, tint: '#ffffff' },
  { r: 0.68, t: 0.065, axis: 'y', speed: -0.46, tint: '#efe4d6' },
] as const

type Rig = {
  root: Group | null
  rings: (Group | null)[]
  /** eased copies of the pose */
  x: number
  y: number
  s: number
  spread: number
  face: number[]
  px: number
  py: number
}

const ease = (a: number, b: number, k: number) => a + (b - a) * k

/** Per-frame motion lives outside React: refs in, transforms out. */
function tick(rig: Rig, t: number, dt: number) {
  const k = Math.min(1, dt * 3.2)
  rig.x = ease(rig.x, pose.x, k)
  rig.y = ease(rig.y, pose.y, k)
  rig.s = ease(rig.s, pose.s, k)
  rig.spread = ease(rig.spread, pose.spread, k)
  rig.rings.forEach((g, i) => {
    if (!g) return
    const spec = RINGS[i]
    // a focused ring turns to face you and stops; the others keep their orbits
    rig.face[i] = ease(rig.face[i], pose.focus === i ? 1 : 0, Math.min(1, dt * 4))
    const f = rig.face[i]
    const a = t * spec.speed + i * 0.7
    const free = 1 - f
    g.rotation.x = (spec.axis === 'x' ? a : 0.25 * Math.sin(t * 0.3 + i)) * free
    g.rotation.y = (spec.axis === 'y' ? a : 0) * free
    g.rotation.z = Math.sin(t * 0.25 + i) * 0.12 * free
    const sp = rig.spread
    g.position.set(Math.sin(i * 1.9) * sp * 0.5, (i - 1.5) * sp * 0.62, (i - 1.5) * sp * -0.4 + f * 0.6)
    const dim = pose.focus >= 0 && pose.focus !== i ? 0.88 : 1
    const target = dim * (1 + f * 0.08)
    g.scale.setScalar(ease(g.scale.x, target, Math.min(1, dt * 5)))
  })
  if (rig.root) {
    rig.root.position.set(rig.x, rig.y, 0)
    rig.root.scale.setScalar(rig.s)
    const still = Math.max(...rig.face)
    rig.root.rotation.y = ease(rig.root.rotation.y, (rig.px * 0.35 + Math.sin(t * 0.1) * 0.2) * (1 - still * 0.7), k)
    rig.root.rotation.x = ease(rig.root.rotation.x, (-rig.py * 0.25 + 0.32) * (1 - still), k)
  }
}

function Rings() {
  const rig = useRef<Rig>({
    root: null,
    rings: [],
    x: pose.x,
    y: pose.y,
    s: pose.s,
    spread: 0,
    face: [0, 0, 0, 0],
    px: 0,
    py: 0,
  })
  useFrame((s, dt) => {
    rig.current.px = s.pointer.x
    rig.current.py = s.pointer.y
    tick(rig.current, s.clock.elapsedTime, Math.min(dt, 0.05))
  })
  return (
    <group
      ref={(g) => {
        rig.current.root = g
      }}
    >
      {RINGS.map((r, i) => (
        <group
          key={i}
          ref={(g) => {
            rig.current.rings[i] = g
          }}
        >
          <mesh>
            <torusGeometry args={[r.r, r.t, 48, 220]} />
            <meshPhysicalMaterial
              color={r.tint}
              transmission={1}
              thickness={0.6}
              roughness={0.06}
              ior={1.45}
              clearcoat={1}
              clearcoatRoughness={0.05}
              iridescence={0.35}
              iridescenceIOR={1.3}
              envMapIntensity={1.2}
            />
          </mesh>
          {/* the index mark: one brass bead per ring */}
          <mesh position={[r.r, 0, 0]}>
            <sphereGeometry args={[r.t * 1.25, 24, 24]} />
            <meshStandardMaterial color="#a8823d" metalness={1} roughness={0.28} />
          </mesh>
        </group>
      ))}
      <mesh>
        <sphereGeometry args={[0.2, 64, 64]} />
        <meshStandardMaterial color="#b08a42" metalness={1} roughness={0.18} />
      </mesh>
    </group>
  )
}

/** Render on demand: frames are only asked for while the object is on stage. */
function Driver() {
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    let raf = 0
    const loop = () => {
      if (pose.on && !document.hidden) invalidate()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [invalidate])
  return null
}

export default function Gyro({ low }: { low: boolean }) {
  return (
    <Canvas
      frameloop="demand"
      dpr={low ? [1, 1.1] : [1, 1.5]}
      camera={{ position: [0, 0.2, 5.4], fov: 36 }}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      eventSource={typeof document === 'undefined' ? undefined : document.body}
      eventPrefix="client"
    >
      <color attach="background" args={['#f4f1ea']} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 5, 4]} intensity={1.4} />
      <Rings />
      <Driver />
      <Environment resolution={low ? 128 : 256}>
        <Lightformer form="rect" intensity={3} position={[0, 4, 2]} scale={[8, 1.4, 1]} />
        <Lightformer
          form="rect"
          intensity={1.6}
          position={[-5, 1, 1]}
          rotation-y={Math.PI / 2}
          scale={[6, 2, 1]}
          color="#fff4e2"
        />
        <Lightformer
          form="rect"
          intensity={1.2}
          position={[5, -1, 1]}
          rotation-y={-Math.PI / 2}
          scale={[6, 2, 1]}
          color="#e9eef7"
        />
        <Lightformer form="ring" intensity={2} position={[0, 0, -6]} scale={4} color="#ffffff" />
      </Environment>
    </Canvas>
  )
}
