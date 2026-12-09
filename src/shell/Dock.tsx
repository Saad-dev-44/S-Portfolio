'use client'
/** One control for the three of me, skinned by whoever is speaking, plus the card that lands with each switch. */
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { IDENTITIES, identity, switchIdentity, type IdentityId } from '@/lib/identity'
import { loadSite } from './sites'

export function Dock() {
  const id = useStore(identity, (s) => s.id)
  const busy = useStore(identity, (s) => s.busy)
  const i = IDENTITIES.findIndex((x) => x.id === id)
  const pick = (next: IdentityId, e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const at =
      e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    void switchIdentity(next, at, () => loadSite(next))
  }
  return (
    <nav className="dock" aria-label="Which Saad built this site" aria-busy={busy}>
      <span className="dock__label">Built by</span>
      <div className="dock__track" role="radiogroup" aria-label="Builder" style={{ ['--i' as string]: i }}>
        <span className="dock__thumb" aria-hidden="true" />
        {IDENTITIES.map((x) => (
          <button
            key={x.id}
            role="radio"
            aria-checked={x.id === id}
            className={`dock__b ${x.id === id ? 'is-on' : ''}`}
            onClick={(e) => pick(x.id, e)}
            title={`${x.name}: ${x.line}`}
          >
            <span className="dock__g" aria-hidden="true">
              {x.glyph}
            </span>
            {x.short}
          </button>
        ))}
      </div>
    </nav>
  )
}

export function IdentityFx() {
  const id = useStore(identity, (s) => s.id)
  const n = useStore(identity, (s) => s.switches)
  const [show, setShow] = useState(0)
  const last = useRef(n)
  useEffect(() => {
    if (n === last.current) return
    last.current = n
    setShow(n)
    const t = window.setTimeout(() => setShow(0), 2000)
    return () => window.clearTimeout(t)
  }, [n])
  if (!show) return null
  const x = IDENTITIES.find((d) => d.id === id)!
  const k = id === 'human' ? 'Built by' : id === 'psycho' ? 'Case reopened' : 'Signal source'
  return (
    <div className={`idfx idfx--${id}`} key={show} aria-hidden="true">
      {id === 'alien' && (
        <>
          <i className="idfx__ring" />
          <i className="idfx__ring" />
          <i className="idfx__ring" />
        </>
      )}
      <div className="idfx__card">
        <span className="idfx__k">{k}</span>
        <span className="idfx__n">{x.name}</span>
        <i className="idfx__rule" />
      </div>
    </div>
  )
}
