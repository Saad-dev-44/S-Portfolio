'use client'
/**
 * Posters for the four builds. Not videos and not mock-ups: each one runs the real
 * engine at a small size and draws what it does, and only while it is on screen.
 */
import { Fragment, useEffect, useRef, useState, type RefObject } from 'react'
import { Book, Market } from '@/builds/helm/engine'
import { Relay, type RelayCfg } from '@/builds/relay/engine'
import { Index, corpus, stem } from '@/builds/oracle/engine'
import { propose, type Discovery } from '@/builds/closer/engine'

const IVORY = 'rgba(244,241,234,'
const ASK = '#ff8a65'
const BID = '#59d3a0'
const BRASS = '#c9a46a'
const HUES = ['#59d3a0', '#8fb4ff', '#c9a46a', '#ff8a65', '#d39bff']

/** True while the element is on screen. Engines pause when it is not. */
function useVisible(ref: RefObject<HTMLElement | null>) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { rootMargin: '80px' })
    io.observe(el)
    return () => io.disconnect()
  }, [ref])
  return on
}

const fonts = new WeakMap<HTMLCanvasElement, string>()
function fit(c: HTMLCanvasElement) {
  const dpr = Math.min(2, devicePixelRatio || 1)
  const w = c.clientWidth
  const h = c.clientHeight
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr)
    c.height = Math.round(h * dpr)
  }
  const g = c.getContext('2d')!
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, w, h)
  let mono = fonts.get(c)
  if (!mono) fonts.set(c, (mono = getComputedStyle(c).fontFamily))
  return { g, w, h, mono }
}

