/**
 * The rules of the room. Each one is enforced live on the visitor and counted,
 * and every count is shown back to them. Nothing here leaves the device.
 */
import { useEffect, useRef, useState } from 'react'
import { createStore } from '@/lib/store'
import type { Traits } from './traits'

export const RULES = [
  { id: 'exit', k: 'You leave when I am done with you.', v: 'Reach for the tabs and the room goes dark.' },
  { id: 'away', k: 'Look away and I talk about you.', v: 'Switch tabs. Come back. I will have counted.' },
  { id: 'idle', k: 'Stop moving and I start guessing.', v: 'Silence is data. Seven seconds of it is a confession.' },
  { id: 'copy', k: 'Everything you take is signed.', v: 'Copy anything. Read what you pasted.' },
  { id: 'fast', k: 'Run and you get caught.', v: 'Scroll too fast and the room punishes it.' },
  { id: 'almost', k: 'Hesitation is a confession.', v: 'Hover a button, pull away. I keep the tally.' },
  { id: 'seal', k: 'I decide before you do.', v: 'My prediction is sealed before you choose. Check the hash.' },
  { id: 'levers', k: 'Every lever is labelled while it pulls.', v: 'I show you how I sell. It still works.' },
] as const

export type RuleId = (typeof RULES)[number]['id']

export interface Whisper {
  id: number
  text: string
  rule?: RuleId
}

export const room = createStore({
  counts: {} as Partial<Record<RuleId, number>>,
  scrollBacks: 0,
  away: 0,
  awayMs: 0,
  almost: 0,
  offersMs: 0,
  caseStop: '',
})

const bump = (r: RuleId) => room.set((s) => ({ counts: { ...s.counts, [r]: (s.counts[r] ?? 0) + 1 } }))
export const markRule = bump

