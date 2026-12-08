/**
 * Scroll to a section and *land* there.
 *
 * Systems mount lazily as you approach them, so a plain smooth scroll aims at a
 * target that moves while you travel (each demo that mounts on the way changes
 * height). This re-aims until the target is stable, and gives up the moment the
 * visitor takes the wheel, so it never fights a human.
 */
export function scrollToId(id: string, opts: { instant?: boolean } = {}): boolean {
  const el = document.getElementById(id)
  if (!el) return false

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const behavior: ScrollBehavior = opts.instant || reduce ? 'auto' : 'smooth'
  const pad = () =>
    (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) +
    (parseFloat(getComputedStyle(el).scrollMarginTop) || 0)
  const off = () => el.getBoundingClientRect().top - pad()
  const maxY = () => document.documentElement.scrollHeight - innerHeight

  el.scrollIntoView({ behavior, block: 'start' })

  let lastY = scrollY
  let settled = 0
  let ticks = 0
  let timer = 0
  const stop = () => {
    clearInterval(timer)
    for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const) removeEventListener(ev, stop)
  }
  for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const)
    addEventListener(ev, stop, { passive: true })

  timer = window.setInterval(() => {
    ticks++
    const moving = Math.abs(scrollY - lastY) > 1
    lastY = scrollY
    if (moving) return
    const atBottom = scrollY >= maxY() - 2
    if (Math.abs(off()) <= 4 || atBottom) {
      if (++settled >= 3) stop()
    } else {
      settled = 0
      el.scrollIntoView({ behavior, block: 'start' })
    }
    if (ticks > 40) stop() // ~6s hard ceiling
  }, 150)
  return true
}
