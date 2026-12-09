'use client'

import dynamic from 'next/dynamic'
import { Suspense, useEffect, useState } from 'react'
import { detectTier, type Tier } from '@/lib/device'
import styles from './SceneRoot.module.css'

const Experience = dynamic(() => import('./Experience'), { ssr: false })

/**
 * Fixed full-viewport stage behind the content. Decides once, on the client,
 * how much 3D this device gets; the WebGL chunk is only downloaded when it is
 * actually going to run. Everything else sees a refined CSS rendition.
 */
export default function SceneRoot() {
  const [tier, setTier] = useState<Tier | null>(null)

  useEffect(() => {
    const id = requestAnimationFrame(() => setTier(detectTier()))
    return () => cancelAnimationFrame(id)
  }, [])

  const quality = tier === 'high' || tier === 'mobile' ? tier : null

  return (
    <div className={styles.stage} aria-hidden="true">
      <div className={styles.vignette} />
      {tier === 'fallback' && <StaticMonolith />}
      {quality && (
        <Suspense fallback={null}>
          <div className={styles.canvas}>
            <Experience quality={quality} />
          </div>
        </Suspense>
      )}
    </div>
  )
}

function StaticMonolith() {
  return (
    <div className={styles.fallback}>
      <div className={styles.ring} />
      <div className={styles.halo} />
      <div className={styles.orb}>
        <span className={styles.orbSheen} />
      </div>
    </div>
  )
}
