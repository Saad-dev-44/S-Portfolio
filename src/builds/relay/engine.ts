/**
 * RELAY: a partitioned event log with a consumer group.
 * Pure TypeScript with no DOM, so it runs the same in a Web Worker or on the main thread.
 */

export type Policy = 'block' | 'drop' | 'reject'
export interface RelayCfg {
  partitions: number
  /** unconsumed events a partition holds before backpressure applies */
  capacity: number
  /** events per second the producers try to write */
  produce: number
  /** events per second one consumer can process */
  consume: number
  consumers: number
  /** share of events that carry the single hot key */
  skew: number
  policy: Policy
  burst: boolean
}

export interface RelaySnap {
  t: number
  lag: number[]
  owner: number[]
  inRate: number
  outRate: number
  totalLag: number
  pending: number
  dropped: number
  rejected: number
  rebalances: number
  violations: number
  rebalancing: boolean
  consumers: number
  delivered: number
}

const KEYS = 1000

/** FNV-1a over the four bytes of an integer key. */
export function fnv1a(k: number) {
  let h = 0x811c9dc5
  for (let i = 0; i < 4; i++) {
    h ^= (k >>> (i * 8)) & 0xff
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

class Partition {
  keys: Int32Array
  seqs: Int32Array
  head = 0
  committed = 0
  constructor(readonly cap: number) {
    this.keys = new Int32Array(cap)
    this.seqs = new Int32Array(cap)
  }
  get lag() {
    return this.head - this.committed
  }
  full() {
    return this.head - this.committed >= this.cap
  }
  append(key: number, seq: number) {
    const i = this.head % this.cap
    this.keys[i] = key
    this.seqs[i] = seq
    this.head++
  }
}

export class Relay {
  cfg: RelayCfg
  parts: Partition[] = []
  owner: number[] = []
  /** per-key sequence numbers issued by the producer, and last seen by the group */
  issued = new Int32Array(KEYS)
  seen = new Int32Array(KEYS).fill(-1)
  pending = 0
  dropped = 0
  rejected = 0
  rebalances = 0
  violations = 0
  delivered = 0
  pausedFor = 0
  t = 0
  carryIn = 0
  carryOut = 0
  rand: () => number
  private win: { t: number; inn: number; out: number }[] = []
  private inn = 0
  private out = 0

  constructor(cfg: RelayCfg, seed = 5) {
    this.cfg = { ...cfg }
    let a = seed >>> 0
    this.rand = () => {
      a = (a + 0x6d2b79f5) >>> 0
      let t = a
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    this.topic()
    this.assign()
  }

  private topic() {
    this.parts = Array.from({ length: this.cfg.partitions }, () => new Partition(this.cfg.capacity))
  }

  /** Range assignment: each consumer takes a contiguous block of partitions. */
  private assign() {
    const P = this.parts.length
    const C = Math.max(0, this.cfg.consumers)
    this.owner = Array.from({ length: P }, (_, p) => (C ? Math.floor((p * C) / P) : -1))
  }

  configure(next: RelayCfg) {
    const topicChanged = next.partitions !== this.cfg.partitions || next.capacity !== this.cfg.capacity
    const groupChanged = next.consumers !== this.cfg.consumers
    this.cfg = { ...next }
    if (topicChanged) {
      // a new topic layout: old offsets do not carry over, as with a recreated topic
      this.topic()
      this.seen.fill(-1)
      this.issued.fill(0)
    }
    if (topicChanged || groupChanged) this.rebalance()
  }

  rebalance() {
    this.assign()
    this.rebalances++
    // the group stops consuming while partitions change hands
    this.pausedFor = 1.2
  }

  kill() {
    if (this.cfg.consumers <= 0) return
    this.cfg.consumers--
    this.rebalance()
  }

  add() {
    this.cfg.consumers++
    this.rebalance()
  }

  private key() {
    return this.rand() < this.cfg.skew ? 0 : 1 + Math.floor(this.rand() * (KEYS - 1))
  }

  /** advance the world by dt seconds */
  step(dt: number) {
    this.t += dt
    const c = this.cfg
    const P = this.parts.length
    // produce
    this.carryIn += c.produce * (c.burst ? 5 : 1) * dt
    let want = Math.floor(this.carryIn) + this.pending
    this.carryIn -= Math.floor(this.carryIn)
    this.pending = 0
    while (want > 0) {
      const k = this.key()
      const p = this.parts[fnv1a(k) % P]
      if (p.full()) {
        if (c.policy === 'block') {
          // the producer stalls: this event and everything behind it wait
          this.pending = want
          break
        }
        if (c.policy === 'reject') {
          this.rejected++
          want--
          continue
        }
        // drop-oldest: the oldest unconsumed event is discarded to make room
        p.committed++
        this.dropped++
      }
      p.append(k, this.issued[k]++)
      this.inn++
      want--
    }
    // consume
    if (this.pausedFor > 0) {
      this.pausedFor -= dt
    } else if (c.consumers > 0) {
      this.carryOut += c.consume * dt
      const budget = Math.floor(this.carryOut)
      this.carryOut -= budget
      for (let cid = 0; cid < c.consumers; cid++) {
        const mine: Partition[] = []
        for (let p = 0; p < P; p++) if (this.owner[p] === cid) mine.push(this.parts[p])
        let left = budget
        // round-robin across this consumer's partitions so none starves
        while (left > 0) {
          let moved = false
          for (const p of mine) {
            if (left <= 0) break
            const n = Math.min(p.lag, Math.max(1, Math.ceil(left / mine.length)))
            for (let i = 0; i < n; i++) {
              const at = p.committed % p.cap
              const k = p.keys[at]
              const s = p.seqs[at]
              if (s <= this.seen[k]) this.violations++
              this.seen[k] = s
              p.committed++
            }
            if (n > 0) moved = true
            left -= n
            this.out += n
            this.delivered += n
          }
          if (!moved) break
        }
      }
    }
    this.win.push({ t: this.t, inn: this.inn, out: this.out })
    while (this.win.length > 2 && this.t - this.win[0].t > 1) this.win.shift()
  }

  snap(): RelaySnap {
    const w0 = this.win[0]
    const w1 = this.win[this.win.length - 1]
    const span = Math.max(0.05, (w1?.t ?? 0) - (w0?.t ?? 0))
    const lag = this.parts.map((p) => p.lag)
    return {
      t: this.t,
      lag,
      owner: [...this.owner],
      inRate: w0 && w1 ? (w1.inn - w0.inn) / span : 0,
      outRate: w0 && w1 ? (w1.out - w0.out) / span : 0,
      totalLag: lag.reduce((s, v) => s + v, 0),
      pending: this.pending,
      dropped: this.dropped,
      rejected: this.rejected,
      rebalances: this.rebalances,
      violations: this.violations,
      rebalancing: this.pausedFor > 0,
      consumers: this.cfg.consumers,
      delivered: this.delivered,
    }
  }
}

export interface LogBench {
  events: number
  ms: number
  perSec: number
}

/** Raw speed of the log: append and consume through a ring of partitions. */
export function benchLog(n = 2_000_000): LogBench {
  const r = new Relay({
    partitions: 8,
    capacity: 65536,
    produce: 0,
    consume: 0,
    consumers: 0,
    skew: 0,
    policy: 'drop',
    burst: false,
  })
  const parts = r.parts
  const t0 = performance.now()
  let sum = 0
  for (let i = 0; i < n; i++) {
    const k = i % 1000
    const p = parts[fnv1a(k) & 7]
    if (p.full()) p.committed++
    p.append(k, i)
    if ((i & 3) === 3) {
      for (const q of parts) {
        if (q.lag > 0) {
          sum += q.keys[q.committed % q.cap]
          q.committed++
        }
      }
    }
  }
  const ms = performance.now() - t0
  void sum
  return { events: n, ms, perSec: n / (ms / 1000) }
}
