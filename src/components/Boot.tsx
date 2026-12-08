import { useEffect, useState } from 'react'
import { profile } from '../content/profile'

/** One khatam star drawn by hand, a name, then the curtain lifts. First visit per session, skippable. */
export function Boot() {
  const [show, setShow] = useState(() => {
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
      return !sessionStorage.getItem('sb.booted')
    } catch {
      return false
    }
  })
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
    const finish = () => {
      setOut(true)
      document.documentElement.classList.remove('is-booting')
      timers.push(window.setTimeout(() => setShow(false), 950))
    }
    timers.push(window.setTimeout(finish, 1500))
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
        <svg className="boot__star" viewBox="-50 -50 100 100">
          <rect x="-32" y="-32" width="64" height="64" pathLength={1} />
          <rect x="-32" y="-32" width="64" height="64" pathLength={1} transform="rotate(45)" />
          <circle r="15" pathLength={1} />
        </svg>
        <div className="boot__name">{profile.name}</div>
        <div className="boot__cap">One rule · a thousand pieces</div>
      </div>
    </div>
  )
}
