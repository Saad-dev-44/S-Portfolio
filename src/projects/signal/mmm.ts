/**
 * A marketing mix model you can run on your own numbers. Weekly spend per
 * channel and weekly sales in; out comes what each channel really returns,
 * what the next dollar in each returns, and a better split of the same budget.
 *
 *   sales_t = base + trend·t + seasonality_t + Σ_c β_c · hill(adstock_c(spend)_t)
 *
 * Adstock carries part of each week's effect into the next (decay d), the Hill
 * curve makes each channel saturate (half-effect at h). d and h are searched
 * per channel; β by least squares, kept non-negative. Honest about its limits:
 * it needs a year or more of weeks and real variation in spend.
 */
import { gauss, mulberry32 } from '../rng'

export interface Dataset {
  channels: string[]
  /** spend[c][t] */
  spend: number[][]
  sales: number[]
  labels: string[]
}

const DECAYS = [0, 0.3, 0.5, 0.7]
const HALF = [0.5, 1, 2]

export function parseCsv(text: string): Dataset | string {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .map((l) => l.split(/[,;\t]/).map((x) => x.trim()))
    .filter((l) => l.length > 1)
  if (lines.length < 3) return 'Paste a header line and at least a few dozen weeks.'
  const head = lines[0]!
  const rows = lines.slice(1)
  const numeric = (j: number) => rows.every((r) => r[j] !== undefined && r[j] !== '' && Number.isFinite(Number(r[j]!.replace(/[$€£\s]/g, ''))))
  const cols = head.map((_, j) => j).filter(numeric)
  const label = head.findIndex((_, j) => !cols.includes(j))
  let target = cols.find((j) => /revenue|sales|conversions|orders|kpi/i.test(head[j]!))
  if (target === undefined) target = cols.at(-1)
  if (target === undefined) return 'No numeric columns found.'
  const chans = cols.filter((j) => j !== target)
  if (!chans.length) return 'Add at least one spend column next to sales.'
  if (rows.length < 26) return `Only ${rows.length} weeks. A model needs at least 26, ideally 52 or more.`
  const num = (s: string) => Number(s.replace(/[$€£\s]/g, ''))
  return {
    channels: chans.map((j) => head[j]!),
    spend: chans.map((j) => rows.map((r) => num(r[j]!))),
    sales: rows.map((r) => num(r[target]!)),
    labels: rows.map((r, t) => (label >= 0 ? r[label]! : `W${t + 1}`)),
  }
}

const adstock = (x: number[], d: number) => {
  const out = new Array<number>(x.length)
  let a = 0
  for (let t = 0; t < x.length; t++) out[t] = a = x[t]! + d * a
  return out
}
const hill = (x: number, h: number) => x / (x + h)

/** Solve least squares with non-negativity on the flagged columns (simple active set). */
function nnls(X: number[][], y: number[], nonneg: boolean[]) {
  let active = X[0]!.map(() => true)
  for (let pass = 0; pass < 12; pass++) {
    const idx = active.map((a, j) => (a ? j : -1)).filter((j) => j >= 0)
    const k = idx.length
    const A = Array.from({ length: k }, () => new Array<number>(k).fill(0))
    const b = new Array<number>(k).fill(0)
    for (let t = 0; t < y.length; t++) {
      const row = X[t]!
      for (let i = 0; i < k; i++) {
        b[i]! += row[idx[i]!]! * y[t]!
        for (let j = 0; j < k; j++) A[i]![j]! += row[idx[i]!]! * row[idx[j]!]!
      }
    }
    for (let i = 0; i < k; i++) A[i]![i]! += 1e-6 * (A[i]![i]! || 1)
    const sol = solve(A, b)
    const beta = X[0]!.map(() => 0)
    idx.forEach((j, i) => (beta[j] = sol[i]!))
    const neg = idx.filter((j) => nonneg[j] && beta[j]! < 0)
    if (!neg.length) return beta
    // drop the most negative and refit
    const worst = neg.reduce((a, j) => (beta[j]! < beta[a]! ? j : a), neg[0]!)
    active = active.map((a, j) => a && j !== worst)
  }
  return X[0]!.map(() => 0)
}

