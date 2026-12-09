'use client'
/**
 * The palace, behind the whole page. One fixed canvas; the document's scroll
 * is the walk. Everything that moves per frame lives in scene.ts.
 */
import { useEffect, useMemo, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, MeshReflectorMaterial, PerformanceMonitor } from '@react-three/drei'
import {
  attachScrim,
  buildPalace,
  disposePalace,
  fitRepeat,
  floorTex,
  layoutPalace,
  setDustPx,
  tickPalace,
  type Palace,
} from './scene'
import { HALF_W } from './palace'
import { measure, type Rail } from './rail'
import { detectTier, setMode, world, worldUi, type Tier } from './state'
import { unlock } from '../lib/achievements'

function Walk({ palace, demand }: { palace: Palace; demand: boolean }) {
  const invalidate = useThree((s) => s.invalidate)
  const dpr = useThree((s) => s.viewport.dpr)
  useFrame((state, dt) => tickPalace(palace, state, dt))
  useEffect(() => setDustPx(palace, dpr), [palace, dpr])
  // low tier: 30 frames a second is plenty for a slow walk, and the battery notices
  useEffect(() => {
    if (!demand) return
    const id = window.setInterval(() => invalidate(), 33)
    return () => window.clearInterval(id)
  }, [demand, invalidate])
  return <primitive object={palace.root} />
}

function Floor({ rail, reflect }: { rail: Rail | null; reflect: boolean }) {
  const tex = useMemo(() => floorTex(), [])
  const zEnd = rail ? rail.zRoom - 6 : -200
  const len = 44 - zEnd
  const mid = (44 + zEnd) / 2
  useEffect(() => fitRepeat(tex, (HALF_W * 2) / 3, len / 3), [tex, len])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, mid]}>
      <planeGeometry args={[HALF_W * 2, len]} />
      {reflect ? (
        <MeshReflectorMaterial
          map={tex}
          resolution={512}
          blur={[260, 90]}
          mixBlur={0.85}
          mixStrength={5}
          mixContrast={1.1}
          depthScale={0.6}
          minDepthThreshold={0.3}
          maxDepthThreshold={1.4}
          mirror={0.7}
          roughness={0.55}
          metalness={0.35}
          envMapIntensity={0.4}
        />
      ) : (
        <meshStandardMaterial map={tex} roughness={0.28} metalness={0.2} envMapIntensity={0.9} />
      )}
    </mesh>
  )
}

function Light() {
  return (
    <>
      <hemisphereLight args={['#ffd9b0', '#0a0a0b', 0.14]} />
      <directionalLight position={[-6, 14, 30]} intensity={0.35} color="#f3eadb" />
      <Environment resolution={128} frames={1}>
        <color attach="background" args={['#050506']} />
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#fff4e4"
          position={[-4, 6, 8]}
          scale={[10, 1.2, 1]}
          rotation-x={Math.PI / 3}
        />
        <Lightformer
          form="rect"
          intensity={1}
          color="#ffffff"
          position={[6, 0, 6]}
          scale={[1.2, 10, 1]}
          rotation-y={-Math.PI / 3}
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          color="#ffe2b0"
          position={[0, 12, 0]}
          scale={[16, 4, 1]}
          rotation-x={Math.PI / 2}
        />
        <Lightformer form="ring" intensity={1.4} color="#ff6a50" position={[0, -6, 4]} scale={3} />
      </Environment>
    </>
  )
}

function useBootGate() {
  useEffect(() => {
    const timers: number[] = []
    const go = (m: 'assembled' | 'exploded') => {
      if (world.auto && scrollY < innerHeight * 0.3) setMode(m, false)
    }
    const start = () => {
      if (world.started || document.documentElement.classList.contains('is-booting')) return
      world.started = true
      timers.push(window.setTimeout(() => go('exploded'), 4600))
      timers.push(window.setTimeout(() => go('assembled'), 10800))
    }
    const mo = new MutationObserver(start)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    timers.push(window.setTimeout(start, 250))
    return () => {
      mo.disconnect()
      timers.forEach((t) => window.clearTimeout(t))
    }
  }, [])
}

function usePointer() {
  useEffect(() => {
    if (matchMedia('(pointer: coarse)').matches) return
    const onMove = (e: PointerEvent) => {
      const p = world.pointer
      p.x = (e.clientX / innerWidth) * 2 - 1
      p.y = -((e.clientY / innerHeight) * 2 - 1)
      p.active = true
      if (scrollY < innerHeight * 0.5 && p.x > 0.2) unlock('lantern')
    }
    const onLeave = () => (world.pointer.active = false)
    addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [])
}

function useKeysE() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.metaKey || e.ctrlKey || e.altKey || scrollY > innerHeight * 0.6) return
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (e.key === 'e' || e.key === 'E') setMode(world.mode === 'exploded' ? 'assembled' : 'exploded')
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
}

/** Re-measure whenever the page re-lays itself out (lazy systems mount, fonts land, resize). */
function useRail(palace: Palace) {
  const [rail, setRail] = useState<Rail | null>(null)
  useEffect(() => {
    let t = 0
    let last = ''
    const run = () => {
      const r = measure()
      const sig = `${Math.round(r.docH)}:${r.vh}:${r.systems.length}`
      if (sig === last) return
      last = sig
      layoutPalace(palace, r)
      setRail(r)
      worldUi.set({ rail: r })
    }
    const later = () => {
      window.clearTimeout(t)
      t = window.setTimeout(run, 180)
    }
    run()
    const ro = new ResizeObserver(later)
    ro.observe(document.body)
    addEventListener('resize', later)
    return () => {
      window.clearTimeout(t)
      ro.disconnect()
      removeEventListener('resize', later)
    }
  }, [palace])
  return rail
}

export default function World() {
  const [tier] = useState<Tier>(detectTier)
  const [palace] = useState(() => buildPalace(tier))
  const [degraded, setDegraded] = useState(false)
  const rail = useRail(palace)
  useBootGate()
  usePointer()
  useKeysE()
  useEffect(() => {
    const st = palace.stats
    worldUi.set({ ready: true, pieces: st.pieces, cut: st.cut, facets: st.triangles })
    return () => disposePalace(palace)
  }, [palace])

  const high = tier === 'high'
  const dpr: [number, number] = high && !degraded ? [1, 1.75] : [1, 1.25]

  return (
    <div className="world" aria-hidden="true">
      <Canvas
        dpr={dpr}
        frameloop={high ? 'always' : 'demand'}
        gl={{ antialias: high, powerPreference: 'high-performance', alpha: false, stencil: false }}
        camera={{ fov: 50, near: 0.1, far: 95, position: [0, 4.4, 25] }}
      >
        <color attach="background" args={['#060607']} />
        <fogExp2 attach="fog" args={['#060607', 0.03]} />
        <PerformanceMonitor
          onDecline={() => {
            world.degraded = true
            setDegraded(true)
          }}
        />
        <Light />
        <Floor rail={rail} reflect={high && !degraded} />
        <Walk palace={palace} demand={!high} />
      </Canvas>
      <div className="world-scrim" ref={(el) => attachScrim(palace, el)} />
    </div>
  )
}
