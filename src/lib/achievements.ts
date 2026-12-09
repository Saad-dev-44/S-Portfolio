import { createStore } from './store'
import { leads } from './leads'

/**
 * Achievements — the page plays back. Every discovery a curious visitor makes
 * (a mode, a secret, breaking something on purpose) unlocks a star medal.
 * Stored on this device only.
 */
export const ACHIEVEMENTS = [
  { id: 'lantern', title: 'First light', desc: 'Carried the lantern across the wall.', fold: 8 },
  { id: 'rule', title: 'Bent the rule', desc: 'Dragged θ and watched one polygon become another star.', fold: 6 },
  { id: 'xray', title: 'Saw the wiring', desc: 'Turned on X-Ray: the persuasion, annotated.', fold: 5 },
  { id: 'blueprint', title: 'Read the drawings', desc: 'Entered Blueprint mode.', fold: 4 },
  { id: 'terminal', title: 'Root access', desc: 'Opened the terminal.', fold: 7 },
  { id: 'chaos', title: 'Chaos engineer', desc: 'Killed a live node on purpose.', fold: 9 },
  { id: 'apprentice', title: 'Apprentice', desc: 'Worked three systems with your own hands.', fold: 10 },
  { id: 'maalem', title: 'The Expert', desc: 'Touched all ten systems. Nothing left unturned.', fold: 16 },
  { id: 'konami', title: 'Psychopath', desc: '↑↑↓↓←→←→BA. Respect.', fold: 12 },
  { id: 'commission', title: 'Commissioned', desc: 'Cut and sealed a brief.', fold: 8 },
] as const

export type AchId = (typeof ACHIEVEMENTS)[number]['id']
const KEY = 'sb.ach'

const load = (): AchId[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(v) ? v.filter((x) => ACHIEVEMENTS.some((a) => a.id === x)) : []
  } catch {
    return []
  }
}

export const achievements = createStore<{ got: AchId[]; queue: AchId[] }>({ got: load(), queue: [] })

export function unlock(id: AchId) {
  const s = achievements.get()
  if (s.got.includes(id)) return
  const got = [...s.got, id]
  achievements.set({ got, queue: [...s.queue, id] })
  try {
    localStorage.setItem(KEY, JSON.stringify(got))
  } catch {
    /* private mode */
  }
}

export function dismiss() {
  achievements.set((s) => ({ queue: s.queue.slice(1) }))
}

export function resetAchievements() {
  achievements.set({ got: [], queue: [] })
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

/** Derive the behavioural achievements from the lead engine's event stream. */
export function startAchievements() {
  const check = () => {
    const s = leads.get()
    if (s.flags.xray) unlock('xray')
    if (s.flags.blueprint) unlock('blueprint')
    if (s.flags.terminal) unlock('terminal')
    if (s.demos.length >= 3) unlock('apprentice')
    if (s.demos.length >= 10) unlock('maalem')
  }
  check()
  return leads.subscribe(check)
}
