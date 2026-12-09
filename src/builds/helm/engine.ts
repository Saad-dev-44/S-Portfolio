/**
 * HELM: a limit order book and matching engine.
 * Price-time priority, partial fills, market and limit orders, cancels,
 * self-trade prevention and a pre-trade risk gate. Prices are integer ticks,
 * so nothing here ever rounds a float.
 */

export type Side = 'buy' | 'sell'
export interface Order {
  id: number
  side: Side
  /** ticks; market orders carry +/-Infinity */
  px: number
  qty: number
  owner: number
  ts: number
}
export interface Trade {
  px: number
  qty: number
  taker: Side
  maker: number
  takerOwner: number
  makerOwner: number
  ts: number
}

/** One side of the book: price levels sorted best-first, each a FIFO queue. */
class Side_ {
  prices: number[] = []
  levels = new Map<number, { q: Order[]; head: number; size: number }>()
  constructor(readonly better: (a: number, b: number) => boolean) {}

  best(): number | undefined {
    return this.prices[0]
  }
  /** binary search for the insert position that keeps best-first order */
  private slot(px: number) {
    let lo = 0
    let hi = this.prices.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (this.better(this.prices[mid], px)) lo = mid + 1
      else hi = mid
    }
    return lo
  }
  add(o: Order) {
    let lvl = this.levels.get(o.px)
    if (!lvl) {
      lvl = { q: [], head: 0, size: 0 }
      this.levels.set(o.px, lvl)
      this.prices.splice(this.slot(o.px), 0, o.px)
    }
    lvl.q.push(o)
    lvl.size += o.qty
  }
  drop(px: number) {
    this.levels.delete(px)
    const i = this.prices.indexOf(px)
    if (i >= 0) this.prices.splice(i, 1)
  }
  depth(n: number) {
    const out: { px: number; qty: number }[] = []
    for (const px of this.prices) {
      const l = this.levels.get(px)
      if (l && l.size > 0) out.push({ px, qty: l.size })
      if (out.length >= n) break
    }
    return out
  }
}

export interface Limits {
  /** absolute position cap, in units */
  maxPos: number
  /** largest single order, in units */
  maxQty: number
  /** limit price must sit within this share of the last trade */
  band: number
  kill: boolean
}

export type Reject = { ok: false; reason: string }
export type Accept = { ok: true; id: number; trades: Trade[]; rested: number }

export class Book {
  bids = new Side_((a, b) => a > b)
  asks = new Side_((a, b) => a < b)
  live = new Map<number, Order>()
  pos = new Map<number, number>()
  cash = new Map<number, number>()
  last = 0
  seq = 1
  clock = 0
  volume = 0
  trades = 0
  /** the most recent fills, newest last */
  tape: Trade[] = []

  constructor(startPx: number) {
    this.last = startPx
  }

  /** Pre-trade risk. Only the owners passed in are gated (the house desk is not). */
  check(side: Side, px: number, qty: number, owner: number, lim: Limits): string | null {
    if (lim.kill) return 'Kill switch is on: all new orders are refused.'
    if (!Number.isFinite(qty) || qty <= 0 || Math.floor(qty) !== qty)
      return 'Quantity must be a whole number above zero.'
    if (qty > lim.maxQty) return `Order of ${qty} is above the ${lim.maxQty} per-order cap.`
    const p = this.pos.get(owner) ?? 0
    const after = p + (side === 'buy' ? qty : -qty)
    if (Math.abs(after) > lim.maxPos) return `Would take the position to ${after}, past the ±${lim.maxPos} cap.`
    if (Number.isFinite(px)) {
      const dev = Math.abs(px - this.last) / this.last
      if (dev > lim.band)
        return `Price is ${(dev * 100).toFixed(1)}% from the last trade; the band is ${(lim.band * 100).toFixed(0)}%.`
    }
    return null
  }

