/** What the Genesis scene reads every frame. Changed by the lab, never by React renders. */
import { V } from './vocab'

export type Mode = 'cloud' | 'groups' | 'attend' | 'talk'

export class GenState {
  mode: Mode = 'cloud'
  /** Target positions from the latest snapshot, V × 3, scaled to a fixed radius. */
  target = new Float32Array(V * 3)
  has = false
  /** Next-letter probabilities to show as glyph size, or null. */
  probs: Float32Array | null = null
  /** The letter just written: it flares. */
  flare = -1
  flareAt = 0
  /** The path the latest writing traced through the cloud, as letter indices. */
  trail: number[] = []
  /** Attention: the context, and how much the newest letter looks at each earlier one. */
  ctx = ''
  weights: number[] = []
  /** Revision counter so the scene knows when to rebuild the arcs. */
  attRev = 0
  spin = true

  setPositions(pos: Float32Array) {
    let r = 0
    for (let i = 0; i < V; i++) r += pos[i * 3] ** 2 + pos[i * 3 + 1] ** 2 + pos[i * 3 + 2] ** 2
    const k = 2.5 / (Math.sqrt(r / V) || 1)
    for (let i = 0; i < V * 3; i++) this.target[i] = pos[i] * k
    this.has = true
  }

  setAttention(ctx: string, weights: number[]) {
    this.ctx = ctx
    this.weights = weights
    this.attRev++
  }

  write(i: number, now: number) {
    this.flare = i
    this.flareAt = now
    this.trail.push(i)
    if (this.trail.length > 10) this.trail.shift()
  }
}
