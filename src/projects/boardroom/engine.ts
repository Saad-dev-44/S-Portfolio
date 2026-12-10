/**
 * BOARDROOM — a company as a machine, run a thousand times.
 *
 * A monthly driver model: marketing buys leads, qualification turns some into
 * opportunities, account executives (who take months to ramp) work them, a
 * share closes after a sales cycle, customers churn and expand, and payroll is
 * paid every month. The uncertain drivers are drawn per future, so the answer
 * is a distribution: cash bands, the odds of running out, the median runway.
 */
import { gauss, mulberry32 } from '../rng'

export interface Levers {
  /** Account executives hired over the next six months. */
  hires: number
  /** Price change on new deals, e.g. 0.15 = +15%. */
  price: number
  /** Marketing budget change, e.g. -0.5 = halve it. */
  marketing: number
  /** Fund a retention programme. */
  retention: boolean
  /** Raise a bridge round in month 6. */
  bridge: boolean
}

export const BASE_LEVERS: Levers = { hires: 0, price: 0, marketing: 0, retention: false, bridge: false }

export const COMPANY = {
  cash: 2_600_000,
  mrr: 95_000,
  marketing: 45_000,
  cpl: 140,
  qualify: 0.3,
  aes: 3,
  /** Opportunities a ramped AE can work per month. */
  capacity: 28,
  rampMonths: 4,
  win: 0.2,
  /** New MRR per deal at today's price. */
  deal: 850,
  /** How much win rate falls per unit of price change (elasticity). */
  elasticity: 0.7,
  churn: 0.03,
  expansion: 0.009,
  margin: 0.78,
  /** Everyone who is not an AE. */
  team: 160_000,
  aeCost: 15_000,
  retentionCost: 8_000,
  retentionCut: 0.35,
  bridgeAmount: 1_500_000,
}

export const MONTHS = 36
export const RUNS = 1000

export interface Outcome {
  /** Cash percentiles per month: [p10, p50, p90][]. */
  cash: [number, number, number][]
  mrr: [number, number, number][]
  /** Share of futures that run out of cash within 36 months. */
  pDead: number
  /** Median month cash hits zero (Infinity if most survive). */
  runway: number
  /** Month 12, median. */
  burnMultiple: number
  deals: number
  churnMrr: number
  leads: number
  opps: number
  capacityUse: number
  netBurn: number
  ms: number
}

const q = (a: number[], p: number) => {
  const s = [...a].sort((x, y) => x - y)
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(p * (s.length - 1))))]!
}

export function run(L: Levers, seed = 2026): Outcome {
  const t0 = performance.now()
  const C = COMPANY
  const r = mulberry32(seed)
  const cash: number[][] = Array.from({ length: MONTHS + 1 }, () => [])
  const mrrs: number[][] = Array.from({ length: MONTHS + 1 }, () => [])
  const deadAt: number[] = []
  const bm: number[] = []
  // month-1 flows of the median future, for the twin
  let deals1 = 0
  let churn1 = 0
  let leads1 = 0
  let opps1 = 0
  let use1 = 0
  let burn1 = 0
  for (let k = 0; k < RUNS; k++) {
    // the uncertain drivers of this future
    const win = Math.max(0.05, C.win + 0.035 * gauss(r)) * Math.pow(1 + L.price, -C.elasticity)
    const churnBase = Math.max(0.004, C.churn + 0.006 * gauss(r))
    const churn = churnBase * (L.retention ? 1 - C.retentionCut : 1)
    const cpl = C.cpl * Math.exp(0.15 * gauss(r))
    const cycle = 2 + Math.floor(r() * 3) // 2-4 months from opportunity to close
    const deal = C.deal * (1 + L.price)
    let m = C.mrr
    let c = C.cash
    const pipe = new Array(MONTHS + 6).fill(0)
    let died = Infinity
    let arr0 = 0
    let burn12 = 0
    const hireAt = (i: number) => {
      // hires spread across months 1-6; each needs rampMonths to reach full capacity
      let ramped = C.aes
      let heads = C.aes
      for (let h = 0; h < L.hires; h++) {
        const start = 1 + Math.floor((h * 6) / Math.max(1, L.hires))
        if (i >= start) {
          heads++
          ramped += Math.min(1, (i - start) / C.rampMonths)
        }
      }
      return { ramped, heads }
    }
    cash[0]!.push(c)
    mrrs[0]!.push(m)
    for (let i = 1; i <= MONTHS; i++) {
      const spend = C.marketing * (1 + L.marketing)
      const leads = (spend / cpl) * Math.max(0.5, 1 + 0.12 * gauss(r))
      const wanted = leads * C.qualify
      const { ramped, heads } = hireAt(i)
      const cap = ramped * C.capacity
      const worked = Math.min(wanted, cap)
      // deals from this month's opportunities land after the sales cycle
      pipe[i + cycle]! += worked * win
      const won = pipe[i]!
      const lost = m * churn
      const newMrr = won * deal + m * C.expansion
      m = Math.max(0, m + newMrr - lost)
      const opex = C.team + heads * C.aeCost + spend + (L.retention ? C.retentionCost : 0)
      const gross = m * C.margin
      c += gross - opex
      if (L.bridge && i === 6) c += C.bridgeAmount
      if (c < 0 && died === Infinity) died = i
      cash[i]!.push(c)
      mrrs[i]!.push(m)
      if (i === 1) arr0 = m * 12
      if (i <= 12) burn12 += Math.max(0, opex - gross)
      if (i === 12) bm.push(burn12 / Math.max(1, m * 12 - arr0))
      if (i === 1 && k === 0) {
        deals1 = won || worked * win
        churn1 = lost
        leads1 = leads
        opps1 = worked
        use1 = wanted / Math.max(1, cap)
        burn1 = opex - gross
      }
    }
    deadAt.push(died)
  }
  const band = (a: number[][]) => a.map((x) => [q(x, 0.1), q(x, 0.5), q(x, 0.9)] as [number, number, number])
  const dead = deadAt.filter((x) => x !== Infinity).length
  return {
    cash: band(cash),
    mrr: band(mrrs),
    pDead: dead / RUNS,
    runway: q(deadAt, 0.5),
    burnMultiple: q(bm, 0.5),
    deals: deals1,
    churnMrr: churn1,
    leads: leads1,
    opps: opps1,
    capacityUse: use1,
    netBurn: burn1,
    ms: performance.now() - t0,
  }
}
