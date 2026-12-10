/** What the Crowd scene reads each frame: the pricing on the page, the people walking in, and the revenue mountain. */
import { mulberry32 } from '../rng'
import { surface, visitor, type Pricing } from './engine'

export const WALKERS = 260
/** Where each choice stands: leave, starter, pro, team, decoy. */
export const SPOTS: [number, number][] = [
  [-7.2, -0.6],
  [-3.4, -3.2],
  [0.4, -3.6],
  [4.2, -3.2],
  [2.3, -1.2],
]

export class CrowdState {
  pricing: Pricing
  view: 'plaza' | 'mountain' = 'plaza'
  r = mulberry32(5)
  // walkers
  x = new Float32Array(WALKERS)
  z = new Float32Array(WALKERS)
  tx = new Float32Array(WALKERS)
  tz = new Float32Array(WALKERS)
  seg = new Uint8Array(WALKERS)
  pick = new Uint8Array(WALKERS)
  life = new Float32Array(WALKERS)
  speed = new Float32Array(WALKERS)
  /** Live counts of what the last few hundred visitors chose. */
  tally = [0, 0, 0, 0, 0]
  // mountain
  surf: { z: Float32Array; n: number; maxPro: number; maxTeam: number } | null = null
  surfRev = 0
  path: { pro: number; team: number; rpv: number }[] = []
  pathT = 0
  pathRev = 0

  constructor(p: Pricing) {
    this.pricing = { ...p }
    for (let i = 0; i < WALKERS; i++) this.spawn(i, true)
  }

  setPricing(p: Pricing) {
    this.pricing = { ...p }
  }

  spawn(i: number, scatter = false) {
    const r = this.r
    const v = visitor(r, this.pricing)
    this.seg[i] = v.seg
    this.pick[i] = v.pick
    this.x[i] = (r() - 0.5) * 9
    this.z[i] = 7 + r() * 3
    const [sx, sz] = SPOTS[v.pick]
    const spread = v.pick === 0 ? 1.4 : 0.95
    this.tx[i] = sx + (r() - 0.5) * spread * 2
    this.tz[i] = sz + (r() - 0.5) * spread
    this.speed[i] = 1.4 + r() * 1.4
    this.life[i] = 0
    if (scatter) {
      const f = r()
      this.x[i] += (this.tx[i] - this.x[i]) * f
      this.z[i] += (this.tz[i] - this.z[i]) * f
      this.life[i] = f * 3
    }
    this.tally[v.pick] += 1
    const sum = this.tally.reduce((a, b) => a + b, 0)
    if (sum > 400) for (let k = 0; k < 5; k++) this.tally[k] *= 0.98
  }

  step(dt: number) {
    if (this.view !== 'plaza') return
    for (let i = 0; i < WALKERS; i++) {
      const dx = this.tx[i] - this.x[i]
      const dz = this.tz[i] - this.z[i]
      const d = Math.hypot(dx, dz)
      if (d > 0.05) {
        const v = Math.min(d, this.speed[i] * dt)
        this.x[i] += (dx / d) * v
        this.z[i] += (dz / d) * v
      }
      this.life[i] += dt
      // people stay a while at what they chose, then the next visitor takes their place
      if (d <= 0.05 && this.life[i] > 6 + (i % 7)) this.spawn(i)
    }
  }

  /** Rebuild the revenue mountain (Pro × Team prices, starter held). */
  buildSurface(bs: Parameters<typeof surface>[0], p: Pricing) {
    this.surf = surface(bs, p, 26, 120, 300)
    this.surfRev++
  }

  setPath(path: { pro: number; team: number; rpv: number }[]) {
    this.path = path
    this.pathT = 0
    this.pathRev++
  }
}
