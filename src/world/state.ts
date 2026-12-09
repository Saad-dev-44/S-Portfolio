import { createStore } from '../lib/store'
import type { Rail } from './rail'

/**
 * The palace's shared state. `world` is mutated every frame by the renderer
 * and by input handlers (plain module state, no React); `worldUi` is the small
 * reactive slice the DOM chrome renders from.
 */
export type PanelMode = 'assembled' | 'exploded'
export type Tier = 'high' | 'low'

export const world = {
  /** the boot gate has lifted */
  started: false,
  /** bumps on "re-lay": the pieces fly in again */
  epoch: 0,
  /** demo the exploded view once, unless the visitor takes over */
  auto: true,
  mode: 'assembled' as PanelMode,
  pointer: { x: 0, y: 0, active: false },
  /** camera z along the palace, for the plan */
  camZ: 24,
  /** 0..1 along the whole walk */
  progress: 0,
  /** set by the renderer when the frame rate tells us to back off */
  degraded: false,
}

export const worldUi = createStore({
  ready: false,
  mode: 'assembled' as PanelMode,
  pieces: 0,
  cut: 0,
  facets: 0,
  sound: false,
  narrator: true,
  rail: null as Rail | null,
})

export function setMode(m: PanelMode, byUser = true) {
  if (byUser) world.auto = false
  world.mode = m
  worldUi.set({ mode: m })
}

export function relay() {
  world.epoch++
  world.auto = false
  setMode('assembled', false)
}

let cached: boolean | null = null
/** Should the palace run at all? WebGL2, motion allowed. Decided once per visit. */
export function worldOn(): boolean {
  if (cached === null) cached = worldEnabled()
  return cached
}

function worldEnabled(): boolean {
  if (typeof window === 'undefined') return false
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  try {
    const c = document.createElement('canvas')
    const ok = !!c.getContext('webgl2')
    return ok
  } catch {
    return false
  }
}

export function detectTier(): Tier {
  const n = navigator as Navigator & { deviceMemory?: number }
  const coarse = matchMedia('(pointer: coarse)').matches
  const small = innerWidth < 900
  const weak = (n.hardwareConcurrency ?? 8) <= 4 || (n.deviceMemory ?? 8) <= 4
  return coarse || small || weak ? 'low' : 'high'
}
