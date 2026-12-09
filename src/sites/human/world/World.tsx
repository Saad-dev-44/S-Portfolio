'use client'
/** The canvas behind the episode: the world, the director, and the bloom that makes the light glow. */
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import { useMemo } from 'react'
import { film } from '../film'
import Clouds, { cloudSpots } from './Clouds'
import Director from './Director'
import { Birds, Bridge, Constellation, Exchange, Motes, Observatory, Rails, Tower } from './Landmarks'
import Sea from './Sea'
import Sky from './Sky'

/** keeps rendering while the episode plays; pauses under a sheet or a hidden tab */
function Clock() {
  const invalidate = useThree((s) => s.invalidate)
  useFrame(() => {
    if (!film.paused && !document.hidden) invalidate()
  })
  return null
}

export default function World({ low }: { low: boolean }) {
  const spots = useMemo(() => cloudSpots(low), [low])
  return (
    <Canvas
      flat
      frameloop="demand"
      dpr={low ? [1, 1.25] : [1, 1.6]}
      camera={{ fov: 50, near: 0.5, far: 4000, position: [0, 12, 220] }}
      gl={{ antialias: !!low, powerPreference: 'high-performance', stencil: false }}
      onCreated={({ invalidate }) => invalidate()}
    >
      <Clock />
      <Director />
      <Sky />
      <Sea />
      <Clouds spots={spots} />
      <Tower />
      <Rails />
      <Observatory />
      <Exchange />
      <Bridge />
      <Constellation />
      <Motes count={low ? 220 : 600} />
      <Birds />
      {!low && (
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.95} luminanceSmoothing={0.25} radius={0.7} />
          <Vignette offset={0.28} darkness={0.55} />
        </EffectComposer>
      )}
    </Canvas>
  )
}
