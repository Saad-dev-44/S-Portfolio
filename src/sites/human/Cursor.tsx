'use client'
/**
 * A cursor with manners: a small ink point that trails the pointer, grows into a ring
 * over anything you can use, and says what a click will do where that is not obvious.
 * Fine pointers only. Inputs, sliders and open dialogs keep the system cursor.
 */
import { useEffect, useRef } from 'react'
import gsap from 'gsap'

export default function Cursor({ root }: { root: React.RefObject<HTMLElement | null> }) {
  const dot = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const host = root.current
    const el = dot.current
    if (!host || !el) return
    if (!matchMedia('(pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    host.classList.add('has-cursor')
    const x = gsap.quickTo(el, 'x', { duration: 0.35, ease: 'power3' })
    const y = gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3' })
    let shown = false
    const move = (e: PointerEvent) => {
      x(e.clientX)
      y(e.clientY)
      if (!shown) {
        shown = true
        el.classList.add('is-on')
      }
    }
    const over = (e: PointerEvent) => {
      const t = e.target as HTMLElement
      const tagged = t.closest<HTMLElement>('[data-cursor]')
      const live = t.closest('a, button, [role="tab"], summary, label')
      const off = t.closest('input, textarea, select, dialog, .kt')
      el.classList.toggle('is-hidden', !!off)
      el.classList.toggle('is-link', !!live && !tagged)
      el.classList.toggle('is-label', !!tagged)
      if (label.current) label.current.textContent = tagged?.dataset.cursor ?? ''
    }
    const leave = () => {
      el.classList.remove('is-on')
      shown = false
    }
    const down = () => el.classList.add('is-down')
    const up = () => el.classList.remove('is-down')
    addEventListener('pointermove', move, { passive: true })
    host.addEventListener('pointerover', over)
    document.documentElement.addEventListener('pointerleave', leave)
    addEventListener('pointerdown', down)
    addEventListener('pointerup', up)
    return () => {
      host.classList.remove('has-cursor')
      removeEventListener('pointermove', move)
      host.removeEventListener('pointerover', over)
      document.documentElement.removeEventListener('pointerleave', leave)
      removeEventListener('pointerdown', down)
      removeEventListener('pointerup', up)
    }
  }, [root])

  return (
    <div className="hs-cursor" ref={dot} aria-hidden="true">
      <span ref={label} />
    </div>
  )
}
