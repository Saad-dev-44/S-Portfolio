/** Sales pipeline forecast: stage-weighted deals, a Monte Carlo of the quarter, and which deals swing it. */
import { mulberry32, quantile } from './rand'

export type Stage = 'Discovery' | 'Qualified' | 'Proposal' | 'Negotiation' | 'Commit'
export const STAGES: { id: Stage; p: number }[] = [
  { id: 'Discovery', p: 0.1 },
  { id: 'Qualified', p: 0.25 },
  { id: 'Proposal', p: 0.45 },
  { id: 'Negotiation', p: 0.65 },
  { id: 'Commit', p: 0.88 },
]

export interface Deal {
  id: string
  name: string
  value: number
  stage: Stage
  slip: number // probability it slips out of the quarter even if won
}

export const RUNS = 4000

export function forecast(deals: Deal[], quota: number, closed: number, seed = 3) {
  const prob = (d: Deal) => (STAGES.find((s) => s.id === d.stage)?.p ?? 0) * (1 - d.slip)
  const rnd = mulberry32(seed)
  const totals = new Float64Array(RUNS)
  const won = deals.map(() => new Uint8Array(RUNS))
  for (let r = 0; r < RUNS; r++) {
    let t = closed
    deals.forEach((d, i) => {
      if (rnd() < prob(d)) {
        t += d.value
        won[i][r] = 1
      }
    })
    totals[r] = t
  }
  const hit = (r: number) => totals[r] >= quota
  let hits = 0
  for (let r = 0; r < RUNS; r++) if (hit(r)) hits++
  // Swing: P(hit | deal won) − P(hit | deal lost). Read off the same runs.
  const swing = deals
    .map((d, i) => {
      let w = 0
      let wh = 0
      let lh = 0
      for (let r = 0; r < RUNS; r++) {
        if (won[i][r]) {
          w++
          if (hit(r)) wh++
        } else if (hit(r)) lh++
      }
      const pw = w ? wh / w : 0
      const pl = RUNS - w ? lh / (RUNS - w) : 0
      return { d, p: prob(d), weighted: d.value * prob(d), swing: pw - pl }
    })
    .sort((a, b) => b.swing - a.swing)
  const sorted = Float64Array.from(totals).sort()
  const open = deals.reduce((s, d) => s + d.value, 0)
  const weighted = closed + deals.reduce((s, d) => s + d.value * prob(d), 0)
  // Histogram in 24 bins
  const lo = sorted[0]
  const hi = sorted[RUNS - 1]
  const bins = 24
  const w = (hi - lo) / bins || 1
  const hist = Array.from({ length: bins }, (_, i) => ({ x0: lo + i * w, x1: lo + (i + 1) * w, n: 0 }))
  for (let r = 0; r < RUNS; r++) hist[Math.min(bins - 1, Math.floor((totals[r] - lo) / w))].n++
  return {
    pHit: hits / RUNS,
    p10: quantile(sorted, 0.1),
    p50: quantile(sorted, 0.5),
    p90: quantile(sorted, 0.9),
    weighted,
    open,
    coverage: open / Math.max(1, quota - closed),
    gap: Math.max(0, quota - closed),
    hist,
    swing,
  }
}
