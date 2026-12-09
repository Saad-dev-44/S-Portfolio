import { useEffect, useRef } from 'react'
import { toast } from './toast'
import { ui } from '../lib/store'

const pad = (n: number, l = 2) => String(Math.floor(n)).padStart(l, '0')
const clock = (s: number) => `${pad(s / 3600)}:${pad((s / 60) % 60)}:${pad(s % 60)}`

/**
 * The observer. A telemetry rail down the left edge — time observed, scroll
 * depth, the section you are in, how often you hesitated — and two remarks it
 * cannot keep to itself. Everything is computed in this tab and dies with it.
 */
export function Observer() {
  const time = useRef<HTMLElement>(null)
  const depth = useRef<HTMLElement>(null)
  const where = useRef<HTMLElement>(null)
  const hes = useRef<HTMLElement>(null)

  useEffect(() => {
    const t0 = performance.now()
    let hesitations = 0
    let idle = 0
    let lastMove = performance.now()
    let away = 0
    let ctaTimer = 0
    let ctaSaid = false

    const tick = () => {
      const s = (performance.now() - t0) / 1000
      if (time.current) time.current.textContent = clock(s)
      const max = document.documentElement.scrollHeight - innerHeight
      if (depth.current) depth.current.textContent = `${pad(max > 0 ? (scrollY / max) * 100 : 0, 3)}%`
      if (where.current) where.current.textContent = ui.get().sectionLabel
      // a hesitation: the pointer stops for over 1.4s, then moves again
      if (!idle && performance.now() - lastMove > 1400) idle = 1
    }
    const iv = window.setInterval(tick, 250)
    tick()

    const onMove = () => {
      if (idle) {
        hesitations++
        if (hes.current) hes.current.textContent = pad(hesitations)
      }
      idle = 0
      lastMove = performance.now()
    }

    const onVis = () => {
      if (document.hidden) {
        away = performance.now()
        return
      }
      if (!away) return
      const gone = Math.round((performance.now() - away) / 1000)
      away = 0
      if (gone >= 6) toast(`You were gone ${gone}s. I waited.`, 'accent')
    }

    // lingering on the commitment without committing
    const onOver = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest('a[href="#contact"], .nav__cta')
      window.clearTimeout(ctaTimer)
      if (!el || ctaSaid) return
      ctaTimer = window.setTimeout(() => {
        ctaSaid = true
        toast('Hesitation noted. The brief takes 40 seconds.', 'accent')
      }, 2600)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerover', onOver, { passive: true })
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearInterval(iv)
      window.clearTimeout(ctaTimer)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerover', onOver)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  return (
    <div className="obs" aria-hidden="true">
      <span>
        <span className="obs__rec" /> Observed <b ref={time}>00:00:00</b>
      </span>
      <span>
        Depth <b ref={depth}>000%</b>
      </span>
      <span>
        In <b ref={where}>Index</b>
      </span>
      <span>
        Hesitations <b ref={hes}>00</b>
      </span>
    </div>
  )
}
