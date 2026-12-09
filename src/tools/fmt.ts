/** Number formats shared by the tools: dollars, compact SI, durations, data sizes. */
export { pct, num, clamp } from '../lib/format'

export function si(n: number, d = 1) {
  if (!isFinite(n)) return '—'
  const a = Math.abs(n)
  if (a >= 1e9) return `${+(n / 1e9).toFixed(d)}B`
  if (a >= 1e6) return `${+(n / 1e6).toFixed(d)}M`
  if (a >= 1e3) return `${+(n / 1e3).toFixed(d)}k`
  return `${+n.toFixed(a < 10 ? 2 : 0)}`
}

export function ms(n: number) {
  if (!isFinite(n)) return '∞'
  if (n >= 10000) return `${(n / 1000).toFixed(1)} s`
  if (n >= 1000) return `${(n / 1000).toFixed(2)} s`
  return `${Math.round(n)} ms`
}

export function dur(sec: number) {
  if (!isFinite(sec)) return 'never'
  if (sec < 1) return '< 1 s'
  if (sec < 90) return `${Math.round(sec)} s`
  if (sec < 5400) return `${Math.round(sec / 60)} min`
  if (sec < 86400 * 2) return `${(sec / 3600).toFixed(1)} h`
  return `${(sec / 86400).toFixed(1)} days`
}

export function size(b: number) {
  const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
  let i = 0
  while (b >= 1000 && i < u.length - 1) {
    b /= 1000
    i++
  }
  return `${+b.toFixed(b < 10 ? 1 : 0)} ${u[i]}`
}

/** Dollars. Compact ($12.4k, $1.2M) unless `full`. */
export function usd(n: number, full = false) {
  if (!isFinite(n)) return '—'
  const s = n < 0 ? '−' : ''
  const a = Math.abs(n)
  if (!full && a >= 1e6) return `${s}$${+(a / 1e6).toFixed(2)}M`
  if (!full && a >= 1e4) return `${s}$${+(a / 1e3).toFixed(1)}k`
  if (a < 10 && a !== Math.round(a)) return `${s}$${a.toFixed(a < 0.1 ? 3 : 2)}`
  return `${s}$${Math.round(a).toLocaleString('en-US')}`
}
