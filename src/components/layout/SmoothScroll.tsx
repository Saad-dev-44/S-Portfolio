'use client'

import { useEffect } from 'react'
import Lenis from 'lenis'
import { getGsap, prefersReducedMotion } from '@/lib/motion'
import { experience, measureAnchors } from '@/lib/experience'
import { scrollToHash, setLenis } from '@/lib/lenis'

/**
 * Lenis inertial scrolling, driven by GSAP's ticker so ScrollTrigger and the
 * WebGL scene read one shared, perfectly synchronised scroll position.
 * Also owns the global pointer + in-page anchor handling.
 */
export default function SmoothScroll() {
  useEffect(() => {
    const { gsap, ScrollTrigger } = getGsap()
    const reduced = prefersReducedMotion()
    const root = document.documentElement
    if (reduced) root.classList.add('reduced')

    const lenis = reduced
      ? null
      : new Lenis({ lerp: 0.085, wheelMultiplier: 0.95, touchMultiplier: 1.4, anchors: false })
    setLenis(lenis)

    const onScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      experience.scroll.y = window.scrollY
      experience.scroll.progress = window.scrollY / max
      experience.scroll.velocity = lenis?.velocity ?? 0
      ScrollTrigger.update()
    }

    let tick: ((time: number) => void) | null = null
    if (lenis) {
      lenis.on('scroll', onScroll)
      tick = (time: number) => lenis.raf(time * 1000)
      gsap.ticker.add(tick)
      gsap.ticker.lagSmoothing(0)
    } else {
      window.addEventListener('scroll', onScroll, { passive: true })
    }
    onScroll()

    const onPointer = (e: PointerEvent) => {
      experience.pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      experience.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', onPointer, { passive: true })

    // In-page anchors → smooth scroll.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href^="#"]')
      if (!a) return
      const hash = a.getAttribute('href')
      if (!hash || hash === '#') return
      e.preventDefault()
      scrollToHash(hash)
      history.replaceState(null, '', hash === '#top' ? window.location.pathname : hash)
    }
    document.addEventListener('click', onClick)

    // Keep the scene's section anchors in sync with layout.
    const remeasure = () => {
      measureAnchors()
      ScrollTrigger.refresh()
    }
    measureAnchors()
    const ro = new ResizeObserver(() => measureAnchors())
    ro.observe(document.body)
    window.addEventListener('resize', remeasure)
    document.fonts?.ready.then(remeasure).catch(() => undefined)

    return () => {
      if (tick) gsap.ticker.remove(tick)
      lenis?.destroy()
      setLenis(null)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('resize', remeasure)
      document.removeEventListener('click', onClick)
      ro.disconnect()
    }
  }, [])

  return null
}
