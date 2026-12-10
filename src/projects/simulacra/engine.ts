/**
 * SIMULACRA — deterministic simulation testing for a replicated database.
 *
 * Five nodes run Raft (elections, log replication, check-quorum) over a
 * simulated network that delays, reorders and loses messages, while clients
 * write and read one register. A fault schedule cuts the network and crashes
 * nodes. Every universe is a pure function of its seed, so a failure found in
 * universe #1,384 replays exactly, forever.
 *
 * The bug is real and classic: a leader that answers reads from local state
 * (no ReadIndex, no lease) can serve a stale value in the window between being
 * cut off and noticing it has lost its quorum. The fix is ReadIndex: confirm
 * leadership with a majority before answering.
 */
import { mix, mulberry32, type Rng } from '../rng'

export const N = 5
export const MAJ = 3
const BEAT = 50
const ELECT_MIN = 150
const ELECT_MAX = 300
/** A leader steps down when it has not heard from a quorum for this long. */
const CHECK_QUORUM = 260
const OP_TIMEOUT = 300
const DROP = 0.01

export type Role = 'F' | 'C' | 'L'
export type Fault =
  | { kind: 'split'; at: number; until: number; side: number[] }
  | { kind: 'crash'; at: number; until: number; node: number }

export interface RunSpec {
  seed: number
  faults: Fault[]
  duration: number
  clients: number
  /** The fix: confirm leadership with a quorum before answering a read. */
  readIndex: boolean
  record?: boolean
}

export type MsgKind = 'vote?' | 'vote' | 'append' | 'ack' | 'fwd' | 'reply'
export type Ev =
  | { t: number; k: 'msg'; from: number; to: number; kind: MsgKind; arrive: number; lost: boolean; beat: boolean }
  | { t: number; k: 'role'; n: number; role: Role; term: number }
  | { t: number; k: 'fault'; f: Fault; on: boolean }
  | { t: number; k: 'op'; id: number; c: number; n: number; op: 'w' | 'r'; v: number; phase: 'call' | 'ok' | 'lost' }
  | { t: number; k: 'apply'; n: number; idx: number; v: number }
  | { t: number; k: 'bad'; read: number; stale: number; newer: number }

export interface OpRec {
  id: number
  c: number
  node: number
  kind: 'w' | 'r'
  v: number
  call: number
  ret: number | null
}

export interface Violation {
  read: OpRec
  /** The write whose value the read returned (null = the initial empty value). */
  stale: OpRec | null
  /** A write that finished before the read began, and that the read did not see. */
  newer: OpRec
  at: number
}

export interface RunResult {
  violation: Violation | null
  ops: OpRec[]
  msgs: number
  elections: number
  end: number
  events: Ev[]
}

interface Entry {
  term: number
  op: OpRec | null
}

interface Msg {
  kind: MsgKind
  from: number
  to: number
  term: number
  // vote?
  lastIdx?: number
  lastTerm?: number
  // vote
  granted?: boolean
  // append
  prevIdx?: number
  prevTerm?: number
  entries?: Entry[]
  commit?: number
  seq?: number
  // ack
  ok?: boolean
  match?: number
  // fwd / reply
  op?: OpRec
  origin?: number
  value?: number
}

interface Node {
  id: number
  up: boolean
  term: number
  votedFor: number
  log: Entry[]
  role: Role
  leader: number
  commit: number
  applied: number
  value: number
  votes: Set<number>
  next: number[]
  match: number[]
  ackSeq: number[]
  lastAck: number[]
  seq: number
  electAt: number
  beatAt: number
  waitW: Map<number, number>
  waitR: { op: OpRec; origin: number; idx: number; seq: number }[]
}

interface Client {
  id: number
  home: number
  busy: OpRec | null
  nextAt: number
}

/** A fault schedule that a seed produces. The fuzzer explores these. */
export function randomFaults(seed: number, duration: number): Fault[] {
  const r = mulberry32(mix(seed, 9))
  const out: Fault[] = []
  const n = 1 + Math.floor(r() * 4)
  for (let i = 0; i < n; i++) {
    const at = Math.round(120 + r() * (duration - 500))
    if (r() < 0.72) {
      const size = r() < 0.6 ? 2 : 1
      const pool = [0, 1, 2, 3, 4]
      const side: number[] = []
      while (side.length < size) side.push(pool.splice(Math.floor(r() * pool.length), 1)[0])
      side.sort()
      out.push({ kind: 'split', at, until: Math.round(at + 150 + r() * 600), side })
    } else {
      out.push({ kind: 'crash', at, until: Math.round(at + 80 + r() * 320), node: Math.floor(r() * N) })
    }
  }
  return out.sort((a, b) => a.at - b.at)
}

