'use client'

import { useEffect, useRef, useState } from 'react'
import { getGsap } from '@/lib/motion'
import styles from './Cursor.module.css'

type Mode = 'default' | 'link' | 'label' | 'hidden'

/**
 * A two-part cursor: a precise dot that tracks the pointer 1:1 and a hairline
 * ring that follows with damped inertia. Interactive elements morph the ring:
 *   [data-cursor="link"]          → the ring tightens around the target
 *   [data-cursor-label="View"]    → the ring opens into a labelled lens
 * Only mounts on precise, hover-capable pointers.
 */
export default function Cursor() {
  const dot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const [enabled, setEnabled] = useState(false)
  const [mode, setMode] = useState<Mode>('hidden')
  const [label, setLabel] = useState('')
  const [pressed, setPressed] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)')
    const update = () => setEnabled(mq.matches)
    const id = requestAnimationFrame(update)
    mq.addEventListener('change', update)
    return () => {
      cancelAnimationFrame(id)
      mq.removeEventListener('change', update)
    }
  }, [])

  useEffect(() => {
    if (!enabled || !dot.current || !ring.current) return
    const { gsap } = getGsap()
    const root = document.documentElement
    root.classList.add('has-cursor')

    const dx = gsap.quickTo(dot.current, 'x', { duration: 0.08, ease: 'power3.out' })
    const dy = gsap.quickTo(dot.current, 'y', { duration: 0.08, ease: 'power3.out' })
    const rx = gsap.quickTo(ring.current, 'x', { duration: 0.55, ease: 'power3.out' })
    const ry = gsap.quickTo(ring.current, 'y', { duration: 0.55, ease: 'power3.out' })

    let shown = false
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      if (!shown) {
        gsap.set([dot.current, ring.current], { x: e.clientX, y: e.clientY })
        shown = true
        setMode((m) => (m === 'hidden' ? 'default' : m))
      }
      dx(e.clientX)
      dy(e.clientY)
      rx(e.clientX)
      ry(e.clientY)
    }

    const over = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-cursor], [data-cursor-label], a, button')
      if (!el) {
        setMode('default')
        return
      }
      const l = el.dataset.cursorLabel
      if (l) {
        setLabel(l)
        setMode('label')
      } else {
        setMode('link')
      }
    }

    const leave = () => setMode('hidden')
    const down = () => setPressed(true)
    const up = () => setPressed(false)

    window.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerover', over, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    return () => {
      root.classList.remove('has-cursor')
      window.removeEventListener('pointermove', move)
      document.removeEventListener('pointerover', over)
      document.documentElement.removeEventListener('pointerleave', leave)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
    }
  }, [enabled])

  if (!enabled) return null

  return (
    <div className={styles.root} data-mode={mode} data-pressed={pressed} aria-hidden="true">
      <div ref={ring} className={styles.ring}>
        <span className={styles.ringShape} />
        <span className={styles.label}>{label}</span>
      </div>
      <div ref={dot} className={styles.dot} />
    </div>
  )
}
