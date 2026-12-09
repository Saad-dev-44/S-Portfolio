/**
 * Capacity planning with queueing theory (M/M/c, Erlang C).
 * A load balancer spreads traffic evenly; each instance is its own M/M/c queue with c = workers and λ = rps / instances.
 * (Pooling the whole fleet into one queue would flatter the numbers: real requests cannot jump between machines.)
 */
export interface CapIn {
  rps: number // peak requests / s
  serviceMs: number // mean CPU-bound service time per request
  workers: number // concurrent slots per instance
  sloMs: number // p99 latency target
  cacheHit: number // 0..1
  queriesPerReq: number // DB queries per cache miss
  dbQps: number // one DB node sustains this many qps at 70%
  instanceCost: number // $ / month per instance
  dbCost: number // $ / month per DB node
  azs: number // availability zones the fleet spreads over
  survive: boolean // keep the SLO with one AZ down
}

/** Erlang C: probability an arrival waits, for c servers at offered load a = λ/μ (in erlangs). */
export function erlangC(c: number, a: number) {
  if (a >= c) return 1
  let b = 1
  for (let k = 1; k <= c; k++) b = (a * b) / (k + a * b)
  return (c * b) / (c - a * (1 - b))
}

/** Latency quantile (ms) for an M/M/c queue: service time plus the q-th quantile of wait. */
export function latencyQ(c: number, lambda: number, serviceMs: number, q: number) {
  const mu = 1000 / serviceMs
  const a = lambda / mu
  if (a >= c) return Infinity
  const pw = erlangC(c, a)
  const rate = c * mu - lambda
  // P(W > t) = pw · e^(−rate·t). Wait quantile is zero when pw ≤ 1 − q.
  const tail = pw <= 1 - q ? 0 : (Math.log(pw / (1 - q)) / rate) * 1000
  // Plus the service-time quantile (exponential). The sum of two quantiles bounds the true one from above: conservative.
  return tail - Math.log(1 - Math.min(q, 0.999)) * serviceMs
}

export function capacity(p: CapIn) {
  const mu = 1000 / p.serviceMs
  const perInst = p.workers
  const util = (inst: number) => p.rps / (inst * perInst * mu)
  const p99 = (inst: number) => latencyQ(perInst, p.rps / inst, p.serviceMs, 0.99)
  const p50 = (inst: number) => latencyQ(perInst, p.rps / inst, p.serviceMs, 0.5)

  const minStable = Math.floor(p.rps / (perInst * mu)) + 1
  let need = minStable
  while (need < 4000 && (p99(need) > p.sloMs || util(need) > 0.7)) need++
  // A zone loss removes 1/azs of the fleet. Size so the survivors still hold the SLO.
  let fleet = need
  if (p.survive && p.azs > 1) {
    fleet = Math.ceil((need * p.azs) / (p.azs - 1))
  }
  fleet = Math.max(fleet, p.azs) // at least one per zone
  fleet = Math.ceil(fleet / p.azs) * p.azs // even spread

  const dbLoad = p.rps * (1 - p.cacheHit) * p.queriesPerReq
  const dbNodes = Math.max(p.survive ? 2 : 1, Math.ceil(dbLoad / p.dbQps) + (p.survive ? 1 : 0))
  const cost = { app: fleet * p.instanceCost, db: dbNodes * p.dbCost }
  const total = cost.app + cost.db

  const span = Math.max(fleet + 6, Math.ceil(fleet * 1.6))
  const curve: { n: number; p50: number; p99: number; util: number }[] = []
  for (let n = minStable; n <= span; n++) curve.push({ n, p50: p50(n), p99: p99(n), util: util(n) })

  const lost = Math.round((fleet * (p.azs - 1)) / p.azs)
  const degraded = p.azs > 1 ? { n: lost, p99: p99(lost), util: util(lost) } : null

  return {
    minStable,
    need,
    fleet,
    p99: p99(fleet),
    p50: p50(fleet),
    util: util(fleet),
    dbLoad,
    dbNodes,
    dbUtil: dbLoad / (dbNodes * p.dbQps),
    cost,
    total,
    perMillion: total / ((p.rps * 0.35 * 86400 * 30) / 1e6), // 35% average of peak
    curve,
    degraded,
  }
}