/* ── Helm: the book and the tape, live ───────────────────────────────── */
export function HelmPoster() {
  const box = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const vis = useVisible(box)
  const eng = useRef<{ book: Book; market: Market; last: number[]; fair: number[] } | null>(null)
  const [stat, setStat] = useState({ last: 10000, tps: 0, spread: 0 })

  useEffect(() => {
    if (!vis) return
    if (!eng.current) {
      const book = new Book(10000)
      const market = new Market(book, 11)
      const e = { book, market, last: [] as number[], fair: [] as number[] }
      for (let i = 0; i < 160; i++) {
        market.step({ vol: 2.4, spread: 3, aggression: 0.4 })
        e.last.push(book.last)
        e.fair.push(market.fair)
      }
      eng.current = e
    }
    const e = eng.current
    let t0 = e.book.trades
    let tick = 0
    const draw = () => {
      const c = cv.current
      if (!c) return
      const { g, w, h, mono } = fit(c)
      const split = w * 0.58
      // price: last trade, and the fair value only the makers can see
      const all = [...e.last, ...e.fair]
      const lo = Math.min(...all) - 4
      const hi = Math.max(...all) + 4
      const y = (v: number) => h * 0.1 + (1 - (v - lo) / (hi - lo)) * h * 0.8
      const x = (i: number, n: number) => 8 + (i / (n - 1)) * (split - 36)
      g.lineWidth = 1
      g.strokeStyle = IVORY + '0.08)'
      for (let k = 0; k < 5; k++) {
        const yy = h * 0.1 + (k / 4) * h * 0.8
        g.beginPath()
        g.moveTo(8, yy)
        g.lineTo(split - 28, yy)
        g.stroke()
      }
      g.setLineDash([3, 4])
      g.strokeStyle = IVORY + '0.35)'
      g.beginPath()
      e.fair.forEach((v, i) => (i ? g.lineTo(x(i, e.fair.length), y(v)) : g.moveTo(x(i, e.fair.length), y(v))))
      g.stroke()
      g.setLineDash([])
      g.strokeStyle = BRASS
      g.lineWidth = 2
      g.beginPath()
      e.last.forEach((v, i) => (i ? g.lineTo(x(i, e.last.length), y(v)) : g.moveTo(x(i, e.last.length), y(v))))
      g.stroke()
      const lx = x(e.last.length - 1, e.last.length)
      const ly = y(e.last[e.last.length - 1])
      g.fillStyle = BRASS
      g.beginPath()
      g.arc(lx, ly, 4, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = 'rgba(201,164,106,.18)'
      g.beginPath()
      g.arc(lx, ly, 10 + (tick % 10), 0, Math.PI * 2)
      g.fill()
      // the ladder: twelve levels a side, best prices meeting in the middle
      const asks = e.book.asks.depth(12)
      const bids = e.book.bids.depth(12)
      const max = Math.max(1, ...asks.map((a) => a.qty), ...bids.map((b) => b.qty))
      const rows = 25
      const rh = h / rows
      const lx0 = split + 64
      const lw = w - lx0 - 10
      g.font = `10.5px ${mono}`
      g.textBaseline = 'middle'
      asks.forEach((a, i) => {
        const yy = (11 - i) * rh
        g.fillStyle = 'rgba(255,138,101,.22)'
        g.fillRect(lx0 + lw - (a.qty / max) * lw, yy + 2, (a.qty / max) * lw, rh - 4)
        g.fillStyle = ASK
        g.fillText((a.px / 100).toFixed(2), split + 8, yy + rh / 2)
      })
      g.fillStyle = IVORY + '0.9)'
      g.font = `600 12px ${mono}`
      g.fillText((e.book.last / 100).toFixed(2), split + 8, 12 * rh + rh / 2)
      g.font = `10.5px ${mono}`
      bids.forEach((b, i) => {
        const yy = (13 + i) * rh
        g.fillStyle = 'rgba(89,211,160,.2)'
        g.fillRect(lx0 + lw - (b.qty / max) * lw, yy + 2, (b.qty / max) * lw, rh - 4)
        g.fillStyle = BID
        g.fillText((b.px / 100).toFixed(2), split + 8, yy + rh / 2)
      })
    }
    draw()
    const id = window.setInterval(() => {
      e.market.step({ vol: 2.4, spread: 3, aggression: 0.4 })
      e.last.push(e.book.last)
      e.fair.push(e.market.fair)
      if (e.last.length > 160) {
        e.last.shift()
        e.fair.shift()
      }
      tick++
      draw()
      if (tick % 6 === 0) {
        const a = e.book.asks.best()
        const b = e.book.bids.best()
        setStat({ last: e.book.last, tps: Math.round(((e.book.trades - t0) / 0.6) * 1), spread: a && b ? a - b : 0 })
        t0 = e.book.trades
      }
    }, 100)
    return () => clearInterval(id)
  }, [vis])

  return (
    <div className="hp hp--helm" ref={box}>
      <canvas ref={cv} className="hp__cv" aria-hidden="true" />
      <dl className="hp__stats">
        <div>
          <dt>Last</dt>
          <dd>${(stat.last / 100).toFixed(2)}</dd>
        </div>
        <div>
          <dt>Trades / s</dt>
          <dd>{stat.tps}</dd>
        </div>
        <div>
          <dt>Spread</dt>
          <dd>{stat.spread} ticks</dd>
        </div>
      </dl>
      <p className="hp__cap">
        <i /> Matching live: price-time priority, partial fills, a hidden fair value the makers chase.
      </p>
    </div>
  )
}

/* ── Relay: a consumer dies every twelve seconds, and nothing is lost ─── */
const RELAY: RelayCfg = {
  partitions: 8,
  capacity: 12000,
  produce: 15000,
  consume: 6000,
  consumers: 4,
  skew: 0,
  policy: 'block',
  burst: false,
}
export function RelayPoster() {
  const box = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const vis = useVisible(box)
  const eng = useRef<{ r: Relay; lag: number[]; t: number } | null>(null)
  const [stat, setStat] = useState({ phase: 'Four consumers, keeping up', consumers: 4, lost: 0, delivered: 0 })

  useEffect(() => {
    if (!vis) return
    if (!eng.current) eng.current = { r: new Relay(RELAY, 9), lag: [], t: 0 }
    const e = eng.current
    let tick = 0
    let raf = 0
    let flow = 0
    let last = performance.now()
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const c = cv.current
      if (!c) return
      const { g, w, h, mono } = fit(c)
      const s = e.r.snap()
      const P = s.lag.length
      // events stream down while a partition has an owner; they freeze while it does not
      flow += dt * (s.rebalancing ? 0.08 : 0.9)
      const top = h * 0.04
      const bh = h * 0.46
      const gap = 10
      const bw = (w - gap * (P - 1)) / P
      g.font = `10.5px ${mono}`
      g.textBaseline = 'top'
      for (let p = 0; p < P; p++) {
        const x = p * (bw + gap)
        // a square-root scale, so a few hundred waiting events already show
        const f = Math.min(1, Math.sqrt(s.lag[p] / 4000))
        const owned = s.owner[p] >= 0
        const hue = owned ? HUES[s.owner[p] % HUES.length] : '#ff5a48'
        g.strokeStyle = IVORY + '0.14)'
        g.strokeRect(x + 0.5, top + 0.5, bw - 1, bh - 1)
        for (let k = 0; k < 7; k++) {
          const ph = (flow * (1 + (p % 3) * 0.15) + k / 7 + p * 0.13) % 1
          const y = top + 6 + ph * (bh - 12)
          g.globalAlpha = (owned && !s.rebalancing ? 0.9 : 0.35) * Math.sin(ph * Math.PI)
          g.fillStyle = hue
          g.fillRect(x + bw / 2 - 2 + ((k * 7) % 5) - 2, y, 4, 4)
        }
        g.globalAlpha = s.rebalancing ? 0.4 + 0.25 * Math.sin(now / 120) : 0.8
        g.fillStyle = hue
        g.fillRect(x + 1, top + bh - f * bh, bw - 2, Math.max(2, f * bh))
        g.globalAlpha = 1
        g.fillStyle = IVORY + '0.55)'
        g.fillText(`p${p}`, x, top + bh + 6)
        g.fillStyle = hue
        g.fillText(owned ? `c${s.owner[p]}` : 'orphan', x, top + bh + 20)
      }
      // lag, the last twelve seconds
      const ly0 = top + bh + 62
      const lh = h - ly0 - 6
      const max = Math.max(2000, ...e.lag) * 1.15
      g.strokeStyle = IVORY + '0.1)'
      g.beginPath()
      g.moveTo(0, ly0 + lh)
      g.lineTo(w, ly0 + lh)
      g.stroke()
      if (e.lag.length > 1) {
        g.beginPath()
        e.lag.forEach((v, i) => {
          const x = (i / 119) * w
          const y = ly0 + lh - (v / max) * lh
          if (i) g.lineTo(x, y)
          else g.moveTo(x, y)
        })
        const xe = ((e.lag.length - 1) / 119) * w
        g.strokeStyle = BRASS
        g.lineWidth = 2
        g.stroke()
        g.lineTo(xe, ly0 + lh)
        g.lineTo(0, ly0 + lh)
        g.globalAlpha = 0.12
        g.fillStyle = BRASS
        g.fill()
        g.globalAlpha = 1
        g.lineWidth = 1
      }
      g.fillStyle = IVORY + '0.45)'
      g.fillText(`waiting events, last 12 s · now ${Math.round(s.totalLag).toLocaleString('en-US')}`, 0, ly0 - 16)
    }
    raf = requestAnimationFrame(draw)
    const id = window.setInterval(() => {
      const r = e.r
      for (let k = 0; k < 5; k++) r.step(0.02)
      e.t += 0.1
      tick++
      const s = r.snap()
      e.lag.push(s.totalLag)
      if (e.lag.length > 120) e.lag.shift()
      // the chaos script: kill a consumer at peak, bring it back, repeat
      const cyc = e.t % 12
      if (cyc > 3 && cyc <= 3.1 && s.consumers === 4) r.kill()
      if (cyc > 8 && cyc <= 8.1 && s.consumers === 3) r.add()
      if (tick % 3 === 0)
        setStat({
          phase: s.rebalancing
            ? s.consumers < 4
              ? 'A consumer died. Rebalancing.'
              : 'Consumer back. Rebalancing.'
            : s.totalLag > 1500
              ? `Draining ${Math.round(s.totalLag / 100) / 10}k waiting events`
              : `${s.consumers} consumers, keeping up`,
          consumers: s.consumers,
          lost: s.dropped,
          delivered: s.delivered,
        })
    }, 100)
    return () => {
      clearInterval(id)
      cancelAnimationFrame(raf)
    }
  }, [vis])

  return (
    <div className="hp hp--relay" ref={box}>
      <canvas ref={cv} className="hp__cv" aria-hidden="true" />
      <dl className="hp__stats">
        <div>
          <dt>State</dt>
          <dd>{stat.phase}</dd>
        </div>
        <div>
          <dt>Delivered</dt>
          <dd>{(stat.delivered / 1000).toFixed(0)}k</dd>
        </div>
        <div>
          <dt>Lost</dt>
          <dd className="is-good">{stat.lost}</dd>
        </div>
      </dl>
      <p className="hp__cap">
        <i /> Chaos on a loop: every twelve seconds a consumer is killed at peak load.
      </p>
    </div>
  )
}

