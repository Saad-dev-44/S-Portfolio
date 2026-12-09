'use client'
/**
 * The switch between the three of me, and the name card that lands with each.
 */
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store'
import { IDENTITIES, identity, switchIdentity, type IdentityId } from '../lib/identity'
import { track } from '../lib/leads'

export function IdentitySwitch() {
  const id = useStore(identity, (s) => s.id)
  const i = IDENTITIES.findIndex((x) => x.id === id)
  const pick = (next: IdentityId, e: React.MouseEvent) => {
    if (next === id) return
    track.flag(`identity-${next}`, `Switched to ${IDENTITIES.find((x) => x.id === next)!.name}`)
    switchIdentity(next, { x: e.clientX, y: e.clientY })
  }
  return (
    <div className="idsw" role="radiogroup" aria-label="Which Saad" style={{ ['--i' as string]: i }}>
      <span className="idsw__thumb" aria-hidden="true" />
      {IDENTITIES.map((x) => (
        <button
          key={x.id}
          role="radio"
          aria-checked={x.id === id}
          className={`idsw__b ${x.id === id ? 'is-on' : ''}`}
          onClick={(e) => pick(x.id, e)}
          data-cursor={x.short.toLowerCase()}
          title={`${x.name} — ${x.line}`}
        >
          <span className="idsw__g" aria-hidden="true">
            {x.glyph}
          </span>
          <span className="idsw__t">{x.short}</span>
        </button>
      ))}
    </div>
  )
}

/** Lands on every switch: who you are now talking to. */
export function IdentityCard() {
  const id = useStore(identity, (s) => s.id)
  const n = useStore(identity, (s) => s.switches)
  const [show, setShow] = useState(0)
  const last = useRef(n)
  useEffect(() => {
    if (n === last.current) return
    last.current = n
    setShow(n)
    const t = window.setTimeout(() => setShow(0), 1900)
    return () => window.clearTimeout(t)
  }, [n])
  if (!show) return null
  const x = IDENTITIES.find((d) => d.id === id)!
  return (
    <div className={`idcard idcard--${id}`} key={show} aria-hidden="true">
      <span className="idcard__k">Now speaking</span>
      <span className="idcard__n">{x.name}</span>
      <span className="idcard__l">{x.line}</span>
    </div>
  )
}
