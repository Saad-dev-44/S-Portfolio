'use client'
/**
 * The room's stagecraft: the lamp coming on, the guided tour he gives you,
 * the light that follows your hand, and the UV torch that shows what he wrote
 * in invisible ink. All of it is pointer maths on CSS variables: no re-renders.
 */
import { useEffect, useState } from 'react'
import { flyTo } from './board'

export interface TourStep {
  say: string
  x: number
  y: number
  /** scale, as a function of the viewport */
  s: () => number
  hold: number
}

export const wantsTour = () => {
  try {
    return !sessionStorage.getItem('ps-tour') && !matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

/** The lamp flickers on, then he walks you round the wall, narrating. Any key, click or scroll skips. */
export function Intro({ steps, onDone }: { steps: TourStep[]; onDone: () => void }) {
  const [i, setI] = useState(-1)
  useEffect(() => {
    const ts: number[] = []
    let t = 1700
    steps.forEach((s, k) => {
      ts.push(
        window.setTimeout(() => {
          setI(k)
          flyTo(s.x, s.y, s.s(), 2)
        }, t),
      )
      t += s.hold
    })
    ts.push(window.setTimeout(onDone, t))
    let armed = false
    const arm = window.setTimeout(() => (armed = true), 400)
    const skip = () => armed && onDone()
    addEventListener('keydown', skip)
    addEventListener('pointerdown', skip)
    addEventListener('wheel', skip, { passive: true })
    return () => {
      ts.forEach(clearTimeout)
      clearTimeout(arm)
      removeEventListener('keydown', skip)
      removeEventListener('pointerdown', skip)
      removeEventListener('wheel', skip)
    }
  }, [steps, onDone])

  return (
    <div className="ps-intro" aria-live="polite">
      <i className="ps-intro__dark" aria-hidden="true" />
      {i >= 0 && (
        <p className="ps-intro__say">
          <Typed key={i} text={steps[i].say} />
        </p>
      )}
      <button className="ps-intro__skip">Skip the tour ›</button>
    </div>
  )
}

function Typed({ text }: { text: string }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setN((x) => (x >= text.length ? x : x + 1)), 28)
    return () => clearInterval(id)
  }, [text])
  return (
    <>
      <span>{text.slice(0, n)}</span>
      <span className="ps-intro__ghost" aria-hidden="true">
        {text.slice(n)}
      </span>
    </>
  )
}

/**
 * The lamp follows your hand and every shadow on the wall swings away from it.
 * With the UV torch on, the ink he hid on the wall shows inside the beam.
 */
export function useLamp(root: React.RefObject<HTMLElement | null>, uv: boolean) {
  useEffect(() => {
    const el = root.current
    if (!el) return
    let raf = 0
    let px = innerWidth / 2
    let py = innerHeight * 0.4
    const paint = () => {
      raf = 0
      const nx = px / innerWidth
      const ny = py / innerHeight
      el.style.setProperty('--lx', `${(nx * 100).toFixed(1)}%`)
      el.style.setProperty('--ly', `${(ny * 100).toFixed(1)}%`)
      el.style.setProperty('--sx', (nx * 2 - 1).toFixed(3))
      el.style.setProperty('--sy', (ny * 2 - 1).toFixed(3))
      if (!uv) return
      el.style.setProperty('--ux', `${px}px`)
      el.style.setProperty('--uy', `${py}px`)
      el.querySelectorAll<HTMLElement>('.ps-ink').forEach((ink) => {
        const r = ink.getBoundingClientRect()
        const k = ink.offsetWidth ? r.width / ink.offsetWidth : 1
        ink.style.setProperty('--mx', `${(px - r.left) / k}px`)
        ink.style.setProperty('--my', `${(py - r.top) / k}px`)
        ink.style.setProperty('--mr', `${170 / k}px`)
      })
    }
    const move = (e: PointerEvent) => {
      px = e.clientX
      py = e.clientY
      if (!raf) raf = requestAnimationFrame(paint)
    }
    paint()
    el.addEventListener('pointermove', move)
    // the camera can move under a still hand: keep the beam honest
    const keep = uv ? window.setInterval(() => !raf && (raf = requestAnimationFrame(paint)), 120) : 0
    return () => {
      el.removeEventListener('pointermove', move)
      cancelAnimationFrame(raf)
      clearInterval(keep)
    }
  }, [root, uv])
}
