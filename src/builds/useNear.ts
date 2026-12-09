'use client'
/** True once the element comes within `margin` of the viewport, and stays true. Mount heavy things late. */
import { useEffect, useState, type RefObject } from 'react'

export function useNear(ref: RefObject<HTMLElement | null>, margin = '600px') {
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || near) return
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          setNear(true)
          io.disconnect()
        }
      },
      { rootMargin: margin },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [ref, margin, near])
  return near
}
