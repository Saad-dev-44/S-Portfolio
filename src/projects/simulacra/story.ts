/** Turns a recorded run into the few sentences a person needs to follow it. */
import type { Ev, RunResult } from './engine'

export const NAME = ['A', 'B', 'C', 'D', 'E']

export interface Beat {
  t: number
  text: string
  tone: 'info' | 'fault' | 'good' | 'bad'
}

export function beats(r: RunResult): Beat[] {
  const out: Beat[] = []
  const leader = new Map<number, number>()
  for (const e of r.events) {
    if (e.k === 'fault') {
      const f = e.f
      if (f.kind === 'split')
        out.push({
          t: e.t,
          tone: e.on ? 'fault' : 'info',
          text: e.on
            ? `${f.side.map((n) => NAME[n]).join(' and ')} ${f.side.length > 1 ? 'are' : 'is'} cut off from the others.`
            : `The network heals. ${f.side.map((n) => NAME[n]).join(' and ')} can talk again.`,
        })
      else
        out.push({
          t: e.t,
          tone: e.on ? 'fault' : 'info',
          text: e.on ? `Node ${NAME[f.node]} crashes.` : `Node ${NAME[f.node]} restarts with its log on disk.`,
        })
    } else if (e.k === 'role') {
      if (e.role === 'L') {
        leader.set(e.n, e.term)
        out.push({ t: e.t, tone: 'good', text: `${NAME[e.n]} wins the election for term ${e.term} and leads.` })
      } else if (e.role === 'F' && leader.has(e.n)) {
        leader.delete(e.n)
        out.push({ t: e.t, tone: 'info', text: `${NAME[e.n]} steps down: it is no longer sure it leads.` })
      }
    }
  }
  const v = r.violation
  if (v) {
    out.push({
      t: v.newer.ret!,
      tone: 'good',
      text: `Write ${v.newer.v} is confirmed to a client: a majority has stored it.`,
    })
    const ago = v.read.call - v.newer.ret!
    out.push({
      t: v.at,
      tone: 'bad',
      text: `${NAME[v.read.node]}'s client reads the value and gets ${v.read.v || 'nothing'}. Write ${v.newer.v} was confirmed ${ago} ms earlier. That client just went back in time.`,
    })
  }
  return out.sort((a, b) => a.t - b.t)
}

/** Per-node timelines so a scene can ask "what did node n believe at time t?" in O(log n). */
export interface Timeline {
  role: { t: number; role: 'F' | 'C' | 'L'; term: number }[][]
  value: { t: number; v: number }[][]
  down: { at: number; until: number }[][]
  splits: { at: number; until: number; side: number[] }[]
  msgs: Extract<Ev, { k: 'msg' }>[]
  ops: Extract<Ev, { k: 'op' }>[]
  end: number
}

export function timeline(r: RunResult, n = 5): Timeline {
  const tl: Timeline = {
    role: Array.from({ length: n }, () => [{ t: 0, role: 'F' as const, term: 0 }]),
    value: Array.from({ length: n }, () => [{ t: 0, v: 0 }]),
    down: Array.from({ length: n }, () => []),
    splits: [],
    msgs: [],
    ops: [],
    end: r.end,
  }
  for (const e of r.events) {
    if (e.k === 'role') tl.role[e.n].push({ t: e.t, role: e.role, term: e.term })
    else if (e.k === 'apply') tl.value[e.n].push({ t: e.t, v: e.v })
    else if (e.k === 'msg') tl.msgs.push(e)
    else if (e.k === 'op') tl.ops.push(e)
    else if (e.k === 'fault' && e.on) {
      if (e.f.kind === 'split') tl.splits.push({ at: e.f.at, until: e.f.until, side: e.f.side })
      else tl.down[e.f.node].push({ at: e.f.at, until: e.f.until })
    }
  }
  // a crash resets what a node has applied
  for (let i = 0; i < n; i++)
    for (const d of tl.down[i]) {
      tl.value[i].push({ t: d.until, v: 0 })
    }
  for (const v of tl.value) v.sort((a, b) => a.t - b.t)
  return tl
}

export function at<T extends { t: number }>(xs: T[], t: number): T {
  let lo = 0
  let hi = xs.length - 1
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1
    if (xs[m].t <= t) lo = m
    else hi = m - 1
  }
  return xs[lo]
}

/** First index with t >= x. */
export function from<T extends { t: number }>(xs: T[], x: number) {
  let lo = 0
  let hi = xs.length
  while (lo < hi) {
    const m = (lo + hi) >> 1
    if (xs[m].t < x) lo = m + 1
    else hi = m
  }
  return lo
}
