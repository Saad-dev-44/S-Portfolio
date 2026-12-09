import { useEffect, useMemo, useRef, useState } from 'react'
import { profile } from '../content/profile'
import { Field, hankin, pathOf } from '../zellige/ornament'
import { archFor, archPath } from '../zellige/gl'

/** GPU name, if the browser is willing to say. Read once, context released. */
function gpu(): string {
  try {
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl')
    if (!gl) return 'no webgl'
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const raw = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER))
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    const clean = raw
      .replace(/^ANGLE \((.*)\)$/, '$1')
      .replace(/Direct3D.*$|OpenGL.*$|vs_\d.*$|\(0x[0-9a-f]+\)/gi, '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
    return (clean[1] ?? clean[0] ?? 'unknown').slice(0, 28)
  } catch {
    return 'withheld'
  }
}

/**
 * The intake. Everything here is read from this device, by this tab — and
 * goes nowhere. The last line is the point.
 */
function profileVisitor(): [string, string][] {
  const n = navigator as Navigator & { deviceMemory?: number }
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'unknown'
  const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const hw = [
    n.hardwareConcurrency ? `${n.hardwareConcurrency} cores` : null,
    n.deviceMemory ? `≥${n.deviceMemory} GB` : null,
  ]
    .filter(Boolean)
    .join(' · ')
  return [
    ['display', `${screen.width} × ${screen.height} · @${Math.round(devicePixelRatio * 100) / 100}x`],
    ['local time', `${time} · ${tz.split('/').pop()?.replace(/_/g, ' ')}`],
    ['hardware', hw || 'withheld'],
    ['graphics', gpu()],
    ['language', n.language || 'unknown'],
    ['transmitted', '0 bytes'],
  ]
}

const KHATAM = hankin(8, 40, 67.5)
const STAR = pathOf(KHATAM.star)
const OCT = pathOf(KHATAM.V)

const LOAD = 2350 // ms of "loading"
const OPEN = 1150 // ms for the doors

/**
 * The stage entrance: a workshop gate tiled in zellige. The workshop boots
 * behind it, then the doors swing open onto the hero. First visit per
 * session; any key or click walks straight in.
 */
export function Boot() {
  const [show, setShow] = useState(() => {
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
      return !sessionStorage.getItem('sb.booted')
    } catch {
      return false
    }
  })
  const [phase, setPhase] = useState<'load' | 'open'>('load')
  const [lines, setLines] = useState(0)
  const [LINES] = useState(() => (show ? profileVisitor() : []))
  const pctRef = useRef<HTMLSpanElement>(null)
  const barRef = useRef<HTMLSpanElement>(null)
  const cell = typeof window !== 'undefined' && window.innerWidth < 640 ? 78 : 118
  const arch = useMemo(() => {
    const a = archFor(700, 1000)
    return [archPath(a, 700, 1000, 0, 64), archPath(a, 700, 1000, 16, 64)]
  }, [])

  useEffect(() => {
    if (!show) return
    try {
      sessionStorage.setItem('sb.booted', '1')
    } catch {
      /* ignore */
    }
    document.documentElement.classList.add('is-booting')
    const timers: number[] = []
    let raf = 0
    let done = false
    const t0 = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / LOAD)
      const e = 1 - Math.pow(1 - p, 2.2)
      if (pctRef.current) pctRef.current.textContent = String(Math.round(e * 100)).padStart(3, '0')
      if (barRef.current) barRef.current.style.transform = `scaleX(${e})`
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    LINES.forEach((_, i) => timers.push(window.setTimeout(() => setLines(i + 1), 200 + i * 330)))
    const open = () => {
      if (done) return
      done = true
      cancelAnimationFrame(raf)
      setLines(LINES.length)
      setPhase('open')
      document.documentElement.classList.remove('is-booting')
      timers.push(window.setTimeout(() => setShow(false), OPEN + 150))
    }
    timers.push(window.setTimeout(open, LOAD + 200))
    const skip = () => open()
    window.addEventListener('keydown', skip, { once: true })
    window.addEventListener('pointerdown', skip, { once: true })
    return () => {
      timers.forEach(clearTimeout)
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', skip)
      window.removeEventListener('pointerdown', skip)
      document.documentElement.classList.remove('is-booting')
    }
  }, [show, LINES])

  if (!show) return null
  return (
    <div className={`gate dark is-${phase}`} aria-hidden="true">
      {(['l', 'r'] as const).map((side) => (
        <div key={side} className={`gate__door gate__door--${side}`}>
          <Field cell={cell} className="gate__field" />
          <svg className="gate__arch" viewBox="0 0 700 1000" preserveAspectRatio="xMidYMax meet">
            <path d={arch[1]} />
            <path d={arch[0]} />
          </svg>
        </div>
      ))}
      <span className="gate__seam" />

      <div className="gate__center">
        <svg className="boot__star" viewBox="-50 -50 100 100">
          <path d={OCT} pathLength={1} />
          <path d={STAR} pathLength={1} />
          <circle r="13" pathLength={1} />
        </svg>
        <div className="boot__name">{profile.name}</div>
        <div className="boot__cap">Observation in progress · nothing leaves this tab</div>
      </div>

      <div className="gate__load">
        <ul>
          {LINES.slice(0, lines).map(([l, r]) => (
            <li key={l}>
              <span>› {l}</span>
              <b>{r}</b>
            </li>
          ))}
        </ul>
        <div className="gate__bar">
          <span ref={barRef} />
        </div>
        <div className="gate__meta">
          <span>
            <span ref={pctRef}>000</span>%
          </span>
          <span>any key · you are expected</span>
        </div>
      </div>
    </div>
  )
}
