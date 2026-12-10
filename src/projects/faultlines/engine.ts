/**
 * FAULT LINES — an agent-based market that can crash, and the risk engine that stops it.
 *
 * A real limit order book (price-time aggregated per tick) traded by:
 *   market makers   quote a ladder around the price, skew by inventory, and pull
 *                   their quotes when volatility rises — liquidity leaves when needed most
 *   value buyers    rest bids when the price falls below what they think it is worth,
 *                   until their capital runs out
 *   noise traders   small random market orders
 *   momentum        chase the last few seconds of returns
 *   leveraged longs open positions with a liquidation price; when the price touches
 *                   it, the exchange dumps the position at market — which pushes the
 *                   price into the next liquidation price. That is a cascade.
 *
 * The risk engine (my fix) does three things: margin that rises with volatility,
 * liquidations worked out in slices no bigger than the book can absorb, and a
 * circuit breaker that pauses matching for a few seconds so liquidity can return.
 * Everything is seeded: the same whale, the same second, two different exchanges.
 */
import { gauss, mix, mulberry32, type Rng } from '../rng'

export const TICK = 0.01
const MAXP = 20000
export const START = 10000

export interface Params {
  /** Average leverage of new long positions. */
  leverage: number
  /** 0..1, how much the market makers quote. */
  makers: number
  riskEngine: boolean
}

export interface Snap {
  step: number
  mid: number
  bid: number
  ask: number
  volume: number
  liqs: number
  liqVolume: number
  openInterest: number
  halted: boolean
  queue: number
}

interface Pos {
  entry: number
  size: number
  liq: number
}

export class Market {
  p: Params
  step = 0
  private r: Rng
  private mm = { bid: new Float64Array(MAXP), ask: new Float64Array(MAXP) }
  private fd = new Float64Array(MAXP)
  private deep = { bid: new Float64Array(MAXP), ask: new Float64Array(MAXP) }
  private mmInv = 0
  private fdCash: number
  private fdValue = 100
  private positions: Pos[] = []
  private pendingLiq = 0
  private queue = 0
  private haltUntil = -1
  private whale = 0
  private hist: number[] = []
  private sigma = 0.0004
  private fair = START
  last = START
  snaps: Snap[] = []
  private volNow = 0
  private liqsNow = 0
  private liqVolNow = 0

  constructor(seed: number, p: Params) {
    this.r = mulberry32(mix(seed, 77))
    this.p = { ...p }
    this.fdCash = 5200
    // a market that has been running for a while
    for (let i = 0; i < 300; i++) this.refillDeep(0.05)
    for (let i = 0; i < 60; i++) this.tick()
    this.snaps = []
    this.step = 0
  }

  get mid() {
    const b = this.bestBid()
    const a = this.bestAsk()
    if (b < 0 && a < 0) return this.last
    if (b < 0) return a
    if (a < 0) return b
    return (a + b) / 2
  }

  bestBid() {
    for (
      let i = Math.min(MAXP - 1, Math.round(this.last) + 300), end = Math.max(1, Math.round(this.last) - 4000);
      i > end;
      i--
    )
      if (this.mm.bid[i] + this.fd[i] + this.deep.bid[i] > 1e-9) return i
    return -1
  }
  bestAsk() {
    for (
      let i = Math.max(1, Math.round(this.last) - 300), end = Math.min(MAXP, Math.round(this.last) + 4000);
      i < end;
      i++
    )
      if (this.mm.ask[i] + this.deep.ask[i] > 1e-9) return i
    return -1
  }

  /** A large seller arrives: sold at market over the next two seconds. */
  dumpWhale(units = 3200) {
    this.whale += units
  }

  set(p: Partial<Params>) {
    Object.assign(this.p, p)
  }

  get halted() {
    return this.step < this.haltUntil
  }

  /** Quantity resting in [lo, hi) price range split into n buckets: bids, asks. */
  depth(lo: number, hi: number, n: number) {
    const bids = new Float32Array(n)
    const asks = new Float32Array(n)
    const a = Math.max(1, Math.floor(lo / TICK))
    const b = Math.min(MAXP - 1, Math.ceil(hi / TICK))
    const w = (hi - lo) / n
    for (let i = a; i < b; i++) {
      const k = Math.floor((i * TICK - lo) / w)
      if (k < 0 || k >= n) continue
      bids[k] += this.mm.bid[i] + this.fd[i] + this.deep.bid[i]
      asks[k] += this.mm.ask[i] + this.deep.ask[i]
    }
    return { bids, asks }
  }

  /** Liquidation prices of open positions, as a histogram over [lo, hi). */
  liquidations(lo: number, hi: number, n: number) {
    const h = new Float32Array(n)
    const w = (hi - lo) / n
    for (const p of this.positions) {
      const k = Math.floor((p.liq * TICK - lo) / w)
      if (k >= 0 && k < n) h[k] += p.size
    }
    return h
  }

