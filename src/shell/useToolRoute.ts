'use client'
/** #tool-capacity opens the Capacity Planner in whichever site is showing. Links are shareable. */
import { useCallback, useEffect, useState } from 'react'
import { META, TOOL_IDS, type ToolId } from '@/tools/meta'
import { track } from '@/lib/leads'

const fromHash = (): ToolId | null => {
  const h = decodeURIComponent(location.hash.replace(/^#tool-/, ''))
  return (TOOL_IDS as string[]).includes(h) ? (h as ToolId) : null
}

export function useToolRoute() {
  const [open, setOpen] = useState<ToolId | null>(() => (typeof location === 'undefined' ? null : fromHash()))
  useEffect(() => {
    const on = () => setOpen(fromHash())
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const show = useCallback((id: ToolId | null) => {
    setOpen(id)
    const url = new URL(location.href)
    url.hash = id ? `tool-${id}` : ''
    history.replaceState(null, '', url)
    if (id) track.demo(id, META[id].name)
  }, [])
  return [open, show] as const
}