  submit(side: Side, px: number, qty: number, owner: number): Accept {
    const o: Order = { id: this.seq++, side, px, qty, owner, ts: this.clock++ }
    const book = side === 'buy' ? this.asks : this.bids
    const crosses = (best: number) => (side === 'buy' ? px >= best : px <= best)
    const trades: Trade[] = []
    while (o.qty > 0) {
      const best = book.best()
      if (best === undefined || !crosses(best)) break
      const lvl = book.levels.get(best)!
      while (o.qty > 0 && lvl.head < lvl.q.length) {
        const m = lvl.q[lvl.head]
        if (m.qty === 0) {
          lvl.head++
          continue
        }
        if (m.owner === owner) {
          // self-trade prevention: the resting order is cancelled, never crossed
          lvl.size -= m.qty
          m.qty = 0
          this.live.delete(m.id)
          lvl.head++
          continue
        }
        const q = Math.min(o.qty, m.qty)
        o.qty -= q
        m.qty -= q
        lvl.size -= q
        this.settle(owner, m.owner, side, best, q)
        const t: Trade = {
          px: best,
          qty: q,
          taker: side,
          maker: m.id,
          takerOwner: owner,
          makerOwner: m.owner,
          ts: o.ts,
        }
        trades.push(t)
        this.tape.push(t)
        if (this.tape.length > 120) this.tape.splice(0, 60)
        if (m.qty === 0) {
          this.live.delete(m.id)
          lvl.head++
        }
      }
      if (lvl.head >= lvl.q.length || lvl.size <= 0) book.drop(best)
      else if (lvl.head > 64) {
        lvl.q = lvl.q.slice(lvl.head)
        lvl.head = 0
      }
    }
    let rested = 0
    if (o.qty > 0 && Number.isFinite(px)) {
      ;(side === 'buy' ? this.bids : this.asks).add(o)
      this.live.set(o.id, o)
      rested = o.qty
    }
    return { ok: true, id: o.id, trades, rested }
  }

  private settle(taker: number, maker: number, side: Side, px: number, q: number) {
    const s = side === 'buy' ? 1 : -1
    this.pos.set(taker, (this.pos.get(taker) ?? 0) + s * q)
    this.pos.set(maker, (this.pos.get(maker) ?? 0) - s * q)
    this.cash.set(taker, (this.cash.get(taker) ?? 0) - s * q * px)
    this.cash.set(maker, (this.cash.get(maker) ?? 0) + s * q * px)
    this.last = px
    this.volume += q
    this.trades++
  }

  cancel(id: number) {
    const o = this.live.get(id)
    if (!o) return false
    const side = o.side === 'buy' ? this.bids : this.asks
    const lvl = side.levels.get(o.px)
    if (lvl) {
      lvl.size -= o.qty
      if (lvl.size <= 0) side.drop(o.px)
    }
    o.qty = 0
    this.live.delete(id)
    return true
  }

  cancelAll(owner: number) {
    for (const [id, o] of this.live) if (o.owner === owner) this.cancel(id)
  }

  mid() {
    const b = this.bids.best()
    const a = this.asks.best()
    if (b !== undefined && a !== undefined) return (a + b) / 2
    return this.last
  }

  /** mark-to-mid profit and loss, in ticks × units */
  pnl(owner: number) {
    return (this.cash.get(owner) ?? 0) + (this.pos.get(owner) ?? 0) * this.mid()
  }
}

/* ── a market to trade against ─────────────────────────────────────────── */

export const HOUSE = 0
export const YOU = 1

/** Deterministic RNG so a replay is a replay. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface MarketCfg {
  /** fair-value volatility per step, in ticks */
  vol: number
  /** market makers' half spread, ticks */
  spread: number
  /** share of flow that is aggressive (market orders) */
  aggression: number
}

/**
 * A few agents: market makers quote around a drifting fair value and refresh;
 * takers hit the book; a momentum agent chases the last move.
 */
