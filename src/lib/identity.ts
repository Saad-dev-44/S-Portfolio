/**
 * Three of me live on this page. Same proof, three interfaces:
 *
 *   human      the boardroom: ivory, ink, a monograph you'd hand to a CFO
 *   psycho     the palace: a 3D memory palace, a voice, and nothing unobserved
 *   alien      the signal: a holographic HUD from somewhere with better tools
 *
 * The switch is a View Transition with its own choreography per identity.
 */
import { flushSync } from 'react-dom'
import { createStore } from './store'

export type IdentityId = 'human' | 'psycho' | 'alien'

export const IDENTITIES: {
  id: IdentityId
  name: string
  short: string
  line: string
  glyph: string
}[] = [
  { id: 'human', name: 'Saad — the Human', short: 'Human', line: 'Board-ready. Calm. Exact.', glyph: '◐' },
  { id: 'psycho', name: 'Saad — the Psychopath', short: 'Psychopath', line: 'Everything is observed.', glyph: '✶' },
  { id: 'alien', name: 'Saad — the Alien', short: 'Alien', line: 'Signal from elsewhere.', glyph: '⟁' },
]

const KEY = 'sb.identity'
const isId = (x: unknown): x is IdentityId => x === 'human' || x === 'psycho' || x === 'alien'

function initial(): IdentityId {
  if (typeof window === 'undefined') return 'human'
  const q = new URLSearchParams(location.search).get('as')
  if (isId(q)) return q
  try {
    const s = localStorage.getItem(KEY)
    if (isId(s)) return s
  } catch {
    /* private mode */
  }
  return 'human'
}

const first = initial()
if (typeof document !== 'undefined') document.documentElement.dataset.identity = first

export const identity = createStore({ id: first, switches: 0 })

type VTDoc = Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } }

export function switchIdentity(next: IdentityId, at?: { x: number; y: number }) {
  const cur = identity.get().id
  if (next === cur) return
  try {
    localStorage.setItem(KEY, next)
  } catch {
    /* ignore */
  }
  const root = document.documentElement
  root.style.setProperty('--vt-x', `${at ? at.x : innerWidth / 2}px`)
  root.style.setProperty('--vt-y', `${at ? at.y : innerHeight / 2}px`)
  root.dataset.vt = next
  root.dataset.vtFrom = cur
  const apply = () =>
    flushSync(() => {
      root.dataset.identity = next
      identity.set((s) => ({ id: next, switches: s.switches + 1 }))
    })
  const doc = document as VTDoc
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const done = () => {
    delete root.dataset.vt
    delete root.dataset.vtFrom
  }
  if (doc.startViewTransition && !reduce) {
    doc.startViewTransition(apply).finished.finally(done)
  } else {
    apply()
    window.setTimeout(done, 1200)
  }
}