export function universe(seed: number, readIndex: boolean, duration = 2400): RunSpec {
  return { seed, faults: randomFaults(seed, duration), duration, clients: 3, readIndex }
}

export function run(spec: RunSpec): RunResult {
  const net: Rng = mulberry32(mix(spec.seed, 1))
  const tim: Rng = mulberry32(mix(spec.seed, 2))
  const cli: Rng = mulberry32(mix(spec.seed, 3))
  const rec = !!spec.record
  const events: Ev[] = []
  const ops: OpRec[] = []
  const done: OpRec[] = []
  const inbox: Msg[][] = []
  let msgs = 0
  let elections = 0
  let opId = 0
  let writeVal = 0
  let violation: Violation | null = null
  let t = 0

  const timeout = () => Math.round(ELECT_MIN + tim() * (ELECT_MAX - ELECT_MIN))
  const nodes: Node[] = Array.from({ length: N }, (_, id) => ({
    id,
    up: true,
    term: 0,
    votedFor: -1,
    log: [{ term: 0, op: null }],
    role: 'F' as Role,
    leader: -1,
    commit: 0,
    applied: 0,
    value: 0,
    votes: new Set<number>(),
    next: new Array(N).fill(1),
    match: new Array(N).fill(0),
    ackSeq: new Array(N).fill(0),
    lastAck: new Array(N).fill(0),
    seq: 0,
    electAt: timeout(),
    beatAt: 0,
    waitW: new Map(),
    waitR: [],
  }))
  const clients: Client[] = Array.from({ length: spec.clients }, (_, id) => ({
    id,
    home: (id * 2) % N,
    busy: null,
    nextAt: 5 + Math.round(cli() * 30),
  }))

  const group = new Array(N).fill(0)
  const linked = (a: number, b: number) => group[a] === group[b]

  const role = (n: Node, r: Role) => {
    if (n.role === r) return
    n.role = r
    if (rec) events.push({ t, k: 'role', n: n.id, role: r, term: n.term })
  }

  const send = (m: Msg) => {
    msgs++
    const lat = 2 + Math.round(net() * 14)
    const lost = !linked(m.from, m.to) || net() < DROP
    const at = t + lat
    if (rec)
      events.push({
        t,
        k: 'msg',
        from: m.from,
        to: m.to,
        kind: m.kind,
        arrive: at,
        lost,
        beat: m.kind === 'append' && (m.entries?.length ?? 0) === 0,
      })
    if (lost) return
    ;(inbox[at] ||= []).push(m)
  }

  const stepDown = (n: Node, term: number) => {
    if (term > n.term) {
      n.term = term
      n.votedFor = -1
    }
    n.waitW.clear()
    n.waitR = []
    n.leader = -1
    role(n, 'F')
    n.electAt = t + timeout()
  }

  const lastIdx = (n: Node) => n.log.length - 1

  const complete = (op: OpRec, value: number) => {
    const c = clients[op.c]
    if (c.busy !== op) return // late answer to an op the client already gave up on
    op.ret = t
    if (op.kind === 'r') op.v = value
    c.busy = null
    c.nextAt = t + 3 + Math.round(cli() * 30)
    done.push(op)
    if (rec) events.push({ t, k: 'op', id: op.id, c: op.c, n: op.node, op: op.kind, v: op.v, phase: 'ok' })
    if (op.kind === 'r' && !violation) check(op)
  }

  /** A read that returns v is wrong if a write that began after v's write ended finished before the read began. */
  const check = (r: OpRec) => {
    const src = r.v === 0 ? null : (ops.find((o) => o.kind === 'w' && o.v === r.v) ?? null)
    if (src && src.ret === null) return // its write is still in flight: can't judge
    const after = src ? (src.ret as number) : -1
    for (const w of done) {
      if (w.kind !== 'w' || w === src || w.ret === null) continue
      if (w.call > after && w.ret < r.call) {
        violation = { read: r, stale: src, newer: w, at: t }
        if (rec) events.push({ t, k: 'bad', read: r.id, stale: src ? src.id : -1, newer: w.id })
        return
      }
    }
  }

  const reply = (n: Node, op: OpRec, origin: number, value: number) => {
    if (origin === n.id) complete(op, value)
    else send({ kind: 'reply', from: n.id, to: origin, term: n.term, op, value })
  }

  const apply = (n: Node) => {
    while (n.applied < n.commit) {
      n.applied++
      const e = n.log[n.applied]
      if (e.op) n.value = e.op.v
      if (rec) events.push({ t, k: 'apply', n: n.id, idx: n.applied, v: n.value })
      if (n.role === 'L') {
        const origin = n.waitW.get(n.applied)
        if (origin !== undefined && e.op) {
          n.waitW.delete(n.applied)
          reply(n, e.op, origin, e.op.v)
        }
      }
    }
  }

  const appendTo = (n: Node, f: number) => {
    const prevIdx = n.next[f] - 1
    send({
      kind: 'append',
      from: n.id,
      to: f,
      term: n.term,
      prevIdx,
      prevTerm: n.log[prevIdx].term,
      entries: n.log.slice(n.next[f], n.next[f] + 16),
      commit: n.commit,
      seq: n.seq,
    })
  }
  const broadcast = (n: Node) => {
    for (let f = 0; f < N; f++) if (f !== n.id) appendTo(n, f)
    n.beatAt = t + BEAT
  }

  const advance = (n: Node) => {
    for (let i = lastIdx(n); i > n.commit; i--) {
      if (n.log[i].term !== n.term) break
      let c = 1
      for (let f = 0; f < N; f++) if (f !== n.id && n.match[f] >= i) c++
      if (c >= MAJ) {
        n.commit = i
        apply(n)
        break
      }
    }
  }

  const lead = (n: Node, op: OpRec, origin: number) => {
    if (op.kind === 'w') {
      n.log.push({ term: n.term, op })
      n.waitW.set(lastIdx(n), origin)
      broadcast(n)
    } else if (!spec.readIndex) {
      reply(n, op, origin, n.value) // the bug: local state, no proof of leadership
    } else {
      n.waitR.push({ op, origin, idx: -1, seq: 0 })
    }
  }

  const serveReads = (n: Node) => {
    if (!n.waitR.length) return
    let kick = false
    for (const w of n.waitR) {
      if (w.idx < 0 && n.log[n.commit].term === n.term) {
        w.idx = n.commit
        w.seq = ++n.seq
        kick = true
      }
    }
    if (kick) broadcast(n)
    n.waitR = n.waitR.filter((w) => {
      if (w.idx < 0) return true
      let c = 1
      for (let f = 0; f < N; f++) if (f !== n.id && n.ackSeq[f] >= w.seq) c++
      if (c < MAJ || n.applied < w.idx) return true
      reply(n, w.op, w.origin, n.value)
      return false
    })
  }

  const onClient = (n: Node, op: OpRec) => {
    if (!n.up) return
    if (n.role === 'L') lead(n, op, n.id)
    else if (n.leader >= 0 && n.leader !== n.id)
      send({ kind: 'fwd', from: n.id, to: n.leader, term: n.term, op, origin: n.id })
  }

  const receive = (n: Node, m: Msg) => {
    if (m.kind === 'fwd') {
      if (n.role === 'L') lead(n, m.op!, m.origin!)
      return
    }
    if (m.kind === 'reply') {
      complete(m.op!, m.value!)
      return
    }
    if (m.term > n.term) stepDown(n, m.term)

    if (m.kind === 'vote?') {
      const myLastT = n.log[lastIdx(n)].term
      const fresh = m.lastTerm! > myLastT || (m.lastTerm === myLastT && m.lastIdx! >= lastIdx(n))
      const granted = m.term === n.term && (n.votedFor === -1 || n.votedFor === m.from) && fresh
      if (granted) {
        n.votedFor = m.from
        n.electAt = t + timeout()
      }
      send({ kind: 'vote', from: n.id, to: m.from, term: n.term, granted })
    } else if (m.kind === 'vote') {
      if (n.role !== 'C' || m.term !== n.term || !m.granted) return
      n.votes.add(m.from)
      if (n.votes.size >= MAJ) {
        role(n, 'L')
        n.leader = n.id
        for (let f = 0; f < N; f++) {
          n.next[f] = n.log.length
          n.match[f] = 0
          n.ackSeq[f] = 0
          n.lastAck[f] = t
        }
        n.log.push({ term: n.term, op: null }) // commit something in my own term first
        broadcast(n)
      }
    } else if (m.kind === 'append') {
      if (m.term < n.term) {
        send({ kind: 'ack', from: n.id, to: m.from, term: n.term, ok: false, match: 0, seq: m.seq })
        return
      }
      if (n.role !== 'F') role(n, 'F')
      n.leader = m.from
      n.electAt = t + timeout()
      const p = m.prevIdx!
      if (p > lastIdx(n) || n.log[p].term !== m.prevTerm) {
        send({
          kind: 'ack',
          from: n.id,
          to: m.from,
          term: n.term,
          ok: false,
          match: Math.min(p - 1, lastIdx(n)),
          seq: m.seq,
        })
        return
      }
      const es = m.entries!
      for (let i = 0; i < es.length; i++) {
        const idx = p + 1 + i
        if (idx <= lastIdx(n) && n.log[idx].term !== es[i].term) n.log.length = idx
        if (idx > lastIdx(n)) n.log.push(es[i])
      }
      const last = p + es.length
      if (m.commit! > n.commit) {
        n.commit = Math.min(m.commit!, last)
        apply(n)
      }
      send({ kind: 'ack', from: n.id, to: m.from, term: n.term, ok: true, match: last, seq: m.seq })
    } else if (m.kind === 'ack') {
      if (n.role !== 'L' || m.term !== n.term) return
      n.lastAck[m.from] = t
      n.ackSeq[m.from] = Math.max(n.ackSeq[m.from], m.seq!)
      if (m.ok) {
        n.match[m.from] = Math.max(n.match[m.from], m.match!)
        n.next[m.from] = n.match[m.from] + 1
        advance(n)
      } else {
        n.next[m.from] = Math.max(1, Math.min(n.next[m.from] - 1, m.match! + 1))
        appendTo(n, m.from)
      }
      serveReads(n)
    }
  }

  const faults = spec.faults
  const end = spec.duration
  for (t = 0; t <= end && !violation; t++) {
    // 1. the world changes
    for (const f of faults) {
      if (f.at === t || f.until === t) {
        const on = f.at === t
        if (f.kind === 'split') for (const s of f.side) group[s] = on ? 1 : 0
        else {
          const n = nodes[f.node]
          n.up = !on
          if (on) {
            n.role = 'F'
            n.waitW.clear()
            n.waitR = []
          } else {
            // persistent: term, vote, log. volatile: everything else
            n.commit = 0
            n.applied = 0
            n.value = 0
            n.leader = -1
            n.electAt = t + timeout()
          }
          if (rec) events.push({ t, k: 'role', n: n.id, role: 'F', term: n.term })
        }
        if (rec) events.push({ t, k: 'fault', f, on })
      }
    }
    // 2. messages land
    const box = inbox[t]
    if (box) {
      for (const m of box) {
        const n = nodes[m.to]
        if (!n.up || !nodes[m.from] || !linked(m.from, m.to)) continue
        receive(n, m)
        if (violation) break
      }
      inbox[t] = []
    }
    if (violation) break
    // 3. timers
    for (const n of nodes) {
      if (!n.up) continue
      if (n.role === 'L') {
        let heard = 1
        for (let f = 0; f < N; f++) if (f !== n.id && t - n.lastAck[f] < CHECK_QUORUM) heard++
        if (heard < MAJ) {
          stepDown(n, n.term)
          continue
        }
        if (t >= n.beatAt) broadcast(n)
        serveReads(n)
      } else if (t >= n.electAt) {
        elections++
        n.term++
        n.votedFor = n.id
        n.votes = new Set([n.id])
        n.leader = -1
        role(n, 'C')
        if (rec) events.push({ t, k: 'role', n: n.id, role: 'C', term: n.term })
        n.electAt = t + timeout()
        for (let f = 0; f < N; f++)
          if (f !== n.id)
            send({
              kind: 'vote?',
              from: n.id,
              to: f,
              term: n.term,
              lastIdx: lastIdx(n),
              lastTerm: n.log[lastIdx(n)].term,
            })
      }
    }
    if (violation) break
    // 4. clients
    for (const c of clients) {
      if (c.busy && t - c.busy.call >= OP_TIMEOUT) {
        if (rec)
          events.push({ t, k: 'op', id: c.busy.id, c: c.id, n: c.home, op: c.busy.kind, v: c.busy.v, phase: 'lost' })
        c.busy = null
        c.nextAt = t + 3 + Math.round(cli() * 30)
      }
      if (!c.busy && t >= c.nextAt) {
        const w = cli() < 0.5
        const op: OpRec = {
          id: ++opId,
          c: c.id,
          node: c.home,
          kind: w ? 'w' : 'r',
          v: w ? ++writeVal : 0,
          call: t,
          ret: null,
        }
        ops.push(op)
        c.busy = op
        if (rec) events.push({ t, k: 'op', id: op.id, c: c.id, n: c.home, op: op.kind, v: op.v, phase: 'call' })
        onClient(nodes[c.home], op)
      }
    }
  }
  return { violation, ops, msgs, elections, end: Math.min(t, end), events }
}

