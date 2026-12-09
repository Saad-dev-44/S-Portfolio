'use client'
/**
 * The playhead. Lenis gives the scroll its weight; every frame this reads where
 * the page is and writes it into the film: which scene, how far into it, how fast.
 * The overlays are driven the same way, without React: each scene gets --u, each
 * cue gets .is-on and --k, so a subtitle or a title card is just CSS reading a number.
 */
import gsap from 'gsap'
import Lenis from 'lenis'
import { reducedMotion } from '@/shell/gl'
import { film, SCENES, timecode, type SceneId } from './film'

let lenis: Lenis | null = null
export const scroller = {
  to(target: string | HTMLElement, opts: { offset?: number; immediate?: boolean } = {}) {
    const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target
    if (!el) return
    if (lenis) lenis.scrollTo(el, { offset: opts.offset ?? 0, duration: 1.6, immediate: opts.immediate })
    else el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' })
  },
  /** jump to a point inside a scene, as a fraction of its length */
  toScene(id: SceneId, u = 0.02) {
    const el = document.querySelector<HTMLElement>(`[data-scene="${id}"]`)
    if (!el) return
    const y = el.offsetTop + Math.max(0, el.offsetHeight - innerHeight) * u
    if (lenis) lenis.scrollTo(y, { duration: 1.2 })
    else scrollTo({ top: y })
  },
  stop: () => lenis?.stop(),
  start: () => lenis?.start(),
}

interface Cue {
  el: HTMLElement
  a: number
  b: number
  on: boolean
}

export function startPlay(root: HTMLElement) {
  const still = reducedMotion()
  const scenes = SCENES.map((s) => root.querySelector<HTMLElement>(`[data-scene="${s.id}"]`))
  const cues: Cue[][] = scenes.map((el) =>
    el
      ? [...el.querySelectorAll<HTMLElement>('[data-cue]')].map((c) => {
          const [a, b] = (c.dataset.cue ?? '0,1').split(',').map(Number)
          return { el: c, a, b, on: false }
        })
      : [],
  )
  const tc = root.querySelector<HTMLElement>('[data-tc]')
  const bar = root.querySelector<HTMLElement>('[data-bar]')
  const flash = root.querySelector<HTMLElement>('[data-flash]')
  const ticks = [...root.querySelectorAll<HTMLElement>('[data-tick]')]
  const speed = root.querySelector<HTMLCanvasElement>('[data-speed]')
  let tops: number[] = []
  let lens: number[] = []
  let total = 1

  const measure = () => {
    tops = scenes.map((el) => (el ? el.offsetTop : 0))
    lens = scenes.map((el) => (el ? Math.max(1, el.offsetHeight - innerHeight) : 1))
    total = Math.max(1, document.documentElement.scrollHeight - innerHeight)
    if (speed) {
      speed.width = Math.round(innerWidth * Math.min(devicePixelRatio, 1.5))
      speed.height = Math.round(innerHeight * Math.min(devicePixelRatio, 1.5))
    }
  }
  measure()

  if (still) {
    root.classList.add('is-still')
    cues.flat().forEach((c) => c.el.classList.add('is-on'))
    film.scene = SCENES.length - 1
    return () => root.classList.remove('is-still')
  }
  root.classList.add('is-motion')

  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, smoothWheel: true, touchMultiplier: 1.4 })
  const raf = (t: number) => lenis?.raf(t * 1000)
  gsap.ticker.add(raf)
  gsap.ticker.lagSmoothing(0)

  let lastScene = -1
  let burst = 0
  const update = () => {
    const y = lenis ? lenis.animatedScroll : scrollY
    // the current scene: the last one whose top we have passed
    let s = 0
    for (let i = 0; i < tops.length; i++) if (y >= tops[i] - 1) s = i
    for (let i = 0; i < SCENES.length; i++) {
      const u = Math.min(1, Math.max(0, (y - tops[i]) / lens[i]))
      film.at[SCENES[i].id] = u
      scenes[i]?.style.setProperty('--u', u.toFixed(4))
    }
    const u = film.at[SCENES[s].id]
    if (s !== lastScene) {
      if (lastScene !== -1 && Math.abs(s - lastScene) === 1) {
        // a cut: one white frame and a burst of speed lines, as the episode would
        flash?.classList.remove('is-on')
        void flash?.offsetWidth
        flash?.classList.add('is-on')
        burst = 1
      }
      root.dataset.now = SCENES[s].id
      ticks.forEach((t) => t.classList.toggle('is-on', t.dataset.tick === SCENES[s].id))
      lastScene = s
    }
    film.scene = s
    film.u = u
    film.p = y / total
    film.vel += ((lenis?.velocity ?? 0) - film.vel) * 0.2
    // the cues of the scene on screen, and of its neighbours so nothing sticks on a fast scroll
    for (let i = Math.max(0, s - 1); i <= Math.min(cues.length - 1, s + 1); i++) {
      const su = film.at[SCENES[i].id]
      for (const c of cues[i]) {
        const on = i === s && su >= c.a && su < c.b
        if (on !== c.on) {
          c.on = on
          c.el.classList.toggle('is-on', on)
        }
        if (on) c.el.style.setProperty('--k', ((su - c.a) / (c.b - c.a)).toFixed(3))
      }
    }
    if (tc) tc.textContent = timecode(Math.min(1, film.p * 1.02))
    if (bar) bar.style.transform = `scaleX(${film.p.toFixed(4)})`
    drawSpeed()
  }

  // speed lines: anime's way of saying fast. They answer the scroll's velocity and every cut.
  const g = speed?.getContext('2d')
  let shown = false
  const drawSpeed = () => {
    if (!g || !speed) return
    burst *= 0.86
    const a = Math.min(0.85, Math.max(0, Math.abs(film.vel) / 90 - 0.3) + burst * 0.55)
    if (a < 0.02) {
      if (shown) g.clearRect(0, 0, speed.width, speed.height)
      shown = false
      return
    }
    shown = true
    const w = speed.width
    const h = speed.height
    g.clearRect(0, 0, w, h)
    g.save()
    g.translate(w / 2, h / 2)
    const R = Math.hypot(w, h) / 2
    const n = 90
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + Math.random() * 0.05
      const inner = R * (0.42 + Math.random() * 0.25)
      const wdt = 0.004 + Math.random() * 0.01
      g.globalAlpha = a * (0.25 + Math.random() * 0.5)
      g.fillStyle = '#fff'
      g.beginPath()
      g.moveTo(Math.cos(ang - wdt) * R * 1.1, Math.sin(ang - wdt) * R * 1.1)
      g.lineTo(Math.cos(ang) * inner, Math.sin(ang) * inner)
      g.lineTo(Math.cos(ang + wdt) * R * 1.1, Math.sin(ang + wdt) * R * 1.1)
      g.fill()
    }
    g.restore()
  }

  gsap.ticker.add(update)
  const ro = new ResizeObserver(() => {
    measure()
    update()
  })
  ro.observe(document.body)
  addEventListener('resize', measure)
  void document.fonts?.ready.then(measure)

  return () => {
    gsap.ticker.remove(update)
    gsap.ticker.remove(raf)
    ro.disconnect()
    removeEventListener('resize', measure)
    lenis?.destroy()
    lenis = null
    root.classList.remove('is-motion')
  }
}
