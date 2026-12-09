'use client'
/**
 * Mounts the palace when this device can carry it (WebGL2, motion allowed).
 * Otherwise the page stays the flat V5 sheet, with Fig. 1 in the hero.
 */
import { lazy, Suspense, useEffect } from 'react'
import { Narrator } from './Narrator'
import { Plan } from './Plan'
import { stopSound } from './sound'

const World = lazy(() => import('./World'))

export function WorldRoot({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    if (!enabled) return
    document.documentElement.classList.add('has-world')
    return () => {
      document.documentElement.classList.remove('has-world')
      stopSound()
    }
  }, [enabled])
  if (!enabled) return null
  return (
    <>
      <Suspense fallback={null}>
        <World />
      </Suspense>
      <Narrator />
      <Plan />
    </>
  )
}
