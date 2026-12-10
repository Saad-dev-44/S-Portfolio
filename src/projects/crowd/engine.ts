/**
 * THE CROWD — 2,000 simulated buyers walk into a pricing page.
 *
 * Each buyer belongs to a segment (solo makers, teams, enterprises), carries a
 * willingness to pay drawn from that segment, values each plan differently,
 * and chooses with a multinomial-logit model — including the option to leave.
 * Two documented behavioural effects are built in:
 *   decoy   a plan priced next to the one you want sold, with less in it,
 *           makes the target look like a bargain (asymmetric dominance)
 *   anchor  showing a high price first makes the middle feel cheaper
 * The optimizer climbs the revenue surface with coordinate search and shows
 * every step it took.
 */
import { gauss, mix, mulberry32 } from '../rng'

export type PlanId = 'starter' | 'pro' | 'team'
export const PLANS: PlanId[] = ['starter', 'pro', 'team']
export type SegId = 'solo' | 'team' | 'ent'

export const SEGMENTS: {
  id: SegId
  name: string
  share: number
  median: number
  value: Record<PlanId | 'decoy', number>
}[] = [
  {
    id: 'solo',
    name: 'Solo makers',
    share: 0.55,
    median: 24,
    value: { starter: 1, pro: 1.45, team: 1.55, decoy: 1.1 },
  },
  { id: 'team', name: 'Teams', share: 0.35, median: 62, value: { starter: 0.45, pro: 1, team: 1.9, decoy: 0.7 } },
  { id: 'ent', name: 'Enterprises', share: 0.1, median: 210, value: { starter: 0.2, pro: 0.5, team: 1, decoy: 0.35 } },
]

export interface Pricing {
  starter: number
  pro: number
  team: number
  /** A "Pro Lite" priced just under Pro with less in it. */
  decoy: boolean
  /** Show a $499 Enterprise plan first. */
  anchor: boolean
}

export interface Buyer {
  seg: number
  wtp: number
}

export function buyers(n = 2000, seed = 11): Buyer[] {
  const r = mulberry32(mix(seed, 5))
  const out: Buyer[] = []
  for (let i = 0; i < n; i++) {
    const x = r()
    const seg = x < SEGMENTS[0].share ? 0 : x < SEGMENTS[0].share + SEGMENTS[1].share ? 1 : 2
    out.push({ seg, wtp: SEGMENTS[seg].median * Math.exp(gauss(r) * 0.55) })
  }
  return out
}

/** Utility of walking away. */
const OUTSIDE = 2

export const decoyPrice = (p: Pricing) => Math.round(p.pro * 0.88)

/** Choice probabilities for one buyer: [leave, starter, pro, team, decoy]. */
export function choose(b: Buyer, p: Pricing, out = new Float64Array(5)) {
  const s = SEGMENTS[b.seg]
  const scale = b.wtp * 0.3
  // after seeing $499 first, the middle of the page reads cheaper (contrast)
  const seen = p.anchor ? 0.86 : 1
  const u = out
  u[0] = OUTSIDE // they have other options: a competitor, a spreadsheet, doing nothing
  u[1] = (b.wtp * s.value.starter - p.starter) / scale
  u[2] = (b.wtp * s.value.pro - p.pro * seen) / scale + (p.decoy ? 0.6 : 0)
  u[3] = (b.wtp * s.value.team - p.team * seen) / scale
  u[4] = p.decoy ? (b.wtp * s.value.decoy - decoyPrice(p)) / scale - 1.6 : -Infinity
  let mx = -Infinity
  for (let k = 0; k < 5; k++) if (u[k] > mx) mx = u[k]
  let sum = 0
  for (let k = 0; k < 5; k++) {
    u[k] = Math.exp(u[k] - mx)
    sum += u[k]
  }
  for (let k = 0; k < 5; k++) u[k] /= sum
  return u
}

