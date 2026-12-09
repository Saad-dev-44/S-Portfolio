'use client'
/** The alien's canvas: fixed behind the page, flown by scroll. Logic lives in scene.ts. */
import { useEffect, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import {
  attachAlienScrim,
  buildAlien,
  disposeAlien,
  measureAlien,
  setStarPx,
  tickAlien,
  alienState,
  type Alien,
} from './scene'
import { detectTier } from '../world/state'
import { alienUi } from './store'

function Flight({ a, demand }: { a: Alien; demand: boolean }) {
  const dpr = useThree((s) => s.viewport.dpr)
  const invalidate = useThree((s) => s.invalidate)
  useFrame((state, dt) => tickAlien(a, state, dt))
  useEffect(() => setStarPx(a, dpr), [a, dpr])
  useEffect(() => {
    if (!demand) return
    const id = window.setInterval(() => invalidate(), 33)
    return () => window.clearInterval(id)
  }, [demand, invalidate])
  return <primitive object={a.root} />
}

export default function AlienWorld() {
  const [high] = useState(() => detectTier() === 'high')
  const [a] = useState(() => buildAlien(high))

  useEffect(() => {
    alienUi.set({ pieces: a.stats.pieces, facets: a.stats.triangles })
    let t = 0
    const run = () => measureAlien(a)
    const later = () => {
      window.clearTimeout(t)
      t = window.setTimeout(run, 160)
    }
    run()
    const ro = new ResizeObserver(later)
    ro.observe(document.body)
    // the gate (if any) must lift before the transmission begins
    const start = () => {
      if (!document.documentElement.classList.contains('is-booting')) alienState.started = true
    }
    const mo = new MutationObserver(start)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    const st = window.setTimeout(start, 200)
    const coarse = matchMedia('(pointer: coarse)').matches
    const onMove = (e: PointerEvent) => {
      const p = alienState.pointer
      p.x = (e.clientX / innerWidth) * 2 - 1
      p.y = -((e.clientY / innerHeight) * 2 - 1)
      p.active = true
    }
    if (!coarse) addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.clearTimeout(t)
      window.clearTimeout(st)
      ro.disconnect()
      mo.disconnect()
      removeEventListener('pointermove', onMove)
      alienState.started = false
      disposeAlien(a)
    }
  }, [a])

  return (
    <div className="world world--alien" aria-hidden="true">
      <Canvas
        dpr={high ? [1, 1.75] : [1, 1.25]}
        frameloop={high ? 'always' : 'demand'}
        gl={{ antialias: high, powerPreference: 'high-performance', alpha: false, stencil: false }}
        camera={{ fov: 55, near: 0.1, far: 400, position: [0, 0, 40] }}
      >
        <color attach="background" args={['#02050a']} />
        <fogExp2 attach="fog" args={['#02050a', 0.012]} />
        <Flight a={a} demand={!high} />
      </Canvas>
      <div className="world-scrim world-scrim--alien" ref={(el) => attachAlienScrim(a, el)} />
    </div>
  )
}
