import { useEffect, useRef, useState } from 'react'

/**
 * Dot + lagging ring, on a surveyor's crosshair. The ring morphs and labels
 * itself over interactive things; the hairlines and the coordinates never
 * stop measuring.
 */
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const hx = useRef<HTMLDivElement>(null)
  const hy = useRef<HTMLDivElement>(null)
  const coord = useRef<HTMLDivElement>(null)
  const [label, setLabel] = useState('')
  const [enabled] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(pointer: fine)').matches &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  useEffect(() => {
    if (!enabled) return
    document.documentElement.classList.add('has-cursor')
    const parts = () => [ring.current, dot.current, hx.current, hy.current, coord.current]
    function leave() {
      parts().forEach((el) => el?.classList.add('is-gone'))
    }
    function enter() {
      parts().forEach((el) => el?.classList.remove('is-gone'))
    }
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
      if (hx.current) hx.current.style.transform = `translate3d(0, ${pos.y}px, 0)`
      if (hy.current) hy.current.style.transform = `translate3d(${pos.x}px, 0, 0)`
      if (coord.current) {
        coord.current.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`
        coord.current.textContent = `x ${String(Math.round(pos.x)).padStart(4, '0')} · y ${String(Math.round(pos.y + scrollY)).padStart(5, '0')}`
      }
    }
    const over = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null
      const el = t?.closest<HTMLElement>('[data-cursor], a, button, input, select, textarea, label, [role="button"]')
      hovering = !!el
      setLabel(el?.dataset.cursor ?? '')
      ring.current?.classList.toggle('is-hover', hovering)
      ring.current?.classList.toggle(
        'is-text',
        !!el &&
          (el.tagName === 'TEXTAREA' ||
            (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'text') ||
            (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'email')),
      )
      ring.current?.classList.toggle('is-label', !!el?.dataset.cursor)
    }
    const dn = () => {
      down = true
      ring.current?.classList.add('is-down')
    }
    const up = () => {
      down = false
      ring.current?.classList.remove('is-down')
    }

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
      <div ref={hx} className="cross cross--h" aria-hidden="true" />
      <div ref={hy} className="cross cross--v" aria-hidden="true" />
      <div ref={coord} className="cross__coord" aria-hidden="true" />
    </>
  )
}
