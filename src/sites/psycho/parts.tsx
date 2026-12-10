'use client'
/** The room's instruments: the typewriter voice, the subject's pulse, the signature pad. */
import { useEffect, useRef, useState } from 'react'
import { prefersReduced } from '../shared'
import type { Traits } from './traits'

/** Typed, one letter at a time, like someone is writing it as you watch. */
export function Typed({ text }: { text: string }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (prefersReduced()) {
      const t = window.setTimeout(() => setN(text.length), 0)
      return () => window.clearTimeout(t)
    }
    let i = 0
    const iv = window.setInterval(() => {
      i++
      setN(i)
      if (i >= text.length) window.clearInterval(iv)
    }, 28)
    return () => window.clearInterval(iv)
  }, [text])
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{text.slice(0, n)}</span>
    </>
  )
}

/** The heartbeat of the subject: rate rises with how fast they move. */
export function Pulse({ t }: { t: React.RefObject<Traits> }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const bpm = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const c = cv.current
    if (!c) return
    const g = c.getContext('2d')!
    const W = (c.width = 220)
    const H = (c.height = 44)
    const ys = new Array(W).fill(H / 2)
    let phase = 0
    let raf = 0
    let last = performance.now()
    let shown = 62
    const beat = (p: number) => {
      // a crude QRS complex
      if (p < 0.04) return -p * 60
      if (p < 0.07) return 18 - (p - 0.04) * 900
      if (p < 0.1) return -9 + (p - 0.07) * 300
      if (p > 0.3 && p < 0.42) return -Math.sin(((p - 0.3) / 0.12) * Math.PI) * 5
      return 0
    }
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const T = t.current
      const target = 62 + Math.min(90, (T?.speed ?? 0) / 40 + (T?.scrollSpeed ?? 0) / 120)
      shown += (target - shown) * Math.min(1, dt * 1.5)
      phase = (phase + dt * (shown / 60)) % 1
      ys.shift()
      ys.push(H / 2 - beat(phase))
      g.clearRect(0, 0, W, H)
      g.strokeStyle = '#ff1f1f'
      g.lineWidth = 1.5
      g.shadowColor = '#ff1f1f'
      g.shadowBlur = 6
      g.beginPath()
      ys.forEach((y, x) => (x ? g.lineTo(x, y) : g.moveTo(x, y)))
      g.stroke()
      if (bpm.current) bpm.current.textContent = String(Math.round(shown))
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [t])
  return (
    <div className="ps-pulse">
      <canvas ref={cv} aria-hidden="true" />
      <span>
        <b ref={bpm}>62</b> bpm
      </span>
    </div>
  )
}

/** Sign here. */
export function Signature({ onChange }: { onChange: (data: string) => void }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const [signed, setSigned] = useState(false)
  useEffect(() => {
    const c = cv.current
    if (!c) return
    const r = c.getBoundingClientRect()
    const d = Math.min(2, devicePixelRatio || 1)
    c.width = r.width * d
    c.height = r.height * d
    const g = c.getContext('2d')!
    g.scale(d, d)
    g.strokeStyle = '#ff1f1f'
    g.lineWidth = 2.2
    g.lineCap = 'round'
    g.lineJoin = 'round'
    let down = false
    const pos = (e: PointerEvent) => {
      const b = c.getBoundingClientRect()
      return [e.clientX - b.left, e.clientY - b.top] as const
    }
    const start = (e: PointerEvent) => {
      down = true
      c.setPointerCapture(e.pointerId)
      const [x, y] = pos(e)
      g.beginPath()
      g.moveTo(x, y)
    }
    const move = (e: PointerEvent) => {
      if (!down) return
      const [x, y] = pos(e)
      g.lineTo(x, y)
      g.stroke()
    }
    const end = () => {
      if (!down) return
      down = false
      setSigned(true)
      onChange(c.toDataURL('image/png'))
    }
    c.addEventListener('pointerdown', start)
    c.addEventListener('pointermove', move)
    c.addEventListener('pointerup', end)
    c.addEventListener('pointercancel', end)
    return () => {
      c.removeEventListener('pointerdown', start)
      c.removeEventListener('pointermove', move)
      c.removeEventListener('pointerup', end)
      c.removeEventListener('pointercancel', end)
    }
  }, [onChange])
  const clear = () => {
    const c = cv.current
    if (!c) return
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height)
    setSigned(false)
    onChange('')
  }
  return (
    <div className={`ps-sign ${signed ? 'is-signed' : ''}`}>
      <canvas ref={cv} aria-label="Signature pad: draw your signature" role="img" />
      <span className="ps-sign__x" aria-hidden="true">
        ✕ sign here
      </span>
      {signed && (
        <button type="button" onClick={clear}>
          Clear
        </button>
      )}
    </div>
  )
}


/** Word-wrap on a canvas. */
export function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, lh: number) {
  let line = ''
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (g.measureText(next).width > w && line) {
      g.fillText(line, x, y)
      y += lh
      line = word
    } else line = next
  }
  g.fillText(line, x, y)
}
