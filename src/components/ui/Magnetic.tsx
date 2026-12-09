'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { getGsap } from '@/lib/motion'

type Props = { children: ReactNode; strength?: number; className?: string }

/**
 * Pulls its child toward the cursor while hovered, then springs back.
 * The inner element travels further than the outer one for a sense of depth.
 */
export default function Magnetic({ children, strength = 0.35, className }: Props) {
  const outer = useRef<HTMLSpanElement>(null)
  const inner = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = outer.current
    const content = inner.current
    if (!el || !content) return
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const { gsap } = getGsap()
    const ox = gsap.quickTo(el, 'x', { duration: 0.9, ease: 'elastic.out(1, 0.4)' })
    const oy = gsap.quickTo(el, 'y', { duration: 0.9, ease: 'elastic.out(1, 0.4)' })
    const ix = gsap.quickTo(content, 'x', { duration: 0.9, ease: 'elastic.out(1, 0.4)' })
    const iy = gsap.quickTo(content, 'y', { duration: 0.9, ease: 'elastic.out(1, 0.4)' })

    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const x = e.clientX - (r.left + r.width / 2)
      const y = e.clientY - (r.top + r.height / 2)
      ox(x * strength)
      oy(y * strength)
      ix(x * strength * 0.45)
      iy(y * strength * 0.45)
    }
    const leave = () => {
      ox(0)
      oy(0)
      ix(0)
      iy(0)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
    }
  }, [strength])

  return (
    <span ref={outer} className={className} style={{ display: 'inline-block', willChange: 'transform' }}>
      <span ref={inner} style={{ display: 'inline-block' }}>
        {children}
      </span>
    </span>
  )
}
