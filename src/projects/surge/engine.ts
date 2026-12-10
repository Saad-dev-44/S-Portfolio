/**
 * Launch day, simulated. An hour of traffic in five-second steps through three
 * tiers (web, API, database). The web and API tiers autoscale, late; the
 * database does not. Each tier is an M/M/c queue: below capacity, the wait
 * comes from Erlang C; above it, a backlog builds, and whatever would wait
 * longer than the timeout fails. Requests that fail cost money.
 */

export type TierId = 'web' | 'api' | 'db'

export interface Settings {
  /** Peak traffic as a multiple of a normal day. */
  surge: number
  /** Seconds between asking for an instance and it serving traffic. */
  lag: number
  /** Cache in front of the database. */
  cache: boolean
  /** Read replicas behind the primary. */
  replicas: number
  /** Scale to the forecast before the launch, with a zone's worth of headroom. */
  prewarm: boolean
  /** Lose one of three zones at the peak. */
  zoneLoss: boolean
  /** Answer overflow with a lighter page instead of a timeout. */
  shed: boolean
}

export const DEFAULTS: Settings = { surge: 1, lag: 300, cache: false, replicas: 0, prewarm: false, zoneLoss: false, shed: false }

export interface Tier {
  id: TierId
  name: string
  /** Requests per second one server (instance, or database core) handles. */
  mu: number
  /** Mean service time, ms. */
  svc: number
  /** $ per instance-hour. */
  price: number
  min: number
  scales: boolean
}

export const TIERS: Record<TierId, Tier> = {
  web: { id: 'web', name: 'Web', mu: 400, svc: 12, price: 0.17, min: 4, scales: true },
  api: { id: 'api', name: 'API', mu: 110, svc: 35, price: 0.34, min: 6, scales: true },
  db: { id: 'db', name: 'Database', mu: 420, svc: 3, price: 0, min: 16, scales: false },
}

/** Normal peak, at the edge. */
export const BASE_RPS = 1500
/** API calls per page that gets past the CDN, and queries per API call. */
const API_PER_WEB = 0.6
const Q_PER_API = 3
const READ_SHARE = 0.8
const CACHE_HIT = 0.85
/** Each replica adds this many database cores for reads. */
const REPLICA_CORES = 12
const DB_HOURLY = 4.2
const REPLICA_HOURLY = 2.4
export const TIMEOUT_S = 3
export const SLO_MS = 800
const TARGET = 0.6
export const STEP = 5
export const MINUTES = 60
export const LAUNCH_MIN = 10
/** Revenue per successful page view at the edge, $. */
export const REV_PER_REQ = 0.012

/** Traffic at time t (seconds): a normal day, the campaign at minute 10, the long tail. */
export function traffic(t: number, surge: number) {
  const m = t / 60
  const wobble = 1 + 0.04 * Math.sin(t / 37) + 0.03 * Math.sin(t / 11)
  if (m < LAUNCH_MIN) return BASE_RPS * wobble
  const ramp = Math.min(1, (m - LAUNCH_MIN) / 2)
  const decay = Math.exp(-Math.max(0, m - LAUNCH_MIN - 4) / 30)
  return BASE_RPS * (1 + (surge - 1) * ramp * (0.4 + 0.6 * decay)) * wobble
}

/** Erlang C: the chance an arrival waits, for c servers at load a = λ/μ. */
export function erlangC(c: number, a: number) {
  if (a >= c) return 1
  let term = 1
  let sum = 1
  for (let k = 1; k < c; k++) {
    term *= a / k
    sum += term
  }
  term *= a / c
  const top = term * (c / (c - a))
  return top / (sum + top)
}

/** The 99th percentile wait in an M/M/c queue, seconds. */
export function p99Wait(c: number, lam: number, mu: number) {
  if (lam <= 0) return 0
  const C = erlangC(c, lam / mu)
  if (C <= 0.01) return 0
  const gap = c * mu - lam
  return gap <= 0 ? Infinity : Math.log(C / 0.01) / gap
}