  private quoteMakers() {
    this.mm.bid.fill(0)
    this.mm.ask.fill(0)
    if (this.p.makers <= 0) return
    const ref = this.fair
    const s = Math.min(this.sigma, 0.01)
    // liquidity withdraws as volatility rises: wider, thinner, further apart
    const stress = Math.pow(s / 0.003, 2)
    const calm = Math.max(0.15, 1 / (1 + stress))
    const half = 2 + Math.min(40, s * ref * 2)
    const spacing = 2 + Math.min(10, s * ref * 0.6)
    const skew = -this.mmInv * 0.004
    const levels = 14
    const q0 = 120 * this.p.makers * calm
    for (let i = 0; i < levels; i++) {
      const q = q0 * Math.exp(-i / 5)
      const gap = Math.round(half + i * spacing)
      if (this.mmInv < 900) {
        const b = Math.round(ref - gap + skew)
        if (b > 0) this.mm.bid[b] += q
      }
      if (this.mmInv > -900) {
        const a = Math.round(ref + gap + skew)
        if (a < MAXP) this.mm.ask[a] += q
      }
    }
  }

  /**
   * Slow money: resting orders that thicken with distance from the price. They
   * refill slowly, so a fast fall eats the book faster than it comes back.
   */
  private refillDeep(rate = 0.012) {
    const a = Math.round(this.last)
    const lo = Math.max(1, a - 5200)
    const hi = Math.min(MAXP - 1, a + 3000)
    const bid = this.deep.bid
    const ask = this.deep.ask
    for (let i = lo; i < hi; i++) {
      const d = i - a
      if (d < 0) {
        const target = d > -4 ? 0 : 0.8 + Math.min(1, -d / 1500)
        bid[i] += (target - bid[i]) * rate
        ask[i] *= 0.8
      } else {
        const target = d < 4 ? 0 : 0.8 + Math.min(1, d / 1500)
        ask[i] += (target - ask[i]) * rate
        bid[i] *= 0.8
      }
    }
  }

  private quoteValue() {
    this.fd.fill(0)
    // new money keeps arriving, slowly
    this.fdCash = Math.min(5200, this.fdCash + 6)
    this.fdValue += gauss(this.r) * 0.002
    const v = this.fdValue / TICK
    const ref = this.last
    if (ref > v * 0.99 || this.fdCash <= 0) return
    // the cheaper it gets, the more they want — until the money runs out
    const want = Math.min(this.fdCash, 60 + (1 - ref / v) * 1600)
    for (let i = 0; i < 8; i++) {
      const lvl = Math.round(ref - 6 - i * 14)
      if (lvl > 0) this.fd[lvl] += want / 8
    }
  }

  /** Walk the book. With the risk engine on, no single order may move the price more than 1.2%. Returns units filled. */
  private market(side: 'buy' | 'sell', units: number) {
    let left = units
    let guard = 0
    const band = this.p.riskEngine ? this.last * 0.012 : Infinity
    const from = this.last
    while (left > 1e-9 && guard++ < 6000) {
      if (side === 'buy') {
        const a = this.bestAsk()
        if (a < 0 || a > from + band) break
        const take = Math.min(left, this.mm.ask[a])
        this.mm.ask[a] -= take
        this.mmInv -= take
        left -= take
        const fromDeep = Math.min(left, this.deep.ask[a])
        this.deep.ask[a] -= fromDeep
        left -= fromDeep
        this.last = a
      } else {
        const b = this.bestBid()
        if (b < 0 || b < from - band) break
        const fromMm = Math.min(left, this.mm.bid[b])
        this.mm.bid[b] -= fromMm
        this.mmInv += fromMm
        left -= fromMm
        const fromFd = Math.min(left, this.fd[b])
        this.fd[b] -= fromFd
        this.fdCash -= fromFd
        left -= fromFd
        const fromDeep = Math.min(left, this.deep.bid[b])
        this.deep.bid[b] -= fromDeep
        left -= fromDeep
        this.last = b
      }
    }
    const filled = units - left
    this.volNow += filled
    return filled
  }

