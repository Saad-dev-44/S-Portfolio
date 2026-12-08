import { useEffect, useState } from 'react'

const LINES = [
  ['booting saad.sys', ''],
  ['mounting systems', '6/6'],
  ['wiring lead radar', 'ok'],
  ['compiling proof', 'ok'],
  ['searching for degree', '0 found — not required'],
]

/** A 1.3s boot sequence. First visit per session only, skippable, skipped for reduced motion. */
export function Boot() {
  const [show, setShow] = useState(() => {
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
      return !sessionStorage.getItem('sb.booted')
    } catch {
      return false
    }
  })
  const [n, setN] = useState(0)
  const [out, setOut] = useState(false)

  useEffect(() => {
    if (!show) return
    try {
      sessionStorage.setItem('sb.booted', '1')
    } catch {
      /* ignore */
    }
    document.documentElement.classList.add('is-booting')
    const timers: number[] = []
    LINES.forEach((_, i) => timers.push(window.setTimeout(() => setN(i + 1), 120 + i * 190)))
    const finish = () => {
      setOut(true)
      document.documentElement.classList.remove('is-booting')
      timers.push(window.setTimeout(() => setShow(false), 700))
    }
    timers.push(window.setTimeout(finish, 120 + LINES.length * 190 + 260))
    const skip = () => finish()
    window.addEventListener('keydown', skip, { once: true })
    window.addEventListener('pointerdown', skip, { once: true })
    return () => {
      timers.forEach(clearTimeout)
      window.removeEventListener('keydown', skip)
      window.removeEventListener('pointerdown', skip)
      document.documentElement.classList.remove('is-booting')
    }
  }, [show])

  if (!show) return null
  return (
    <div className={`boot ${out ? 'is-out' : ''}`} aria-hidden="true">
      <div className="boot__inner">
        {LINES.slice(0, n).map(([a, b], i) => (
          <div key={i} className="boot__line">
            <span className="boot__p">›</span>
            <span>{a}</span>
            <span className="boot__dots" />
            <span className={i === 4 ? 'boot__accent' : 'boot__ok'}>{b}</span>
          </div>
        ))}
        <div className="boot__bar">
          <span style={{ width: `${(n / LINES.length) * 100}%` }} />
        </div>
      </div>
    </div>
  )
}
