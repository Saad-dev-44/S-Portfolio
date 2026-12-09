import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { unlock } from '../lib/achievements'
import { Metric, Seg, Slider, Toggle } from '../components/ui'
import { useCanvas, useInView, useLoop, useLatest } from '../lib/hooks'
import { mmss, num, pct } from '../lib/format'

const MU = 250 // req/s one app server can serve
const DB_MU = 700 // req/s the database can serve
const QMAX = 250
const DB_QMAX = 500
const DETECT = 1.5 // seconds before the LB health check notices a dead node
const BOOT = 2.5
const COST = { app: 73, db: 292, cache: 44 } // $/month

interface Server {
  id: number
  alive: boolean
  healthy: boolean
  booting: number
  deadFor: number
  q: number
  rho: number
  drop: number
  wait: number
}
interface Packet {
  pts: [number, number][]
  seg: number
  t: number
  hold: number
  kind: 'ok' | 'hit' | 'db' | 'err'
  failAt: number
  vy: number
  y: number
  dead: boolean
}

type Strategy = 'rr' | 'lc'

/** Chaos actions mutate the simulation in place, outside React's render model. */
function reviveServer(sv: Server) {
  Object.assign(sv, newServer(sv.id, BOOT))
}
function killServer(sv: Server) {
  sv.alive = false
  sv.deadFor = 0
}

function newServer(id: number, booting = 0): Server {
  return { id, alive: true, healthy: true, booting, deadFor: 0, q: 0, rho: 0, drop: 0, wait: 0 }
}

