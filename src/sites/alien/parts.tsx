'use client'
/** The organism's senses and its language: encrypted words, base-six numerals, a scan of your machine. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { createStore, useStore } from '@/lib/store'
import { prefersReduced } from '../shared'

const GLYPHS = '⏃⏚☊⎅⟒⎎☌⊑⟟⟊☍⌰⋔⋏⍜⌿⍾⍀⌇⏁⎍⎐⍙⌖⊬⋉'
const NOISE = '⟟⌖⍜⋔⏁⍀☍⊑⟊⎐'
export function cipher(s: string) {
  let o = ''
  for (const ch of s) {
    const i = ch.toLowerCase().charCodeAt(0) - 97
    o += i >= 0 && i < 26 ? GLYPHS[i] : ch
  }
  return o
}

/** Text that arrives encoded and decodes when it is seen, and again when pointed at. */
export function Decode({ text, className }: { text: string; className?: string }) {
  const el = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const e = el.current
    if (!e) return
    if (prefersReduced()) {
      e.textContent = text
      return
    }
    const enc = Array.from(cipher(text))
    const plain = Array.from(text)
    e.textContent = enc.join('')
    let raf = 0
    const run = () => {
      cancelAnimationFrame(raf)
      const start = performance.now()
      const dur = 380 + plain.length * 16
      const step = () => {
        const k = Math.min(1, (performance.now() - start) / dur)
        const n = Math.floor(k * plain.length)
        let s = ''
        for (let i = 0; i < plain.length; i++) {
          if (i < n || plain[i] === ' ') s += plain[i]
          else if (i < n + 3) s += NOISE[(i * 7 + Math.floor(performance.now() / 50)) % NOISE.length]
          else s += enc[i]
        }
        e.textContent = s
        if (k < 1) raf = requestAnimationFrame(step)
        else e.textContent = text
      }
      step()
    }
    const io = new IntersectionObserver(
      ([en]) => {
        if (en?.isIntersecting) {
          run()
          io.disconnect()
        }
      },
      { threshold: 0.5 },
    )
    io.observe(e)
    const host = e.closest('[data-decode]') ?? e
    host.addEventListener('pointerenter', run)
    return () => {
      io.disconnect()
      host.removeEventListener('pointerenter', run)
      cancelAnimationFrame(raf)
    }
  }, [text])
  return (
    <>
      <span className="sr-only">{text}</span>
      <span className={className} aria-hidden="true" ref={el} />
    </>
  )
}

/** Protocol 01: we count in sixes. Hover to translate. */
const SIX = '○◔◑◕●◉'
function six(n: number) {
  const v = Math.max(0, Math.round(n))
  return v
    .toString(6)
    .split('')
    .map((d) => SIX[+d])
    .join('')
}
/** Protocol 01 can be suspended from the console: "translate". */
export const numerals = createStore({ ten: false })

export function Num({ v, unit }: { v: number; unit?: string }) {
  const ten = useStore(numerals, (s) => s.ten)
  if (ten) return <span className="xa-num is-ten">{`${Math.round(v).toLocaleString('en-US')}${unit ? ` ${unit}` : ''}`}</span>
  return (
    <span className="xa-num" title={`${Math.round(v).toLocaleString('en-US')}${unit ? ` ${unit}` : ''} (base ten)`} data-ten={`${Math.round(v).toLocaleString('en-US')}${unit ? ` ${unit}` : ''}`}>
      <span aria-hidden="true">{six(v)}</span>
      <span className="sr-only">{Math.round(v)}</span>
    </span>
  )
}

export const PROTOCOL = [
  { k: 'We count in sixes.', v: 'Our readings are in base six. Your money we leave in tens, out of courtesy. Point at ours to translate.' },
  { k: 'Time is local.', v: 'Our clock runs slower when you rush. Move fast and the ship time falls behind yours.' },
  { k: 'We read machines, not faces.', v: 'Your device told us what you are. We wrote it down below.' },
  { k: 'Language arrives encrypted.', v: 'Our words decode only once you look at them.' },
  { k: 'Attention has gravity.', v: 'Text bends toward wherever you point.' },
  { k: 'Stillness draws us closer.', v: 'Stop moving and the organism approaches.' },
  { k: 'We answer commands, not scrolls.', v: 'There is no page to scroll. Speak to the console, or point at what orbits.' },
  { k: 'Nothing leaves without consent.', v: 'No signal is sent until your hand presses transmit.' },
] as const

interface Scan {
  k: string
  v: string
  n?: number
  unit?: string
}

export function useScan(): Scan[] {
  const [hz, setHz] = useState(0)
  const [battery, setBattery] = useState<number | null>(null)
  useEffect(() => {
    let n = 0
    let t0 = 0
    let raf = 0
    const f = (t: number) => {
      if (!t0) t0 = t
      n++
      if (t - t0 < 1000) raf = requestAnimationFrame(f)
      else setHz(Math.round((n * 1000) / (t - t0)))
    }
    raf = requestAnimationFrame(f)
    const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number }> }
    void nav.getBattery?.().then((b) => setBattery(b.level)).catch(() => {})
    return () => cancelAnimationFrame(raf)
  }, [])
  return useMemo(() => {
    if (typeof window === 'undefined') return []
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { effectiveType?: string } }
    let gpu = 'withheld'
    try {
      const gl = document.createElement('canvas').getContext('webgl')
      const ext = gl?.getExtension('WEBGL_debug_renderer_info')
      if (gl && ext) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)).replace(/\s*\(.*$/, '').slice(0, 42)
    } catch {
      /* hidden */
    }
    const h = new Date().getHours()
    const fine = matchMedia('(pointer: fine)').matches
    const out: Scan[] = [
      { k: 'Neural cores', v: 'parallel threads of thought', n: nav.hardwareConcurrency || 0 },
      { k: 'Memory', v: nav.deviceMemory ? 'gigabytes of recall' : 'withheld by your species', n: nav.deviceMemory, unit: 'GB' },
      { k: 'Eyes', v: `${screen.width}×${screen.height}, density ${devicePixelRatio}`, n: screen.width * screen.height, unit: 'px' },
      { k: 'Flicker rate', v: hz ? 'frames per second, measured' : 'measuring…', n: hz || undefined, unit: 'Hz' },
      { k: 'Appendage', v: fine ? 'precise: a mouse or a pen' : 'blunt: a finger' },
      { k: 'Dialect', v: navigator.language },
      { k: 'Circadian phase', v: `${String(h).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')} local · ${h >= 20 || h < 6 ? 'nocturnal' : 'diurnal'}` },
      { k: 'Visual cortex', v: gpu },
    ]
    if (battery !== null) out.push({ k: 'Energy reserve', v: 'percent charged', n: battery * 100, unit: '%' })
    if (nav.connection?.effectiveType) out.push({ k: 'Signal link', v: nav.connection.effectiveType })
    return out
  }, [hz, battery])
}

