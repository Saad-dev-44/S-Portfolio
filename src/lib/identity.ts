/**
 * Three of me, three sites, one record:
 *
 *   human   a pop-up book on a desk: each spread raises a paper model of the work
 *   psycho  "The Subject": a white observation room that runs experiments on the visitor
 *   alien   four objects from the fourth dimension, sliced by scroll
 *
 * Each site is its own bundle. A switch loads the next one first, then plays a
 * View Transition with that identity's own choreography.
 */
import { flushSync } from 'react-dom'
import { createStore } from './store'

export type IdentityId = 'human' | 'psycho' | 'alien'

export const IDENTITIES: { id: IdentityId; name: string; short: string; line: string; glyph: string }[] = [
  { id: 'human', name: 'The Human', short: 'Human', line: 'Made by hand, page by page.', glyph: '◐' },
  { id: 'psycho', name: 'The Psychopath', short: 'Psycho', line: 'You are the subject.', glyph: '✶' },
  { id: 'alien', name: 'The Alien', short: 'Alien', line: 'Four dimensions, one slice at a time.', glyph: '⟁' },
]

const KEY = 'sb.identity'
export const isIdentity = (x: unknown): x is IdentityId => x === 'human' || x === 'psycho' || x === 'alien'

function initial(): IdentityId {
  if (typeof window === 'undefined') return 'human'
  const q = new URLSearchParams(location.search).get('as')
  if (isIdentity(q)) return q
  try {
    const s = localStorage.getItem(KEY)
    if (isIdentity(s)) return s
  } catch {
    /* private mode */
  }
  return 'human'
}

const first = initial()
if (typeof document !== 'undefined') document.documentElement.dataset.identity = first

export const identity = createStore({ id: first, switches: 0, busy: false })

type VTDoc = Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } }

/** `prepare` resolves once the next site's code is loaded, so the transition never shows a blank frame. */
export async function switchIdentity(
  next: IdentityId,
  at?: { x: number; y: number },
  prepare?: () => Promise<unknown>,
) {
  const cur = identity.get().id
  if (next === cur || identity.get().busy) return
  identity.set({ busy: true })
  try {
    await prepare?.()
  } catch {
    identity.set({ busy: false })
    return
  }
  try {
    localStorage.setItem(KEY, next)
  } catch {
    /* ignore */
  }
  const url = new URL(location.href)
  url.searchParams.delete('as')
  url.hash = ''
  history.replaceState(null, '', url)

  const root = document.documentElement
  root.style.setProperty('--vt-x', `${at ? at.x : innerWidth / 2}px`)
  root.style.setProperty('--vt-y', `${at ? at.y : innerHeight / 2}px`)
  root.dataset.vt = next
  const apply = () =>
    flushSync(() => {
      root.dataset.identity = next
      identity.set((s) => ({ id: next, switches: s.switches + 1 }))
      window.scrollTo(0, 0)
    })
  const done = () => {
    delete root.dataset.vt
    identity.set({ busy: false })
  }
  const doc = document as VTDoc
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (doc.startViewTransition && !reduce) {
    doc.startViewTransition(apply).finished.finally(done)
  } else {
    apply()
    window.setTimeout(done, 300)
  }
}
