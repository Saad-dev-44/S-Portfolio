'use client'
/** The scene of every business lab: the system's own architecture, live, driven by its engine. */
import dynamic from 'next/dynamic'
import { useState, type RefObject } from 'react'
import { TwinState } from '@/twin/state'
import type { GraphId } from '@/twin/graphs'
import { skinFor, type LabTheme } from './theme'
import './console.css'

const TwinScene = dynamic(() => import('@/twin/TwinScene'), { ssr: false })

export function useTwin(graph: GraphId): RefObject<TwinState> {
  // a stable holder object (not a ref) so the compiler can track it like any other value
  const [t] = useState(() => {
    const s = new TwinState()
    s.setGraph(graph)
    s.ambient = 0.35
    s.frameY = 0.04
    return { current: s }
  })
  return t
}

export function TwinStage({ s, theme }: { s: RefObject<TwinState>; theme: LabTheme }) {
  return <TwinScene s={s} skin={skinFor(theme)} orbit />
}

const timers = new WeakMap<TwinState, Map<string, number>>()

/** Briefly set a node's tone, then let it fall back to normal. */
export function flash(s: TwinState, node: string, tone: Parameters<TwinState['tone']>[1], ms = 1200) {
  s.tone(node, tone)
  let m = timers.get(s)
  if (!m) timers.set(s, (m = new Map()))
  window.clearTimeout(m.get(node))
  m.set(
    node,
    window.setTimeout(() => {
      if (s.tones[node] === tone) s.tone(node, 'ok')
    }, ms),
  )
}