function solve(A: number[][], b: number[]) {
  const n = b.length
  const M = A.map((r, i) => [...r, b[i]!])
  for (let i = 0; i < n; i++) {
    let p = i
    for (let r = i + 1; r < n; r++) if (Math.abs(M[r]![i]!) > Math.abs(M[p]![i]!)) p = r
    ;[M[i], M[p]] = [M[p]!, M[i]!]
    const d = M[i]![i]! || 1e-12
    for (let r = 0; r < n; r++) {
      if (r === i) continue
      const f = M[r]![i]! / d
      for (let c = i; c <= n; c++) M[r]![c]! -= f * M[i]![c]!
    }
  }
  return M.map((r, i) => r[n]! / (r[i]! || 1e-12))
}

interface Fit {
  decay: number[]
  half: number[]
  beta: number[]
  sse: number
  pred: number[]
}

function design(ds: Dataset, decay: number[], half: number[], upto: number) {
  const T = upto
  const seasonal = ds.sales.length >= 60
  const feats = ds.spend.map((x, c) => adstock(x, decay[c]!).map((v) => hill(v, half[c]!)))
  const X: number[][] = []
  for (let t = 0; t < T; t++) {
    const row = [1, t / T]
    if (seasonal) row.push(Math.sin((2 * Math.PI * t) / 52), Math.cos((2 * Math.PI * t) / 52), Math.sin((4 * Math.PI * t) / 52), Math.cos((4 * Math.PI * t) / 52))
    for (const f of feats) row.push(f[t]!)
    X.push(row)
  }
  const fixed = 2 + (seasonal ? 4 : 0)
  return { X, fixed, feats }
}

function fitWith(ds: Dataset, decay: number[], halfK: number[], upto: number): Fit {
  const half = ds.spend.map((x, c) => {
    const a = adstock(x, decay[c]!)
    const m = a.reduce((s, v) => s + v, 0) / a.length || 1
    return m * halfK[c]!
  })
  const { X, fixed } = design(ds, decay, half, upto)
  const nonneg = X[0]!.map((_, j) => j >= fixed)
  const beta = nnls(X, ds.sales.slice(0, upto), nonneg)
  const full = design(ds, decay, half, ds.sales.length).X
  const pred = full.map((row) => row.reduce((s, v, j) => s + v * beta[j]!, 0))
  let sse = 0
  for (let t = 0; t < upto; t++) sse += (pred[t]! - ds.sales[t]!) ** 2
  return { decay, half, beta, sse, pred }
}

export function fitMmm(ds: Dataset) {
  const C = ds.channels.length
  const T = ds.sales.length
  const train = Math.max(20, Math.floor(T * 0.8))
  let decay = new Array<number>(C).fill(0.3)
  let halfK = new Array<number>(C).fill(1)
  let best = fitWith(ds, decay, halfK, train)
  for (let pass = 0; pass < 3; pass++)
    for (let c = 0; c < C; c++)
      for (const d of DECAYS)
        for (const h of HALF) {
          const dd = [...decay]
          const hh = [...halfK]
          dd[c] = d
          hh[c] = h
          const f = fitWith(ds, dd, hh, train)
          if (f.sse < best.sse) {
            best = f
            decay = dd
            halfK = hh
          }
        }
  // holdout accuracy on the last fifth, then refit on everything
  let ape = 0
  for (let t = train; t < T; t++) ape += Math.abs(best.pred[t]! - ds.sales[t]!) / Math.max(1, Math.abs(ds.sales[t]!))
  const mape = T > train ? ape / (T - train) : 0
  const fit = fitWith(ds, decay, halfK, T)
  const mean = ds.sales.reduce((s, v) => s + v, 0) / T
  let sst = 0
  for (const v of ds.sales) sst += (v - mean) ** 2
  const r2 = 1 - fit.sse / Math.max(1e-9, sst)
  const fixed = fit.beta.length - C
  const channels = ds.channels.map((name, c) => {
    const b = fit.beta[fixed + c]!
    const x = ds.spend[c]!
    const a = adstock(x, decay[c]!)
    const spend = x.reduce((s, v) => s + v, 0)
    const contrib = a.reduce((s, v) => s + b * hill(v, fit.half[c]!), 0)
    const weekly = spend / T
    return { name, beta: b, decay: decay[c]!, half: fit.half[c]!, spend, contrib, roi: spend ? contrib / spend : 0, weekly, mroi: marginal(b, decay[c]!, fit.half[c]!, weekly) }
  })
  return { channels, r2, mape, pred: fit.pred, weeks: T }
}

