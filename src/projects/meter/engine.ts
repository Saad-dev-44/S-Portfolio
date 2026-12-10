/**
 * METERLINE — a month of a multi-tenant, usage-billed SaaS, one hour per tick.
 *
 *  · Tenants on three plans with a base fee, included calls and an overage rate.
 *  · Usage follows a daily curve with noise. The network delivers at least once:
 *    a share of events arrives twice. An idempotency store keyed per event drops
 *    the copies; without it, customers are billed for them.
 *  · All tenants share one cluster. Its p99 latency follows its utilisation.
 *    A per-tenant token bucket caps each tenant at its plan's limit, so one
 *    rogue tenant gets 429s instead of slowing everyone down.
 *  · Plan changes mid-month are prorated by the hour, base and allowance both.
 */
import { gauss, mulberry32, type Rng } from '../rng'

export interface Plan {
  id: 'starter' | 'growth' | 'enterprise'
  name: string
  /** $ per month. */
  base: number
  /** Calls included per month. */
  included: number
  /** $ per million calls over the allowance. */
  overage: number
  /** Requests per second the tenant may send. */
  limit: number
}

export const PLANS: Record<Plan['id'], Plan> = {
  starter: { id: 'starter', name: 'Starter', base: 99, included: 10e6, overage: 120, limit: 40 },
  growth: { id: 'growth', name: 'Growth', base: 990, included: 150e6, overage: 80, limit: 300 },
  enterprise: { id: 'enterprise', name: 'Enterprise', base: 4900, included: 1.2e9, overage: 40, limit: 1500 },
}

const TENANTS: [string, Plan['id'], number][] = [
  ['Northwind', 'growth', 85],
  ['Bluefin', 'enterprise', 430],
  ['Oakridge', 'starter', 6],
  ['Copperleaf', 'growth', 120],
  ['Halcyon', 'starter', 4],
  ['Meridian', 'enterprise', 380],
  ['Quarry', 'growth', 60],
  ['Lumen', 'starter', 9],
  ['Atlas', 'growth', 95],
  ['Sable', 'starter', 3],
  ['Verve', 'growth', 70],
  ['Kestrel', 'enterprise', 300],
]

export const HOURS = 720
/** Cluster capacity in requests per second. */
export const CAPACITY = 3000
export const SLO_MS = 300
/** The tenant that goes rogue. */
export const ROGUE = 0

export interface Segment {
  plan: Plan['id']
  from: number
  calls: number
  billed: number
}

export interface Tenant {
  name: string
  mean: number
  segs: Segment[]
  /** Calls actually made this month. */
  calls: number
  /** Duplicates delivered and dropped / billed. */
  dupDropped: number
  dupBilled: number
  throttled: number
  /** Last hour's p99 seen by this tenant. */
  p99: number
}

export interface Settings {
  idempotency: boolean
  limiter: boolean
  retry: number
  rogue: boolean
}

export interface Line {
  label: string
  amount: number
}

export class Meter {
  rng: Rng
  hour = 0
  tenants: Tenant[]
  p99 = 0
  rho = 0
  rps = 0
  admitted = 0
  /** Neighbours (not the rogue) whose p99 broke the SLO at least once this month. */
  breached = new Set<number>()
  hourDup = 0
  hourThrottled = 0

  constructor(seed = 7) {
    this.rng = mulberry32(seed)
    this.tenants = TENANTS.map(([name, plan, mean]) => ({
      name,
      mean,
      segs: [{ plan, from: 0, calls: 0, billed: 0 }],
      calls: 0,
      dupDropped: 0,
      dupBilled: 0,
      throttled: 0,
      p99: 0,
    }))
  }

  plan(t: Tenant) {
    return PLANS[t.segs.at(-1)!.plan]
  }

  /** One hour of traffic. */
  tick(s: Settings) {
    if (this.hour >= HOURS) return false
    const h = this.hour % 24
    const day = 0.45 + 0.75 * Math.pow(Math.sin((Math.PI * (h - 5)) / 24), 2)
    const rates = this.tenants.map((t, i) => {
      let r = t.mean * day * Math.max(0.3, 1 + 0.12 * gauss(this.rng))
      if (s.rogue && i === ROGUE) r *= 25
      return r
    })
    this.rps = rates.reduce((a, b) => a + b, 0)
    const admitted = rates.map((r, i) => (s.limiter ? Math.min(r, this.plan(this.tenants[i]!).limit) : r))
    this.admitted = admitted.reduce((a, b) => a + b, 0)
    this.rho = this.admitted / CAPACITY
    // p99 of a shared queue: flat when idle, a wall near saturation, timeouts beyond it
    const base = 40
    this.p99 = this.rho < 0.97 ? base * (1 + (1.6 * this.rho) / (1 - this.rho)) : 5000
    this.hourDup = 0
    this.hourThrottled = 0
    this.tenants.forEach((t, i) => {
      const calls = admitted[i]! * 3600
      const dups = calls * s.retry * Math.max(0, 1 + 0.2 * gauss(this.rng))
      const seg = t.segs.at(-1)!
      t.calls += calls
      seg.calls += calls
      if (s.idempotency) {
        t.dupDropped += dups
        seg.billed += calls
      } else {
        t.dupBilled += dups
        seg.billed += calls + dups
      }
      this.hourDup += dups
      const thr = (rates[i]! - admitted[i]!) * 3600
      t.throttled += thr
      this.hourThrottled += thr
      t.p99 = this.p99
      if (i !== ROGUE && this.p99 > SLO_MS) this.breached.add(i)
    })
    this.hour++
    return true
  }

  /** Move a tenant to another plan from this hour on. */
  change(i: number, plan: Plan['id']) {
    const t = this.tenants[i]!
    if (t.segs.at(-1)!.plan === plan) return
    t.segs.push({ plan, from: this.hour, calls: 0, billed: 0 })
  }

  /** The invoice so far, line by line, prorated by the hour. */
  invoice(t: Tenant, billedKey: 'billed' | 'calls' = 'billed'): { lines: Line[]; total: number } {
    const lines: Line[] = []
    t.segs.forEach((seg, k) => {
      const to = t.segs[k + 1]?.from ?? HOURS
      const share = (to - seg.from) / HOURS
      const p = PLANS[seg.plan]
      const pr = t.segs.length > 1
      lines.push({ label: `${p.name} base${pr ? ` (${Math.round(share * 30)} days)` : ''}`, amount: p.base * share })
      const over = Math.max(0, seg[billedKey] - p.included * share)
      if (over > 0) lines.push({ label: `${p.name} overage · ${(over / 1e6).toFixed(1)}M calls`, amount: (over / 1e6) * p.overage })
    })
    return { lines, total: lines.reduce((a, l) => a + l.amount, 0) }
  }

  /** $ billed above what the tenant actually used. */
  overbilled() {
    let usd = 0
    let tenants = 0
    for (const t of this.tenants) {
      const d = this.invoice(t, 'billed').total - this.invoice(t, 'calls').total
      if (d > 0.005) {
        usd += d
        tenants++
      }
    }
    return { usd, tenants }
  }

  totals() {
    let base = 0
    let usage = 0
    for (const t of this.tenants) {
      const inv = this.invoice(t)
      for (const l of inv.lines) {
        if (l.label.includes('base')) base += l.amount
        else usage += l.amount
      }
    }
    const mrr = this.tenants.reduce((a, t) => a + this.plan(t).base, 0)
    return { base, usage, mrr }
  }
}
