/** What every site shares: the ways to reach me, the application, and the scroll that tells the twin what to show. */
import { useEffect, useState, type RefObject } from 'react'
import { contactInfo } from '@/content/profile'
import { labs } from '@/projects/registry'
import { briefLinks, emptyBrief, type Brief } from '@/shell/brief'
import { createStore, useStore } from '@/lib/store'
import { TwinState } from '@/twin/state'
import type { GraphId } from '@/twin/graphs'

export const CHANNELS = [
  { id: 'email', k: 'Email', v: contactInfo.email, href: `mailto:${contactInfo.email}` },
  { id: 'phone', k: 'Phone · WhatsApp', v: contactInfo.phoneDisplay, href: contactInfo.whatsappHref },
  { id: 'telegram', k: 'Telegram', v: `@${contactInfo.telegram}`, href: contactInfo.telegramHref },
] as const

/** When a lab's "Build this for me" is pressed, bring the contact section into view. */
/** When a lab sends the reader on to the application: scroll to it, or let the site take them there itself. */
export function useCommission(target: RefObject<HTMLElement | null> | (() => void)) {
  useEffect(() => {
    let seen = labs.get().commission
    return labs.subscribe(() => {
      const c = labs.get().commission
      if (c !== seen) {
        seen = c
        const note = labs.get().note
        if (note) applyStore.set({ note })
        if (typeof target === 'function') target()
        else window.setTimeout(() => target.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350)
      }
    })
  }, [target])
}

export const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* ── the application ──────────────────────────────────────────────────────── */

const applyStore = createStore<Brief>({ ...emptyBrief })

export function useApply(via: string) {
  const b = useStore(applyStore, (s) => s)
  return {
    b,
    set: (p: Partial<Brief>) => applyStore.set(p),
    links: briefLinks(b, via),
  }
}

/** Preselect what the visitor clicked on, then take them to the form. */
export function startApplication(p: Partial<Brief>, root: HTMLElement | null) {
  applyStore.set(p)
  root
    ?.querySelector('#contact')
    ?.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' })
}

/** Telegram cannot pre-fill a message to a person: copy the brief, then open the chat. */
export function useTelegram() {
  const [sent, setSent] = useState(false)
  const send = (text: string) => {
    void navigator.clipboard?.writeText(text).catch(() => {})
    setSent(true)
    window.setTimeout(() => setSent(false), 8000)
  }
  return { sent, send, href: contactInfo.telegramHref }
}

export function useCopy() {
  const [copied, setCopied] = useState('')
  const copy = async (v: string) => {
    try {
      await navigator.clipboard.writeText(v)
      setCopied(v)
      window.setTimeout(() => setCopied(''), 1600)
    } catch {
      /* clipboard blocked */
    }
  }
  return { copied, copy }
}

/* ── the twin, steered by scroll ──────────────────────────────────────────── */

export function useSiteTwin(): RefObject<TwinState> {
  const [t] = useState(() => {
    const x = new TwinState()
    x.reduced = prefersReduced()
    return { current: x }
  })
  return t
}

/**
 * Sections carry data-graph. Whichever section holds the middle of the screen
 * decides which architecture the twin shows. Returns that section's index.
 */
export function useGraphScroll(root: RefObject<HTMLElement | null>, twin: RefObject<TwinState>) {
  const [at, setAt] = useState(0)
  useEffect(() => {
    const T = twin.current
    const onScroll = () => {
      const mid = innerHeight * 0.5
      const secs = Array.from(root.current?.querySelectorAll<HTMLElement>('[data-graph]') ?? [])
      let k = 0
      secs.forEach((el, i) => {
        if (el.getBoundingClientRect().top <= mid) k = i
      })
      const el = secs[k]
      if (el) T.setGraph(el.dataset.graph as GraphId)
      setAt(k)
    }
    const onMove = (e: PointerEvent) => {
      T.point((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1)
    }
    onScroll()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    addEventListener('pointermove', onMove, { passive: true })
    return () => {
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
      removeEventListener('pointermove', onMove)
    }
  }, [root, twin])
  return at
}

/** Is this a wide screen? Decides where the twin sits relative to the text. */
export function useWide(min = 980) {
  const [wide, setWide] = useState(true)
  useEffect(() => {
    const f = () => setWide(innerWidth >= min)
    f()
    addEventListener('resize', f)
    return () => removeEventListener('resize', f)
  }, [min])
  return wide
}
