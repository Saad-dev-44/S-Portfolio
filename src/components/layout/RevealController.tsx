'use client'

import { useEffect } from 'react'
import { getGsap, prefersReducedMotion } from '@/lib/motion'
import { onIntro } from '@/lib/intro'

/**
 * One controller choreographs every declarative reveal on the page, so the
 * sections themselves stay server components:
 *   [data-split="intro"]   words rise as part of the opening sequence
 *   [data-split="scroll"]  words rise when the heading enters the viewport
 *   [data-reveal]          blocks fade up, batched and staggered on scroll
 *   [data-intro-reveal]    blocks fade up after the intro, in DOM order
 *   [data-scrub]           words brighten in step with scroll position
 *   [data-rule]            hairlines draw from left to right
 */
export default function RevealController() {
  useEffect(() => {
    if (prefersReducedMotion()) return
    const { gsap, ScrollTrigger } = getGsap()
    const ctx = gsap.context(() => {})

    const stopIntro = onIntro(() => {
      ctx.add(() => {
        const introWords = gsap.utils.toArray<HTMLElement>('[data-split="intro"] .w-i')
        gsap.to(introWords, { y: 0, duration: 1.5, stagger: 0.07, ease: 'expo.out', delay: 0.05 })
        gsap.to('[data-intro-reveal]', {
          opacity: 1,
          y: 0,
          duration: 1.4,
          stagger: 0.09,
          delay: 0.45,
          ease: 'expo.out',
          startAt: { y: 18 },
        })
      })
    })

    ctx.add(() => {
      for (const el of gsap.utils.toArray<HTMLElement>('[data-split="scroll"]')) {
        gsap.to(el.querySelectorAll('.w-i'), {
          y: 0,
          duration: 1.3,
          stagger: 0.045,
          ease: 'expo.out',
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        })
      }

      ScrollTrigger.batch('[data-reveal]', {
        start: 'top 90%',
        once: true,
        onEnter: (batch) =>
          gsap.fromTo(batch, { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 1.3, stagger: 0.08, ease: 'expo.out' }),
      })

      for (const el of gsap.utils.toArray<HTMLElement>('[data-scrub]')) {
        gsap.fromTo(
          el.querySelectorAll('.sw'),
          { opacity: 0.14 },
          {
            opacity: 1,
            stagger: 0.1,
            ease: 'none',
            scrollTrigger: { trigger: el, start: 'top 78%', end: 'bottom 45%', scrub: 0.6 },
          },
        )
      }

      for (const el of gsap.utils.toArray<HTMLElement>('[data-rule]')) {
        gsap.fromTo(
          el,
          { scaleX: 0, transformOrigin: 'left center' },
          { scaleX: 1, duration: 1.8, ease: 'expo.inOut', scrollTrigger: { trigger: el, start: 'top 92%', once: true } },
        )
      }
    })

    const t = window.setTimeout(() => ScrollTrigger.refresh(), 300)
    return () => {
      window.clearTimeout(t)
      stopIntro()
      ctx.revert()
    }
  }, [])

  return null
}
