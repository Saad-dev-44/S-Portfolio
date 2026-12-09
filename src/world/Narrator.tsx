'use client'
/**
 * The voice of the palace: cold, first person, one line per room, once.
 * Subtitles only. The visitor can silence it from the plan.
 */
import { useEffect, useRef } from 'react'
import { ui, useStore } from '../lib/store'
import { worldUi } from './state'

const LINES: Record<string, string> = {
  hero: 'Welcome to the palace. I keep everything I know in rooms. Scroll — and walk.',
  thesis: 'One rule. I take a system apart until I know exactly where it breaks.',
  range: 'Six links in the chain. Other people own one or two. I own every link, and so I own the outcome.',
  work: 'The workshop. Ten machines, all running. Touch anything. I’m watching what you touch.',
  'sys-zellige': 'Seven centuries of geometry, recomputed while you read this sentence.',
  'sys-funnel': 'Every leak in a funnel has a number. I find the number first.',
  'sys-loadlab': 'I break my own servers on purpose. Then they don’t break on yours.',
  'sys-splitmind': 'Your opinion is a hypothesis. This tests it.',
  'sys-copyforge': 'Words are machinery. This one is calibrated.',
  'sys-leadradar': 'It has been scoring you since you arrived.',
  'sys-thissite': 'Yes. This page is also a system. You’re inside it.',
  'sys-datariver': 'Data is a river. I decide where it’s allowed to flood.',
  'sys-redteam': 'This room is red for a reason. Here I teach models to lie — and catch them doing it.',
  'sys-risk': 'Leverage is arithmetic. Most people do it in their heads. That is how they get liquidated.',
  arsenal: 'The arsenal. Every tool on these walls has cut something real.',
  mastery: 'Eleven disciplines. I didn’t stop at the one that pays.',
  process: 'Dissect. Interrogate. Size the risk. Build. In that order. Always.',
  offers: 'Commissions. Fixed scope, fixed price. I don’t bill for hesitation.',
  contact: 'Sit. Tell me what you’re building.',
}

export function Narrator() {
  const box = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLSpanElement>(null)
  const on = useStore(worldUi, (s) => s.narrator)
  const section = useStore(ui, (s) => s.section)
  const said = useRef(new Set<string>())

  useEffect(() => {
    const line = LINES[section]
    const el = text.current
    const b = box.current
    if (!on || !line || !el || !b || said.current.has(section)) return
    said.current.add(section)
    let i = 0
    let typing = 0
    let hide = 0
    const start = window.setTimeout(() => {
      b.classList.add('is-on')
      el.textContent = ''
      typing = window.setInterval(() => {
        i++
        el.textContent = line.slice(0, i)
        if (i >= line.length) {
          window.clearInterval(typing)
          hide = window.setTimeout(() => b.classList.remove('is-on'), 3800 + line.length * 18)
        }
      }, 26)
    }, 500)
    return () => {
      window.clearTimeout(start)
      window.clearInterval(typing)
      window.clearTimeout(hide)
    }
  }, [section, on])

  return (
    <div className="narr" ref={box} role="status" aria-live="polite">
      <span className="narr__who">S.B.</span>
      <span className="narr__text" ref={text} />
    </div>
  )
}
