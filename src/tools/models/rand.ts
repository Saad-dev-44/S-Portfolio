/** Seeded PRNG: the same seed gives the same draws, so a change in output is the input, not the dice. */
export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Wilson score interval, 95%. Honest at small n and near 0 or 1. */
export function wilson(k: number, n: number): [number, number] {
  if (!n) return [0, 1]
  const z = 1.96
  const p = k / n
  const d = 1 + (z * z) / n
  const c = p + (z * z) / (2 * n)
  const h = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))
  return [Math.max(0, (c - h) / d), Math.min(1, (c + h) / d)]
}

export function quantile(sorted: ArrayLike<number>, q: number) {
  const n = sorted.length
  if (!n) return NaN
  const i = Math.min(n - 1, Math.max(0, Math.floor(q * (n - 1))))
  return sorted[i]
}
