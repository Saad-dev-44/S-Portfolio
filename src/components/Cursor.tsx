import { useEffect, useRef, useState } from 'react'

/** Dot + lagging ring. The ring morphs and labels itself over interactive things. */
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const [label, setLabel] = useState('')
  const [enabled] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  useEffect(() => {
    if (!enabled) return
    document.documentElement.classList.add('has-cursor')
    function leave() { ring.current?.classList.add('is-gone'); dot.current?.classList.add('is-gone') }
    function enter() { ring.current?.classList.remove('is-gone'); dot.current?.classList.remove('is-gone') }
    const pos = { x: innerWidth / 2, y: innerHeight / 2 }
    const r = { x: pos.x, y: pos.y }
    let raf = 0
    let hovering = false
    let down = false

    // hidden until the pointer actually moves, so it never parks mid-screen
    leave()
    let seen = false
    function move(e: PointerEvent) {
      if (!seen) {
        seen = true
        r.x = e.clientX
        r.y = e.clientY
        enter()
      }
      pos.x = e.clientX
      pos.y = e.clientY
      if (dot.current) dot.current.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`
    }
    const over = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null
      const el = t?.closest<HTMLElement>('[data-cursor], a, button, input, select, textarea, label, [role="button"]')
      hovering = !!el
      setLabel(el?.dataset.cursor ?? '')
      ring.current?.classList.toggle('is-hover', hovering)
      ring.current?.classList.toggle('is-text', !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'text') || (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'email')))
      ring.current?.classList.toggle('is-label', !!el?.dataset.cursor)
    }
    const dn = () => { down = true; ring.current?.classList.add('is-down') }
    const up = () => { down = false; ring.current?.classList.remove('is-down') }

    const loop = () => {
      r.x += (pos.x - r.x) * 0.2
      r.y += (pos.y - r.y) * 0.2
      if (ring.current) ring.current.style.transform = `translate3d(${r.x}px, ${r.y}px, 0)`
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerover', over, { passive: true })
    window.addEventListener('pointerdown', dn)
    window.addEventListener('pointerup', up)
    document.addEventListener('pointerleave', leave)
    document.addEventListener('pointerenter', enter)
    void down
    return () => {
      cancelAnimationFrame(raf)
      document.documentElement.classList.remove('has-cursor')
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerover', over)
      window.removeEventListener('pointerdown', dn)
      window.removeEventListener('pointerup', up)
      document.removeEventListener('pointerleave', leave)
      document.removeEventListener('pointerenter', enter)
    }
  }, [enabled])

  if (!enabled) return null
  return (
    <>
      <div ref={ring} className="cursor-ring" aria-hidden="true">
        <span className="cursor-ring__label">{label}</span>
      </div>
      <div ref={dot} className="cursor-dot" aria-hidden="true" />
    </>
  )
}
