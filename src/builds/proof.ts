/**
 * Proof, measured on the visitor's own device. After the page settles, each
 * engine runs a short benchmark in idle time; every site shows the results.
 * No number here is typed in by hand.
 */
import { createStore } from '@/lib/store'

export interface Proof {
  state: 'idle' | 'running' | 'done'
  /** Helm: orders matched per second */
  orders: number
  /** Helm: per-order latency p99, microseconds */
  p99: number
  /** Relay: log events per second */
  events: number
  /** Oracle: microseconds per query, and recall@1 on its evaluation set */
  queryUs: number
  recall: number
}

export const proof = createStore<Proof>({ state: 'idle', orders: 0, p99: 0, events: 0, queryUs: 0, recall: 0 })

const idle = (fn: () => void) => {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
  if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 2500 })
  else window.setTimeout(fn, 400)
}

/** Run once per visit. Each step yields to the page so nothing stutters. */
export function measureProof() {
  if (proof.get().state !== 'idle') return
  proof.set({ state: 'running' })
  window.setTimeout(() => {
    idle(async () => {
      const { bench } = await import('./helm/engine')
      bench(8000)
      const h = bench(30000)
      proof.set({ orders: h.perSec, p99: h.p99 })
      idle(async () => {
        const { benchLog } = await import('./relay/engine')
        benchLog(100_000)
        const r = benchLog(600_000)
        proof.set({ events: r.perSec })
        idle(async () => {
          const { Index, corpus, evaluate } = await import('./oracle/engine')
          const ev = evaluate(new Index(corpus()))
          proof.set({ queryUs: ev.ms * 1000, recall: ev.r1, state: 'done' })
        })
      })
    })
  }, 1800)
}

export const fmtRate = (v: number) =>
  v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}k` : `${Math.round(v)}`
