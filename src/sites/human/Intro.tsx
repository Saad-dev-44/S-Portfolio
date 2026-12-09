'use client'
/**
 * The curtain. Once per visit: a count to a hundred while the type and the glass
 * load, the name, then the ink lifts off the page. Reduced motion skips it.
 */
import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { profile } from '@/content/profile'
import { lift } from './stage'

const wanted = () => {
  try {
    return !sessionStorage.getItem('hs-intro') && !matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

export default function Intro() {
  const [on, setOn] = useState(wanted)
  const root = useRef<HTMLDivElement>(null)
  const num = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!on) {
      lift()
      return
    }
    const el = root.current
    if (!el) return
    try {
      sessionStorage.setItem('hs-intro', '1')
    } catch {
      /* private mode */
    }
    const n = { v: 0 }
    const tl = gsap.timeline()
    const fonts = document.fonts?.ready ?? Promise.resolve()
    tl.from(el.querySelectorAll('[data-in]'), { yPercent: 110, duration: 0.9, ease: 'expo.out', stagger: 0.08 })
      .to(
        n,
        {
          v: 100,
          duration: 1.5,
          ease: 'power2.inOut',
          onUpdate: () => {
            if (num.current) num.current.textContent = String(Math.round(n.v)).padStart(3, '0')
          },
        },
        0.1,
      )
      .to(el.querySelector('[data-bar]'), { scaleX: 1, duration: 1.5, ease: 'power2.inOut' }, 0.1)
      .add(() => {
        tl.pause()
        fonts.then(() => tl.resume())
      })
      .to(el.querySelectorAll('[data-in]'), { yPercent: -110, duration: 0.6, ease: 'expo.in', stagger: 0.04 })
      .to(el, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1, ease: 'expo.inOut' }, '-=0.15')
      .add(() => lift(), '-=0.75')
      .add(() => setOn(false))
    return () => {
      tl.kill()
      lift()
    }
  }, [on])

  if (!on) return null
  return (
    <div className="hs-intro" ref={root} aria-hidden="true">
      <div className="hs-intro__top">
        <span className="hs-intro__m">
          <span data-in>{profile.name}</span>
        </span>
        <span className="hs-intro__m">
          <span data-in>The Expert</span>
        </span>
      </div>
      <p className="hs-intro__line">
        <span className="hs-intro__m">
          <span data-in>Architecture.</span>
        </span>{' '}
        <span className="hs-intro__m">
          <span data-in>Intelligence.</span>
        </span>{' '}
        <span className="hs-intro__m">
          <span data-in>Markets.</span>
        </span>{' '}
        <span className="hs-intro__m">
          <em data-in>Revenue.</em>
        </span>
      </p>
      <div className="hs-intro__foot">
        <span className="hs-intro__m">
          <span data-in>{profile.location}</span>
        </span>
        <span className="hs-intro__num">
          <span className="hs-intro__m">
            <span data-in ref={num}>
              000
            </span>
          </span>
        </span>
      </div>
      <i className="hs-intro__bar" data-bar />
    </div>
  )
}
