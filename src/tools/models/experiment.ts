/** Experiment design: sample size, duration, power, and a Bayesian readout of the result. */
import { compare, normCdf } from '../../lib/stats'

/** Inverse standard normal (Acklam). Max relative error ~1.15e-9. */
export function normInv(p: number): number {
  const a = [
    -39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239,
  ]
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572]
  const c = [
    -0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968,
    2.938163982698783,
  ]
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416]
  const lo = 0.02425
  if (p <= 0) return -Infinity
  if (p >= 1) return Infinity
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p))
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    )
  }
  if (p > 1 - lo) return -normInv(1 - p)
  const q = p - 0.5
  const r = q * q
  return (
    ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
    (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
  )
}

export interface ExpIn {
  base: number // baseline conversion
  mde: number // minimum detectable effect, relative (0.1 = +10%)
  alpha: number
  power: number
  daily: number // visitors per day entering the test
  split: number // share of traffic in the test (0..1), divided evenly across arms
  arms: number // including control
}

/** Per-arm n for a two-sided two-proportion z-test (Bonferroni across the treatment arms). */
export function sampleSize(p: ExpIn) {
  const p1 = p.base
  const p2 = p.base * (1 + p.mde)
  const k = Math.max(1, p.arms - 1)
  const za = normInv(1 - p.alpha / (2 * k))
  const zb = normInv(p.power)
  const pbar = (p1 + p2) / 2
  const n =
    (za * Math.sqrt(2 * pbar * (1 - pbar)) + zb * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2))) ** 2 / (p2 - p1) ** 2
  const perArm = Math.ceil(n)
  const total = perArm * p.arms
  const days = total / Math.max(1, p.daily * p.split)
  return { p1, p2, perArm, total, days, za, zb }
}

/** Power at a given per-arm n for a given true relative lift. */
export function powerAt(p: ExpIn, n: number, lift: number) {
  const p1 = p.base
  const p2 = p.base * (1 + lift)
  const k = Math.max(1, p.arms - 1)
  const za = normInv(1 - p.alpha / (2 * k))
  const pbar = (p1 + p2) / 2
  const se0 = Math.sqrt((2 * pbar * (1 - pbar)) / n)
  const se1 = Math.sqrt((p1 * (1 - p1) + p2 * (1 - p2)) / n)
  return normCdf((Math.abs(p2 - p1) - za * se0) / se1)
}

/** Bayesian readout with a flat Beta(1,1) prior. */
export function readout(nA: number, cA: number, nB: number, cB: number) {
  const r = compare(1 + cA, 1 + nA - cA, 1 + cB, 1 + nB - cB, 8000)
  return { ...r, rateA: cA / Math.max(1, nA), rateB: cB / Math.max(1, nB) }
}
