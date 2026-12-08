import { useEffect, useState } from 'react'
import { ui, useStore } from '../lib/store'
import { leads, computeScore } from '../lib/leads'
import { profile } from '../content/profile'
import { track } from '../lib/leads'

function useClock(tz: string) {
  const fmt = () => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(new Date())
  const [t, setT] = useState(fmt)
  useEffect(() => {
    const i = window.setInterval(() => setT(fmt()), 15000)
    return () => clearInterval(i)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return t
}

export function Nav() {
  const xray = useStore(ui, (s) => s.xray)
  const label = useStore(ui, (s) => s.sectionLabel)
  const hot = useStore(leads, (s) => computeScore(s).total >= 50)
  const time = useClock(profile.timezone)
  const [progress, setProgress] = useState(0)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    let raf = 0
    const on = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const h = document.documentElement.scrollHeight - innerHeight
        setProgress(h > 0 ? scrollY / h : 0)
        setScrolled(scrollY > 40)
      })
    }
    on()
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [])

  return (
    <header className={`nav ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="nav__progress" style={{ transform: `scaleX(${progress})` }} />
      <div className="nav__inner">
        <a href="#hero" className="nav__brand" data-cursor="home">
          <span className="nav__mark">
            S<i>/</i>B
          </span>
          <span className="nav__name">{profile.name}</span>
        </a>

        <div className="nav__where" aria-hidden="true">
          <span className="nav__where-k">§</span>
          <span key={label} className="nav__where-v">{label}</span>
        </div>

        <div className="nav__right">
          <span className="nav__clock" title={`Local time in ${profile.location}`}>
            <span className="led led--ok" /> {profile.locationCode} · {time}
          </span>
          <button
            className={`nav__btn ${xray ? 'is-on' : ''}`}
            onClick={() => {
              const on = !ui.get().xray
              ui.set({ xray: on })
              if (on) track.flag('xray', 'Turned on X-Ray mode')
            }}
            data-cursor={xray ? 'exit x-ray' : 'x-ray'}
            aria-pressed={xray}
            title="X-Ray mode (X)"
          >
            <kbd>X</kbd>
            <span>X-Ray</span>
          </button>
          <button className="nav__btn nav__btn--term" onClick={() => ui.set({ terminal: true })} data-cursor="shell" title="Terminal (⌘K)">
            <kbd>⌘K</kbd>
          </button>
          <a href="#contact" className={`nav__cta ${hot ? 'is-hot' : ''}`} data-cursor="let's go">
            <span>{hot ? 'Let’s talk' : 'Hire me'}</span>
            <span className="nav__cta-arrow">→</span>
          </a>
        </div>
      </div>
    </header>
  )
}
