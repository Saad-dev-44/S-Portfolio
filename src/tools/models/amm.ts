/**
 * Constant-product AMM (x · y = k): slippage, impermanent loss, fee income, and concentrated ranges.
 * Concentrated ranges use the exact range-position maths; their fee figures assume the price stays in range.
 */
export interface AmmIn {
  tvl: number // pool value in $, split 50/50
  fee: number // e.g. 0.003
  dailyVolume: number // $
  tradeSize: number // $ of the trade being priced
  days: number // holding period
  rangeK: number // concentrated range: [p / k, p · k]; 1 = full range
}

/** Price impact of a buy of size v against quote reserve Y, including the fee. */
export function slippage(v: number, Y: number, fee: number) {
  const vin = v * (1 - fee)
  return (Y + vin) / (Y * (1 - fee)) - 1
}

/** Impermanent loss versus holding, for a price ratio r = p1 / p0 (full range). */
export function il(r: number) {
  return (2 * Math.sqrt(r)) / (1 + r) - 1
}

/** Capital efficiency of a symmetric range [p/k, p·k] versus full range. */
export function efficiency(k: number) {
  return k <= 1.0001 ? 1 : 1 / (1 - 1 / Math.sqrt(k))
}

/** Exact IL of a range position [1/k, k] opened at price 1, after the price moves to r. */
export function ilRange(r: number, k: number) {
  if (k <= 1.0001) return il(r)
  const sa = 1 / Math.sqrt(k)
  const sb = Math.sqrt(k)
  const amounts = (p: number) => {
    const s = Math.min(sb, Math.max(sa, Math.sqrt(p)))
    return { x: 1 / s - 1 / sb, y: s - sa }
  }
  const a0 = amounts(1)
  const a1 = amounts(r)
  return (a1.x * r + a1.y) / (a0.x * r + a0.y) - 1
}

export function amm(p: AmmIn) {
  const Y = p.tvl / 2
  const eff = efficiency(p.rangeK)
  const depth = Y * eff // effective quote depth near the price
  const feeApr = (p.dailyVolume * p.fee * 365) / p.tvl
  const feeHold = (p.dailyVolume * p.fee * p.days) / p.tvl
  const slip = slippage(p.tradeSize, depth, p.fee)
  const slipCurve = Array.from({ length: 41 }, (_, i) => {
    const v = (i / 40) * Math.max(p.tradeSize * 3, Y * 0.04)
    return { v, full: slippage(v, Y, p.fee), conc: slippage(v, depth, p.fee) }
  })
  // IL across price moves from −80% to +300%, log-spaced.
  const moves = Array.from({ length: 61 }, (_, i) => Math.exp(Math.log(0.2) + (i / 60) * (Math.log(4) - Math.log(0.2))))
  const ilCurve = moves.map((r) => {
    const inRange = r >= 1 / p.rangeK && r <= p.rangeK
    return { r, full: il(r), conc: ilRange(r, p.rangeK), feesFull: feeHold, feesConc: inRange ? feeHold * eff : 0 }
  })
  // Break-even move: the price ratio at which IL (full range) equals fees earned over the period.
  const be = (target: number) => {
    let lo = 1
    let hi = 50
    for (let i = 0; i < 60; i++) {
      const m = (lo + hi) / 2
      if (-il(m) < target) lo = m
      else hi = m
    }
    return lo
  }
  const beUp = be(feeHold)
  return { Y, eff, depth, feeApr, feeHold, slip, slipCurve, ilCurve, beUp, beDown: 1 / beUp }
}
