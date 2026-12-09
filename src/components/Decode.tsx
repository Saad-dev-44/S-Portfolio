'use client'
/** Text that arrives as noise and resolves, left to right — the alien's handwriting. */
import { useEffect, useRef } from 'react'

const GLYPHS = '⟁⌬⏃⏚⍜⎎⟒⟟⋏⌰⊑☍⍀⌇0123456789▚▞░▒'

export function Decode({ text, delay = 0, speed = 32 }: { text: string; delay?: number; speed?: number }) {
  const el = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const node = el.current
    if (!node || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    let id = 0
    const total = text.length + 10
    const start = window.setTimeout(() => {
      id = window.setInterval(() => {
        frame++
        let out = ''
        for (let i = 0; i < text.length; i++) {
          const c = text[i]
          if (c === ' ' || i < frame - 8) out += c
          else if (i < frame) out += GLYPHS[(Math.random() * GLYPHS.length) | 0]
          else out += ' '
        }
        node.textContent = out
        if (frame > total) {
          node.textContent = text
          window.clearInterval(id)
        }
      }, speed)
    }, delay)
    return () => {
      window.clearTimeout(start)
      window.clearInterval(id)
      node.textContent = text
    }
  }, [text, delay, speed])
  return (
    <span ref={el} aria-label={text}>
      {text}
    </span>
  )
}