/* ── Oracle: questions asked, answered, cited ─────────────────────────── */
const ASKS = [
  'How much does a project cost?',
  'Have you built a trading engine?',
  'Do you do AI security testing?',
  'What if we are not satisfied?',
  'Can I hire you monthly?',
  'How do I contact you?',
]
let IX: Index | null = null
export function OraclePoster() {
  const box = useRef<HTMLDivElement>(null)
  const vis = useVisible(box)
  const [st, setSt] = useState({ i: 0, n: 0 })
  useEffect(() => {
    if (!vis) return
    IX ??= new Index(corpus())
    const id = window.setInterval(
      () =>
        setSt((s) => {
          const q = ASKS[s.i]
          if (s.n < q.length + 70) return { i: s.i, n: s.n + 1 }
          return { i: (s.i + 1) % ASKS.length, n: 0 }
        }),
      38,
    )
    return () => clearInterval(id)
  }, [vis])
  const q = ASKS[st.i]
  const typed = q.slice(0, st.n)
  const done = st.n >= q.length + 6
  const res = done && IX ? IX.answer(q) : null
  const top = res?.hits[0]
  return (
    <div className="hp hp--oracle" ref={box}>
      <p className="hp__q">
        <span>›</span> {typed}
        {!done && <i className="hp__caret" />}
      </p>
      <div className={`hp__a ${res ? 'is-on' : ''}`}>
        {res && top ? (
          <>
            <p className="hp__ans">
              {res.sentence
                .split(/(\s+)/)
                .map((w, k) =>
                  res.matched.has(stem(w.toLowerCase().replace(/[^a-z0-9$€]/g, ''))) ? (
                    <mark key={k}>{w}</mark>
                  ) : (
                    <Fragment key={k}>{w}</Fragment>
                  ),
                )}
            </p>
            <p className="hp__src">
              Source: <b>{top.doc.title}</b> · {top.doc.section} · score {top.score.toFixed(2)} · answered in{' '}
              {Math.max(1, Math.round(res.ms * 1000))} µs
            </p>
            <ul className="hp__terms">
              {top.terms.slice(0, 4).map((t) => (
                <li key={t.t}>
                  <span>{t.t}</span>
                  <i style={{ width: `${Math.min(100, (t.w / top.score) * 100)}%` }} />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="hp__wait">searching 29 passages…</p>
        )}
      </div>
      <p className="hp__cap">
        <i /> BM25 over every fact on this site. It cites its source and shows why it ranked first.
      </p>
    </div>
  )
}

/* ── Closer: five answers in, three priced options out ───────────────── */
const CASES: { label: string; d: Discovery }[] = [
  {
    label: 'SaaS · growth · $40k a month · funnel, analytics, platform',
    d: {
      company: '',
      biz: 'saas',
      stage: 'growth',
      revenue: 40000,
      target: 20000,
      scope: ['funnel', 'tracking', 'product'],
      confidence: 'base',
      fast: false,
    },
  },
  {
    label: 'E-commerce · early · $12k a month · funnel and tracking',
    d: {
      company: '',
      biz: 'ecom',
      stage: 'early',
      revenue: 12000,
      target: 20000,
      scope: ['funnel', 'tracking'],
      confidence: 'base',
      fast: false,
    },
  },
  {
    label: 'Fintech · mature · $180k a month · architecture, AI, data',
    d: {
      company: '',
      biz: 'fintech',
      stage: 'established',
      revenue: 180000,
      target: 20000,
      scope: ['architecture', 'ai', 'data'],
      confidence: 'conservative',
      fast: false,
    },
  },
]
const money = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`

export function CloserPoster() {
  const box = useRef<HTMLDivElement>(null)
  const vis = useVisible(box)
  const [i, setI] = useState(0)
  useEffect(() => {
    if (!vis) return
    const id = window.setInterval(() => setI((x) => (x + 1) % CASES.length), 4200)
    return () => clearInterval(id)
  }, [vis])
  const c = CASES[i]
  const p = propose(c.d)
  const maxRoi = Math.max(...p.options.map((o) => o.roi))
  return (
    <div className="hp hp--closer" ref={box}>
      <p className="hp__q">
        <span>›</span> {c.label}
      </p>
      <ul className="hp__opts" key={i}>
        {p.options.map((o, k) => (
          <li key={o.key} className={k === 1 ? 'is-rec' : ''} style={{ ['--k' as string]: k }}>
            <span className="hp__on">{o.name}</span>
            <b>{money(o.price)}</b>
            <span>
              {o.weeks} weeks · pays back in {o.payback.toFixed(1)} mo
            </span>
            <ul className="hp__scope">
              {o.scope.slice(0, 4).map((s) => (
                <li key={s.name}>{s.name}</li>
              ))}
              {o.scope.length > 4 && <li>+{o.scope.length - 4} more</li>}
            </ul>
            <span className="hp__roi">
              <i style={{ width: `${(o.roi / maxRoi) * 100}%` }} />
              {o.roi.toFixed(1)}× return
            </span>
          </li>
        ))}
      </ul>
      <p className="hp__cap">
        <i /> Priced from effort or a share of the gain, never below the floor. It warns you when an option does not
        pay.
      </p>
    </div>
  )
}
