'use client'

import { useEffect, useRef, useState } from 'react'
import { getGsap, prefersReducedMotion } from '@/lib/motion'
import { finishIntro } from '@/lib/intro'
import { getLenis } from '@/lib/lenis'
import { identity } from '@/content/site'
import styles from './Preloader.module.css'

/**
 * A short, precise opening: a counter calibrates from 000 to 100 while a
 * hairline draws across the screen, then the curtain lifts onto the hero.
 * ~1.6s, never blocks content for crawlers, skipped under reduced motion.
 */
export default function Preloader() {
  const root = useRef<HTMLDivElement>(null)
  const count = useRef<HTMLSpanElement>(null)
  const line = useRef<HTMLSpanElement>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    const el = root.current
    if (!el) return
    if (prefersReducedMotion()) {
      finishIntro()
      const id = requestAnimationFrame(() => setDone(true))
      return () => cancelAnimationFrame(id)
    }
    const { gsap } = getGsap()
    getLenis()?.stop()
    window.scrollTo(0, 0)

    const counter = { v: 0 }
    const tl = gsap.timeline({
      onComplete: () => setDone(true),
    })
    tl.to(counter, {
      v: 100,
      duration: 1.35,
      ease: 'power2.inOut',
      onUpdate: () => {
        if (count.current) count.current.textContent = String(Math.round(counter.v)).padStart(3, '0')
      },
    })
      .fromTo(line.current, { scaleX: 0 }, { scaleX: 1, duration: 1.35, ease: 'power2.inOut' }, 0)
      .to(el.querySelectorAll('[data-fade]'), { opacity: 0, y: -12, duration: 0.5, ease: 'power2.in', stagger: 0.04 })
      .add(() => {
        getLenis()?.start()
        finishIntro()
      })
      .to(el, { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut' }, '<')

    return () => {
      tl.kill()
      getLenis()?.start()
    }
  }, [])

  if (done) return null

  return (
    <div ref={root} className={styles.root} aria-hidden="true">
      <div className={styles.top} data-fade>
        <span className="mono">{identity.name}</span>
        <span className="mono">Portfolio — MMXXVI</span>
      </div>
      <div className={styles.center}>
        <span className={styles.count} data-fade>
          <span ref={count}>000</span>
        </span>
      </div>
      <div className={styles.bottom} data-fade>
        <span className={styles.track}>
          <span ref={line} className={styles.line} />
        </span>
        <span className="mono">{identity.coordinates}</span>
      </div>
    </div>
  )
}