/** Every message and every client call is an event a human would have to read. */
export const size = (r: RunResult) => r.msgs + r.ops.length

/**
 * Delta-debug a failing universe down to the smallest schedule that still fails.
 * Removing a fault reshuffles every later random draw, so each candidate schedule
 * is tried against a handful of network seeds: the question is "can this smaller
 * schedule still break the system?", and one witness is enough.
 */
export function shrink(
  spec: RunSpec,
  opts: { maxRuns?: number; seeds?: number } = {},
): { spec: RunSpec; result: RunResult; tries: number; from: number } {
  const maxRuns = opts.maxRuns ?? 4000
  const seeds = opts.seeds ?? 48
  /** Smaller is better: fewer events to read, fewer faults, less broken time. */
  const cost = (sp: RunSpec, r: RunResult) =>
    size(r) + 60 * sp.faults.length + sp.faults.reduce((a, f) => a + (f.until - f.at), 0) / 8
  let res = run({ ...spec, record: false })
  if (!res.violation) throw new Error('shrink: spec does not fail')
  let best: RunSpec = { ...spec, record: false, duration: res.violation.at + 1 }
  let score = cost(best, res)
  const from = size(res)
  let tries = 0
  const attempt = (s: RunSpec) => {
    for (let k = 0; k < seeds && tries < maxRuns; k++) {
      tries++
      const c = { ...s, seed: k === 0 ? s.seed : mix(spec.seed, 7919 * tries + k) }
      const r = run(c)
      if (!r.violation) continue
      const cut = { ...c, duration: Math.min(c.duration, r.violation.at + 1) }
      const sc = cost(cut, r)
      if (sc < score) {
        best = cut
        res = r
        score = sc
        return true
      }
    }
    return false
  }
  let changed = true
  while (changed && tries < maxRuns) {
    changed = false
    for (let i = 0; i < best.faults.length && tries < maxRuns; i++) {
      if (attempt({ ...best, duration: best.duration + 400, faults: best.faults.filter((_, j) => j !== i) })) {
        changed = true
        i--
      }
    }
    for (let i = 0; i < best.faults.length && tries < maxRuns; i++) {
      const f = best.faults[i]
      for (const d of [f.at - 260, Math.round((f.at - 260) / 2), 40]) {
        if (f.at - d < 220 || d < 20) continue
        const g = { ...f, at: f.at - d, until: f.until - d } as Fault
        if (attempt({ ...best, duration: best.duration + 400, faults: best.faults.map((x, j) => (j === i ? g : x)) })) {
          changed = true
          break
        }
      }
      const span = best.faults[i].until - best.faults[i].at
      if (span > 60) {
        const h = best.faults[i]
        const g = { ...h, until: h.at + Math.round(span * 0.75) } as Fault
        if (attempt({ ...best, duration: best.duration + 400, faults: best.faults.map((x, j) => (j === i ? g : x)) }))
          changed = true
      }
    }
    if (best.clients > 2 && attempt({ ...best, duration: best.duration + 400, clients: best.clients - 1 }))
      changed = true
  }
  const result = run({ ...best, record: true })
  return { spec: best, result, tries, from }
}
