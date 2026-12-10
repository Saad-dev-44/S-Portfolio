/**
 * The market the Fault Lines scene draws: a live Market plus a rolling record
 * of its order book, one column per tick, for the terrain.
 */
import { Market, type Params, type Snap } from './engine'

export const LO = 70
export const HI = 110
export const ROWS = 80
export const COLS = 170
export const ROW_W = (HI - LO) / ROWS

export const STORY_SEED = 27
export const WHALE_AT = 200

export interface Burst {
  price: number
  n: number
}

export class FaultState {
  m: Market
  seed: number
  params: Params
  whaleAt = -1
  /** Ticks per real second. */
  speed = 24
  playing = true
  acc = 0
  /** Stop advancing at this market step. */
  stopAt = Infinity
  /** Bumped whenever a column is pushed. */
  rev = 0
  depth = new Float32Array(COLS * ROWS)
  bidSide = new Uint8Array(COLS * ROWS)
  liq = new Float32Array(COLS * ROWS)
  price = new Float32Array(COLS).fill(NaN)
  halted = new Uint8Array(COLS)
  colStep = new Int32Array(COLS).fill(-1)
  /** Another run's price path by market step, drawn as a ghost. */
  ghost: Float32Array | null = null
  bursts: Burst[] = []
  last: Snap | null = null
  peak = 0
  low = Infinity
  before = 0
  liqs = 0
  liqVol = 0
  haltTicks = 0
  /** How strongly the fault line glows: the story turns it up. */
  faultGlow = 0.6

  constructor(seed: number, params: Params, warm = 0) {
    this.seed = seed
    this.params = { ...params }
    this.m = new Market(seed, this.params)
    if (warm) this.reset(seed, params, { warm })
  }

  /** Start a fresh market; fast-forward `warm` ticks so the terrain has a past. */
  reset(seed: number, params: Params, opts: { whaleAt?: number; warm?: number; ghost?: Float32Array | null } = {}) {
    this.seed = seed
    this.params = { ...params }
    this.m = new Market(seed, this.params)
    this.whaleAt = opts.whaleAt ?? -1
    this.ghost = opts.ghost ?? null
    this.depth.fill(0)
    this.liq.fill(0)
    this.bidSide.fill(0)
    this.price.fill(NaN)
    this.halted.fill(0)
    this.colStep.fill(-1)
    this.bursts = []
    this.acc = 0
    this.stopAt = Infinity
    this.peak = 0
    this.low = Infinity
    this.before = 0
    this.liqs = 0
    this.liqVol = 0
    this.haltTicks = 0
    const warm = opts.warm ?? COLS
    for (let i = 0; i < warm; i++) this.tickOnce(i < warm - COLS)
    this.bursts = []
    this.rev++
  }

  set(p: Partial<Params>) {
    Object.assign(this.params, p)
    this.m.set(p)
  }

  whale(inTicks = 6) {
    this.whaleAt = this.m.step + inTicks
    this.low = Infinity
    this.liqs = 0
    this.liqVol = 0
    this.haltTicks = 0
  }

  private tickOnce(skipColumn = false) {
    const m = this.m
    if (m.step === this.whaleAt) {
      m.dumpWhale()
      this.before = m.mid * 0.01
      this.low = Infinity
    }
    const s = m.tick()
    this.last = s
    if (this.whaleAt >= 0 && s.step >= this.whaleAt) {
      this.low = Math.min(this.low, s.mid)
      this.liqs += s.liqs
      this.liqVol += s.liqVolume
      if (s.halted) this.haltTicks++
    }
    if (s.liqs) this.bursts.push({ price: s.mid, n: Math.min(40, 4 + s.liqs * 3) })
    if (skipColumn) return
    // shift the record one column into the past
    this.depth.copyWithin(0, ROWS)
    this.liq.copyWithin(0, ROWS)
    this.bidSide.copyWithin(0, ROWS)
    this.price.copyWithin(0, 1)
    this.halted.copyWithin(0, 1)
    this.colStep.copyWithin(0, 1)
    const d = m.depth(LO, HI, ROWS)
    const l = m.liquidations(LO, HI, ROWS)
    const o = (COLS - 1) * ROWS
    const prev = (COLS - 2) * ROWS
    // smooth across price and a little across time, so the land reads as land
    for (let r = 0; r < ROWS; r++) {
      let q = 0
      let wsum = 0
      for (let k = -3; k <= 3; k++) {
        const rr = r + k
        if (rr < 0 || rr >= ROWS) continue
        const wgt = 4 - Math.abs(k)
        q += (d.bids[rr] + d.asks[rr]) * wgt
        wsum += wgt
      }
      q /= wsum
      this.depth[o + r] = this.colStep[COLS - 2] >= 0 ? this.depth[prev + r] * 0.45 + q * 0.55 : q
      this.bidSide[o + r] = d.bids[r] >= d.asks[r] ? 1 : 0
      this.liq[o + r] = l[r] + (r > 0 ? l[r - 1] * 0.5 : 0) + (r < ROWS - 1 ? l[r + 1] * 0.5 : 0)
    }
    this.price[COLS - 1] = s.mid
    this.halted[COLS - 1] = s.halted ? 1 : 0
    this.colStep[COLS - 1] = s.step
    this.peak = Math.max(this.peak * 0.999, s.mid)
    this.rev++
  }

  advance(dt: number) {
    if (!this.playing) return
    // slow motion while the cascade runs, so it can be watched
    const near = this.whaleAt >= 0 && this.m.step >= this.whaleAt - 4 && this.m.step < this.whaleAt + 60
    this.acc += Math.min(dt, 0.3) * this.speed * (near ? 0.55 : 1)
    let n = 0
    while (this.acc >= 1 && this.m.step < this.stopAt && n++ < 8) {
      this.tickOnce()
      this.acc -= 1
    }
    if (this.acc > 3) this.acc = 0
  }

  /** The fault line now: where the most forced selling waits, and how much. */
  fault() {
    const o = (COLS - 1) * ROWS
    let best = 0
    let at = -1
    let total = 0
    for (let r = 0; r < ROWS; r++) {
      total += this.liq[o + r]
      if (this.liq[o + r] > best) {
        best = this.liq[o + r]
        at = r
      }
    }
    return { price: at < 0 ? NaN : LO + (at + 0.5) * ROW_W, size: best, total }
  }
}

/** A whole run's price path, for the ghost line and the comparison. */
export function pricePath(seed: number, params: Params, whaleAt: number, steps: number) {
  const m = new Market(seed, params)
  const out = new Float32Array(steps)
  let liqs = 0
  let low = Infinity
  let before = 0
  for (let i = 0; i < steps; i++) {
    if (i === whaleAt) {
      m.dumpWhale()
      before = m.mid * 0.01
    }
    const s = m.tick()
    out[i] = s.mid
    if (i >= whaleAt) {
      liqs += s.liqs
      low = Math.min(low, s.mid)
    }
  }
  return { path: out, liqs, low, before, fall: low / before - 1 }
}
