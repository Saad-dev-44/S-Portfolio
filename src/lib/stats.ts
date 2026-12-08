/** Small, dependency-free statistics kit for the Bayesian A/B engine (SYS-03). */

let spare: number | null = null
export function randn(): number {
  if (spare !== null) {
    const s = spare
    spare = null
    return s
  }
  let u = 0
  let v = 0
  let s = 0
  do {
    u = Math.random() * 2 - 1
    v = Math.random() * 2 - 1
    s = u * u + v * v
  } while (s >= 1 || s === 0)
  const m = Math.sqrt((-2 * Math.log(s)) / s)
  spare = v * m
  return u * m
}

/** Marsaglia–Tsang gamma sampler (shape ≥ 1). */
export function randGamma(shape: number): number {
  if (shape < 1) return randGamma(shape + 1) * Math.pow(Math.random(), 1 / shape)
  const d = shape - 1 / 3
  const c = 1 / Math.sqrt(9 * d)
  for (;;) {
    let x = 0
    let v = 0
    do {
      x = randn()
      v = 1 + c * x
    } while (v <= 0)
    v = v * v * v
    const u = Math.random()
    if (u < 1 - 0.0331 * x * x * x * x) return d * v
    if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v
  }
}

export function randBeta(a: number, b: number): number {
  const x = randGamma(a)
  const y = randGamma(b)
  return x / (x + y)
}

/** Lanczos log-gamma. */
const G = [
  676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905,
  -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
]
export function lgamma(z: number): number {
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lgamma(1 - z)
  z -= 1
  let x = 0.99999999999980993
  for (let i = 0; i < G.length; i++) x += G[i] / (z + i + 1)
  const t = z + G.length - 0.5
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x)
}

export function betaLogPdf(x: number, a: number, b: number): number {
  if (x <= 0 || x >= 1) return -Infinity
  return (a - 1) * Math.log(x) + (b - 1) * Math.log(1 - x) - (lgamma(a) + lgamma(b) - lgamma(a + b))
}

export function betaMean(a: number, b: number) {
  return a / (a + b)
}
export function betaSd(a: number, b: number) {
  return Math.sqrt((a * b) / ((a + b) ** 2 * (a + b + 1)))
}

/** Monte-Carlo comparison of two Beta posteriors. */
export function compare(aA: number, bA: number, aB: number, bB: number, n = 6000) {
  let wins = 0
  let lossB = 0
  let lossA = 0
  const lifts: number[] = new Array(n)
  for (let i = 0; i < n; i++) {
    const pa = randBeta(aA, bA)
    const pb = randBeta(aB, bB)
    if (pb > pa) wins++
    lossB += Math.max(pa - pb, 0)
    lossA += Math.max(pb - pa, 0)
    lifts[i] = (pb - pa) / pa
  }
  lifts.sort((x, y) => x - y)
  return {
    pBbeatsA: wins / n,
    lossIfB: lossB / n,
    lossIfA: lossA / n,
    liftMed: lifts[Math.floor(n * 0.5)],
    liftLo: lifts[Math.floor(n * 0.025)],
    liftHi: lifts[Math.floor(n * 0.975)],
  }
}

/** Two-proportion z-test p-value (two-sided), for the frequentist comparison. */
export function zTestP(nA: number, cA: number, nB: number, cB: number): number {
  if (nA === 0 || nB === 0) return 1
  const pA = cA / nA
  const pB = cB / nB
  const p = (cA + cB) / (nA + nB)
  const se = Math.sqrt(p * (1 - p) * (1 / nA + 1 / nB))
  if (se === 0) return 1
  const z = Math.abs((pB - pA) / se)
  return 2 * (1 - normCdf(z))
}

export function erf(x: number): number {
  // Abramowitz–Stegun 7.1.26 (max error ~1.5e-7)
  const sign = x < 0 ? -1 : 1
  const ax = Math.abs(x)
  const t = 1 / (1 + 0.3275911 * ax)
  const y =
    1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-ax * ax)
  return sign * y
}

export function normCdf(x: number): number {
  return 0.5 * (1 + erf(x / Math.SQRT2))
}

/** Binomial draw — exact for small n, normal approximation for large n. */
export function binomial(n: number, p: number): number {
  if (n < 60) {
    let k = 0
    for (let i = 0; i < n; i++) if (Math.random() < p) k++
    return k
  }
  const m = n * p
  const sd = Math.sqrt(n * p * (1 - p))
  return Math.max(0, Math.min(n, Math.round(m + sd * randn())))
}