export interface Outcome {
  /** Share of visitors choosing: leave, starter, pro, team, decoy. */
  share: number[]
  conversion: number
  /** Revenue per visitor, per month. */
  rpv: number
  arpu: number
  /** Revenue per segment, per visitor. */
  bySeg: number[]
}

export function evaluate(bs: Buyer[], p: Pricing): Outcome {
  const share = [0, 0, 0, 0, 0]
  const bySeg = [0, 0, 0]
  const prices = [0, p.starter, p.pro, p.team, decoyPrice(p)]
  const buf = new Float64Array(5)
  let rev = 0
  for (const b of bs) {
    const q = choose(b, p, buf)
    let r = 0
    for (let k = 0; k < 5; k++) {
      share[k] += q[k]
      r += q[k] * prices[k]
    }
    rev += r
    bySeg[b.seg] += r
  }
  const n = bs.length
  const conversion = 1 - share[0] / n
  return {
    share: share.map((x) => x / n),
    conversion,
    rpv: rev / n,
    arpu: conversion > 0 ? rev / n / conversion : 0,
    bySeg: bySeg.map((x) => x / n),
  }
}

const LO = 3
const HI = 600

/** Coordinate search for revenue per visitor. Returns every accepted step, so the climb can be drawn. */
export function optimize(bs: Buyer[], start: Pricing, iters = 60) {
  const keep = (p: Pricing): Pricing => {
    // a plan ladder that makes sense: each plan costs more than the one below it
    const starter = Math.min(49, Math.max(LO, p.starter))
    const pro = Math.min(HI, Math.max(Math.ceil(starter * 1.6), p.pro))
    const team = Math.min(HI, Math.max(Math.ceil(pro * 1.6), p.team))
    return { ...p, starter, pro, team }
  }
  let cur = keep(start)
  let best = evaluate(bs, cur).rpv
  const path: { p: Pricing; rpv: number }[] = [{ p: cur, rpv: best }]
  const step: Record<PlanId, number> = { starter: cur.starter * 0.3, pro: cur.pro * 0.3, team: cur.team * 0.3 }
  for (let it = 0; it < iters; it++) {
    let moved = false
    for (const k of PLANS) {
      for (const dir of [1, -1]) {
        const cand = keep({ ...cur, [k]: Math.round(cur[k] + dir * step[k]) })
        const v = evaluate(bs, cand).rpv
        if (v > best + 1e-6) {
          best = v
          cur = cand
          path.push({ p: cur, rpv: best })
          moved = true
          break
        }
      }
    }
    if (!moved) {
      for (const k of PLANS) step[k] *= 0.5
      if (PLANS.every((k) => step[k] < 0.5)) break
    }
  }
  return { best: cur, rpv: best, path }
}

/** Revenue per visitor over a grid of (pro, team) prices, starter held. */
export function surface(bs: Buyer[], p: Pricing, n = 32, maxPro = 160, maxTeam = 420) {
  const z = new Float32Array(n * n)
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const pro = 5 + (maxPro - 5) * (i / (n - 1))
      const team = 10 + (maxTeam - 10) * (j / (n - 1))
      z[i * n + j] = evaluate(bs, { ...p, pro, team }).rpv
    }
  return { z, n, maxPro, maxTeam }
}

/** One simulated visitor's decision, for the crowd on screen. Returns 0 (leave) … 4 (decoy) and their segment. */
export function visitor(r: () => number, p: Pricing) {
  const x = r()
  const seg = x < SEGMENTS[0].share ? 0 : x < SEGMENTS[0].share + SEGMENTS[1].share ? 1 : 2
  const b: Buyer = { seg, wtp: SEGMENTS[seg].median * Math.exp(gauss(r) * 0.55) }
  const q = choose(b, p)
  let y = r()
  for (let k = 0; k < 5; k++) {
    y -= q[k]
    if (y <= 0) return { seg, pick: k }
  }
  return { seg, pick: 0 }
}
