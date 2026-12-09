/**
 * The OS kernel: which windows exist, where, in what order, and whether the
 * translator is on. Positions live here only when a window settles; while one
 * is being dragged the DOM is moved directly and React is left alone.
 */
import { createStore } from '@/lib/store'
import { track } from '@/lib/leads'
import { META, type ToolId } from '@/tools/meta'
import { BUILDS, type BuildId } from '@/builds/meta'

export type AppId = 'signal' | 'specimens' | 'channels' | 'apps' | 'sequence' | 'exchange' | 'transmit' | 'terminal'
export type WinId = AppId | `tool:${ToolId}` | `build:${BuildId}`
export interface Win {
  id: WinId
  x: number
  y: number
  z: number
  min: boolean
  max: boolean
}

export const APPS: Record<AppId, { title: string; glyph: string; w: number; hint: string }> = {
  signal: { title: 'Signal', glyph: '◉', w: 640, hint: 'Who is transmitting' },
  specimens: { title: 'Specimens', glyph: '⟁', w: 900, hint: 'Four builds, still alive' },
  channels: { title: 'Channels', glyph: '≋', w: 860, hint: 'Four disciplines, run in parallel' },
  apps: { title: 'Apps', glyph: '⌬', w: 520, hint: 'Ten working instruments' },
  sequence: { title: 'Sequence', glyph: '⟿', w: 820, hint: 'Diagnose to scale, no handoffs' },
  exchange: { title: 'Exchange', glyph: '◇', w: 980, hint: 'Engagements and prices' },
  transmit: { title: 'Transmit', glyph: '⌁', w: 600, hint: 'Send a brief' },
  terminal: { title: 'Terminal', glyph: '›_', w: 660, hint: 'For those who type' },
}

export const isTool = (id: WinId): id is `tool:${ToolId}` => id.startsWith('tool:')
export const toolOf = (id: `tool:${ToolId}`) => id.slice(5) as ToolId
export const isBuild = (id: WinId): id is `build:${BuildId}` => id.startsWith('build:')
export const buildOf = (id: `build:${BuildId}`) => id.slice(6) as BuildId
export const titleOf = (id: WinId) =>
  isTool(id) ? META[toolOf(id)].name : isBuild(id) ? `Specimen ${BUILDS[buildOf(id)].name}` : APPS[id].title
export const widthOf = (id: WinId) => (isTool(id) || isBuild(id) ? 1240 : APPS[id].w)

/** Where a window was summoned from, so it can grow out of that spot. Read once, on mount. */
export const origins = new Map<WinId, DOMRect>()
export function openFrom(id: WinId, from: Element | null) {
  if (from && !os.get().wins.some((w) => w.id === id)) origins.set(id, from.getBoundingClientRect())
  open(id)
}

export interface OsState {
  wins: Win[]
  z: number
  /** bumps every time a process starts: the organism flares */
  pulse: number
  /** translator on: read in English. Off: read it the way it was written. */
  xl: boolean
  booted: boolean
  /** a brief started elsewhere (an offer, the terminal) arrives pre-filled */
  preset: { need?: string; note?: string } | null
}

export const os = createStore<OsState>({ wins: [], z: 10, pulse: 0, xl: true, booted: false, preset: null })

const small = () => typeof window !== 'undefined' && innerWidth < 760

function place(id: WinId, n: number) {
  const vw = innerWidth
  const vh = innerHeight
  const w = Math.min(widthOf(id), vw - 140)
  const spots: Partial<Record<WinId, [number, number]>> = {
    signal: [0.09, 0.13],
    specimens: [0.2, 0.1],
    apps: [0.62, 0.16],
    channels: [0.24, 0.2],
    sequence: [0.2, 0.24],
    exchange: [0.14, 0.12],
    transmit: [0.42, 0.14],
    terminal: [0.36, 0.3],
  }
  const s = spots[id]
  const cascade = (n % 6) * 26
  const x = s ? Math.round(vw * s[0]) : Math.round((vw - w) / 2)
  const y = s ? Math.round(vh * s[1]) : 64
  return {
    x: Math.max(110, Math.min(vw - w - 20, x + (s ? 0 : cascade))),
    y: Math.max(56, Math.min(vh - 220, y + (s ? 0 : cascade))),
  }
}

export function open(id: WinId) {
  const s = os.get()
  const z = s.z + 1
  const had = s.wins.find((w) => w.id === id)
  if (had) {
    os.set({ z, wins: s.wins.map((w) => (w.id === id ? { ...w, z, min: false } : w)) })
    return
  }
  const { x, y } = place(id, s.wins.length)
  os.set({
    z,
    pulse: s.pulse + 1,
    wins: [...s.wins, { id, x, y, z, min: false, max: small() || ((isTool(id) || isBuild(id)) && innerWidth < 1100) }],
  })
  if (isTool(id)) track.demo(toolOf(id), META[toolOf(id)].name)
  else if (isBuild(id)) track.demo(`build-${buildOf(id)}`, BUILDS[buildOf(id)].name)
  else track.section(`alien-${id}`, APPS[id].title)
  if (id === 'exchange') track.flag('offers', 'Looked at pricing')
  if (id === 'transmit') track.flag('contact', 'Reached the contact section')
}

export function close(id: WinId) {
  os.set((s) => ({ wins: s.wins.filter((w) => w.id !== id) }))
}

export function focus(id: WinId) {
  const s = os.get()
  const top = s.wins.reduce((m, w) => Math.max(m, w.z), 0)
  const me = s.wins.find((w) => w.id === id)
  if (!me || (me.z === top && !me.min)) return
  const z = s.z + 1
  os.set({ z, wins: s.wins.map((w) => (w.id === id ? { ...w, z, min: false } : w)) })
}

export function patch(id: WinId, p: Partial<Win>) {
  os.set((s) => ({ wins: s.wins.map((w) => (w.id === id ? { ...w, ...p } : w)) }))
}

export function topWin(): Win | null {
  const live = os.get().wins.filter((w) => !w.min)
  return live.length ? live.reduce((a, b) => (a.z > b.z ? a : b)) : null
}

export function transmit(preset: OsState['preset']) {
  os.set({ preset })
  open('transmit')
}
