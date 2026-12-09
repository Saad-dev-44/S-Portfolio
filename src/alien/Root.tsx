'use client'
import { lazy, Suspense, useEffect } from 'react'

const AlienWorld = lazy(() => import('./Alien'))

export function AlienRoot({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    if (!enabled) return
    const root = document.documentElement
    root.classList.add('has-world', 'has-alien')
    return () => root.classList.remove('has-world', 'has-alien')
  }, [enabled])
  if (!enabled) return null
  return (
    <Suspense fallback={null}>
      <AlienWorld />
    </Suspense>
  )
}
