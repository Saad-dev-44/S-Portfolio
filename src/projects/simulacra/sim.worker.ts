/** Runs universes and shrinks failures off the main thread, so the scene never stutters. */
import { run, shrink, size, universe } from './engine'

type In =
  | { type: 'fuzz'; id: number; from: number; count: number; readIndex: boolean; stopOnFail: boolean }
  | { type: 'shrink'; id: number; seed: number }
  | { type: 'plan'; id: number; seed: number }
  | { type: 'stop' }

let job = 0
const postMessage = (m: unknown) => (self as unknown as Worker).postMessage(m)

self.onmessage = (e: MessageEvent<In>) => {
  const m = e.data
  if (m.type === 'stop') {
    job++
    return
  }
  if (m.type === 'plan') {
    // Where to start the wall so the first failure lands a few hundred universes in.
    // Every universe shown is still really run; this only picks the first seed on screen.
    let prev = m.seed - 1
    for (let s = m.seed; s < m.seed + 60000; s++) {
      if (!run(universe(s, false)).violation) continue
      const gap = s - prev - 1
      if (gap >= 260) {
        const start = s - Math.min(gap, 260 + ((s * 7919) % 700))
        postMessage({ type: 'plan', id: m.id, start, index: s - start })
        return
      }
      prev = s
    }
    postMessage({ type: 'plan', id: m.id, start: m.seed, index: -1 })
    return
  }
  if (m.type === 'shrink') {
    const spec = universe(m.seed, false)
    const t0 = performance.now()
    const s = shrink(spec)
    postMessage({
      type: 'shrunk',
      id: m.id,
      spec: s.spec,
      result: s.result,
      from: s.from,
      to: size(s.result),
      faultsFrom: spec.faults.length,
      tries: s.tries,
      ms: performance.now() - t0,
    })
    return
  }
  const my = ++job
  let i = 0
  const out = new Uint8Array(m.count)
  const t0 = performance.now()
  const chunk = () => {
    if (my !== job) return
    const end = performance.now() + 12
    const start = i
    let failAt = -1
    while (i < m.count && performance.now() < end) {
      const r = run(universe(m.from + i, m.readIndex))
      out[i] = r.violation ? 2 : 1
      if (r.violation && failAt < 0) failAt = i
      i++
      if (failAt >= 0 && m.stopOnFail) break
    }
    postMessage({ type: 'batch', id: m.id, start, results: out.slice(start, i), ms: performance.now() - t0 })
    if (failAt >= 0 && m.stopOnFail) {
      postMessage({ type: 'fail', id: m.id, index: failAt, seed: m.from + failAt })
      return
    }
    if (i < m.count) setTimeout(chunk, 0)
    else postMessage({ type: 'done', id: m.id, ms: performance.now() - t0 })
  }
  chunk()
}
