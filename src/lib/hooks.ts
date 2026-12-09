import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

/**
 * A ref that always holds the latest value. Updated in a layout effect, so it
 * is never written during render, and rAF loops / handlers read fresh values.
 */
export function useLatest<T>(value: T) {
  const ref = useRef(value)
  useLayoutEffect(() => {
    ref.current = value
  })
  return ref
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}

/** True while the element is within the viewport (+margin). */
export function useInView<T extends Element>(ref: RefObject<T | null>, rootMargin = '0px', once = false): boolean {
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true)
          if (once) io.disconnect()
        } else if (!once) setInView(false)
      },
      { rootMargin },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [ref, rootMargin, once])
  return inView
}

/**
 * requestAnimationFrame loop that only runs while `active` and the tab is visible.
 * The callback receives dt in seconds (clamped) and total time.
 */
export function useLoop(cb: (dt: number, t: number) => void, active: boolean) {
  const cbRef = useLatest(cb)
  useEffect(() => {
    if (!active) return
    let raf = 0
    let last = performance.now()
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!document.hidden) cbRef.current(dt, now / 1000)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [active, cbRef])
}

/** Keeps a canvas sized to its CSS box at devicePixelRatio. Returns a ref with live size. */
export function useCanvas(ref: RefObject<HTMLCanvasElement | null>) {
  const size = useRef({ w: 0, h: 0, dpr: 1 })
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const fit = () => {
      const r = c.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      size.current = { w: r.width, h: r.height, dpr }
      c.width = Math.max(1, Math.round(r.width * dpr))
      c.height = Math.max(1, Math.round(r.height * dpr))
      const ctx = c.getContext('2d')
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(c)
    return () => ro.disconnect()
  }, [ref])
  return size
}

/** Animated number that eases toward its target. */
export function useTween(target: number, speed = 8): number {
  const [v, setV] = useState(target)
  const cur = useRef(target)
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const d = target - cur.current
      if (Math.abs(d) < Math.max(0.01, Math.abs(target) * 0.0005)) {
        cur.current = target
        setV(target)
        return
      }
      cur.current += d * Math.min(1, dt * speed)
      setV(cur.current)
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, speed])
  return v
}