/** Weekly sales from a steady weekly spend s, once adstock has settled. */
export const response = (b: number, d: number, h: number, s: number) => b * hill(s / (1 - d), h)
const marginal = (b: number, d: number, h: number, s: number) => (response(b, d, h, s + 1) - response(b, d, h, s))

export type MmmResult = ReturnType<typeof fitMmm>

/** Move the same weekly budget, step by step, to wherever the next dollar returns most. */
export function reallocate(m: MmmResult) {
  const cs = m.channels
  const cur = cs.map((c) => c.weekly)
  const total = cur.reduce((s, v) => s + v, 0)
  const next = [...cur]
  const step = total * 0.01
  for (let k = 0; k < 400; k++) {
    const mr = cs.map((c, i) => marginal(c.beta, c.decay, c.half, next[i]!))
    let hi = 0
    let lo = -1
    mr.forEach((v, i) => {
      if (v > mr[hi]!) hi = i
      if (next[i]! >= step && (lo < 0 || v < mr[lo]!)) lo = i
    })
    if (lo < 0 || hi === lo || next[hi]! > cur[hi]! * 2.5 + step) break
    const gain = response(cs[hi]!.beta, cs[hi]!.decay, cs[hi]!.half, next[hi]! + step) - response(cs[hi]!.beta, cs[hi]!.decay, cs[hi]!.half, next[hi]!)
    const loss = response(cs[lo]!.beta, cs[lo]!.decay, cs[lo]!.half, next[lo]!) - response(cs[lo]!.beta, cs[lo]!.decay, cs[lo]!.half, next[lo]! - step)
    if (gain <= loss) break
    next[hi]! += step
    next[lo]! -= step
  }
  const sales = (w: number[]) => cs.reduce((s, c, i) => s + response(c.beta, c.decay, c.half, w[i]!), 0)
  const before = sales(cur)
  const after = sales(next)
  return { cur, next, liftWeekly: after - before, liftShare: before ? (after - before) / before : 0 }
}

/** Two years of weeks from a known truth, so the model can be checked against it. */
export function sampleCsv(seed = 5) {
  const r = mulberry32(seed)
  const ch = [
    { name: 'search', base: 22000, b: 90000, d: 0.1, h: 30000 },
    { name: 'social', base: 15000, b: 70000, d: 0.5, h: 25000 },
    { name: 'tv', base: 30000, b: 110000, d: 0.7, h: 120000 },
    { name: 'email', base: 2000, b: 25000, d: 0.2, h: 2500 },
    { name: 'affiliates', base: 12000, b: 12000, d: 0.1, h: 30000 },
  ]
  const T = 104
  // each channel moves on its own: bursts, pauses and drift, the way real budgets do
  const spends = ch.map((c, i) => {
    let level = 1
    return Array.from({ length: T }, (_, t) => {
      level = Math.min(1.8, Math.max(0.3, level + 0.12 * gauss(r)))
      const burst = (t + i * 7) % (9 + i * 4) < 2 ? 0.8 : 0
      const pause = r() < 0.06 ? 0 : 1
      return Math.max(0, c.base * pause * (level + burst + 0.25 * gauss(r)))
    })
  })
  const lines = [['week', ...ch.map((c) => c.name), 'revenue'].join(',')]
  const ads = ch.map((c, i) => adstock(spends[i]!, c.d))
  for (let t = 0; t < T; t++) {
    let y = 180000 + 300 * t + 40000 * Math.sin((2 * Math.PI * t) / 52)
    ch.forEach((c, i) => (y += c.b * hill(ads[i]![t]! * (1 - c.d), c.h)))
    y *= 1 + 0.025 * gauss(r)
    lines.push([`2025-W${String((t % 52) + 1).padStart(2, '0')}${t >= 52 ? 'b' : ''}`, ...spends.map((s) => Math.round(s[t]!)), Math.round(y)].join(','))
  }
  return lines.join('\n')
}