export class Market {
  fair: number
  rand: () => number
  quotes: number[] = []
  constructor(
    readonly book: Book,
    seed = 7,
  ) {
    this.fair = book.last
    this.rand = rng(seed)
  }
  step(cfg: MarketCfg, events = 40) {
    const r = this.rand
    const g = () => {
      // Box-Muller
      const u = Math.max(1e-9, r())
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r())
    }
    this.fair = Math.max(50, this.fair + g() * cfg.vol)
    // makers: pull and re-quote a ladder
    for (const id of this.quotes) this.book.cancel(id)
    this.quotes = []
    const f = Math.round(this.fair)
    for (let k = 0; k < 6; k++) {
      const off = cfg.spread + k * Math.max(1, Math.round(cfg.spread / 2))
      const size = 20 + Math.round(r() * 60) + k * 25
      const b = this.book.submit('buy', f - off, size, HOUSE + 100 + k)
      const a = this.book.submit('sell', f + off, size, HOUSE + 200 + k)
      if (b.rested) this.quotes.push(b.id)
      if (a.rested) this.quotes.push(a.id)
    }
    // flow
    const prev = this.book.last
    for (let i = 0; i < events; i++) {
      const lean = (this.fair - this.book.mid()) / Math.max(1, cfg.spread * 2)
      const buy = r() < 0.5 + Math.max(-0.35, Math.min(0.35, lean * 0.25))
      const qty = 1 + Math.round(r() * r() * 40)
      const owner = 300 + Math.floor(r() * 50)
      if (r() < cfg.aggression) this.book.submit(buy ? 'buy' : 'sell', buy ? Infinity : -Infinity, qty, owner)
      else {
        const off = 1 + Math.round(r() * cfg.spread * 3)
        this.book.submit(buy ? 'buy' : 'sell', buy ? f - off : f + off, qty, owner)
      }
    }
    // momentum: chase a large move
    const mv = this.book.last - prev
    if (Math.abs(mv) > cfg.spread * 2)
      this.book.submit(mv > 0 ? 'buy' : 'sell', mv > 0 ? Infinity : -Infinity, 10 + Math.round(r() * 30), 400)
    // stale resting orders from takers decay away
    if (this.book.live.size > 4000) {
      let n = 0
      for (const [id, o] of this.book.live) {
        if (o.owner >= 300 && o.owner < 350) this.book.cancel(id)
        if (++n > 1500) break
      }
    }
  }
}

/* ── benchmark ─────────────────────────────────────────────────────────── */

export interface BenchResult {
  orders: number
  ms: number
  perSec: number
  trades: number
  /** per-order latency quantiles in microseconds, from batch timings */
  p50: number
  p99: number
}

/** Throughput of the engine on this device: a realistic mix of limits, markets and cancels. */
export function bench(n = 60000, seed = 11): BenchResult {
  const b = new Book(10000)
  const r = rng(seed)
  const ids: number[] = []
  const batch = 500
  const lat: number[] = []
  const t0 = performance.now()
  let tb = t0
  for (let i = 0; i < n; i++) {
    const x = r()
    const buy = r() < 0.5
    if (x < 0.12 && ids.length) {
      b.cancel(ids[Math.floor(r() * ids.length)])
    } else if (x < 0.3) {
      b.submit(buy ? 'buy' : 'sell', buy ? Infinity : -Infinity, 1 + Math.floor(r() * 20), 2 + (i % 97))
    } else {
      const px = 10000 + Math.round((r() - 0.5) * 60) + (buy ? -4 : 4)
      const res = b.submit(buy ? 'buy' : 'sell', px, 1 + Math.floor(r() * 50), 2 + (i % 97))
      if (res.rested) {
        ids.push(res.id)
        if (ids.length > 5000) ids.splice(0, 1000)
      }
    }
    if ((i + 1) % batch === 0) {
      const t = performance.now()
      lat.push(((t - tb) * 1000) / batch)
      tb = t
    }
  }
  const ms = performance.now() - t0
  lat.sort((a, c) => a - c)
  const q = (p: number) => lat[Math.min(lat.length - 1, Math.floor(p * lat.length))] ?? 0
  return { orders: n, ms, perSec: n / (ms / 1000), trades: b.trades, p50: q(0.5), p99: q(0.99) }
}
