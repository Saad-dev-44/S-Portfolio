/**
 * The wall's camera. Pan with a drag, zoom with a pinch or ctrl+wheel, fly to any
 * pin. Transforms are written straight to the DOM: a board this size never goes
 * through React state for motion.
 */
import gsap from 'gsap'

export const WORLD = { w: 4000, h: 2800 }

type Cam = { x: number; y: number; s: number }
const cam: Cam = { x: 0, y: 0, s: 1 }
let world: HTMLElement | null = null
let view: HTMLElement | null = null
let onChange: ((c: Cam) => void) | null = null
const MIN = 0.18
const MAX = 1.6

function apply() {
  if (!world) return
  world.style.transform = `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.s})`
  onChange?.(cam)
}

function clampCam(c: Cam = cam) {
  if (!view) return
  const vw = view.clientWidth
  const vh = view.clientHeight
  const m = 0.25 // how far past the edge you may drag, as a share of the viewport
  const axis = (pos: number, span: number, size: number) => {
    // smaller than the view: the board stays centred
    if (span <= size) return (size - span) / 2
    return Math.min(size * m, Math.max(size - span - size * m, pos))
  }
  c.x = axis(c.x, WORLD.w * c.s, vw)
  c.y = axis(c.y, WORLD.h * c.s, vh)
}

export function zoomAt(px: number, py: number, factor: number) {
  const s = Math.min(MAX, Math.max(MIN, cam.s * factor))
  const k = s / cam.s
  cam.x = px - (px - cam.x) * k
  cam.y = py - (py - cam.y) * k
  cam.s = s
  clampCam()
  apply()
}

/** Glide the camera so the world point (wx, wy) sits in the middle of the view at scale s. */
export function flyTo(wx: number, wy: number, s = cam.s, dur = 1.1) {
  if (!view) return
  const vw = view.clientWidth
  const vh = view.clientHeight
  const to = { x: vw / 2 - wx * s, y: vh / 2 - wy * s, s }
  clampCam(to)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  gsap.killTweensOf(cam)
  if (reduce || dur === 0) {
    Object.assign(cam, to)
    apply()
    return
  }
  gsap.to(cam, { ...to, duration: dur, ease: 'expo.inOut', onUpdate: apply })
}

export function fitScale() {
  if (!view) return 0.5
  const small = view.clientWidth < 700
  return small ? 0.62 : Math.min(1, Math.max(0.34, Math.min(view.clientWidth / 2100, view.clientHeight / 1350)))
}

export function zoomBy(f: number) {
  if (!view) return
  zoomAt(view.clientWidth / 2, view.clientHeight / 2, f)
}

/** Wire the camera to a viewport. Returns the teardown. */
export function mountBoard(v: HTMLElement, w: HTMLElement, cb: (c: Cam) => void) {
  view = v
  world = w
  onChange = cb
  const pts = new Map<number, { x: number; y: number }>()
  let pinch = 0
  let moved = 0

  const down = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-nodrag]')) return
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    moved = 0
    gsap.killTweensOf(cam)
  }
  const move = (e: PointerEvent) => {
    const p = pts.get(e.pointerId)
    if (!p) return
    if (pts.size === 2) {
      const [a, b] = [...pts.values()]
      const d0 = Math.hypot(a.x - b.x, a.y - b.y)
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const [c, d] = [...pts.values()]
      const d1 = Math.hypot(c.x - d.x, c.y - d.y)
      const r = v.getBoundingClientRect()
      if (pinch) zoomAt((c.x + d.x) / 2 - r.left, (c.y + d.y) / 2 - r.top, d1 / d0)
      pinch = 1
      return
    }
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    moved += Math.abs(dx) + Math.abs(dy)
    // capture only once it is a drag: capturing on press would retarget the click away from the pin
    if (moved > 8 && !v.hasPointerCapture(e.pointerId)) {
      v.setPointerCapture(e.pointerId)
      v.classList.add('is-dragging')
    }
    p.x = e.clientX
    p.y = e.clientY
    cam.x += dx
    cam.y += dy
    clampCam()
    apply()
  }
  const up = (e: PointerEvent) => {
    pts.delete(e.pointerId)
    if (pts.size < 2) pinch = 0
    if (!pts.size) v.classList.remove('is-dragging')
  }
  // a drag must not count as a click on whatever pin it started on
  const click = (e: MouseEvent) => {
    if (moved > 8) {
      e.stopPropagation()
      e.preventDefault()
    }
  }
  const wheel = (e: WheelEvent) => {
    if ((e.target as HTMLElement).closest('[data-nowheel]')) return
    e.preventDefault()
    const r = v.getBoundingClientRect()
    if (e.ctrlKey || e.metaKey) zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.01))
    else {
      cam.x -= e.deltaX
      cam.y -= e.deltaY
      clampCam()
      apply()
    }
  }
  const key = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
    if (document.querySelector('dialog[open]')) return
    const step = 80
    if (e.key === 'ArrowLeft') cam.x += step
    else if (e.key === 'ArrowRight') cam.x -= step
    else if (e.key === 'ArrowUp') cam.y += step
    else if (e.key === 'ArrowDown') cam.y -= step
    else if (e.key === '+' || e.key === '=') return zoomBy(1.2)
    else if (e.key === '-') return zoomBy(1 / 1.2)
    else return
    e.preventDefault()
    clampCam()
    apply()
  }
  const resize = () => {
    clampCam()
    apply()
  }

  v.addEventListener('pointerdown', down)
  v.addEventListener('pointermove', move)
  v.addEventListener('pointerup', up)
  v.addEventListener('pointercancel', up)
  v.addEventListener('click', click, true)
  v.addEventListener('wheel', wheel, { passive: false })
  addEventListener('keydown', key)
  addEventListener('resize', resize)
  apply()
  return () => {
    v.removeEventListener('pointerdown', down)
    v.removeEventListener('pointermove', move)
    v.removeEventListener('pointerup', up)
    v.removeEventListener('pointercancel', up)
    v.removeEventListener('click', click, true)
    v.removeEventListener('wheel', wheel)
    removeEventListener('keydown', key)
    removeEventListener('resize', resize)
    gsap.killTweensOf(cam)
    view = null
    world = null
    onChange = null
  }
}

/* ── red string ─────────────────────────────────────────────────────────── */

export type Pin = { x: number; y: number }

/** A string that hangs: a catenary-ish quadratic, sagging with its length, swaying a little. */
export function stringPath(a: Pin, b: Pin, t: number, seed: number) {
  const len = Math.hypot(b.x - a.x, b.y - a.y)
  const sag = Math.min(140, len * 0.12) + Math.sin(t * 0.9 + seed) * Math.min(10, len * 0.012)
  const mx = (a.x + b.x) / 2 + Math.cos(t * 0.7 + seed * 2) * 3
  const my = (a.y + b.y) / 2 + sag
  return `M${a.x.toFixed(1)},${a.y.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`
}

/** Sway every string on the board, off React, at most 30 times a second. */
export function swayStrings(svg: SVGSVGElement, links: { a: Pin; b: Pin }[]) {
  const paths = Array.from(svg.querySelectorAll<SVGPathElement>('path[data-s]'))
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  let raf = 0
  let last = 0
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    if (now - last < 33) return
    last = now
    const t = now / 1000
    for (let i = 0; i < paths.length; i++) {
      const l = links[i]
      if (l) paths[i].setAttribute('d', stringPath(l.a, l.b, t, i * 1.7))
    }
  }
  if (!reduce) raf = requestAnimationFrame(frame)
  return () => cancelAnimationFrame(raf)
}
