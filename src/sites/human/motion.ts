'use client'
/**
 * The human's motion system: Lenis for weight, GSAP for choreography.
 * Everything is set up and torn down with the site, so switching identities leaves nothing behind.
 */
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import Lenis from 'lenis'
import { reducedMotion } from '@/shell/gl'

gsap.registerPlugin(ScrollTrigger, SplitText)

let lenis: Lenis | null = null
export const scroller = {
  to(target: string | HTMLElement, offset = -72) {
    const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target
    if (!el) return
    if (lenis) lenis.scrollTo(el, { offset, duration: 1.4 })
    else el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' })
  },
  stop: () => lenis?.stop(),
  start: () => lenis?.start(),
}

export function startMotion(root: HTMLElement) {
  const reduce = reducedMotion()
  const raf = (t: number) => {
    lenis?.raf(t * 1000)
  }
  if (!reduce) {
    lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.95, smoothWheel: true })
    lenis.on('scroll', ScrollTrigger.update)
    gsap.ticker.add(raf)
    gsap.ticker.lagSmoothing(0)
  }

  const ctx = gsap.context(() => {
    if (reduce) return
    // hero title: lines rise out of their masks, one after another
    const title = root.querySelector<HTMLElement>('[data-split]')
    if (title) {
      const split = SplitText.create(title, { type: 'lines,words', mask: 'lines', linesClass: 'hs-line' })
      gsap.from(split.words, { yPercent: 110, duration: 1.15, ease: 'expo.out', stagger: 0.045, delay: 0.15 })
    }
    gsap.from('[data-hero-fade]', { y: 18, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.08, delay: 0.55 })

    // section reveals
    gsap.utils.toArray<HTMLElement>('[data-rise]').forEach((el) => {
      gsap.from(el, {
        y: 36,
        opacity: 0,
        duration: 1.1,
        ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true },
      })
    })
    gsap.utils.toArray<HTMLElement>('[data-stagger]').forEach((el) => {
      gsap.from(el.children, {
        y: 28,
        opacity: 0,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.07,
        scrollTrigger: { trigger: el, start: 'top 85%', once: true },
      })
    })
    // counting figures
    gsap.utils.toArray<HTMLElement>('[data-count]').forEach((el) => {
      const to = +(el.dataset.count || 0)
      const o = { v: 0 }
      gsap.to(o, {
        v: to,
        duration: 1.6,
        ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 92%', once: true },
        onUpdate: () => (el.textContent = String(Math.round(o.v))),
      })
    })
    // the chain: my line draws through every step; the others stop where they stop
    const chain = root.querySelector<HTMLElement>('[data-chain]')
    if (chain) {
      const tl = gsap.timeline({ scrollTrigger: { trigger: chain, start: 'top 75%', end: 'bottom 55%', scrub: 0.6 } })
      tl.fromTo(chain.querySelectorAll('[data-run]'), { scaleX: 0 }, { scaleX: 1, ease: 'none', stagger: 0.08 })
      tl.fromTo(chain.querySelector('[data-me]'), { scaleX: 0 }, { scaleX: 1, ease: 'none' }, 0)
    }
    // the big statement: words light up as you read
    gsap.utils.toArray<HTMLElement>('[data-read]').forEach((el) => {
      const split = SplitText.create(el, { type: 'words' })
      gsap.fromTo(
        split.words,
        { opacity: 0.16 },
        {
          opacity: 1,
          stagger: 0.05,
          ease: 'none',
          scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true },
        },
      )
    })
  }, root)

  return () => {
    ctx.revert()
    ScrollTrigger.getAll().forEach((t) => t.kill())
    gsap.ticker.remove(raf)
    lenis?.destroy()
    lenis = null
  }
}
