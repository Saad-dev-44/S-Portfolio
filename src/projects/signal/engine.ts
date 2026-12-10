/**
 * SIGNAL — marketing attribution against a known truth, then budget allocation.
 *
 *  · A journey simulator where the causal effect of every channel is known.
 *    Upper-funnel channels (social, display) create demand; search mostly
 *    captures demand that already exists, so it shows up at the end of paths.
 *  · Every random draw is fixed per visitor (common random numbers), so the
 *    truth for a channel is exact: re-run the same visitors without it and
 *    count the sales that disappear.
 *  · Four attribution models computed from the observed paths: first click,
 *    last click, linear, and Markov-chain removal effect.
 *  · A budget allocator over the simulated response: same total budget,
 *    moved step by step to the channel with the highest marginal return.
 */
import { mulberry32 } from '../rng'

export const CHANNELS = ['search', 'social', 'email', 'affil', 'display'] as const
export type Channel = (typeof CHANNELS)[number]
export const LABEL: Record<Channel, string> = {
  search: 'Search',
  social: 'Paid social',
  email: 'Email',
  affil: 'Affiliates',
  display: 'Display & video',
}

interface Truth {
  /** Max share of visitors a channel can reach, and the spend that reaches half of that. */
  reach: number
  half: number
  /** Causal lift on the log-odds of buying. */
  beta: number
  /** When in the journey it tends to happen (0 early, 1 late). */
  when: number
}

const TRUTH: Record<Channel, Truth> = {
  search: { reach: 0.3, half: 30_000, beta: 0.35, when: 0.9 },
  social: { reach: 0.5, half: 22_000, beta: 0.95, when: 0.15 },
  email: { reach: 0.3, half: 4_000, beta: 0.55, when: 0.55 },
  affil: { reach: 0.22, half: 18_000, beta: 0.2, when: 0.8 },
  display: { reach: 0.55, half: 26_000, beta: 0.7, when: 0.05 },
}
const B0 = -3.9
/** Seeing an upper-funnel ad makes people search for you. */
const SEARCH_PULL = 1.1

export type Spend = Record<Channel, number>

export const START_SPEND: Spend = { search: 40_000, social: 12_000, email: 3_000, affil: 30_000, display: 15_000 }
export const AOV = 85

/** The fixed randomness of each visitor: the same person in every universe. */
export class Crowd {
  n: number
  u: Float32Array
  constructor(n: number, seed = 11) {
    this.n = n
    const r = mulberry32(seed)
    // per visitor: 5 exposure draws, 5 timing draws, 1 purchase draw
    this.u = new Float32Array(n * 11)
    for (let i = 0; i < this.u.length; i++) this.u[i] = r()
  }
}

const reachOf = (c: Channel, s: number) => (s <= 0 ? 0 : (TRUTH[c].reach * s) / (s + TRUTH[c].half))

export interface Journey {
  path: number[]
  bought: boolean
}

/** Run the crowd under a spend plan. `off` removes one channel entirely. */
export function simulate(crowd: Crowd, spend: Spend, record = false, off?: Channel) {
  const q = CHANNELS.map((c) => (c === off ? 0 : reachOf(c, spend[c])))
  const paths: Journey[] = []
  let sales = 0
  const exp = new Array(5).fill(false)
  const times = new Array(5).fill(0)
  for (let i = 0; i < crowd.n; i++) {
    const o = i * 11
    let logit = B0
    // upper funnel first
    for (const k of [1, 4, 2, 3]) {
      exp[k] = crowd.u[o + k]! < q[k]!
      if (exp[k]) logit += TRUTH[CHANNELS[k]!].beta
    }
    const pulled = exp[1] || exp[4] ? SEARCH_PULL : 0
    exp[0] = crowd.u[o]! < Math.min(0.95, q[0]! * (1 + pulled))
    if (exp[0]) logit += TRUTH.search.beta
    const bought = crowd.u[o + 10]! < 1 / (1 + Math.exp(-logit))
    if (bought) sales++
    if (record) {
      const path: number[] = []
      for (let k = 0; k < 5; k++)
        if (exp[k]) {
          times[k] = TRUTH[CHANNELS[k]!].when + (crowd.u[o + 5 + k]! - 0.5) * 0.5
          path.push(k)
        }
      path.sort((a, b) => times[a]! - times[b]!)
      paths.push({ path, bought })
    }
  }
  return { sales, paths }
}