const clock = () => {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function useRoom(t: React.RefObject<Traits>, reduced: boolean) {
  const [whisper, setWhisper] = useState<Whisper | null>(null)
  const [exit, setExit] = useState(false)
  const [flash, setFlash] = useState(0)
  const said = useRef(new Set<string>())
  const wid = useRef(0)
  const last = useRef({ whisper: 0, exit: 0, exits: 0, fast: 0, idleAt: 0, lastY: 0, dir: 0 })

  const say = (text: string, rule?: RuleId, force = false) => {
    const now = performance.now()
    if (!force && now - last.current.whisper < 3500) return
    last.current.whisper = now
    wid.current++
    setWhisper({ id: wid.current, text, rule })
  }

  useEffect(() => {
    const L = last.current
    L.idleAt = performance.now()
    const fine = matchMedia('(pointer: fine)').matches
    const started = performance.now()
    const title = document.title
    let hiddenAt = 0
    const active = () => (L.idleAt = performance.now())

    // Rule 01 — reaching for the tabs
    const onOut = (e: MouseEvent) => {
      if (!fine || e.relatedTarget || e.clientY > 4) return
      const now = performance.now()
      if (now - started < 6000 || L.exits >= 2 || now - L.exit < 30000) return
      L.exit = now
      L.exits++
      bump('exit')
      setExit(true)
    }
    // Rule 02 — looking away
    const onVis = () => {
      if (document.hidden) {
        hiddenAt = performance.now()
        document.title = 'I can still see you.'
      } else {
        document.title = title
        if (!hiddenAt) return
        const s = (performance.now() - hiddenAt) / 1000
        hiddenAt = 0
        bump('away')
        room.set((x) => ({ away: x.away + 1, awayMs: x.awayMs + s * 1000 }))
        say(
          s < 3
            ? `Back in ${s.toFixed(1)} seconds. You could not stay away.`
            : `You were gone ${s.toFixed(1)} seconds. I counted every one.`,
          'away',
          true,
        )
      }
    }
    // Rule 04 — copying
    const onCopy = (e: ClipboardEvent) => {
      const sel = String(document.getSelection() ?? '').trim()
      if (!sel || !e.clipboardData) return
      e.clipboardData.setData('text/plain', `${sel}\n\n— taken from Saad Bhalil's room at ${clock()}. He watched you take it.`)
      e.preventDefault()
      bump('copy')
      say('Copied. Now read what you pasted.', 'copy', true)
    }
    // Rule 05 — running; and the scroll-backs
    const onScroll = () => {
      active()
      const y = scrollY
      const dir = Math.sign(y - L.lastY)
      if (dir < 0 && L.dir > 0 && y > innerHeight * 0.6) room.set((x) => ({ scrollBacks: x.scrollBacks + 1 }))
      if (dir) L.dir = dir
      L.lastY = y
      const T = t.current
      const now = performance.now()
      if (T && T.scrollSpeed > 7000 && now - L.fast > 14000 && now - started > 4000) {
        L.fast = now
        bump('fast')
        if (!reduced) setFlash((n) => n + 1)
        say('Slow down. You just ran past the part about you.', 'fast', true)
      }
    }
    // Rule 06 — almost clicking
    let hoverAt = 0
    let hoverEl: Element | null = null
    const onOver = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.('[data-cta]')
      if (el && el !== hoverEl) {
        hoverEl = el
        hoverAt = performance.now()
      }
    }
    const onLeave = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.('[data-cta]')
      if (!el || el !== hoverEl) return
      const rel = e.relatedTarget as Node | null
      if (rel && el.contains(rel)) return
      const held = performance.now() - hoverAt
      hoverEl = null
      if (held > 450) {
        bump('almost')
        room.set((x) => ({ almost: x.almost + 1 }))
        const n = room.get().almost
        if (n === 2) say('You almost clicked. That is twice now.', 'almost')
        else if (n === 4) say('Four times you reached and pulled back. Your hand has already decided.', 'almost')
        else if (n === 7) say('Seven. I am starting to find this personal.', 'almost')
      }
    }
    const onClickCta = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.('[data-cta]')) hoverEl = null
    }
    const onContext = () => say('Inspecting me? I inspected you first.', undefined, true)

    // Rule 03 — silence
    const idle = window.setInterval(() => {
      const now = performance.now()
      if (now - L.idleAt < 7000 || now - L.whisper < 9000) return
      const g = guess(t.current)
      if (!g) return
      L.idleAt = now
      bump('idle')
      say(g, 'idle', true)
    }, 1000)

    const guess = (T: Traits | null) => {
      const r = room.get()
      const h = new Date().getHours()
      const options: [string, string][] = []
      if (h >= 23 || h < 5) options.push(['night', `It is ${clock()} where you are. People who read portfolios at this hour have a problem that keeps them up.`])
      if (r.scrollBacks >= 2) options.push(['back', `You scrolled back up ${r.scrollBacks} times. Comparing. People compare right before they decide.`])
      if (r.almost >= 1) options.push(['almost', `You have hovered a button and pulled away ${r.almost} time${r.almost > 1 ? 's' : ''}. Your hand knows.`])
      if (r.offersMs > 9000) options.push(['offers', `You spent ${Math.round(r.offersMs / 1000)} seconds on the offers. Nobody reads offers that long unless they need one.`])
      if (r.caseStop) options.push([`case-${r.caseStop}`, `You stopped longest on ${r.caseStop}. That is the one you need. Isn't it.`])
      if (r.away >= 1) options.push(['away', `You left the room ${r.away} time${r.away > 1 ? 's' : ''}. You came back every time.`])
      if (T && T.pauses > 6) options.push(['pauses', `${T.pauses} hesitations so far. Thinking is free. Waiting is not.`])
      if (T && T.peak > 2500) options.push(['fast', 'Your hand moves fast. Impatient people make the best clients. They decide.'])
      options.push(['still', 'Still here. Good. I like an audience.'])
      options.push(['quiet', 'Quiet. You are deciding whether to trust me. You should not. Trust the hashes.'])
      const fresh = options.find(([k]) => !said.current.has(k))
      if (!fresh) return null
      said.current.add(fresh[0])
      return fresh[1]
    }

    const onKey = (e: KeyboardEvent) => {
      active()
      if (e.key === 'Escape') setExit(false)
    }
    document.addEventListener('mouseout', onOut)
    document.addEventListener('visibilitychange', onVis)
    document.addEventListener('copy', onCopy)
    document.addEventListener('pointerover', onOver)
    document.addEventListener('pointerout', onLeave)
    document.addEventListener('click', onClickCta, true)
    document.addEventListener('contextmenu', onContext)
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('pointermove', active, { passive: true })
    addEventListener('keydown', onKey)
    return () => {
      document.title = title
      window.clearInterval(idle)
      document.removeEventListener('mouseout', onOut)
      document.removeEventListener('visibilitychange', onVis)
      document.removeEventListener('copy', onCopy)
      document.removeEventListener('pointerover', onOver)
      document.removeEventListener('pointerout', onLeave)
      document.removeEventListener('click', onClickCta, true)
      document.removeEventListener('contextmenu', onContext)
      removeEventListener('scroll', onScroll)
      removeEventListener('pointermove', active)
      removeEventListener('keydown', onKey)
    }
  }, [t, reduced])

  return { whisper, exit, closeExit: () => setExit(false), flash, say }
}
