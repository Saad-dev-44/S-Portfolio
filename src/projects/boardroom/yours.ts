/**
 * Your company, a thousand times: cash, revenue, growth and its uncertainty,
 * margin, costs and the hires you are planning. The answer is the odds of
 * running out, when to start raising, and how much makes the next two years safe.
 */
import { gauss, mulberry32 } from '../rng'

export interface CompanyInputs {
  cash: number
  /** Monthly revenue today. */
  revenue: number
  /** Expected monthly growth, percent. */
  growth: number
  /** How unsure that growth is, percentage points (1 sd across futures). */
  growthSd: number
  /** Monthly revenue lost to churn, percent. */
  churn: number
  /** Gross margin, percent. */
  margin: number
  /** Monthly operating costs excluding cost of sales. */
  opex: number
  /** People you plan to hire, and what each costs a month. */
  hires: number
  hireCost: number
  /** Month the hires start. */
  hireMonth: number
  /** Revenue a hire adds per month once productive, as a monthly growth bump in points. */
  hireLift: number
}

export const COMPANY_DEFAULTS: CompanyInputs = {
  cash: 4_000_000,
  revenue: 210_000,
  growth: 4,
  growthSd: 2.5,
  churn: 1.5,
  margin: 72,
  opex: 330_000,
  hires: 4,
  hireCost: 12_000,
  hireMonth: 3,
  hireLift: 0.25,
}

const MONTHS = 36
const RUNS = 1000

function simulate(i: CompanyInputs, extra = 0, seed = 21) {
  const r = mulberry32(seed)
  const deadAt: number[] = []
  const cashAt: number[][] = Array.from({ length: MONTHS + 1 }, () => [])
  for (let k = 0; k < RUNS; k++) {
    let cash = i.cash + extra
    let rev = i.revenue
    const g = (i.growth + gauss(r) * i.growthSd) / 100
    let dead = MONTHS + 1
    cashAt[0]!.push(cash)
    for (let m = 1; m <= MONTHS; m++) {
      const hired = m >= i.hireMonth ? i.hires : 0
      const bump = hired && m >= i.hireMonth + 3 ? (hired * i.hireLift) / 100 : 0
      rev = Math.max(0, rev * (1 + g + bump - i.churn / 100 + gauss(r) * 0.02))
      cash += rev * (i.margin / 100) - i.opex - hired * i.hireCost
      if (cash < 0 && dead > MONTHS) dead = m
      cashAt[m]!.push(cash)
    }
    deadAt.push(dead)
  }
  return { deadAt, cashAt }
}

const pct = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(p * s.length))]!
}

export function companyOdds(i: CompanyInputs) {
  const t0 = performance.now()
  const { deadAt, cashAt } = simulate(i)
  const within = (m: number) => deadAt.filter((d) => d <= m).length / RUNS
  const bands = cashAt.map((c) => [pct(c, 0.1), pct(c, 0.5), pct(c, 0.9)] as [number, number, number])
  // plan for the bad-but-plausible future (one in five): start raising nine months before
  // it runs out, because a round takes about six
  const runwayP50 = pct(deadAt, 0.5)
  const runwayP20 = pct(deadAt, 0.2)
  const raiseBy = runwayP20 > MONTHS ? null : Math.max(0, runwayP20 - 9)
  // how much more cash makes 24 months safe in nine futures out of ten
  let need = 0
  if (within(24) > 0.1) {
    let lo = 0
    let hi = Math.max(1e6, i.opex * 36)
    for (let k = 0; k < 18; k++) {
      const mid = (lo + hi) / 2
      const d = simulate(i, mid).deadAt
      if (d.filter((x) => x <= 24).length / RUNS > 0.1) lo = mid
      else hi = mid
    }
    need = hi
  }
  return {
    p12: within(12),
    p24: within(24),
    p36: within(36),
    runway: [pct(deadAt, 0.1), runwayP50, pct(deadAt, 0.9)] as [number, number, number],
    raiseBy,
    need,
    bands,
    burn: i.opex + i.hires * i.hireCost - i.revenue * (i.margin / 100),
    ms: performance.now() - t0,
  }
}