export type Method = 'last' | 'first' | 'linear' | 'markov' | 'holdout'
export const METHODS: { id: Method; name: string }[] = [
  { id: 'last', name: 'Last click' },
  { id: 'first', name: 'First click' },
  { id: 'linear', name: 'Linear' },
  { id: 'markov', name: 'Markov removal' },
  { id: 'holdout', name: 'Holdout tests' },
]

/** Credit per channel for the sales that had at least one touch. */
export function attribute(paths: Journey[], m: Method): number[] {
  const c = [0, 0, 0, 0, 0]
  if (m === 'markov') return markov(paths)
  if (m === 'holdout') throw new Error('holdout is measured, not attributed: use holdout()')
  for (const j of paths) {
    if (!j.bought || !j.path.length) continue
    if (m === 'last') c[j.path.at(-1)!]! += 1
    else if (m === 'first') c[j.path[0]!]! += 1
    else for (const k of j.path) c[k]! += 1 / j.path.length
  }
  return c
}

/**
 * First-order Markov chain over states start, 5 channels, buy, null.
 * Removal effect of a channel = share of buy-probability lost when every
 * transition into it goes to null instead.
 */
function markov(paths: Journey[]): number[] {
  const S = 0
  const BUY = 6
  const NUL = 7
  const T = Array.from({ length: 8 }, () => new Array(8).fill(0))
  let touched = 0
  for (const j of paths) {
    if (!j.path.length) continue
    let prev = S
    for (const k of j.path) {
      T[prev]![k + 1]! += 1
      prev = k + 1
    }
    T[prev]![j.bought ? BUY : NUL]! += 1
    if (j.bought) touched++
  }
  const P = T.map((row) => {
    const s = row.reduce((a, b) => a + b, 0)
    return row.map((v) => (s ? v / s : 0))
  })
  const pBuy = (removed: number) => {
    // value iteration on absorption probabilities
    const v = new Array(8).fill(0)
    v[BUY] = 1
    for (let it = 0; it < 60; it++) {
      for (let s = 0; s < 6; s++) {
        if (s === removed) {
          v[s] = 0
          continue
        }
        let x = 0
        for (let t = 0; t < 8; t++) x += P[s]![t]! * (t === removed ? 0 : v[t]!)
        v[s] = x
      }
    }
    return v[S]!
  }
  const base = pBuy(-1)
  const re = [1, 2, 3, 4, 5].map((s) => Math.max(0, 1 - pBuy(s) / base))
  const sum = re.reduce((a, b) => a + b, 0) || 1
  return re.map((r) => (r / sum) * touched)
}

/**
 * What a team can actually measure: one holdout test per channel. Half of a
 * fresh audience is kept from seeing the channel; the difference in purchase
 * rate, scaled to the main audience, is the channel's incremental sales.
 * Sampling noise included — this is an estimate, not the truth.
 */
export function holdout(test: Crowd, spend: Spend, n: number) {
  return CHANNELS.map((c) => {
    const half = Math.floor(test.n / 2)
    const a = new Crowd(0)
    a.n = half
    a.u = test.u.subarray(0, half * 11)
    const b = new Crowd(0)
    b.n = test.n - half
    b.u = test.u.subarray(half * 11)
    const exposed = simulate(a, spend).sales / a.n
    const held = simulate(b, spend, false, c).sales / b.n
    return Math.max(0, (exposed - held) * n)
  })
}

/** The truth: sales lost when a channel is switched off, same visitors. */
export function truth(crowd: Crowd, spend: Spend) {
  const all = simulate(crowd, spend).sales
  return CHANNELS.map((c) => Math.max(0, all - simulate(crowd, spend, false, c).sales))
}

export const share = (v: number[]) => {
  const s = v.reduce((a, b) => a + b, 0) || 1
  return v.map((x) => x / s)
}

/** Same total budget, moved in steps to the channel with the highest marginal return. */
export function optimise(crowd: Crowd, spend: Spend, steps = 24): Spend {
  const total = CHANNELS.reduce((a, c) => a + spend[c], 0)
  const inc = total / steps
  const cur: Spend = { search: 0, social: 0, email: 0, affil: 0, display: 0 }
  let base = simulate(crowd, cur).sales
  for (let s = 0; s < steps; s++) {
    let best: Channel = 'social'
    let bestGain = -Infinity
    for (const c of CHANNELS) {
      const trial = { ...cur, [c]: cur[c] + inc }
      const g = simulate(crowd, trial).sales - base
      if (g > bestGain) {
        bestGain = g
        best = c
      }
    }
    cur[best] += inc
    base += bestGain
  }
  return cur
}
