/**
 * Agent cost router: which model answers which request.
 * Generic tiers (no vendor prices): the point is the shape of the trade, which holds for any price sheet.
 */
export type Tier = 'small' | 'mid' | 'frontier'
export type Diff = 'easy' | 'medium' | 'hard'

export interface TierSpec {
  id: Tier
  name: string
  inPerM: number // $ per million input tokens
  outPerM: number // $ per million output tokens
  ms: number // p50 latency for a typical answer
  solve: Record<Diff, number> // probability of an acceptable answer
}

export const TIERS: TierSpec[] = [
  { id: 'small', name: 'Small', inPerM: 0.25, outPerM: 1.25, ms: 650, solve: { easy: 0.95, medium: 0.7, hard: 0.32 } },
  { id: 'mid', name: 'Mid', inPerM: 3, outPerM: 15, ms: 1400, solve: { easy: 0.98, medium: 0.9, hard: 0.66 } },
  {
    id: 'frontier',
    name: 'Frontier',
    inPerM: 15,
    outPerM: 75,
    ms: 3100,
    solve: { easy: 0.99, medium: 0.96, hard: 0.88 },
  },
]

export interface RouterIn {
  perDay: number
  mix: Record<Diff, number> // shares, normalised
  tokIn: number
  tokOut: number
  verifierRecall: number // cascade: share of bad answers the checker catches
  verifierCost: number // $ per check
  routerAcc: number // routed: share of requests the classifier labels correctly
}

export type Strategy = 'all-small' | 'all-mid' | 'all-frontier' | 'cascade' | 'routed'
export const STRATEGIES: { id: Strategy; name: string; note: string }[] = [
  { id: 'all-frontier', name: 'Always frontier', note: 'the default nobody audits' },
  { id: 'all-mid', name: 'Always mid', note: 'one model, middle price' },
  { id: 'all-small', name: 'Always small', note: 'cheap, until it is wrong' },
  { id: 'cascade', name: 'Cascade', note: 'small first, a checker escalates' },
  { id: 'routed', name: 'Routed', note: 'a classifier picks the tier up front' },
]

const DIFFS: Diff[] = ['easy', 'medium', 'hard']
const T = (id: Tier) => TIERS.find((t) => t.id === id) as TierSpec
const callCost = (t: TierSpec, p: RouterIn) => (p.tokIn * t.inPerM + p.tokOut * t.outPerM) / 1e6

export function route(p: RouterIn) {
  const sum = DIFFS.reduce((s, d) => s + p.mix[d], 0) || 1
  const w = (d: Diff) => p.mix[d] / sum

  const single = (id: Tier) => {
    const t = T(id)
    const q = DIFFS.reduce((s, d) => s + w(d) * t.solve[d], 0)
    return {
      cost: callCost(t, p),
      quality: q,
      ms: t.ms,
      share: { small: +(id === 'small'), mid: +(id === 'mid'), frontier: +(id === 'frontier') },
    }
  }

  // Cascade: small → (checker) → mid → (checker) → frontier. A wrong answer the checker misses ships wrong.
  const cascade = () => {
    let cost = 0
    let q = 0
    let ms = 0
    const share = { small: 0, mid: 0, frontier: 0 }
    for (const d of DIFFS) {
      let reach = 1 // probability this request reaches the current tier
      let lat = 0
      const order: Tier[] = ['small', 'mid', 'frontier']
      order.forEach((id, i) => {
        const t = T(id)
        const last = i === order.length - 1
        cost += w(d) * reach * (callCost(t, p) + (last ? 0 : p.verifierCost))
        lat += reach * t.ms
        share[id] += w(d) * reach
        const ok = t.solve[d]
        q += w(d) * reach * ok
        // Wrong answers are caught with probability = recall and escalate; a miss ships wrong.
        if (!last) reach *= (1 - ok) * p.verifierRecall
      })
      ms += w(d) * lat
    }
    return { cost, quality: q, ms, share }
  }

  // Routed: a classifier sends easy→small, medium→mid, hard→frontier; a mistake sends it to a neighbouring tier.
  const routed = () => {
    const target: Record<Diff, Tier> = { easy: 'small', medium: 'mid', hard: 'frontier' }
    const tiers: Tier[] = ['small', 'mid', 'frontier']
    let cost = 0.00002 // the classifier call
    let q = 0
    let ms = 40
    const share = { small: 0, mid: 0, frontier: 0 }
    for (const d of DIFFS) {
      const i = tiers.indexOf(target[d])
      const wrong = 1 - p.routerAcc
      const opts: [Tier, number][] = [[target[d], p.routerAcc]]
      const nb = [i - 1, i + 1].filter((j) => j >= 0 && j < 3)
      nb.forEach((j) => opts.push([tiers[j], wrong / nb.length]))
      for (const [id, pr] of opts) {
        const t = T(id)
        cost += w(d) * pr * callCost(t, p)
        q += w(d) * pr * t.solve[d]
        ms += w(d) * pr * t.ms
        share[id] += w(d) * pr
      }
    }
    return { cost, quality: q, ms, share }
  }

  const out = STRATEGIES.map((s) => {
    const r = s.id === 'cascade' ? cascade() : s.id === 'routed' ? routed() : single(s.id.replace('all-', '') as Tier)
    return {
      ...s,
      ...r,
      perDay: r.cost * p.perDay,
      perMonth: r.cost * p.perDay * 30,
      perGood: r.cost / Math.max(1e-6, r.quality),
      failsPerDay: (1 - r.quality) * p.perDay,
    }
  })
  const base = out.find((o) => o.id === 'all-frontier') as (typeof out)[number]
  return out.map((o) => ({ ...o, saving: 1 - o.perMonth / base.perMonth, qDelta: o.quality - base.quality }))
}
