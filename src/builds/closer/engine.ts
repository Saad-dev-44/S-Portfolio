/**
 * CLOSER: discovery in, a priced proposal out.
 * Price = the higher of what the work costs to do well and a fair share of what
 * it is worth to the buyer, presented as three options.
 */

export type Biz = 'saas' | 'ecom' | 'fintech' | 'marketplace' | 'services'
export type Stage = 'pre' | 'early' | 'growth' | 'established'
export type WorkId = 'diagnose' | 'architecture' | 'product' | 'funnel' | 'tracking' | 'ai' | 'data' | 'markets'
export type Confidence = 'conservative' | 'base' | 'ambitious'

export interface Discovery {
  company: string
  biz: Biz
  stage: Stage
  /** current monthly revenue, USD */
  revenue: number
  /** for pre-revenue companies: the monthly revenue the launch is aiming at in a year */
  target: number
  scope: WorkId[]
  confidence: Confidence
  fast: boolean
}

export const WORK: Record<
  WorkId,
  { name: string; lo: number; hi: number; lane: 'lead' | 'build' | 'growth'; outcome: string }
> = {
  diagnose: {
    name: 'Diagnosis and teardown',
    lo: 3,
    hi: 5,
    lane: 'lead',
    outcome: 'a ranked list of leaks and risks, each with a number on it',
  },
  architecture: {
    name: 'Architecture blueprint and decision log',
    lo: 4,
    hi: 7,
    lane: 'lead',
    outcome: 'a system that survives growth, decided before it is built',
  },
  product: {
    name: 'Production web app or platform',
    lo: 15,
    hi: 30,
    lane: 'build',
    outcome: 'deployed, typed, tested software',
  },
  funnel: {
    name: 'Funnel, landing pages and conversion copy',
    lo: 6,
    hi: 10,
    lane: 'growth',
    outcome: 'more of the traffic you already pay for, converting',
  },
  tracking: {
    name: 'Analytics and experiment tracking',
    lo: 3,
    hi: 5,
    lane: 'growth',
    outcome: 'every decision measured from the first day',
  },
  ai: {
    name: 'AI feature with evaluations and guardrails',
    lo: 8,
    hi: 15,
    lane: 'build',
    outcome: 'a model in production that is safe and priced to scale',
  },
  data: {
    name: 'Event pipeline and data model',
    lo: 6,
    hi: 12,
    lane: 'build',
    outcome: 'data that arrives on time and in order',
  },
  markets: {
    name: 'Trading, risk or DeFi integration',
    lo: 12,
    hi: 25,
    lane: 'build',
    outcome: 'capital decisions with hard limits in code',
  },
}

/** How much a credible engagement moves revenue, by option, before confidence. */
const UPLIFT = [0.05, 0.12, 0.2]
const CONF: Record<Confidence, number> = { conservative: 0.5, base: 1, ambitious: 1.5 }
const STAGE_MULT: Record<Stage, number> = { pre: 1, early: 1.15, growth: 1, established: 0.8 }
const DAY_RATE = 420
const VALUE_SHARE = 0.12
const RETAINER = 4800
const FLOORS = [490, 3900, 3900 + 3 * RETAINER]

export interface Option {
  key: 'essential' | 'recommended' | 'partnership'
  name: string
  pitch: string
  scope: { name: string; days: number; outcome: string }[]
  days: number
  weeks: number
  value: number
  price: number
  /** what the price was set by */
  basis: 'value' | 'cost' | 'floor'
  roi: number
  payback: number
  monthly: number
  terms: string
}

const round = (v: number) => (v < 1000 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100)

export function annualBase(d: Discovery) {
  return (d.stage === 'pre' ? d.target : d.revenue) * 12
}

export function propose(d: Discovery): { options: Option[]; base: number; dayRate: number; warning: string | null } {
  const scope: WorkId[] = d.scope.length ? d.scope : ['diagnose']
  const base = annualBase(d)
  const k = CONF[d.confidence] * STAGE_MULT[d.stage]
  const items = (ids: WorkId[], at: number) =>
    ids.map((id) => ({
      id,
      name: WORK[id].name,
      days: Math.round(WORK[id].lo + (WORK[id].hi - WORK[id].lo) * at),
      outcome: WORK[id].outcome,
    }))

  // Essential: diagnose, then the single most valuable piece of the scope at its lean size
  const priority: WorkId[] = ['funnel', 'product', 'ai', 'architecture', 'data', 'markets', 'tracking']
  const first = priority.find((p) => scope.includes(p))
  const ess = items(['diagnose', ...(first ? [first] : [])], 0)
  const rec = items(Array.from(new Set<WorkId>(['diagnose', ...scope])), 0.5)
  const par = items(Array.from(new Set<WorkId>(['diagnose', 'architecture', ...scope, 'tracking'])), 0.75)

  const timeline = (it: { id: WorkId; days: number }[]) => {
    const lead = it.filter((x) => WORK[x.id].lane === 'lead').reduce((s, x) => s + x.days, 0)
    // build and growth lanes run in parallel once the lead work is done
    const build = it.filter((x) => WORK[x.id].lane === 'build').reduce((s, x) => s + x.days, 0)
    const growth = it.filter((x) => WORK[x.id].lane === 'growth').reduce((s, x) => s + x.days, 0)
    const days = lead + Math.max(build, growth)
    return Math.max(1, Math.ceil((days * (d.fast ? 0.75 : 1)) / 5))
  }

  const mk = (
    i: number,
    key: Option['key'],
    name: string,
    pitch: string,
    it: ReturnType<typeof items>,
    monthly: number,
  ): Option => {
    const days = it.reduce((s, x) => s + x.days, 0)
    const value = base * UPLIFT[i] * k + (monthly ? base * 0.04 * k : 0)
    const cost = days * DAY_RATE * (d.fast ? 1.25 : 1)
    const share = value * VALUE_SHARE
    const project = Math.max(cost, share, FLOORS[i] - monthly * 3)
    const price = round(project) + monthly * 3
    const basis: Option['basis'] = project === cost ? 'cost' : project === share ? 'value' : 'floor'
    return {
      key,
      name,
      pitch,
      scope: it.map(({ name: n, days: dd, outcome }) => ({ name: n, days: dd, outcome })),
      days,
      weeks: timeline(it) + (monthly ? 12 : 0),
      value,
      price,
      basis,
      roi: value / price,
      payback: price / Math.max(1, value / 12),
      monthly,
      terms: monthly
        ? `Project fee: 40% to start, 40% at launch, 20% thirty days after. Retainer: $${RETAINER.toLocaleString()} a month in advance, 30 days' notice.`
        : price < 5000
          ? '50% to start, 50% on delivery.'
          : '40% to start, 40% at launch, 20% thirty days after launch.',
    }
  }

  const options = [
    mk(0, 'essential', 'Essential', 'Find the leak and fix the biggest one.', ess, 0),
    mk(1, 'recommended', 'Recommended', 'The full scope, built to move the number.', rec, 0),
    mk(2, 'partnership', 'Partnership', 'The build, plus three months of growth and ownership.', par, RETAINER),
  ]
  const warning =
    options[1].roi < 1
      ? `At ${base ? `$${Math.round(base / 12).toLocaleString()} a month` : 'no revenue yet'}, the full build does not pay for itself within a year on these assumptions. Start with Essential and earn the next step.`
      : null
  return { options, base, dayRate: DAY_RATE, warning }
}
