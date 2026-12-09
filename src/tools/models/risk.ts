/** Position sizing, liquidation and a Monte Carlo of the equity path for a fixed-fractional trader. */
import { mulberry32 } from './rand'

export const FEE = 0.0006 // taker, per side, on notional
export const MMR = 0.005 // maintenance margin rate
export const PATHS = 400

export interface RiskIn {
  account: number
  riskPct: number // fraction of equity risked per trade
  entry: number
  stopPct: number // stop distance as fraction of entry
  leverage: number
  winRate: number
  rr: number // reward : risk
  trades: number
}

export function sizing(p: RiskIn) {
  const riskEur = p.account * p.riskPct
  const notional = riskEur / p.stopPct
  const qty = notional / p.entry
  const margin = notional / p.leverage
  const liq = p.entry * (1 - 1 / p.leverage + MMR) // isolated long
  const stop = p.entry * (1 - p.stopPct)
  const liqFirst = liq >= stop // liquidated before the stop triggers
  const feeR = (2 * FEE) / p.stopPct // round-trip fees in units of R
  const kelly = p.winRate - (1 - p.winRate) / p.rr
  const edgeR = p.winRate * (p.rr - feeR) - (1 - p.winRate) * (1 + feeR)
  return { riskEur, notional, qty, margin, liq, stop, liqFirst, feeR, kelly, edgeR, marginShare: margin / p.account }
}

export function monteCarlo(p: RiskIn, seed = 11) {
  const feeR = (2 * FEE) / p.stopPct
  const rnd = mulberry32(seed)
  const n = p.trades
  const all: Float64Array[] = []
  const dds: number[] = []
  const ends: number[] = []
  let ruined = 0
  for (let k = 0; k < PATHS; k++) {
    const path = new Float64Array(n + 1)
    let e = 1
    let peak = 1
    let dd = 0
    path[0] = 1
    for (let t = 1; t <= n; t++) {
      e *= rnd() < p.winRate ? 1 + p.riskPct * (p.rr - feeR) : 1 - p.riskPct * (1 + feeR)
      if (e > peak) peak = e
      dd = Math.max(dd, 1 - e / peak)
      path[t] = e
    }
    if (dd >= 0.5) ruined++
    dds.push(dd)
    ends.push(e)
    all.push(path)
  }
  const fan = { p5: [] as number[], p25: [] as number[], p50: [] as number[], p75: [] as number[], p95: [] as number[] }
  const col = new Float64Array(PATHS)
  for (let t = 0; t <= n; t++) {
    for (let k = 0; k < PATHS; k++) col[k] = all[k][t]
    col.sort()
    const at = (f: number) => col[Math.min(PATHS - 1, Math.floor(f * PATHS))]
    fan.p5.push(at(0.05))
    fan.p25.push(at(0.25))
    fan.p50.push(at(0.5))
    fan.p75.push(at(0.75))
    fan.p95.push(at(0.95))
  }
  dds.sort((a, b) => a - b)
  ends.sort((a, b) => a - b)
  return {
    fan,
    ruin: ruined / PATHS,
    ddMed: dds[Math.floor(PATHS / 2)],
    dd95: dds[Math.floor(PATHS * 0.95)],
    endMed: ends[Math.floor(PATHS / 2)],
    lossShare: ends.filter((e) => e < 1).length / PATHS,
  }
}

/** Ruin probability across risk-per-trade levels: the curve that makes the case for small size. */
export function ruinCurve(p: RiskIn, levels = [0.0025, 0.005, 0.01, 0.015, 0.02, 0.03, 0.04, 0.05, 0.075, 0.1]) {
  return levels.map((r) => {
    const m = monteCarlo({ ...p, riskPct: r }, 23)
    return { r, ruin: m.ruin, endMed: m.endMed }
  })
}
