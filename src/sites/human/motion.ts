'use client'
/**
 * The human's motion system: Lenis for weight, GSAP for choreography.
 * One rule: motion explains something or it does not happen. Everything is set up
 * and torn down with the site, so switching identities leaves nothing behind.
 */
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import Lenis from 'lenis'
import { reducedMotion } from '@/shell/gl'
import { pose, ready } from './stage'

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

const HERO = { wide: { x: 1.3, y: 0.02, s: 0.95 }, narrow: { x: 0, y: 0.78, s: 0.58 } }

export function startMotion(root: HTMLElement) {
  const reduce = reducedMotion()
  const raf = (t: number) => lenis?.raf(t * 1000)
  const offs: (() => void)[] = []
  const wide0 = matchMedia('(min-width: 1000px)').matches
  Object.assign(pose, wide0 ? HERO.wide : HERO.narrow, { spread: 0, focus: -1, on: true })

  if (reduce) {
    root.classList.add('is-still')
    ready.then(() => {})
    return () => root.classList.remove('is-still')
  }
  root.classList.add('is-motion')
  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.95, smoothWheel: true })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add(raf)
  gsap.ticker.lagSmoothing(0)

  const nav = root.querySelector<HTMLElement>('[data-nav]')
  const row = root.querySelector<HTMLElement>('[data-row]')
  const loop = row ? gsap.to(row, { xPercent: -50, repeat: -1, duration: 32, ease: 'none' }) : null
  lenis.on('scroll', (l: Lenis) => {
    // the nav steps aside while you read down, and comes back the moment you look up
    nav?.classList.toggle('is-away', l.direction === 1 && l.scroll > 400)
    // the marquee runs with your scroll: faster when you are, backwards when you go back up
    if (loop) {
      const v = l.velocity
      gsap.to(loop, {
        timeScale: (v < 0 ? -1 : 1) * Math.min(7, 1 + Math.abs(v) * 0.25),
        duration: 0.25,
        overwrite: true,
      })
    }
  })

  const ctx = gsap.context(() => {
    // ── reveals ────────────────────────────────────────────────────────
    gsap.utils.toArray<HTMLElement>('[data-rise]').forEach((el) => {
      gsap.from(el, {
        y: 40,
        opacity: 0,
        duration: 1.1,
        ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true },
      })
    })
    gsap.utils.toArray<HTMLElement>('[data-stagger]').forEach((el) => {
      gsap.from(el.children, {
        y: 30,
        opacity: 0,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.06,
        scrollTrigger: { trigger: el, start: 'top 86%', once: true },
      })
    })
    // the chain: my line draws through every step; the others stop where they stop
    const chain = root.querySelector<HTMLElement>('[data-chain]')
    if (chain) {
      const tl = gsap.timeline({ scrollTrigger: { trigger: chain, start: 'top 75%', end: 'bottom 55%', scrub: 0.6 } })
      tl.fromTo(chain.querySelectorAll('[data-run]'), { scaleX: 0 }, { scaleX: 1, ease: 'none', stagger: 0.08 })
      tl.fromTo(chain.querySelector('[data-me]'), { scaleX: 0 }, { scaleX: 1, ease: 'none' }, 0)
    }
    // the manifesto: words light up as you read them
    gsap.utils.toArray<HTMLElement>('[data-read]').forEach((el) => {
      const split = SplitText.create(el, { type: 'words' })
      gsap.fromTo(
        split.words,
        { opacity: 0.14 },
        {
          opacity: 1,
          stagger: 0.05,
          ease: 'none',
          scrollTrigger: { trigger: el, start: 'top 78%', end: 'bottom 42%', scrub: true },
        },
      )
    })
    // the name at the bottom of the page stands up letter by letter
    const big = root.querySelector<HTMLElement>('[data-bigname]')
    if (big) {
      const split = SplitText.create(big, { type: 'chars', mask: 'chars' })
      gsap.from(split.chars, {
        yPercent: 105,
        ease: 'expo.out',
        stagger: 0.035,
        duration: 1.3,
        scrollTrigger: { trigger: big, start: 'top 95%', once: true },
      })
    }
    // the dark room: the nav goes dark with it
    const show = root.querySelector<HTMLElement>('[data-show]')
    if (show)
      ScrollTrigger.create({
        trigger: show,
        start: 'top 64px',
        end: 'bottom 64px',
        toggleClass: { targets: root, className: 'is-dark-zone' },
      })
  }, root)

  // ── the hero comes in once the curtain is up ─────────────────────────
  let alive = true
  ready.then(() => {
    if (!alive) return
    ctx.add(() => {
      const title = root.querySelector<HTMLElement>('[data-split]')
      if (title) {
        const split = SplitText.create(title, { type: 'lines,words', mask: 'lines', linesClass: 'hs-line' })
        gsap.from(split.words, { yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: 0.05, delay: 0.05 })
      }
      gsap.from('[data-hero-fade]', {
        y: 22,
        opacity: 0,
        duration: 1.1,
        ease: 'power3.out',
        stagger: 0.08,
        delay: 0.45,
      })
      gsap.from(pose, { s: pose.s * 0.55, duration: 2.4, ease: 'expo.out' })
    })
  })

  // ── the stage: one object, moved by the scroll ───────────────────────
  const mm = gsap.matchMedia()
  mm.add({ wide: '(min-width: 1000px)', narrow: '(max-width: 999px)' }, (c) => {
    const wide = !!c.conditions?.wide
    const h = wide ? HERO.wide : HERO.narrow
    Object.assign(pose, h)
    const manifesto = root.querySelector('[data-manifesto]')
    const practice = root.querySelector<HTMLElement>('[data-practice]')
    const marquee = root.querySelector('[data-marquee]')
    const stage = root.querySelector('[data-stage]')

    if (manifesto)
      gsap.fromTo(
        pose,
        { ...h, spread: 0 },
        {
          x: 0,
          y: 0,
          s: wide ? 1.3 : 0.95,
          spread: 1,
          ease: 'none',
          scrollTrigger: { trigger: manifesto, start: 'top bottom', end: 'center center', scrub: 1 },
        },
      )
    // a veil over the glass while you read, so the words win
    if (manifesto && stage)
      gsap.fromTo(
        stage,
        { '--veil': 0 },
        {
          '--veil': 0.6,
          ease: 'none',
          scrollTrigger: { trigger: manifesto, start: 'top 60%', end: 'top top', scrub: true },
        },
      )

    if (practice && wide) {
      gsap.fromTo(
        pose,
        { x: 0, y: 0, s: 1.3, spread: 1 },
        {
          x: -1.6,
          y: -0.05,
          s: 0.84,
          spread: 0,
          ease: 'none',
          immediateRender: false,
          scrollTrigger: { trigger: practice, start: 'top bottom', end: 'top top', scrub: 1 },
        },
      )
      if (stage)
        gsap.fromTo(
          stage,
          { '--veil': 0.6 },
          {
            '--veil': 0,
            ease: 'none',
            immediateRender: false,
            scrollTrigger: { trigger: practice, start: 'top 70%', end: 'top top', scrub: true },
          },
        )
      // one discipline at a time: its ring turns to face you
      const panels = gsap.utils.toArray<HTMLElement>('[data-pp]', practice)
      const segs = gsap.utils.toArray<HTMLElement>('[data-seg]', practice)
      gsap.set(panels.slice(1), { autoAlpha: 0, y: 70 })
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: practice,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.6,
          onUpdate: (s) => (pose.focus = Math.min(3, Math.floor(s.progress * 4))),
          onLeave: () => (pose.focus = -1),
          onLeaveBack: () => (pose.focus = -1),
        },
      })
      segs.forEach((s, i) => tl.fromTo(s, { scaleX: 0 }, { scaleX: 1, duration: 1, ease: 'none' }, i))
      for (let i = 1; i < panels.length; i++) {
        tl.to(panels[i - 1], { autoAlpha: 0, y: -70, duration: 0.3, ease: 'power2.in' }, i - 0.22)
        tl.to(panels[i], { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, i - 0.02)
      }
    }

    // the object leaves the stage before the dark room
    const exitAt = wide ? marquee : practice
    if (stage && exitAt)
      gsap.fromTo(
        stage,
        { autoAlpha: 1 },
        {
          autoAlpha: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: exitAt,
            start: 'top 85%',
            end: 'top 30%',
            scrub: true,
            onUpdate: (s) => (pose.on = s.progress < 0.999),
          },
        },
      )

    // the proof: a horizontal reel, pinned, that you scroll through
    const show = root.querySelector<HTMLElement>('[data-show]')
    const track = show?.querySelector<HTMLElement>('[data-track]')
    if (show && track && wide) {
      const dist = () => Math.max(0, track.scrollWidth - innerWidth)
      const reel = gsap.to(track, {
        x: () => -dist(),
        ease: 'none',
        scrollTrigger: {
          trigger: show,
          start: 'top top',
          end: () => `+=${dist()}`,
          pin: show.querySelector('.hs-show__pin'),
          scrub: 0.8,
          invalidateOnRefresh: true,
        },
      })
      gsap.fromTo(
        show.querySelector('[data-show-bar]'),
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: { trigger: show, start: 'top top', end: () => `+=${dist()}`, scrub: true },
        },
      )
      gsap.utils.toArray<HTMLElement>('.hs-slide', show).forEach((sl) => {
        gsap.from(sl.querySelector('.hs-slide__copy'), {
          x: 160,
          opacity: 0,
          ease: 'none',
          scrollTrigger: { trigger: sl, containerAnimation: reel, start: 'left 95%', end: 'left 45%', scrub: true },
        })
        gsap.fromTo(
          sl.querySelector('.hs-slide__poster'),
          { scale: 0.86, rotate: 2 },
          {
            scale: 1,
            rotate: 0,
            ease: 'none',
            scrollTrigger: { trigger: sl, containerAnimation: reel, start: 'left 100%', end: 'left 30%', scrub: true },
          },
        )
      })
      const title = show.querySelector<HTMLElement>('[data-show-title]')
      if (title) {
        const split = SplitText.create(title, { type: 'lines', mask: 'lines' })
        gsap.from(split.lines, {
          yPercent: 110,
          duration: 1.2,
          ease: 'expo.out',
          stagger: 0.1,
          scrollTrigger: { trigger: show, start: 'top 70%', once: true },
        })
      }
    }
    return () => {
      pose.focus = -1
      pose.on = true
    }
  })

  // ── hand-feel: buttons lean toward the pointer ───────────────────────
  root.querySelectorAll<HTMLElement>('[data-magnet]').forEach((el) => {
    const mv = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      gsap.to(el, {
        x: (e.clientX - r.left - r.width / 2) * 0.25,
        y: (e.clientY - r.top - r.height / 2) * 0.35,
        duration: 0.5,
        ease: 'power3.out',
      })
    }
    const out = () => gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)' })
    el.addEventListener('pointermove', mv)
    el.addEventListener('pointerleave', out)
    offs.push(() => {
      el.removeEventListener('pointermove', mv)
      el.removeEventListener('pointerleave', out)
    })
  })
  // cards light where you point
  const light = (e: PointerEvent) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>('.hs-offer, .hs-own, .hs-row')
    if (!card) return
    const r = card.getBoundingClientRect()
    card.style.setProperty('--mx', `${e.clientX - r.left}px`)
    card.style.setProperty('--my', `${e.clientY - r.top}px`)
  }
  root.addEventListener('pointermove', light)

  // fonts and the lazy 3D change heights: measure again once they land
  const refresh = () => ScrollTrigger.refresh()
  document.fonts?.ready.then(refresh)
  const late = window.setTimeout(refresh, 1500)

  return () => {
    alive = false
    clearTimeout(late)
    offs.forEach((f) => f())
    root.removeEventListener('pointermove', light)
    loop?.kill()
    mm.revert()
    ctx.revert()
    ScrollTrigger.getAll().forEach((t) => t.kill())
    gsap.ticker.remove(raf)
    lenis?.destroy()
    lenis = null
    root.classList.remove('is-motion', 'is-dark-zone')
  }
}
