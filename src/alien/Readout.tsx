'use client'
/** The hero's right column in alien mode: a live readout of the artifact being received. */
import { useEffect, useRef } from 'react'
import { useStore } from '../lib/store'
import { num } from '../lib/format'
import { alienUi } from './store'

export function AlienReadout() {
  const pieces = useStore(alienUi, (s) => s.pieces)
  const facets = useStore(alienUi, (s) => s.facets)
  const sig = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let raf = 0
    const tick = (t: number) => {
      if (sig.current) sig.current.textContent = (98.2 + Math.sin(t / 700) * 1.3 + Math.random() * 0.2).toFixed(2)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <div className="aro">
      <div className="aro__row">
        <span>Artifact</span>
        <b>Khatam lattice · D8</b>
      </div>
      <div className="aro__row">
        <span>Pieces</span>
        <b>{pieces ? num(pieces) : '—'}</b>
      </div>
      <div className="aro__row">
        <span>Facets</span>
        <b>{facets ? num(facets) : '—'}</b>
      </div>
      <div className="aro__row">
        <span>Signal</span>
        <b>
          <span ref={sig}>98.20</span> %
        </b>
      </div>
      <div className="aro__bar" aria-hidden="true">
        <i />
      </div>
      <div className="aro__note">Scroll to pass through it.</div>
    </div>
  )
}
