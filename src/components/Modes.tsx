import { useEffect, useRef } from 'react'
import { ui, useStore } from '../lib/store'

/** Blueprint ("psychopath") mode: every element outlined and measured under the cursor. */
export function BlueprintInspector() {
  const on = useStore(ui, (s) => s.blueprint)
  const box = useRef<HTMLDivElement>(null)
  const tag = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.documentElement.classList.toggle('is-blueprint', on)
    if (!on) return
    let raf = 0
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null
        if (!el || !box.current || !tag.current || el.closest('.bp-hud')) return
        const r = el.getBoundingClientRect()
        box.current.style.transform = `translate(${r.left}px, ${r.top}px)`
        box.current.style.width = `${r.width}px`
        box.current.style.height = `${r.height}px`
        const cls = typeof el.className === 'string' ? el.className.split(' ').filter(Boolean)[0] : ''
        tag.current.textContent = `${el.tagName.toLowerCase()}${cls ? '.' + cls : ''}  ${Math.round(r.width)} × ${Math.round(r.height)}`
        tag.current.style.transform = `translate(${Math.min(r.left, innerWidth - 260)}px, ${Math.max(4, r.top - 24)}px)`
      })
    }
    addEventListener('pointermove', move, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('pointermove', move)
    }
  }, [on])

  if (!on) return null
  return (
    <>
      <div ref={box} className="bp-box" aria-hidden="true" />
      <div ref={tag} className="bp-tag" aria-hidden="true" />
      <div className="bp-hud bp-hud--bp">
        <span className="led led--blue" />
        BLUEPRINT<span className="hide-sm"> MODE — every element, measured.</span>
        <button onClick={() => ui.set({ blueprint: false })}>exit · B</button>
      </div>
    </>
  )
}

export function XRayHud() {
  const on = useStore(ui, (s) => s.xray)
  useEffect(() => {
    document.documentElement.classList.toggle('is-xray', on)
  }, [on])
  if (!on) return null
  return (
    <div className="bp-hud bp-hud--xr">
      <span className="led led--accent" />
      X-RAY<span className="hide-sm"> — the persuasion architecture of this page, annotated.</span>
      <button onClick={() => ui.set({ xray: false })}>exit · X</button>
    </div>
  )
}
