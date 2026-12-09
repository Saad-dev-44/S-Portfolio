'use client'
/** #build-helm opens Helm in whichever site is showing, the same way #tool-x opens an instrument. */
import { useCallback, useEffect, useState } from 'react'
import { BUILD_IDS, BUILDS, type BuildId } from './meta'
import { track } from '@/lib/leads'

const fromHash = (): BuildId | null => {
  const h = decodeURIComponent(location.hash.replace(/^#build-/, ''))
  return (BUILD_IDS as string[]).includes(h) ? (h as BuildId) : null
}

export function useBuildRoute() {
  const [open, setOpen] = useState<BuildId | null>(() => (typeof location === 'undefined' ? null : fromHash()))
  useEffect(() => {
    const on = () => setOpen(fromHash())
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const show = useCallback((id: BuildId | null) => {
    setOpen(id)
    const url = new URL(location.href)
    url.hash = id ? `build-${id}` : ''
    history.replaceState(null, '', url)
    if (id) track.demo(`build-${id}`, BUILDS[id].name)
  }, [])
  return [open, show] as const
}