  tick(): Snap {
    const r = this.r
    const p = this.p
    const halted = this.halted
    this.volNow = 0
    this.liqsNow = 0
    this.liqVolNow = 0
    const before = this.last

    this.refillDeep()
    this.quoteMakers()
    this.quoteValue()

    if (!halted) {
      // noise
      const n = 2 + Math.floor(r() * 3)
      for (let i = 0; i < n; i++) this.market(r() < 0.5 ? 'buy' : 'sell', Math.exp(gauss(r) * 0.6) * 6)
      // momentum: chase the last 2 seconds
      const back = this.hist[this.hist.length - 20]
      if (back) {
        const ret = (this.last - back) / back
        const m = Math.min(60, Math.abs(ret) * 2500)
        if (m > 1) this.market(ret > 0 ? 'buy' : 'sell', m * (0.6 + r() * 0.4))
      }
      // above value, value investors sell into the rally
      const over = this.last / (this.fdValue / TICK) - 1.01
      if (over > 0) this.market('sell', Math.min(160, over * 4000))
      // the leveraged crowd keeps opening longs
      let cap = p.leverage
      if (p.riskEngine) cap = Math.min(cap, Math.max(2, 0.02 / Math.max(this.sigma, 0.0004) / 2))
      if (r() < 0.55) {
        const size = Math.exp(gauss(r) * 0.5) * 16
        const lev = Math.max(1.5, cap * (0.55 + r() * 0.9))
        const got = this.market('buy', size)
        if (got > 0) {
          const entry = this.last
          this.positions.push({ entry, size: got, liq: entry * (1 - 1 / lev + 0.006) })
        }
      }
      // positions do not live forever: some close each second, win or lose
      if (this.positions.length && r() < 0.35) {
        const i = Math.floor(r() * this.positions.length)
        if (r() < this.positions.length / 260) {
          this.market('sell', this.positions[i].size)
          this.positions.splice(i, 1)
        }
      }
      // some take profit
      if (this.positions.length && r() < 0.12) {
        const i = Math.floor(r() * this.positions.length)
        const q = this.positions[i]
        if (this.last > q.entry * 1.01) {
          this.market('sell', q.size)
          this.positions.splice(i, 1)
        }
      }
      // the whale
      if (this.whale > 0) {
        const s = Math.min(this.whale, 130)
        const got = this.market('sell', s)
        // with price bands on, what the book could not take waits; without, it is gone
        this.whale -= p.riskEngine ? got : s
      }
      // liquidations triggered last step hit the book now
      if (this.pendingLiq > 0) {
        if (p.riskEngine) {
          this.queue += this.pendingLiq
        } else {
          this.liqVolNow += this.market('sell', this.pendingLiq)
        }
        this.pendingLiq = 0
      }
      if (p.riskEngine && this.queue > 0) {
        // work the queue in slices the book can carry
        let near = 0
        for (let i = Math.round(this.last) - 1; i > this.last * 0.99; i--) near += this.mm.bid[i] + this.fd[i]
        const slice = Math.min(this.queue, Math.max(4, near * 0.2))
        this.queue -= slice
        this.liqVolNow += this.market('sell', slice)
      }
    }

    // who is underwater now
    const px = this.last
    let liq = 0
    this.positions = this.positions.filter((q) => {
      if (q.liq < px) return true
      liq += q.size
      this.liqsNow++
      return false
    })
    this.pendingLiq += liq

    // volatility and fair-value estimates
    const ret = Math.min(0.05, Math.abs(Math.log(this.last / before)))
    this.sigma = this.sigma * 0.94 + ret * 0.06
    this.fair += (this.last - this.fair) * 0.3
    this.hist.push(this.last)
    if (this.hist.length > 400) this.hist.shift()

    // circuit breaker: -6% inside 4 seconds pauses matching for 5
    if (p.riskEngine && !halted && this.hist.length > 40) {
      const ref = Math.max(...this.hist.slice(-40))
      if (this.last < ref * 0.94) this.haltUntil = this.step + 50
    }
    if (halted) this.sigma *= 0.9

    const snap: Snap = {
      step: this.step,
      mid: this.last * TICK,
      bid: Math.max(0, this.bestBid()) * TICK,
      ask: Math.max(0, this.bestAsk()) * TICK,
      volume: this.volNow,
      liqs: this.liqsNow,
      liqVolume: this.liqVolNow,
      openInterest: this.positions.reduce((a, q) => a + q.size, 0),
      halted,
      queue: this.queue,
    }
    this.snaps.push(snap)
    this.step++
    return snap
  }
}

/** Same seed, same whale at the same second: how far does it fall? */
export function scenario(seed: number, p: Params, whaleAt = 200, steps = 600) {
  const m = new Market(seed, p)
  let low = Infinity
  let liqs = 0
  const start = m.mid * TICK
  for (let i = 0; i < steps; i++) {
    if (i === whaleAt) m.dumpWhale()
    const s = m.tick()
    if (i >= whaleAt) low = Math.min(low, s.mid)
    liqs += s.liqs
  }
  const before = m.snaps[whaleAt - 1].mid
  return {
    start,
    before,
    low,
    drawdown: low / before - 1,
    end: m.snaps[steps - 1].mid,
    liqs,
    oi: m.snaps[whaleAt - 1].openInterest,
  }
}
