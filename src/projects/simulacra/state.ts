/** The lab's mutable world: written by the controls, read by the scene every frame. */
import type { Palette } from '../lab/theme'
import type { RunResult, RunSpec } from './engine'
import type { Timeline } from './story'

export const COLS = 48
export const ROWS = 24
export const TILES = COLS * ROWS
export const MAX_U = 20000

/** Mutable on purpose: the controls write it, the scene reads it sixty times a second. */
export class SimState {
  view: 'cluster' | 'wall' = 'cluster'
  pal: Palette
  // the cluster
  spec: RunSpec | null = null
  result: RunResult | null = null
  tl: Timeline | null = null
  vt = 0
  /** Virtual milliseconds per real second. */
  rate = 160
  playing = true
  live = true
  /** Slow down around this virtual time (the failure). */
  slowAt = -1
  // the multiverse
  results = new Uint8Array(MAX_U)
  total = 0
  shown = 0
  revealRate = 90
  failIdx = -1
  /** The universe that failed before the fix, shown passing after it. */
  healed = -1
  dive = 0
  diveTo = 0

  constructor(pal: Palette) {
    this.pal = pal
  }

  /** Move the cluster's clock, easing into slow motion around the failure. */
  advance(dt: number) {
    if (!this.tl || !this.playing) return
    let rate = this.rate
    if (this.slowAt >= 0) {
      const d = Math.abs(this.vt - this.slowAt)
      if (d < 30) rate *= 0.18 + (d / 30) * 0.82
    }
    this.vt = Math.min(this.tl.end, this.vt + rate * Math.min(dt, 0.05))
  }

  /** Reveal tested universes on the wall at a readable pace. */
  reveal(dt: number) {
    this.shown = Math.min(this.total, this.shown + this.revealRate * Math.min(dt, 0.05))
  }

  approach(dt: number) {
    this.dive += (this.diveTo - this.dive) * Math.min(1, dt * 1.6)
  }
}

export const makeState = (pal: Palette) => new SimState(pal)

/** Where tile j of the wall sits in the world. */
export function tilePos(j: number): [number, number, number] {
  const c = j % COLS
  const r = Math.floor(j / COLS)
  const x = (c - (COLS - 1) / 2) * 0.52
  const y = 3.2 + ((ROWS - 1) / 2 - r) * 0.52
  // a gentle curve, like standing inside it
  const z = -30 + Math.pow(x / 12.5, 2) * 3.2
  return [x, y, z]
}
