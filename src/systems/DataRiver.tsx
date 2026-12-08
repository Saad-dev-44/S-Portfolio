import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { unlock } from '../lib/achievements'
import { Metric, Seg, Slider, Toggle } from '../components/ui'
import { useCanvas, useInView, useLoop } from '../lib/hooks'
import { mmss, money, num, pct } from '../lib/format'

/**
 * SYS-07 · Data River — a streaming pipeline you can overload.
 *
 * The cluster is simulated (a partitioned log, a consumer group, offset
 * commits, stop-the-world rebalances). The data work is real: every event
 * generated in your tab goes through a HyperLogLog, a Count-Min sketch and
 * a tumbling-window aggregation, and is checked against the exact answer.
 */

const USERS = 1 << 20
const PRODUCTS = 50_000
const SHOPS = 5_000
const VIRAL_SHOP = 7
const CAP = 30_000 // events/s one consumer can process
const REBALANCE = 2.2 // s of stop-the-world on every membership change
const COMMIT = 1 // s between offset commits
const REVIVE = 6 // s before a replacement consumer joins
const MAX_PER_FRAME = 14_000 // events actually generated per frame (the rest is sampled)

const REGIONS = [
  { id: 'EU', w: 0.3, c: '#e2a948' },
  { id: 'MENA', w: 0.22, c: '#3fb68b' },
  { id: 'NA', w: 0.26, c: '#7d9be8' },
  { id: 'LATAM', w: 0.1, c: '#e07a8f' },
  { id: 'APAC', w: 0.12, c: '#b9a6ff' },
]
const RCUM = REGIONS.reduce<number[]>((a, r) => [...a, (a[a.length - 1] ?? 0) + r.w], [])

/* ── the real data structures ────────────────────────────────────────────── */

const fmix = (x: number) => {
  let h = x | 0
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return h >>> 0
}

const HLL_P = 12
const HLL_M = 1 << HLL_P
const POW2 = Array.from({ length: 34 }, (_, r) => 2 ** -r)

/** HyperLogLog, p = 12: 4,096 one-byte registers, ~1.6% standard error. */
class HyperLogLog {
  reg = new Uint8Array(HLL_M)
  add(x: number) {
    const h = fmix(x ^ 0x9e3779b9)
    const j = h >>> (32 - HLL_P)
    const rest = (h << HLL_P) >>> 0
    const r = Math.min(33 - HLL_P, Math.clz32(rest) + 1)
    if (r > this.reg[j]) this.reg[j] = r
  }
  count() {
    let s = 0
    let zeros = 0
    for (let j = 0; j < HLL_M; j++) {
      s += POW2[this.reg[j]]
      if (this.reg[j] === 0) zeros++
    }
    const alpha = 0.7213 / (1 + 1.079 / HLL_M)
    const e = (alpha * HLL_M * HLL_M) / s
    return e <= 2.5 * HLL_M && zeros > 0 ? HLL_M * Math.log(HLL_M / zeros) : e
  }
}

const CM_D = 4
const CM_W = 2048
const CM_SEEDS = [0x1b873593, 0xcc9e2d51, 0x85ebca6b, 0xe6546b64]

/** Count-Min sketch, 4 × 2,048 counters (32 KB). Never under-counts. */
class CountMin {
  t = new Uint32Array(CM_D * CM_W)
  add(x: number): number {
    let m = 0xffffffff
    for (let d = 0; d < CM_D; d++) {
      const i = d * CM_W + (fmix(x ^ CM_SEEDS[d]) & (CM_W - 1))
      const v = ++this.t[i]
      if (v < m) m = v
    }
    return m
  }
}

/* ── the simulated cluster ───────────────────────────────────────────────── */

type Batch = { n: number; rev: number[]; t: number }
type Part = { q: Batch[]; backlog: number; unc: number; uncRev: number[]; pend: number[]; out: number; vis: number }
type Consumer = { id: number; alive: boolean; parts: number[]; util: number; deadAt: number }
type Particle = { x: number; y: number; x0: number; y0: number; x1: number; y1: number; t: number; d: number; c: string; stop: number }
type Delivery = 'alo' | 'eos'

