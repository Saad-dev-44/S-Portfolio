'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/**
 * Sets --mx / --my on every [data-spot] child relative to its own box, so
 * cards can paint a soft light under the cursor and a brighter border edge.
 */
export default function Spotlight({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const cards = Array.from(el.querySelectorAll<HTMLElement>('[data-spot]'))
    let frame = 0
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        for (const c of cards) {
          const r = c.getBoundingClientRect()
          c.style.setProperty('--mx', `${e.clientX - r.left}px`)
          c.style.setProperty('--my', `${e.clientY - r.top}px`)
        }
      })
    }
    el.addEventListener('pointermove', move)
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener('pointermove', move)
    }
  }, [])
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}
