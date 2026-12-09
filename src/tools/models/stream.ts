/**
 * Stream pipeline (Kafka-style): partitions cap parallelism; consumers beyond partitions idle.
 * Lag is simulated second by second over a day with a traffic shape and bursts.
 */
import { mulberry32 } from './rand'

export interface StreamIn {
  eventsPerSec: number // average ingest
  peakFactor: number // daily peak multiple of average
  burst: number // 0..1 chance per hour of a 3× burst lasting ~4 minutes
  partitions: number
  consumers: number
  perConsumer: number // events / s one consumer processes
  eventBytes: number
  retentionDays: number
  replication: number
}

export function stream(p: StreamIn, seed = 7) {
  const active = Math.min(p.partitions, p.consumers)
  const idle = Math.max(0, p.consumers - p.partitions)
  const throughput = active * p.perConsumer
  const rnd = mulberry32(seed)

  // 24h at 1-minute resolution (1440 points); diurnal sine with a peak at ~20:00.
  const minutes = 1440
  const ingest = new Float64Array(minutes)
  let dailyPeak = 0
  const lag = new Float64Array(minutes)
  let burstLeft = 0
  let q = 0
  let maxLag = 0
  let maxAt = 0
  let lagMinutes = 0
  for (let m = 0; m < minutes; m++) {
    const h = m / 60
    const shape = 1 + (p.peakFactor - 1) * Math.max(0, Math.sin(((h - 14) / 24) * Math.PI * 2) * 0.5 + 0.5) ** 2
    const norm = 1 + (p.peakFactor - 1) * 0.375 // mean of the shape term ≈ 0.375
    if (burstLeft <= 0 && rnd() < p.burst / 60) burstLeft = 3 + Math.floor(rnd() * 3)
    const burst = burstLeft-- > 0 ? 3 : 1
    dailyPeak = Math.max(dailyPeak, (p.eventsPerSec * shape) / norm)
    const r = (p.eventsPerSec * shape * burst) / norm
    ingest[m] = r
    q = Math.max(0, q + (r - throughput) * 60)
    lag[m] = q
    if (q > maxLag) {
      maxLag = q
      maxAt = m
    }
    if (q > throughput * 5) lagMinutes++
  }
  const burstPeak = Math.max(...ingest)
  const peakRate = dailyPeak
  const headroom = throughput / peakRate - 1
  const drainS =
    maxLag > 0 && throughput > p.eventsPerSec ? maxLag / (throughput - p.eventsPerSec) : maxLag > 0 ? Infinity : 0
  const perDay = p.eventsPerSec * 86400 * p.eventBytes
  const storage = perDay * p.retentionDays * p.replication
  // Partitions needed to hold the daily peak with 30% headroom (bursts above that are absorbed as lag).
  const needPartitions = Math.ceil((peakRate * 1.3) / p.perConsumer)
  return {
    active,
    idle,
    throughput,
    peakRate,
    burstPeak,
    headroom,
    maxLag,
    maxAt,
    maxLagSec: maxLag / Math.max(1, throughput),
    lagMinutes,
    drainS,
    perDay,
    storage,
    needPartitions,
    ingest: Array.from(ingest),
    lag: Array.from(lag),
  }
}
