import { useEffect, useState } from 'react'
import { ui, useStore } from '../lib/store'
import { leads, computeScore } from '../lib/leads'
import { profile } from '../content/profile'
import { track } from '../lib/leads'
import { IdentitySwitch } from './Identity'

function useClock(tz: string) {
  const fmt = () =>
    new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(new Date())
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
  const [onDark, setOnDark] = useState(false)

  useEffect(() => {
    let raf = 0
    const on = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const h = document.documentElement.scrollHeight - innerHeight
        setProgress(h > 0 ? scrollY / h : 0)
        setScrolled(scrollY > 40)
        // Re-theme the bar when it floats over a dark island (the workshop, the footer).
        const y = (document.querySelector('.nav') as HTMLElement | null)?.offsetHeight ?? 68
        let dark = false
        document.querySelectorAll<HTMLElement>('.section.dark, .footer.dark').forEach((el) => {
          const r = el.getBoundingClientRect()
          if (r.top <= y / 2 && r.bottom >= y / 2) dark = true
        })
        setOnDark(dark)
      })
    }
    on()
    addEventListener('scroll', on, { passive: true })
    addEventListener('resize', on)
    return () => {
      removeEventListener('scroll', on)
      removeEventListener('resize', on)
    }
  }, [])

  return (
    <header className={`nav ${scrolled ? 'is-scrolled' : ''} ${onDark ? 'dark is-on-dark' : ''}`}>
      <div className="nav__progress" style={{ transform: `scaleX(${progress})` }} />
      <div className="nav__inner">
        <a href="#hero" className="nav__brand" data-cursor="home">
          <svg className="nav__mark" viewBox="-12 -12 24 24" aria-hidden="true">
            <path d="M-8,-8H8V8H-8Z" />
            <path d="M0,-11.3L11.3,0L0,11.3L-11.3,0Z" />
          </svg>
          <span className="nav__name">{profile.name}</span>
        </a>

        <div className="nav__mid">
          <IdentitySwitch />
          <span key={label} className="nav__where-v" aria-hidden="true">
            § {label}
          </span>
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
          <button
            className="nav__btn nav__btn--term"
            onClick={() => ui.set({ terminal: true })}
            data-cursor="shell"
            title="Terminal (⌘K)"
          >
            <kbd>⌘K</kbd>
          </button>
          <a href="#contact" className={`nav__cta ${hot ? 'is-hot' : ''}`} data-cursor="let's go">
            <span>{hot ? 'Let’s talk' : 'Start a project'}</span>
            <span className="nav__cta-arrow">→</span>
          </a>
        </div>
      </div>
    </header>
  )
}
