/** SaaS / subscription unit economics with a 36-month cohort model and a sensitivity tornado. */
export interface UnitIn {
  arpa: number // $ / account / month
  margin: number // gross margin 0..1
  churn: number // monthly logo churn
  expansion: number // monthly net expansion on surviving revenue
  cac: number // blended $ per new account
  newPerMonth: number
  growth: number // monthly growth in new accounts acquired
  opex: number // fixed $ / month (team, tools)
  cash: number // starting cash
}

export function unitEconomics(p: UnitIn, months = 36) {
  const netChurn = Math.max(0.002, p.churn - p.expansion)
  const ltv = (p.arpa * p.margin) / netChurn
  const payback = p.cac / Math.max(1e-6, p.arpa * p.margin)
  let accounts = 0
  let mrrPerAcct = p.arpa
  let cash = p.cash
  let minCash = cash
  let breakeven: number | null = null
  let cashOut: number | null = null
  let acquired = p.newPerMonth
  const series: { m: number; mrr: number; cash: number; accounts: number; burn: number }[] = []
  for (let m = 1; m <= months; m++) {
    accounts = accounts * (1 - p.churn) + acquired
    mrrPerAcct *= 1 + p.expansion
    const mrr = accounts * mrrPerAcct
    const profit = mrr * p.margin - acquired * p.cac - p.opex
    cash += profit
    if (breakeven === null && profit >= 0) breakeven = m
    if (cashOut === null && cash < 0) cashOut = m
    minCash = Math.min(minCash, cash)
    series.push({ m, mrr, cash, accounts, burn: -profit })
    acquired *= 1 + p.growth
  }
  const last = series[series.length - 1]
  return { ltv, ratio: ltv / p.cac, payback, breakeven, cashOut, minCash, endCash: last.cash, endMrr: last.mrr, series }
}

export const UNIT_LEVERS: { k: keyof UnitIn; name: string; better: 1 | -1 }[] = [
  { k: 'churn', name: 'Churn', better: -1 },
  { k: 'cac', name: 'CAC', better: -1 },
  { k: 'arpa', name: 'Price (ARPA)', better: 1 },
  { k: 'margin', name: 'Gross margin', better: 1 },
  { k: 'expansion', name: 'Expansion', better: 1 },
  { k: 'newPerMonth', name: 'New accounts', better: 1 },
  { k: 'opex', name: 'Fixed costs', better: -1 },
]

/** ±20% on each lever, measured on month-36 cash. Sorted by swing: what to work on first. */
export function tornado(p: UnitIn, by = 0.2) {
  const base = unitEconomics(p).endCash
  return UNIT_LEVERS.map((l) => {
    const up = unitEconomics({ ...p, [l.k]: (p[l.k] as number) * (1 + by) }).endCash - base
    const down = unitEconomics({ ...p, [l.k]: (p[l.k] as number) * (1 - by) }).endCash - base
    const good = l.better > 0 ? up : down
    const bad = l.better > 0 ? down : up
    return { ...l, good, bad, swing: Math.abs(good - bad) }
  }).sort((a, b) => b.swing - a.swing)
}