export default function LoadLab() {
  const [rps, setRps] = useState(400)
  const [strategy, setStrategy] = useState<Strategy>('rr')
  const [cache, setCache] = useState(false)
  const [hit, setHit] = useState(0.8)
  const [auto, setAuto] = useState(false)
  const [view, setView] = useState({ thr: 0, p50: 0, p99: 0, err: 0, cost: 0, alive: 2, total: 2, dbRho: 0, spike: false })
  const [log, setLog] = useState<{ t: string; m: string; tone?: string }[]>([
    { t: '00:00', m: 'cluster online · 2 app nodes · 1 database' },
  ])

  const cfg = useLatest({ rps, strategy, cache, hit, auto })

  const sim = useRef({
    servers: [newServer(1), newServer(2)],
    nextId: 3,
    dbQ: 0,
    dbRho: 0,
    dbDrop: 0,
    t: 0,
    thr: 0,
    err: 0,
    p50: 0,
    p99: 0,
    hist: [] as { p99: number; err: number }[],
    histAcc: 0,
    spikeUntil: -1,
    over: 0,
    under: 0,
    packets: [] as Packet[],
    spawnAcc: 0,
    rr: 0,
  })

  const addLog = (m: string, tone?: string) =>
    setLog((l) => [{ t: mmss(sim.current.t), m, tone }, ...l].slice(0, 6))

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const size = useCanvas(canvasRef)
  const visible = useInView(canvasRef)

  const layout = (w: number, h: number) => {
    const S = sim.current.servers
    const top = h * 0.14
    const bot = h * 0.86
    const pos = S.map((_, i) => [w * 0.5, S.length === 1 ? h / 2 : top + ((bot - top) * i) / (S.length - 1)] as [number, number])
    return {
      client: [Math.max(34, w * 0.06), h / 2] as [number, number],
      lb: [w * 0.25, h / 2] as [number, number],
      servers: pos,
      cache: [w * 0.76, h * 0.26] as [number, number],
      db: [w * 0.9, h * 0.66] as [number, number],
    }
  }

  const step = (dt: number) => {
    const s = sim.current
    const c = cfg.current
    s.t += dt
    const spike = s.t < s.spikeUntil
    const lambda = c.rps * (spike ? 3 : 1)

    // node lifecycle
    for (const sv of s.servers) {
      if (sv.booting > 0) {
        sv.booting -= dt
        if (sv.booting <= 0) addLog(`app-${sv.id} healthy · joined the pool`, 'good')
      }
      if (!sv.alive) {
        sv.deadFor += dt
        if (sv.healthy && sv.deadFor >= DETECT) {
          sv.healthy = false
          addLog(`health check failed · app-${sv.id} pulled from LB`, 'warn')
        }
      }
    }

    const pool = s.servers.filter((sv) => sv.healthy && sv.booting <= 0)
    let shares: number[]
    if (c.strategy === 'lc') {
      const wts = pool.map((sv) => (sv.alive ? 1 / (1 + sv.q / 20 + sv.rho * 2) : 1 / (1 + sv.q / 20 + 2)))
      const sum = wts.reduce((a, b) => a + b, 0) || 1
      shares = wts.map((x) => x / sum)
    } else shares = pool.map(() => 1 / (pool.length || 1))

    let arrived = lambda * dt
    let dropped = pool.length === 0 ? arrived : 0
    let processed = 0
    let appWait = 0
    pool.forEach((sv, i) => {
      const a = lambda * shares[i] * dt
      if (!sv.alive) {
        dropped += a
        sv.drop = 1
        return
      }
      const cap = MU * dt
      const total = sv.q + a
      const served = Math.min(total, cap)
      sv.q = total - served
      let d = 0
      if (sv.q > QMAX) {
        d = sv.q - QMAX
        sv.q = QMAX
      }
      dropped += d
      sv.drop = sv.drop * 0.9 + (a > 0 ? d / a : 0) * 0.1
      const rho = (lambda * shares[i]) / MU
      sv.rho = sv.rho * 0.85 + rho * 0.15
      const r = Math.min(sv.rho, 0.985)
      sv.wait = (r / (MU * (1 - r)) + sv.q / MU) * 1000
      appWait += sv.wait * shares[i]
      processed += served
    })
    for (const sv of s.servers) if (!pool.includes(sv)) sv.rho *= 0.9

    const dbIn = processed * (c.cache ? 1 - c.hit : 1)
    const dbTotal = s.dbQ + dbIn
    const dbServed = Math.min(dbTotal, DB_MU * dt)
    s.dbQ = dbTotal - dbServed
    let dbDrop = 0
    if (s.dbQ > DB_QMAX) {
      dbDrop = s.dbQ - DB_QMAX
      s.dbQ = DB_QMAX
    }
    dropped += dbDrop
    s.dbDrop = s.dbDrop * 0.9 + (dbIn > 0 ? dbDrop / dbIn : 0) * 0.1
    const dbRho = dt > 0 ? dbIn / dt / DB_MU : 0
    s.dbRho = s.dbRho * 0.85 + dbRho * 0.15
    const rd = Math.min(s.dbRho, 0.985)
    const dbWait = (rd / (DB_MU * (1 - rd)) + s.dbQ / DB_MU) * 1000
    // fixed costs (network + app work + data access) vs. queueing time, which drives the tail
    const nonQueue = 14 + 8 + (c.cache ? c.hit * 1 + (1 - c.hit) * 6 : 6)
    const qPart = appWait + (c.cache ? (1 - c.hit) * dbWait : dbWait)
    const mean50 = nonQueue + 0.69 * qPart
    let p99 = nonQueue + 4.6 * qPart + 6

    arrived = Math.max(arrived, 1e-9)
    const errNow = Math.min(1, dropped / arrived)
    const thrNow = (processed - dbDrop) / dt
    const k = Math.min(1, dt * 4)
    s.err += (errNow - s.err) * k
    s.thr += (thrNow - s.thr) * k
    s.p50 += (mean50 - s.p50) * k
    if (s.err > 0.01) p99 = Math.max(p99, 1000)
    s.p99 += (Math.min(p99, 5000) - s.p99) * k

    s.histAcc += dt
    if (s.histAcc > 0.25) {
      s.histAcc = 0
      s.hist.push({ p99: s.p99, err: s.err })
      if (s.hist.length > 120) s.hist.shift()
    }

    // autoscaling
    if (c.auto) {
      const live = s.servers.filter((sv) => sv.alive && sv.booting <= 0)
      const booting = s.servers.some((sv) => sv.booting > 0)
      const avg = live.length ? live.reduce((a, b) => a + b.rho, 0) / live.length : 1
      if ((avg > 0.78 || live.length === 0) && !booting) s.over += dt
      else s.over = 0
      if (avg < 0.3 && !booting) s.under += dt
      else s.under = 0
      if (s.over > 1.6 && s.servers.length < 8) {
        s.over = 0
        const sv = newServer(s.nextId++, BOOT)
        s.servers.push(sv)
        addLog(`autoscaler · load ${avg > 1 ? `${avg.toFixed(1)}× capacity` : pct(avg, 0)} → provisioning app-${sv.id}`, 'accent')
      }
      const deadIdx = s.servers.findIndex((sv) => !sv.alive && !sv.healthy)
      if (deadIdx >= 0 && s.over > 0.8) {
        const [d] = s.servers.splice(deadIdx, 1)
        addLog(`autoscaler · terminated dead node app-${d.id}`)
      }
      if (s.under > 5 && s.servers.length > 2) {
        s.under = 0
        const d = s.servers.pop()!
        addLog(`autoscaler · util ${pct(avg, 0)} → scaled in app-${d.id}`)
      }
    }
    return { lambda, spike }
  }

  const drawSparkline = useRef<HTMLCanvasElement>(null)
  const sparkSize = useCanvas(drawSparkline)

  useLoop((dt) => {
    const { lambda } = step(dt)
    const c = canvasRef.current
    const ctx = c?.getContext('2d')
    const { w, h } = size.current
    if (!c || !ctx || !w) return
    const s = sim.current
    const cf = cfg.current
    const L = layout(w, h)
    ctx.clearRect(0, 0, w, h)

    // edges
    ctx.lineWidth = 1
    const pool = s.servers
    pool.forEach((sv, i) => {
      const [sx, sy] = L.servers[i]
      ctx.strokeStyle = sv.healthy && sv.booting <= 0 ? 'rgba(237,237,234,0.16)' : 'rgba(237,237,234,0.05)'
      ctx.beginPath()
      ctx.moveTo(L.lb[0], L.lb[1])
      ctx.lineTo(sx - 36, sy)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(237,237,234,0.07)'
      ctx.beginPath()
      ctx.moveTo(sx + 36, sy)
      ctx.lineTo(L.db[0] - 30, L.db[1])
      ctx.stroke()
      if (cf.cache) {
        ctx.beginPath()
        ctx.moveTo(sx + 36, sy)
        ctx.lineTo(L.cache[0] - 30, L.cache[1])
        ctx.stroke()
      }
    })
    ctx.strokeStyle = 'rgba(237,237,234,0.2)'
    ctx.beginPath()
    ctx.moveTo(L.client[0] + 18, L.client[1])
    ctx.lineTo(L.lb[0] - 26, L.lb[1])
    ctx.stroke()

    // packets
    const rate = Math.min(70, 6 + lambda / 14)
    s.spawnAcc += dt * rate
    const live = s.servers.map((sv, i) => ({ sv, i })).filter(({ sv }) => sv.healthy && sv.booting <= 0)
    while (s.spawnAcc > 1) {
      s.spawnAcc -= 1
      const cy = L.client[1] + (Math.random() - 0.5) * 50
      if (!live.length) {
        s.packets.push({ pts: [[L.client[0], cy], L.lb], seg: 0, t: 0, hold: 0, kind: 'err', failAt: 1, vy: 0, y: 0, dead: false })
        continue
      }
      let pick = live[0]
      if (cf.strategy === 'rr') pick = live[s.rr++ % live.length]
      else pick = live.reduce((a, b) => (b.sv.q + b.sv.rho * 40 < a.sv.q + a.sv.rho * 40 ? b : a))
      const sp = L.servers[pick.i]
      const appFail = !pick.sv.alive || Math.random() < pick.sv.drop
      const useCache = cf.cache && Math.random() < cf.hit
      const dbFail = !useCache && Math.random() < s.dbDrop
      const dest: [number, number] = useCache ? L.cache : L.db
      const kind: Packet['kind'] = appFail || dbFail ? 'err' : useCache ? 'hit' : 'db'
      s.packets.push({
        pts: [[L.client[0], cy], L.lb, [sp[0] - 36, sp[1]], [sp[0] + 36, sp[1]], [dest[0] - 30, dest[1]]],
        seg: 0,
        t: 0,
        hold: Math.min(0.7, (pick.sv.wait / 1000) * 2.5),
        kind,
        failAt: appFail ? 2 : dbFail ? 4 : 99,
        vy: 0,
        y: 0,
        dead: false,
      })
    }
    for (let i = s.packets.length - 1; i >= 0; i--) {
      const p = s.packets[i]
      if (p.dead) {
        p.vy += 300 * dt
        p.y += p.vy * dt
        p.t -= dt
        const [x, y] = p.pts[Math.min(p.seg, p.pts.length - 1)]
        ctx.fillStyle = `rgba(255,77,77,${Math.max(0, p.t)})`
        ctx.fillRect(x, y + p.y, 2.2, 2.2)
        if (p.t <= 0) s.packets.splice(i, 1)
        continue
      }
      if (p.seg === 2 && p.hold > 0) {
        p.hold -= dt
      } else {
        const a = p.pts[p.seg]
        const b = p.pts[p.seg + 1]
        if (!b) {
          s.packets.splice(i, 1)
          continue
        }
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
        p.t += (dt * 460) / len
        if (p.t >= 1) {
          p.seg++
          p.t = 0
          if (p.seg >= p.failAt || (p.kind === 'err' && p.seg >= p.pts.length - 1)) {
            p.dead = true
            p.t = 1
            p.vy = -40
            continue
          }
          if (p.seg >= p.pts.length - 1) {
            s.packets.splice(i, 1)
            continue
          }
        }
      }
      const a = p.pts[p.seg]
      const b = p.pts[p.seg + 1] || a
      const x = a[0] + (b[0] - a[0]) * p.t
      const y = a[1] + (b[1] - a[1]) * p.t
      ctx.fillStyle =
        p.seg >= 3 ? (p.kind === 'hit' ? '#7ee787' : p.kind === 'db' ? '#6ea8ff' : '#ededea') : 'rgba(237,237,234,0.85)'
      ctx.beginPath()
      ctx.arc(x, y, 1.9, 0, Math.PI * 2)
      ctx.fill()
    }
    if (s.packets.length > 500) s.packets.splice(0, s.packets.length - 500)

    // nodes
    ctx.textAlign = 'center'
    ctx.font = '500 10px "Geist Mono Variable", ui-monospace, monospace'
    // clients
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2 + s.t * 0.3
      ctx.fillStyle = 'rgba(237,237,234,0.5)'
      ctx.fillRect(L.client[0] + Math.cos(a) * 14 - 1, L.client[1] + Math.sin(a) * 22 - 1, 2, 2)
    }
    ctx.fillStyle = 'rgba(237,237,234,0.6)'
    ctx.fillText('CLIENTS', L.client[0], L.client[1] - 34)
    ctx.fillStyle = s.t < s.spikeUntil ? '#f0bd64' : 'rgba(237,237,234,0.9)'
    ctx.fillText(`${num(lambda)} rps`, L.client[0], L.client[1] + 40)

    // LB
    box(ctx, L.lb[0], L.lb[1], 52, 30, 'rgba(237,237,234,0.5)')
    ctx.fillStyle = 'rgba(237,237,234,0.9)'
    ctx.fillText('LB', L.lb[0], L.lb[1] + 3.5)
    ctx.fillStyle = 'rgba(237,237,234,0.45)'
    ctx.fillText(cf.strategy === 'rr' ? 'round-robin' : 'least-conn', L.lb[0], L.lb[1] + 30)

    // servers
    s.servers.forEach((sv, i) => {
      const [x, y] = L.servers[i]
      const util = Math.min(1, sv.rho)
      const col = !sv.alive
        ? '#ff4d4d'
        : sv.booting > 0
          ? 'rgba(237,237,234,0.35)'
          : util > 0.85
            ? '#ff4d4d'
            : util > 0.6
              ? '#f5c542'
              : '#7ee787'
      ctx.setLineDash(sv.booting > 0 ? [3, 3] : [])
      box(ctx, x, y, 72, 24, col, !sv.alive ? 'rgba(255,77,77,0.08)' : undefined)
      ctx.setLineDash([])
      if (sv.alive && sv.booting <= 0) {
        ctx.fillStyle = col
        ctx.globalAlpha = 0.22
        ctx.fillRect(x - 35, y - 11, 70 * util, 22)
        ctx.globalAlpha = 1
      }
      ctx.fillStyle = sv.alive ? 'rgba(237,237,234,0.92)' : '#ff7070'
      ctx.textAlign = 'left'
      ctx.fillText(`app-${sv.id}`, x - 30, y + 3.5)
      ctx.textAlign = 'right'
      ctx.fillStyle = 'rgba(237,237,234,0.55)'
      ctx.fillText(!sv.alive ? (sv.healthy ? 'DOWN?' : 'DEAD') : sv.booting > 0 ? 'boot' : pct(util, 0), x + 31, y + 3.5)
      ctx.textAlign = 'center'
      if (sv.q > 1 && sv.alive) {
        ctx.fillStyle = 'rgba(245,197,66,0.8)'
        ctx.fillRect(x - 36, y + 14, 72 * Math.min(1, sv.q / QMAX), 2)
      }
    })

    // cache
    ctx.globalAlpha = cf.cache ? 1 : 0.3
    box(ctx, L.cache[0], L.cache[1], 60, 26, cf.cache ? '#7ee787' : 'rgba(237,237,234,0.3)')
    ctx.fillStyle = 'rgba(237,237,234,0.9)'
    ctx.fillText('cache', L.cache[0], L.cache[1] + 3.5)
    ctx.fillStyle = 'rgba(237,237,234,0.45)'
    ctx.fillText(cf.cache ? `hit ${pct(cf.hit, 0)}` : 'off', L.cache[0], L.cache[1] + 28)
    ctx.globalAlpha = 1

    // db cylinder
    const dbu = Math.min(1, s.dbRho)
    const dcol = dbu > 0.9 ? '#ff4d4d' : dbu > 0.65 ? '#f5c542' : '#6ea8ff'
    const [dx, dy] = L.db
    ctx.strokeStyle = dcol
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.ellipse(dx, dy - 16, 28, 7, 0, 0, Math.PI * 2)
    ctx.moveTo(dx - 28, dy - 16)
    ctx.lineTo(dx - 28, dy + 16)
    ctx.ellipse(dx, dy + 16, 28, 7, 0, Math.PI, 0, true)
    ctx.lineTo(dx + 28, dy - 16)
    ctx.stroke()
    ctx.fillStyle = dcol
    ctx.globalAlpha = 0.18
    ctx.fillRect(dx - 28, dy + 16 - 32 * dbu, 56, 32 * dbu)
    ctx.globalAlpha = 1
    ctx.fillStyle = 'rgba(237,237,234,0.92)'
    ctx.fillText('postgres', dx, dy + 3)
    ctx.fillStyle = 'rgba(237,237,234,0.5)'
    ctx.fillText(`${pct(Math.min(s.dbRho, 9.99), 0)} load`, dx, dy + 40)

    // sparkline
    const sc = drawSparkline.current
    const sctx = sc?.getContext('2d')
    const ss = sparkSize.current
    if (sc && sctx && ss.w) {
      sctx.clearRect(0, 0, ss.w, ss.h)
      const H = s.hist
      const maxP = Math.max(200, ...H.map((x) => x.p99))
      sctx.lineWidth = 1.4
      sctx.strokeStyle = '#e2a948'
      sctx.beginPath()
      H.forEach((pt, i) => {
        const x = (i / 119) * ss.w
        const y = ss.h - 4 - (pt.p99 / maxP) * (ss.h - 10)
        if (i) sctx.lineTo(x, y)
        else sctx.moveTo(x, y)
      })
      sctx.stroke()
      sctx.fillStyle = 'rgba(255,77,77,0.35)'
      H.forEach((pt, i) => {
        if (pt.err > 0.005) {
          const x = (i / 119) * ss.w
          sctx.fillRect(x, ss.h - 4 - pt.err * (ss.h - 10), 2, pt.err * (ss.h - 10))
        }
      })
    }
  }, visible)

  // React-side readout at ~6 Hz
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = sim.current
      const c = cfg.current
      const alive = s.servers.filter((sv) => sv.alive && sv.booting <= 0).length
      setView({
        thr: s.thr,
        p50: s.p50,
        p99: s.p99,
        err: s.err,
        cost: s.servers.length * COST.app + COST.db + (c.cache ? COST.cache : 0),
        alive,
        total: s.servers.length,
        dbRho: s.dbRho,
        spike: s.t < s.spikeUntil,
      })
    }, 160)
    return () => clearInterval(id)
  }, [cfg])

  const kill = (idx?: number) => {
    const s = sim.current
    const alive = s.servers.filter((sv) => sv.alive && sv.booting <= 0)
    const target = idx !== undefined ? s.servers[idx] : alive[(Math.random() * alive.length) | 0]
    if (!target) return
    if (!target.alive) {
      reviveServer(target)
      addLog(`app-${target.id} rebooting…`)
      return
    }
    killServer(target)
    unlock('chaos')
    addLog(`chaos · app-${target.id} killed (LB hasn’t noticed yet)`, 'bad')
  }

  const onCanvasClick = (e: MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    const L = layout(r.width, r.height)
    const idx = L.servers.findIndex(([sx, sy]) => Math.abs(x - sx) < 40 && Math.abs(y - sy) < 16)
    if (idx >= 0) kill(idx)
  }

  const scale = (d: 1 | -1) => {
    const s = sim.current
    if (d > 0 && s.servers.length < 8) {
      const sv = newServer(s.nextId++, BOOT)
      s.servers.push(sv)
      addLog(`provisioning app-${sv.id}…`)
    } else if (d < 0 && s.servers.length > 1) {
      const sv = s.servers.pop()!
      addLog(`app-${sv.id} decommissioned`)
    }
  }

  const reset = () => {
    const s = sim.current
    s.servers = [newServer(1), newServer(2)]
    s.nextId = 3
    s.dbQ = 0
    s.hist = []
    s.packets = []
    s.spikeUntil = -1
    setRps(400)
    setCache(false)
    setAuto(false)
    setStrategy('rr')
    addLog('cluster reset · 2 app nodes')
  }

  const health =
    view.err > 0.05 ? { t: 'OUTAGE', tone: 'bad' } : view.err > 0.005 || view.p99 > 800 ? { t: 'DEGRADED', tone: 'warn' } : { t: 'HEALTHY', tone: 'good' }
  const bottleneck =
    view.dbRho > 0.95 ? 'database' : view.alive === 0 ? 'no app nodes' : view.err > 0.005 || view.p99 > 400 ? 'app tier' : 'none'

  return (
    <div className="loadlab">
      <div className="demo__toolbar">
        <span className={`status status--${health.tone}`}>
          <span className={`led led--${health.tone} led--pulse`} /> {health.t}
        </span>
        <span className="demo__hint">
          bottleneck: <b>{bottleneck}</b> · click a server to kill it
        </span>
      </div>

      <canvas
        ref={canvasRef}
        className="loadlab__canvas"
        onClick={onCanvasClick}
        data-cursor="kill"
        aria-label="Simulated cluster: clients, load balancer, app servers, cache and database. Click a server to kill it."
      />

      <div className="metrics metrics--6">
        <Metric label="Throughput" value={`${num(view.thr)}`} sub="req/s served" />
        <Metric label="p50 latency" value={`${num(view.p50)} ms`} />
        <Metric label="p99 latency" value={view.p99 >= 999 ? 'timeouts' : `${num(view.p99)} ms`} tone={view.p99 > 800 ? 'bad' : view.p99 > 300 ? 'warn' : undefined} />
        <Metric label="Error rate" value={pct(view.err, view.err < 0.1 ? 2 : 0)} tone={view.err > 0.01 ? 'bad' : view.err > 0.001 ? 'warn' : 'good'} />
        <Metric label="Nodes" value={`${view.alive}/${view.total}`} sub="healthy / total" />
        <Metric label="Infra cost" value={`$${num(view.cost)}`} sub="per month" />
      </div>

      <div className="loadlab__grid">
        <div className="loadlab__controls">
          <Slider label="Incoming traffic" value={rps} min={20} max={6000} step={10} onChange={setRps} format={(v) => `${num(v)} rps`} log />
          <div className="ctrl-row">
            <span className="ctrl-row__k">App servers</span>
            <div className="stepper">
              <button onClick={() => scale(-1)} aria-label="Remove server">−</button>
              <span>{view.total}</span>
              <button onClick={() => scale(1)} aria-label="Add server">+</button>
            </div>
          </div>
          <div className="ctrl-row">
            <span className="ctrl-row__k">Load balancing</span>
            <Seg
              value={strategy}
              onChange={setStrategy}
              options={[
                { value: 'rr', label: 'Round-robin' },
                { value: 'lc', label: 'Least-conn' },
              ]}
            />
          </div>
          <div className="ctrl-row">
            <Toggle on={cache} onChange={(v) => { setCache(v); addLog(v ? 'redis cache attached' : 'cache detached', v ? 'good' : undefined) }} label="Redis cache" />
            <Toggle on={auto} onChange={(v) => { setAuto(v); addLog(v ? 'autoscaler armed' : 'autoscaler disarmed', v ? 'accent' : undefined) }} label="Autoscaling" />
          </div>
          {cache && <Slider label="Cache hit ratio" value={hit} min={0} max={0.95} step={0.05} onChange={setHit} format={(v) => pct(v, 0)} />}
          <div className="btnrow">
            <button className="btn btn--danger btn--sm" onClick={() => kill()}>
              ☠ Kill a node
            </button>
            <button
              className={`btn btn--sm ${view.spike ? 'btn--on' : ''}`}
              onClick={() => {
                sim.current.spikeUntil = sim.current.t + 8
                addLog('traffic spike ×3 · launch day simulated', 'accent')
              }}
            >
              ⚡ Spike ×3
            </button>
            <button className="btn btn--sm btn--ghost" onClick={reset}>
              Reset
            </button>
          </div>
        </div>
        <div className="loadlab__side">
          <div className="panel">
            <div className="panel__k">
              p99 latency <i className="sw-a" /> · errors <i className="sw-b" /> — last 30s
            </div>
            <canvas ref={drawSparkline} className="spark" />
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
      </div>
      <div className="demo__foot">
        <span>try: 2,000 rps on 2 nodes → add nodes → notice the DB → attach the cache → kill a node</span>
        <span>M/M/1 queueing · {MU} rps/node · db {DB_MU} rps</span>
      </div>
    </div>
  )
}

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stroke: string, fill?: string) {
  ctx.beginPath()
  ctx.roundRect(x - w / 2, y - h / 2, w, h, 5)
  ctx.fillStyle = fill ?? '#0d0d0f'
  ctx.fill()
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1.2
  ctx.stroke()
}
