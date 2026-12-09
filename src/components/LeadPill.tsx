import { useEffect, useState } from 'react'
import { useStore } from '../lib/store'
import { leads, computeScore, stageOf } from '../lib/leads'
import { useTween } from '../lib/hooks'
import { scrollToId } from '../lib/scroll'
import { hankin, pathOf } from '../zellige/ornament'

const STAR = pathOf(hankin(8, 17.5, 52).star)

/** Always-on lead score readout. The site is scoring you — openly. */
export function LeadPill() {
  const s = useStore(leads, (x) => x)
  const { total } = computeScore(s)
  const st = stageOf(total)
  const shown = useTween(total, 5)
  const [visible, setVisible] = useState(false)
  const [flash, setFlash] = useState<{ text: string; on: boolean }>({ text: '', on: false })

  useEffect(() => {
    const on = () => setVisible(scrollY > innerHeight * 0.7)
    on()
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [])

  // Flash each new scoring event, straight from the store.
  useEffect(() => {
    let seen = leads.get().events.length
    let t = 0
    const unsub = leads.subscribe(() => {
      const ev = leads.get().events
      if (ev.length <= seen) return
      seen = ev.length
      const e = ev[ev.length - 1]
      if (!(e.pts > 0 || e.kind === 'stage')) return
      setFlash({ text: e.kind === 'stage' ? e.label : `+${e.pts}  ${e.label}`, on: true })
      clearTimeout(t)
      t = window.setTimeout(() => setFlash((f) => ({ ...f, on: false })), 2600)
    })
    return () => {
      unsub()
      clearTimeout(t)
    }
  }, [])

  return (
    <button
      className={`leadpill ${visible ? 'is-visible' : ''} stage-${st.name.replace(/\W/g, '').toLowerCase()}`}
      onClick={() => scrollToId('sys-leadradar')}
      data-cursor="why?"
      aria-label={`Your lead score is ${total} out of 100, stage ${st.name}. Open Lead Radar.`}
    >
      <span className="leadpill__ring">
        <svg viewBox="-19 -19 38 38">
          <path d={STAR} className="leadpill__track" />
          <path d={STAR} className="leadpill__arc" pathLength={100} style={{ strokeDashoffset: 100 - shown }} />
        </svg>
        <b>{Math.round(shown)}</b>
      </span>
      <span className="leadpill__text">
        <span className="leadpill__k">Your lead score</span>
        <span className="leadpill__v">{st.name}</span>
      </span>
      <span className={`leadpill__flash ${flash.on ? 'is-on' : ''}`}>{flash.text}</span>
    </button>
  )
}