export interface TierState {
  n: number
  pending: { at: number; k: number }[]
  backlog: number
  lam: number
  rho: number
  /** p99 time in this tier, ms. */
  p99: number
  failRate: number
}

export interface Frame {
  t: number
  lam: number
  ok: number
  shed: number
  failed: number
  p99: number
  tiers: Record<TierId, { n: number; rho: number; p99: number; fail: number; cap: number }>
}

export class Surge {
  t = 0
  s: Settings
  tiers: Record<TierId, TierState>
  frames: Frame[] = []
  served = 0
  failed = 0
  shedTotal = 0
  lost = 0
  cost = 0
  badSeconds = 0
  zoneDone = false
  private nextScale = 0

  constructor(s: Settings) {
    this.s = { ...s }
    const mk = (id: TierId): TierState => ({ n: this.startN(id), pending: [], backlog: 0, lam: 0, rho: 0, p99: 0, failRate: 0 })
    this.tiers = { web: mk('web'), api: mk('api'), db: mk('db') }
  }

  /** Instances a tier needs for a load, at the target utilisation. */
  static need(id: TierId, lam: number) {
    const T = TIERS[id]
    return Math.max(T.min, Math.ceil(lam / (T.mu * TARGET)))
  }

  private startN(id: TierId) {
    if (id === 'db') return TIERS.db.min
    const edge = BASE_RPS
    if (!this.s.prewarm) return Surge.need(id, id === 'web' ? edge : edge * API_PER_WEB)
    const peak = BASE_RPS * this.s.surge * 1.05
    // N+1 across three zones: two zones must carry the peak alone
    return Math.ceil(Surge.need(id, id === 'web' ? peak : peak * API_PER_WEB) * 1.5)
  }

  dbCores() {
    return TIERS.db.min + this.s.replicas * REPLICA_CORES
  }

  setSettings(s: Settings) {
    const was = this.s
    this.s = { ...s }
    if (s.prewarm && !was.prewarm) {
      for (const id of ['web', 'api'] as const) this.tiers[id].n = Math.max(this.tiers[id].n, this.startN(id))
    }
  }

  get done() {
    return this.t >= MINUTES * 60
  }

