'use client'
/** The scene of every business lab: the system's own architecture, live, driven by its engine. */
import dynamic from 'next/dynamic'
import { useEffect, useRef, useState, type RefObject } from 'react'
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

/**
 * Frame the model in the space the lab's panels leave free: between the story
 * and the numbers, under the title, above the chart. Measured, not guessed, so
 * it holds at every screen size.
 */
function useFree(s: RefObject<TwinState>) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    const scene = el?.closest('.lab__scene')
    const lab = el?.closest('.lab')
    if (!el || !scene || !lab) return
    const box = (sel: string) => lab.querySelector(sel)?.getBoundingClientRect() ?? null
    const fit = () => {
      const r = scene.getBoundingClientRect()
      if (!r.width || !r.height) return
      let x0 = r.left
      let x1 = r.right
      let y0 = Math.max(r.top, box('.lab__top')?.bottom ?? r.top)
      let y1 = r.bottom
      if (innerWidth > 860) {
        // the panels float over the scene on a wide screen
        const story = box('.lab__story')
        const side = box('.lab__side')
        const low = box('.lab-strip') ?? box('.lab__why')
        if (story) x0 = Math.max(x0, story.right)
        if (side) x1 = Math.min(x1, side.left)
        // the chart below is glass: the floor of the model may sit behind its top edge
        if (low) y1 = Math.min(y1, low.top + Math.min(90, low.height * 0.35))
      }
      y0 += 8
      if (x1 - x0 < 80 || y1 - y0 < 80) return
      const cx = (x0 + x1) / 2 - (r.left + r.width / 2)
      const cy = (y0 + y1) / 2 - (r.top + r.height / 2)
      s.current.place(cx / r.width, cy / r.height, 1, [(x1 - x0) / r.width, (y1 - y0) / r.height])
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(scene)
    const t = window.setTimeout(fit, 400)
    return () => {
      ro.disconnect()
      window.clearTimeout(t)
    }
  }, [s])
  return ref
}

export function TwinStage({ s, theme }: { s: RefObject<TwinState>; theme: LabTheme }) {
  const ref = useFree(s)
  return (
    <div ref={ref} style={{ display: 'contents' }}>
      <TwinScene s={s} skin={skinFor(theme)} orbit />
    </div>
  )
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
