'use client'

import { useEffect, useRef, useState } from 'react'
import { identity, nav } from '@/content/site'
import { getGsap } from '@/lib/motion'
import { onIntro } from '@/lib/intro'
import { getLenis } from '@/lib/lenis'
import LocalTime from '@/components/ui/LocalTime'
import Magnetic from '@/components/ui/Magnetic'
import styles from './Header.module.css'

export default function Header() {
  const inner = useRef<HTMLDivElement>(null)
  const [hidden, setHidden] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState('#top')

  // Enter after the intro.
  useEffect(() => {
    const el = inner.current
    if (!el) return
    const { gsap } = getGsap()
    gsap.set(el, { yPercent: -100, opacity: 0 })
    return onIntro(() => {
      gsap.to(el, { yPercent: 0, opacity: 1, duration: 1.4, ease: 'expo.out', delay: 0.35 })
    })
  }, [])

  // Hide on scroll down, reveal on scroll up.
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      setScrolled(y > 24)
      if (Math.abs(y - last) > 6) {
        setHidden(y > last && y > 240)
        last = y
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Track the section in view.
  useEffect(() => {
    const ids = nav.map((n) => n.href.slice(1))
    const els = ids
      .map((id) => document.getElementById(id))
      .filter((e): e is HTMLElement => e !== null)
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(`#${e.target.id}`)
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    els.forEach((e) => io.observe(e))
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const lenis = getLenis()
    if (open) lenis?.stop()
    else lenis?.start()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <header
        className={styles.header}
        data-hidden={hidden && !open}
        data-scrolled={scrolled}
      >
        <div ref={inner} className={styles.inner}>
          <a href="#top" className={styles.brand} aria-label={`${identity.name} — back to top`}>
            <span className={styles.mark}>{identity.monogram}</span>
            <span className={styles.name}>{identity.name}</span>
          </a>

          <nav className={styles.nav} aria-label="Primary">
            {nav.slice(1).map((item) => (
              <a key={item.href} href={item.href} className={styles.link} data-active={active === item.href}>
                <span className={styles.idx}>{item.index}</span>
                {item.label}
              </a>
            ))}
          </nav>

          <div className={styles.meta}>
            <span className={styles.clock}>
              <span className={styles.dot} />
              <span className="mono">
                CMN · <LocalTime />
              </span>
            </span>
            <Magnetic strength={0.25}>
              <a href="#contact" className={styles.cta} data-cursor="link">
                Let’s talk
              </a>
            </Magnetic>
            <button
              type="button"
              className={styles.burger}
              aria-expanded={open}
              aria-controls="menu"
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen((o) => !o)}
              data-open={open}
            >
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>

      <div id="menu" className={styles.menu} data-open={open} aria-hidden={!open}>
        <nav aria-label="Mobile">
          {nav.map((item, i) => (
            <a
              key={item.href}
              href={item.href}
              className={styles.menuLink}
              style={{ transitionDelay: open ? `${120 + i * 60}ms` : '0ms' }}
              onClick={() => setOpen(false)}
              tabIndex={open ? 0 : -1}
            >
              <span className="mono">{item.index}</span>
              {item.label}
            </a>
          ))}
        </nav>
        <p className="mono">
          {identity.location} · <LocalTime />
        </p>
      </div>
    </>
  )
}
