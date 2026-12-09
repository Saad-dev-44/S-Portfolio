'use client'
/**
 * The human's hero object: a glass gyroscope. Four rings, one per discipline,
 * each turning on its own axis around a single brass core. Nothing is decoration:
 * the rings are independent and the core is the one thing they all answer to.
 */
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { useRef } from 'react'
import type { Group } from 'three'

const RINGS = [
  { r: 1.62, t: 0.05, axis: 'x', speed: 0.21, tint: '#ffffff' },
  { r: 1.3, t: 0.055, axis: 'y', speed: -0.29, tint: '#f6ece0' },
  { r: 0.98, t: 0.06, axis: 'x', speed: 0.37, tint: '#ffffff' },
  { r: 0.68, t: 0.065, axis: 'y', speed: -0.46, tint: '#efe4d6' },
] as const

type Rig = { root: Group | null; rings: (Group | null)[]; spread: number; px: number; py: number }

/** Per-frame motion lives outside React: refs in, transforms out. */
function tick(rig: Rig, t: number, dt: number, focus: number | null) {
  const sy = typeof window === 'undefined' ? 0 : Math.min(1, window.scrollY / (window.innerHeight * 0.9))
  rig.spread += (sy - rig.spread) * Math.min(1, dt * 4)
  rig.rings.forEach((g, i) => {
    if (!g) return
    const spec = RINGS[i]
    const a = t * spec.speed + i * 0.7
    if (spec.axis === 'x') g.rotation.x = a
    else g.rotation.y = a
    g.rotation.z = Math.sin(t * 0.25 + i) * 0.12
    g.position.y = (i - 1.5) * rig.spread * 0.55
    const s = focus === null || focus === i ? 1 : 0.94
    g.scale.setScalar(g.scale.x + (s - g.scale.x) * Math.min(1, dt * 6))
  })
  if (rig.root) {
    rig.root.rotation.y += (rig.px * 0.35 + t * 0.04 - rig.root.rotation.y) * Math.min(1, dt * 2)
    rig.root.rotation.x += (-rig.py * 0.25 + 0.32 - rig.root.rotation.x) * Math.min(1, dt * 2)
  }
}

function Rings({ focus }: { focus: number | null }) {
  const rig = useRef<Rig>({ root: null, rings: [], spread: 0, px: 0, py: 0 })
  useFrame((s, dt) => {
    rig.current.px = s.pointer.x
    rig.current.py = s.pointer.y
    tick(rig.current, s.clock.elapsedTime, dt, focus)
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

export default function Gyro({ focus, low }: { focus: number | null; low: boolean }) {
  return (
    <Canvas
      dpr={low ? [1, 1.25] : [1, 1.8]}
      camera={{ position: [0, 0.2, 5.4], fov: 36 }}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      onCreated={({ scene, gl }) => {
        gl.setClearColor('#f4f1ea')
        scene.background = null
      }}
    >
      <color attach="background" args={['#f4f1ea']} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 5, 4]} intensity={1.4} />
      <Rings focus={focus} />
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
