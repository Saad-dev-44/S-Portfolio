import { useEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store'
import { leads, computeScore, stageOf } from '../lib/leads'
import { useTween } from '../lib/hooks'
import { scrollToId } from '../lib/scroll'

/** Always-on lead score readout. The site is scoring you — openly. */
export function LeadPill() {
  const s = useStore(leads, (x) => x)
  const { total } = computeScore(s)
  const st = stageOf(total)
  const shown = useTween(total, 5)
  const [visible, setVisible] = useState(false)
  const [flash, setFlash] = useState<string | null>(null)
  const lastLen = useRef(0)

  useEffect(() => {
    const on = () => setVisible(scrollY > innerHeight * 0.7)
    on()
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [])

  useEffect(() => {
    if (s.events.length > lastLen.current) {
      const e = s.events[s.events.length - 1]
      lastLen.current = s.events.length
      if (e.pts > 0 || e.kind === 'stage') {
        setFlash(e.kind === 'stage' ? e.label : `+${e.pts}  ${e.label}`)
        const t = window.setTimeout(() => setFlash(null), 2600)
        return () => clearTimeout(t)
      }
    }
  }, [s.events])

  return (
    <button
      className={`leadpill ${visible ? 'is-visible' : ''} stage-${st.name.replace(/\W/g, '').toLowerCase()}`}
      onClick={() => scrollToId('sys-leadradar')}
      data-cursor="why?"
      aria-label={`Your lead score is ${total} out of 100, stage ${st.name}. Open Lead Radar.`}
    >
      <span className="leadpill__ring">
        <svg viewBox="0 0 36 36">
          <circle cx="18" cy="18" r="15" className="leadpill__track" />
          <circle cx="18" cy="18" r="15" className="leadpill__arc" style={{ strokeDashoffset: 94.25 * (1 - shown / 100) }} />
        </svg>
        <b>{Math.round(shown)}</b>
      </span>
      <span className="leadpill__text">
        <span className="leadpill__k">Your lead score</span>
        <span className="leadpill__v">{st.name}</span>
      </span>
      <span className={`leadpill__flash ${flash ? 'is-on' : ''}`}>{flash}</span>
    </button>
  )
}