const zeros = () => [0, 0, 0, 0, 0]
const newPart = (): Part => ({ q: [], backlog: 0, unc: 0, uncRev: zeros(), pend: zeros(), out: 0, vis: 0 })

export default function DataRiver() {
  const [rate, setRate] = useState(60_000)
  const [delivery, setDelivery] = useState<Delivery>('alo')
  const [viral, setViral] = useState(false)
  const [view, setView] = useState({
    rate: 0, lag: 0, p99: 0, hll: 0, exact: 0, events: 0, dupes: 0, over: 0,
    rebal: false, hot: 0, hotPart: 0, parts: 6, alive: 3, total: 3, idle: 0, spike: false,
  })
  const [wins, setWins] = useState<number[][]>([])
  const [top, setTop] = useState<{ id: number; est: number; exact: number }[]>([])
  const [log, setLog] = useState<{ t: string; m: string; tone?: string }[]>([
    { t: '00:00', m: 'topic orders · 6 partitions · consumer group analytics · 3 members' },
  ])

  const cfg = useRef({ rate, delivery, viral })
  cfg.current = { rate, delivery, viral }

  const sim = useRef({
    t: 0,
    parts: Array.from({ length: 6 }, newPart),
    consumers: [0, 1, 2].map((id) => ({ id, alive: true, parts: [id * 2, id * 2 + 1], util: 0, deadAt: 0 }) as Consumer),
    nextId: 3,
    rebalUntil: 0,
    pendingAssign: false,
    commitAcc: 0,
    win: zeros(),
    winAcc: 0,
    wins: [] as number[][],
    hll: new HyperLogLog(),
    seen: new Uint8Array(USERS >> 3),
    exact: 0,
    events: 0,
    cms: new CountMin(),
    prodExact: new Uint32Array(PRODUCTS),
    top: [] as { id: number; est: number }[],
    dupes: 0,
    over: 0,
    lat: [] as number[],
    latW: [] as number[],
    p99: 0,
    inRate: 0,
    spikeUntil: -1,
    particles: [] as Particle[],
    visAcc: 0,
    lagAlert: false,
  })

  const addLog = (m: string, tone?: string) => setLog((l) => [{ t: mmss(sim.current.t), m, tone }, ...l].slice(0, 6))

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const size = useCanvas(canvasRef)
  const visible = useInView(canvasRef)

  /** Range assignor: each live member gets a contiguous block of partitions. */
  const assign = () => {
    const s = sim.current
    const alive = s.consumers.filter((c) => c.alive)
    const P = s.parts.length
    s.consumers.forEach((c) => (c.parts = []))
    alive.forEach((c, i) => {
      const a = Math.floor((i * P) / alive.length)
      const b = Math.floor(((i + 1) * P) / alive.length)
      for (let p = a; p < b; p++) c.parts.push(p)
    })
  }

  const rebalance = (why: string) => {
    const s = sim.current
    s.rebalUntil = s.t + REBALANCE
    s.pendingAssign = true
    addLog(`rebalance · ${why} · group paused`, 'warn')
  }

  /** A member dies: its partitions' uncommitted offsets are replayed. */
  const kill = (idx?: number) => {
    const s = sim.current
    const alive = s.consumers.filter((c) => c.alive)
    if (alive.length === 0) return
    const c = idx !== undefined ? s.consumers[idx] : alive[(Math.random() * alive.length) | 0]
    if (!c || !c.alive) return
    c.alive = false
    c.deadAt = s.t
    unlock('chaos')
    let replay = 0
    let replayRev = 0
    for (const p of c.parts) {
      const part = s.parts[p]
      if (part.unc > 0) {
        part.q.unshift({ n: part.unc, rev: part.uncRev.slice(), t: s.t - COMMIT / 2 })
        part.backlog += part.unc
        replay += part.unc
        replayRev += part.uncRev.reduce((a, b) => a + b, 0)
      }
      part.unc = 0
      part.uncRev = zeros()
      part.pend = zeros() // exactly-once: the open transaction is aborted, nothing was counted
    }
    if (cfg.current.delivery === 'alo') {
      s.dupes += replay
      s.over += replayRev
      addLog(`consumer-${c.id} died · ${num(replay)} uncommitted events will be re-read → double-counted`, 'bad')
    } else {
      addLog(`consumer-${c.id} died · open transaction aborted · ${num(replay)} events re-read, counted once`, 'good')
    }
    rebalance(`consumer-${c.id} left`)
  }

  const setConsumers = (d: 1 | -1) => {
    const s = sim.current
    if (d > 0 && s.consumers.length < 16) {
      s.consumers.push({ id: s.nextId++, alive: true, parts: [], util: 0, deadAt: 0 })
      rebalance(`consumer-${s.nextId - 1} joined`)
    } else if (d < 0 && s.consumers.length > 1) {
      const c = s.consumers.pop()!
      rebalance(`consumer-${c.id} left cleanly`)
    }
  }

  const addPartition = () => {
    const s = sim.current
    if (s.parts.length >= 24) return
    s.parts.push(newPart())
    addLog(`partition p${s.parts.length - 1} added · key→partition map changed: per-key ordering breaks for in-flight keys`, 'warn')
    rebalance('topic metadata changed')
  }

  const step = (dt: number) => {
    const s = sim.current
    const c = cfg.current
    s.t += dt
    const P = s.parts.length
    const spike = s.t < s.spikeUntil
    const lambda = c.rate * (spike ? 4 : 1)
    s.inRate = lambda

    // ── produce: real events, aggregated per partition per frame
    const want = lambda * dt
    const n = Math.min(MAX_PER_FRAME, Math.floor(want + Math.random()))
    const k = n > 0 ? want / n : 0 // each generated event stands for k events
    const cnt = new Float64Array(P)
    const rev = new Float64Array(P * 5)
    for (let i = 0; i < n; i++) {
      const shop = c.viral && Math.random() < 0.35 ? VIRAL_SHOP : (Math.random() * SHOPS) | 0
      const p = fmix(shop + 0x51ed) % P
      const user = (USERS * Math.random() * Math.random()) | 0
      const prod = (PRODUCTS * Math.random() ** 4) | 0
      const u = Math.random()
      let r = 0
      while (r < 4 && u > RCUM[r]) r++
      const amount = 9 + 190 * Math.random() ** 2.4
      cnt[p] += k
      rev[p * 5 + r] += amount * k
      // the sketches see every generated event
      s.hll.add(user)
      const byte = user >> 3
      const bit = 1 << (user & 7)
      if (!(s.seen[byte] & bit)) {
        s.seen[byte] |= bit
        s.exact++
      }
      const est = s.cms.add(prod)
      s.prodExact[prod]++
      s.events++
      const top = s.top
      const at = top.findIndex((x) => x.id === prod)
      if (at >= 0) top[at].est = est
      else if (top.length < 6) top.push({ id: prod, est })
      else {
        let mi = 0
        for (let j = 1; j < top.length; j++) if (top[j].est < top[mi].est) mi = j
        if (est > top[mi].est) top[mi] = { id: prod, est }
      }
    }
    for (let p = 0; p < P; p++) {
      if (cnt[p] <= 0) continue
      const part = s.parts[p]
      part.q.push({ n: cnt[p], rev: [rev[p * 5], rev[p * 5 + 1], rev[p * 5 + 2], rev[p * 5 + 3], rev[p * 5 + 4]], t: s.t })
      part.backlog += cnt[p]
      part.vis += cnt[p]
      if (part.q.length > 900) {
        // keep memory flat under huge lag: merge the two oldest batches
        const [a, b] = part.q.splice(0, 2)
        part.q.unshift({ n: a.n + b.n, rev: a.rev.map((x, i) => x + b.rev[i]), t: a.t })
      }
    }

    // ── membership: replacements join, rebalances finish
    for (const m of s.consumers) {
      if (!m.alive && s.t - m.deadAt > REVIVE) {
        m.alive = true
        rebalance(`replacement consumer-${m.id} joined`)
      }
    }
    const rebal = s.t < s.rebalUntil
    if (!rebal && s.pendingAssign) {
      assign()
      s.pendingAssign = false
      const idle = s.consumers.filter((m) => m.alive && m.parts.length === 0).length
      addLog(
        `rebalance done · ${s.consumers.filter((m) => m.alive).length} members · ${P} partitions${idle ? ` · ${idle} idle (more consumers than partitions)` : ''}`,
        'good',
      )
    }

    // ── consume
    const eos = c.delivery === 'eos'
    const capacity = CAP * (eos ? 0.85 : 1) * dt
    for (const part of s.parts) part.out = 0
    for (const m of s.consumers) {
      m.util = 0
      if (!m.alive || rebal || m.parts.length === 0) continue
      let budget = capacity
      for (let pass = 0; pass < 2 && budget > 0.5; pass++) {
        const open = m.parts.filter((p) => s.parts[p].backlog > 0.5)
        if (!open.length) break
        const share = budget / open.length
        for (const p of open) {
          const part = s.parts[p]
          let take = Math.min(share, part.backlog)
          budget -= take
          while (take > 1e-6 && part.q.length) {
            const b = part.q[0]
            const x = Math.min(b.n, take)
            const f = x / b.n
            for (let r = 0; r < 5; r++) {
              const v = b.rev[r] * f
              b.rev[r] -= v
              part.uncRev[r] += v
              if (eos) part.pend[r] += v
              else s.win[r] += v
            }
            b.n -= x
            take -= x
            part.backlog -= x
            part.unc += x
            part.out += x
            s.lat.push(s.t - b.t)
            s.latW.push(x)
            if (b.n <= 1e-6) part.q.shift()
          }
        }
      }
      m.util = 1 - budget / capacity
    }

    // ── commit offsets
    s.commitAcc += dt
    if (s.commitAcc >= COMMIT) {
      s.commitAcc = 0
      for (const part of s.parts) {
        if (eos) for (let r = 0; r < 5; r++) s.win[r] += part.pend[r]
        part.pend = zeros()
        part.unc = 0
        part.uncRev = zeros()
      }
    }

    // ── tumbling 1 s windows + p99 freshness
    s.winAcc += dt
    if (s.winAcc >= 1) {
      s.winAcc -= 1
      s.wins = [...s.wins, s.win].slice(-36)
      s.win = zeros()
      const idx = s.lat.map((_, i) => i).sort((a, b) => s.lat[a] - s.lat[b])
      const total = s.latW.reduce((a, b) => a + b, 0)
      let acc = 0
      let p99 = s.lat.length ? s.lat[idx[idx.length - 1]] : s.p99
      for (const i of idx) {
        acc += s.latW[i]
        if (acc >= total * 0.99) {
          p99 = s.lat[i]
          break
        }
      }
      // if the group is stalled, freshness is the age of the oldest unread event
      let oldest = 0
      for (const part of s.parts) if (part.q.length) oldest = Math.max(oldest, s.t - part.q[0].t)
      s.p99 = Math.max(s.lat.length ? p99 : 0, oldest * 0.98)
      s.lat = []
      s.latW = []
      const lagging = s.p99 > 4
      if (lagging && !s.lagAlert) addLog(`SLO breach · dashboards ${s.p99.toFixed(1)} s behind real time`, 'bad')
      if (!lagging && s.lagAlert) addLog('caught up · freshness back under SLO', 'good')
      s.lagAlert = lagging
    }
  }

  const draw = (dt: number) => {
    const cv = canvasRef.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const { w, h } = size.current
    if (!w) return
    const s = sim.current
    const P = s.parts.length
    ctx.clearRect(0, 0, w, h)

    const xP = Math.max(30, w * 0.06)
    const x0 = w * 0.2
    const x1 = w * 0.7
    const xc = w * 0.86
    const top = 34
    const bot = h - 20
    const laneY = (i: number) => (P === 1 ? (top + bot) / 2 : top + ((bot - top) * i) / (P - 1))
    const members = s.consumers
    const cH = Math.min(22, ((bot - top) / Math.max(1, members.length)) * 0.72)
    const memberY = (i: number) => (members.length === 1 ? (top + bot) / 2 : top + ((bot - top) * i) / (members.length - 1))
    const rebal = s.t < s.rebalUntil
    const lagTotal = s.parts.reduce((a, p) => a + p.backlog, 0)
    const scale = Math.log10(1 + Math.max(2e5, lagTotal))

    ctx.font = '10px "Geist Mono Variable", ui-monospace, monospace'
    ctx.textBaseline = 'middle'

    // headers
    ctx.fillStyle = 'rgba(239,233,221,0.42)'
    ctx.textAlign = 'left'
    ctx.fillText('PRODUCERS', 10, 14)
    ctx.fillText(`TOPIC orders · ${P} partitions`, x0, 14)
    ctx.textAlign = 'right'
    ctx.fillText(`GROUP analytics · ${members.filter((m) => m.alive).length}/${members.length}`, w - 10, 14)

    // producers
    const prodY = [0.32, 0.5, 0.68].map((f) => top + (bot - top) * f)
    ;['web', 'app', 'pos'].forEach((name, i) => {
      ctx.strokeStyle = 'rgba(239,233,221,0.28)'
      ctx.fillStyle = '#131416'
      ctx.beginPath()
      ctx.roundRect(xP - 22, prodY[i] - 9, 44, 18, 5)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = 'rgba(239,233,221,0.7)'
      ctx.textAlign = 'center'
      ctx.fillText(name, xP, prodY[i] + 0.5)
    })

    // lanes + backlog
    let hotP = 0
    for (let p = 0; p < P; p++) if (s.parts[p].backlog > s.parts[hotP].backlog) hotP = p
    for (let p = 0; p < P; p++) {
      const y = laneY(p)
      const part = s.parts[p]
      const hot = part.backlog > 20_000 && p === hotP && part.backlog > lagTotal * 0.5
      ctx.strokeStyle = 'rgba(239,233,221,0.1)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(x0, y)
      ctx.lineTo(x1, y)
      ctx.stroke()
      const len = (x1 - x0) * Math.min(1, Math.log10(1 + part.backlog) / scale)
      if (part.backlog > 1) {
        const g = ctx.createLinearGradient(x1 - len, 0, x1, 0)
        g.addColorStop(0, hot ? 'rgba(255,107,94,0.05)' : 'rgba(226,169,72,0.04)')
        g.addColorStop(1, hot ? 'rgba(255,107,94,0.55)' : 'rgba(226,169,72,0.42)')
        ctx.fillStyle = g
        ctx.fillRect(x1 - len, y - 3, len, 6)
      }
      ctx.fillStyle = 'rgba(239,233,221,0.4)'
      ctx.textAlign = 'right'
      ctx.fillText(`p${p}`, x0 - 8, y + 0.5)
      if (P <= 12 || p === hotP) {
        ctx.textAlign = 'left'
        ctx.fillStyle = hot ? '#ff8f84' : 'rgba(239,233,221,0.5)'
        if (part.backlog > 50) ctx.fillText(num(part.backlog), x1 + 6, y + 0.5)
      }
    }

    // assignments
    members.forEach((m, i) => {
      const my = memberY(i)
      for (const p of m.parts) {
        ctx.strokeStyle = m.alive && !rebal ? `rgba(226,169,72,${0.12 + 0.35 * m.util})` : 'rgba(239,233,221,0.06)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(x1 + (P <= 12 ? 44 : 6), laneY(p))
        ctx.bezierCurveTo((x1 + xc) / 2, laneY(p), (x1 + xc) / 2, my, xc - 34, my)
        ctx.stroke()
      }
    })

    // members
    members.forEach((m, i) => {
      const my = memberY(i)
      const idle = m.alive && !rebal && m.parts.length === 0
      ctx.fillStyle = '#131416'
      ctx.strokeStyle = !m.alive
        ? '#ff6b5e'
        : rebal
          ? `rgba(245,197,66,${0.45 + 0.4 * Math.sin(s.t * 9)})`
          : idle
            ? 'rgba(239,233,221,0.18)'
            : `rgba(226,169,72,${0.45 + 0.55 * m.util})`
      ctx.setLineDash(idle ? [3, 3] : [])
      ctx.beginPath()
      ctx.roundRect(xc - 34, my - cH / 2, 68, cH, 5)
      ctx.fill()
      ctx.stroke()
      ctx.setLineDash([])
      if (m.alive && !rebal && m.util > 0) {
        ctx.fillStyle = `rgba(226,169,72,${0.16 + 0.2 * m.util})`
        ctx.fillRect(xc - 33, my - cH / 2 + 1, 66 * m.util, cH - 2)
      }
      ctx.fillStyle = !m.alive ? '#ff8f84' : idle ? 'rgba(239,233,221,0.35)' : 'rgba(239,233,221,0.85)'
      ctx.textAlign = 'center'
      if (cH >= 11) ctx.fillText(!m.alive ? 'dead' : `c-${m.id}`, xc, my + 0.5)
    })

    // particles: producers → partition, absorbed at the end of the backlog
    const visRate = 22 + 26 * Math.log10(1 + s.inRate / 4000)
    s.visAcc += visRate * dt
    while (s.visAcc >= 1 && s.particles.length < 420) {
      s.visAcc -= 1
      const r = Math.random()
      let ri = 0
      while (ri < 4 && r > RCUM[ri]) ri++
      // pick a partition in proportion to what it actually received
      const total = s.parts.reduce((a, p) => a + p.vis, 0)
      let pick = Math.random() * total
      let p = 0
      while (p < P - 1 && pick > s.parts[p].vis) pick -= s.parts[p++].vis
      const src = (Math.random() * 3) | 0
      const len = (x1 - x0) * Math.min(1, Math.log10(1 + s.parts[p].backlog) / scale)
      s.particles.push({
        x: xP + 22, y: prodY[src], x0: xP + 22, y0: prodY[src], x1: x0, y1: laneY(p), t: 0, d: 0.35 + Math.random() * 0.2,
        c: REGIONS[ri].c, stop: Math.max(x0 + 4, x1 - len),
      })
    }
    if (s.visAcc > 1) s.visAcc = 1
    for (const part of s.parts) part.vis *= 0.9
    ctx.globalAlpha = 0.9
    for (const q of s.particles) {
      q.t += dt
      if (q.x0 !== q.x1 || q.y0 !== q.y1) {
        const f = Math.min(1, q.t / q.d)
        q.x = q.x0 + (q.x1 - q.x0) * f
        q.y = q.y0 + (q.y1 - q.y0) * f
        if (f >= 1) {
          q.x0 = q.x1
          q.y0 = q.y1
          q.t = 0
        }
      } else {
        q.x += (x1 - x0) * 0.85 * dt
        q.y = q.y1
      }
      ctx.fillStyle = q.c
      ctx.fillRect(q.x - 1.2, q.y - 1.2, 2.4, 2.4)
    }
    ctx.globalAlpha = 1
    s.particles = s.particles.filter((q) => q.x < q.stop || q.x0 !== q.x1)
  }

  useLoop(
    (dt) => {
      step(dt)
      draw(dt)
    },
    visible,
  )

  // publish to React a few times a second
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = sim.current
      const lag = s.parts.reduce((a, p) => a + p.backlog, 0)
      let hotPart = 0
      for (let p = 0; p < s.parts.length; p++) if (s.parts[p].backlog > s.parts[hotPart].backlog) hotPart = p
      setView({
        rate: s.inRate,
        lag,
        p99: s.p99,
        hll: s.hll.count(),
        exact: s.exact,
        events: s.events,
        dupes: s.dupes,
        over: s.over,
        rebal: s.t < s.rebalUntil,
        hot: lag > 0 ? s.parts[hotPart].backlog / lag : 0,
        hotPart,
        parts: s.parts.length,
        alive: s.consumers.filter((m) => m.alive).length,
        total: s.consumers.length,
        idle: s.consumers.filter((m) => m.alive && m.parts.length === 0).length,
        spike: s.t < s.spikeUntil,
      })
      setWins(s.wins)
      setTop([...s.top].sort((a, b) => b.est - a.est).map((x) => ({ ...x, exact: s.prodExact[x.id] })))
    }, 250)
    return () => clearInterval(id)
  }, [])

  const onCanvasClick = (e: MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    const s = sim.current
    const n = s.consumers.length
    const top = 34
    const bot = r.height - 20
    const xc = r.width * 0.86
    if (Math.abs(x - xc) > 40) return
    let best = -1
    let bd = 1e9
    s.consumers.forEach((_, i) => {
      const my = n === 1 ? (top + bot) / 2 : top + ((bot - top) * i) / (n - 1)
      if (Math.abs(my - y) < bd) {
        bd = Math.abs(my - y)
        best = i
      }
    })
    if (best >= 0 && bd < 16) kill(best)
  }

  const reset = () => {
    const s = sim.current
    s.parts = Array.from({ length: 6 }, newPart)
    s.consumers = [0, 1, 2].map((id) => ({ id, alive: true, parts: [], util: 0, deadAt: 0 }))
    s.nextId = 3
    s.dupes = 0
    s.over = 0
    s.particles = []
    s.spikeUntil = -1
    s.wins = []
    rebalance('group reset')
    setRate(60_000)
    setViral(false)
    setDelivery('alo')
  }

  const err = view.exact ? (view.hll - view.exact) / view.exact : 0
  const exactBytes = view.exact * 40 // a JS Set costs ~40 B per entry
  const health = view.rebal
    ? { t: 'REBALANCING', tone: 'warn' }
    : view.p99 > 4
      ? { t: 'LAGGING', tone: 'bad' }
      : view.hot > 0.6 && view.lag > 50_000
        ? { t: 'HOT PARTITION', tone: 'warn' }
        : { t: 'FLOWING', tone: 'good' }
  const winMax = Math.max(1, ...wins.map((w) => w.reduce((a, b) => a + b, 0)))
  const lastWin = wins.length ? wins[wins.length - 1].reduce((a, b) => a + b, 0) : 0

  return (
    <div className="river">
      <div className="demo__toolbar">
        <span className={`status status--${health.tone}`}>
          <span className={`led led--${health.tone} led--pulse`} /> {health.t}
        </span>
        <span className="demo__hint">
          lag <b>{num(view.lag)}</b> · {view.idle ? <>{view.idle} idle member{view.idle > 1 ? 's' : ''} · </> : null}click a consumer to kill it
        </span>
      </div>

      <canvas
        ref={canvasRef}
        className="river__canvas"
        onClick={onCanvasClick}
        data-cursor="kill"
        aria-label="Simulated streaming pipeline: producers write to a partitioned topic, a consumer group reads it. Click a consumer to kill it."
      />

      <div className="metrics metrics--6">
        <Metric label="Ingest" value={num(view.rate)} sub="events / second" tone={view.spike ? 'accent' : undefined} />
        <Metric label="Consumer lag" value={num(view.lag)} sub={view.hot > 0.6 && view.lag > 50_000 ? `${pct(view.hot, 0)} on p${view.hotPart}` : 'events behind'} tone={view.lag > 500_000 ? 'bad' : view.lag > 60_000 ? 'warn' : undefined} />
        <Metric label="Freshness p99" value={`${view.p99 < 10 ? view.p99.toFixed(2) : num(view.p99)} s`} sub="event → dashboard" tone={view.p99 > 4 ? 'bad' : view.p99 > 1.5 ? 'warn' : 'good'} />
        <Metric label="Uniques · HLL" value={num(view.hll)} sub={`${err >= 0 ? '+' : ''}${pct(err, 2)} vs exact`} tone="accent" />
        <Metric
          label="Duplicates"
          value={num(view.dupes)}
          sub={view.over > 0 ? `${money(view.over)} double-counted` : delivery === 'eos' ? 'exactly-once' : 'none yet'}
          tone={view.dupes > 0 ? 'bad' : 'good'}
        />
        <Metric label="Sketch memory" value="36 KB" sub={`exact set ≈ ${exactBytes > 1e6 ? `${(exactBytes / 1e6).toFixed(1)} MB` : `${num(exactBytes / 1000)} KB`}`} />
      </div>

      <div className="river__grid">
        <div className="river__controls">
          <Slider label="Event rate" value={rate} min={5_000} max={500_000} step={1000} onChange={setRate} format={(v) => `${num(v)} ev/s`} log />
          <div className="ctrl-row">
            <span className="ctrl-row__k">Consumers</span>
            <div className="stepper">
              <button onClick={() => setConsumers(-1)} aria-label="Remove consumer">−</button>
              <span>{view.total}</span>
              <button onClick={() => setConsumers(1)} aria-label="Add consumer">+</button>
            </div>
          </div>
          <div className="ctrl-row">
            <span className="ctrl-row__k">Partitions</span>
            <div className="stepper">
              <button disabled title="A Kafka topic can’t shrink — partitions can only be added" aria-label="Partitions can't be removed">
                −
              </button>
              <span>{view.parts}</span>
              <button onClick={addPartition} aria-label="Add partition">+</button>
            </div>
          </div>
          <div className="ctrl-row">
            <span className="ctrl-row__k">Delivery</span>
            <Seg
              value={delivery}
              onChange={(v) => {
                setDelivery(v)
                addLog(v === 'eos' ? 'exactly-once · transactional commits (−15% throughput)' : 'at-least-once · fast, replays on failure', v === 'eos' ? 'good' : undefined)
              }}
              options={[
                { value: 'alo', label: 'At-least-once' },
                { value: 'eos', label: 'Exactly-once' },
              ]}
            />
          </div>
          <div className="ctrl-row">
            <Toggle
              on={viral}
              onChange={(v) => {
                setViral(v)
                addLog(v ? 'shop #7 went viral · 35% of all traffic on one key' : 'traffic back to normal', v ? 'warn' : undefined)
              }}
              label="One shop goes viral"
            />
          </div>
          <div className="btnrow">
            <button className="btn btn--danger btn--sm" onClick={() => kill()}>
              ☠ Kill a consumer
            </button>
            <button
              className={`btn btn--sm ${view.spike ? 'btn--on' : ''}`}
              onClick={() => {
                sim.current.spikeUntil = sim.current.t + 10
                addLog('Black Friday · traffic ×4 for 10 s', 'accent')
              }}
            >
              ⚡ Black Friday ×4
            </button>
            <button className="btn btn--sm btn--ghost" onClick={reset}>
              Reset
            </button>
          </div>
          <div className="panel">
            <div className="panel__k">Event log</div>
            <ul className="evlog">
              {log.map((l, i) => (
                <li key={`${l.t}-${i}-${l.m}`} className={l.tone ? `is-${l.tone}` : ''}>
                  <span>{l.t}</span>
                  {l.m}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="river__side">
          <div className="panel">
            <div className="panel__k">Live query · tumbling 1 s windows</div>
            <code className="river__sql">
              SELECT region, SUM(amount) FROM orders GROUP BY region, TUMBLE(ts, 1s)
            </code>
            <svg className="river__bars" viewBox="0 0 360 96" preserveAspectRatio="none" aria-label="Revenue per second by region">
              {wins.map((w, i) => {
                let y = 96
                const x = (360 / 36) * (36 - wins.length + i)
                return w.map((v, r) => {
                  const hh = (v / winMax) * 90
                  y -= hh
                  return <rect key={`${i}-${r}`} x={x + 1} y={y} width={360 / 36 - 2} height={Math.max(0, hh)} fill={REGIONS[r].c} opacity={0.85} />
                })
              })}
            </svg>
            <div className="river__legend">
              {REGIONS.map((r) => (
                <span key={r.id}>
                  <i style={{ background: r.c }} />
                  {r.id}
                </span>
              ))}
              <b>{money(lastWin)}/s</b>
            </div>
          </div>
          <div className="panel">
            <div className="panel__k">Top products · Count-Min sketch 4 × 2,048</div>
            <table className="river__top">
              <thead>
                <tr>
                  <th>product</th>
                  <th>sketch</th>
                  <th>exact</th>
                  <th>error</th>
                </tr>
              </thead>
              <tbody>
                {top.map((x) => (
                  <tr key={x.id}>
                    <td>prod-{String(x.id).padStart(5, '0')}</td>
                    <td>{num(x.est)}</td>
                    <td>{num(x.exact)}</td>
                    <td className={x.est > x.exact ? 'is-over' : ''}>{x.exact ? `+${pct((x.est - x.exact) / x.exact, 2)}` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="river__note">
              Never under-counts. Over-count bounded by εN = {num((Math.E / CM_W) * view.events)} with 98% confidence.
            </p>
          </div>
        </div>
      </div>
      <div className="demo__foot">
        <span>try: 150k ev/s → add consumers → go viral → kill a consumer in at-least-once, then in exactly-once</span>
        <span>
          {num(view.events)} real events sketched · HLL p=12 · CMS 4×2048 · range assignor · commit {COMMIT}s
        </span>
      </div>
    </div>
  )
}