  step() {
    if (this.done) return null
    const s = this.s
    const t = this.t
    const dt = STEP
    // a zone goes dark at the peak
    if (s.zoneLoss && !this.zoneDone && t >= (LAUNCH_MIN + 3) * 60) {
      this.zoneDone = true
      for (const id of ['web', 'api'] as const) {
        const z = this.tiers[id]
        z.n = Math.max(1, Math.floor((z.n * 2) / 3))
        z.pending = z.pending.map((p) => ({ ...p, k: Math.floor((p.k * 2) / 3) }))
      }
    }
    // instances that finished booting
    for (const id of ['web', 'api'] as const) {
      const z = this.tiers[id]
      z.pending = z.pending.filter((p) => {
        if (p.at > t) return true
        z.n += p.k
        return false
      })
    }

    const edge = traffic(t, s.surge)
    let flow = edge
    let shed = 0
    let lost = 0
    const run = (id: TierId, lam: number, c: number) => {
      const T = TIERS[id]
      const z = this.tiers[id]
      const cap = c * T.mu
      z.lam = lam
      let over = 0
      if (lam > cap) {
        z.backlog += (lam - cap) * dt
        const room = cap * TIMEOUT_S
        if (z.backlog > room) {
          over = (z.backlog - room) / dt
          z.backlog = room
        }
      } else z.backlog = Math.max(0, z.backlog - (cap - lam) * dt)
      // above capacity, shedding answers the overflow with a light page instead of a timeout
      let fail = over
      if (s.shed && over > 0) {
        const light = over * 0.8
        shed += light
        fail = over - light
      }
      z.rho = Math.min(1.5, lam / cap)
      const queue = z.backlog / cap
      const w = lam < cap ? p99Wait(c, lam, T.mu) : 0
      z.p99 = T.svc * 3 + (Number.isFinite(w) ? w * 1000 : TIMEOUT_S * 1000) + queue * 1000
      z.failRate = lam > 0 ? fail / lam : 0
      lost += fail
      return Math.max(0, lam - over)
    }
    flow = run('web', flow, this.tiers.web.n)
    const apiLam = flow * API_PER_WEB
    const apiOut = run('api', apiLam, this.tiers.api.n)
    const q = apiOut * Q_PER_API * (s.cache ? 1 - CACHE_HIT * READ_SHARE : 1)
    run('db', q, this.dbCores())
    this.tiers.db.n = this.dbCores()

    // failures anywhere fail the page; shed pages still earn (a lighter page still sells, a little less)
    const fail = Math.min(edge, lost)
    const ok = Math.max(0, edge - fail)
    this.served += ok * dt
    this.failed += fail * dt
    this.shedTotal += shed * dt
    this.lost += (fail + shed * 0.4) * dt * REV_PER_REQ
    const p99 = Math.min(TIMEOUT_S * 1000, this.tiers.web.p99 + this.tiers.api.p99 + this.tiers.db.p99)
    if (p99 > SLO_MS || fail / edge > 0.01) this.badSeconds += dt

    // the autoscaler looks every 30 s and asks for what it needs now; it arrives `lag` later
    if (t >= this.nextScale) {
      this.nextScale = t + 30
      const loads: [TierId, number][] = [
        ['web', edge],
        ['api', edge * API_PER_WEB],
      ]
      for (const [id, lam] of loads) {
        const z = this.tiers[id]
        const coming = z.pending.reduce((a, p) => a + p.k, 0)
        const want = Surge.need(id, lam) - z.n - coming
        if (want > 0) z.pending.push({ at: t + s.lag, k: want })
      }
    }
    this.cost +=
      ((this.tiers.web.n * TIERS.web.price + this.tiers.api.n * TIERS.api.price + DB_HOURLY + s.replicas * REPLICA_HOURLY) * dt) / 3600

    const f: Frame = {
      t,
      lam: edge,
      ok,
      shed,
      failed: fail,
      p99,
      tiers: {
        web: { n: this.tiers.web.n, rho: this.tiers.web.rho, p99: this.tiers.web.p99, fail: this.tiers.web.failRate, cap: this.tiers.web.n * TIERS.web.mu },
        api: { n: this.tiers.api.n, rho: this.tiers.api.rho, p99: this.tiers.api.p99, fail: this.tiers.api.failRate, cap: this.tiers.api.n * TIERS.api.mu },
        db: { n: this.dbCores(), rho: this.tiers.db.rho, p99: this.tiers.db.p99, fail: this.tiers.db.failRate, cap: this.dbCores() * TIERS.db.mu },
      },
    }
    this.frames.push(f)
    this.t += dt
    return f
  }

  /** Run what is left of the hour at once. */
  finish() {
    while (!this.done) this.step()
    return this
  }

  /** The first tier to go over, and when. */
  firstBreak() {
    for (const f of this.frames)
      for (const id of ['web', 'api', 'db'] as const) if (f.tiers[id].rho >= 1) return { id, t: f.t }
    return null
  }
}

/** The surge at which a configuration first fails one page in a hundred at the peak. */
export function breakingPoint(s: Settings) {
  let lo = 1
  let hi = 40
  if (bad({ ...s, surge: hi })) {
    for (let k = 0; k < 14; k++) {
      const mid = (lo + hi) / 2
      if (bad({ ...s, surge: mid })) hi = mid
      else lo = mid
    }
    return lo
  }
  return null
}
function bad(s: Settings) {
  const m = new Surge(s).finish()
  return m.failed / Math.max(1, m.served + m.failed) > 0.01
}
