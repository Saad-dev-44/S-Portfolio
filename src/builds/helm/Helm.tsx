'use client'
import { useEffect, useRef, useState } from 'react'
import { ChartFrame, LineChart } from '@/tools/kit/Chart'
import { Group, Kpi, Kpis, Segmented, Slider, Switch, ToolFrame, Verdict, csv } from '@/tools/kit/Ui'
import { BUILDS } from '../meta'
import { bench, Book, Market, YOU, type BenchResult, type Limits, type MarketCfg, type Side } from './engine'
import '../builds.css'

const meta = BUILDS.helm
const START = 10000 // ticks: $100.00
const $ = (t: number) => `$${(t / 100).toFixed(2)}`
const KEEP = 160

interface Snap {
  asks: { px: number; qty: number }[]
  bids: { px: number; qty: number }[]
  last: number
  spread: number
  pos: number
  pnl: number
  series: { last: number[]; fair: number[] }
  tape: { px: number; qty: number; side: Side; mine: boolean; n: number }[]
  open: { id: number; side: Side; px: number; qty: number }[]
  tps: number
  trades: number
}

const BASE_CFG: MarketCfg = { vol: 2.2, spread: 3, aggression: 0.35 }
const BASE_LIM: Limits = { maxPos: 200, maxQty: 80, band: 0.03, kill: false }

function snapOf(book: Book, hist: Snap['series'], tps: number): Snap {
  const asks = book.asks.depth(10)
  const bids = book.bids.depth(10)
  const open: Snap['open'] = []
  for (const o of book.live.values()) if (o.owner === YOU) open.push({ id: o.id, side: o.side, px: o.px, qty: o.qty })
  return {
    asks,
    bids,
    last: book.last,
    spread: asks[0] && bids[0] ? asks[0].px - bids[0].px : 0,
    pos: book.pos.get(YOU) ?? 0,
    pnl: book.pnl(YOU),
    series: { last: [...hist.last], fair: [...hist.fair] },
    tape: book.tape
      .slice(-14)
      .reverse()
      .map((t) => ({
        px: t.px,
        qty: t.qty,
        side: t.taker,
        mine: t.takerOwner === YOU || t.makerOwner === YOU,
        n: t.ts * 1000 + t.maker,
      })),
    open,
    tps,
    trades: book.trades,
  }
}

export default function Helm() {
  const engine = useRef<{ book: Book; market: Market; hist: Snap['series'] } | null>(null)
  const [cfg, setCfg] = useState(BASE_CFG)
  const [lim, setLim] = useState(BASE_LIM)
  const [speed, setSpeed] = useState(8)
  const [paused, setPaused] = useState(false)
  const [snap, setSnap] = useState<Snap | null>(null)
  const [ticket, setTicket] = useState<{ side: Side; type: 'limit' | 'market'; px: number; qty: number }>({
    side: 'buy',
    type: 'limit',
    px: START,
    qty: 20,
  })
  const [result, setResult] = useState<{ tone: 'good' | 'bad' | 'neutral'; title: string; body: string } | null>(null)
  const [rejects, setRejects] = useState(0)
  const [b, setB] = useState<BenchResult | null>(null)
  const [busy, setBusy] = useState(false)
  const cfgRef = useRef(cfg)
  useEffect(() => {
    cfgRef.current = cfg
  }, [cfg])

  const boot = () => {
    const book = new Book(START)
    const market = new Market(book, 7)
    const e = { book, market, hist: { last: [] as number[], fair: [] as number[] } }
    for (let i = 0; i < 30; i++) market.step(cfgRef.current)
    engine.current = e
    return e
  }

  useEffect(() => {
    if (paused) return
    const e = engine.current ?? boot()
    let t0 = performance.now()
    let tr0 = e.book.trades
    let tps = 0
    const id = window.setInterval(() => {
      e.market.step(cfgRef.current)
      e.hist.last.push(e.book.last)
      e.hist.fair.push(Math.round(e.market.fair))
      if (e.hist.last.length > KEEP) {
        e.hist.last.shift()
        e.hist.fair.shift()
      }
      const now = performance.now()
      if (now - t0 > 1000) {
        tps = ((e.book.trades - tr0) * 1000) / (now - t0)
        t0 = now
        tr0 = e.book.trades
      }
      setSnap(snapOf(e.book, e.hist, tps))
    }, 1000 / speed)
    return () => clearInterval(id)
  }, [paused, speed])

  const send = () => {
    const e = engine.current
    if (!e) return
    const px = ticket.type === 'market' ? (ticket.side === 'buy' ? Infinity : -Infinity) : ticket.px
    const why = e.book.check(ticket.side, px, ticket.qty, YOU, lim)
    if (why) {
      setRejects((r) => r + 1)
      setResult({ tone: 'bad', title: 'Rejected by the risk gate', body: why })
      return
    }
    const res = e.book.submit(ticket.side, px, ticket.qty, YOU)
    const filled = res.trades.reduce((s, t) => s + t.qty, 0)
    const avg = filled ? res.trades.reduce((s, t) => s + t.qty * t.px, 0) / filled : 0
    setResult({
      tone: filled ? 'good' : 'neutral',
      title: filled ? `Filled ${filled} at ${$(Math.round(avg))} average` : 'Resting on the book',
      body:
        `${res.trades.length} fill${res.trades.length === 1 ? '' : 's'} across ${new Set(res.trades.map((t) => t.px)).size} price level${new Set(res.trades.map((t) => t.px)).size === 1 ? '' : 's'}` +
        (res.rested ? `; ${res.rested} resting at ${$(ticket.px)} in time priority.` : '.'),
    })
    setSnap(snapOf(e.book, e.hist, snap?.tps ?? 0))
  }

  const cancel = (id: number) => {
    const e = engine.current
    if (!e) return
    e.book.cancel(id)
    setSnap(snapOf(e.book, e.hist, snap?.tps ?? 0))
  }

  const kill = (on: boolean) => {
    setLim((l) => ({ ...l, kill: on }))
    const e = engine.current
    if (on && e) {
      e.book.cancelAll(YOU)
      setResult({
        tone: 'bad',
        title: 'Kill switch on',
        body: 'Every resting order of yours was pulled and new orders are refused.',
      })
      setSnap(snapOf(e.book, e.hist, snap?.tps ?? 0))
    }
  }

  const runBench = () => {
    setBusy(true)
    window.setTimeout(() => {
      bench(20000) // warm the JIT so the measured run is the steady state
      setB(bench(80000))
      setBusy(false)
    }, 30)
  }

  const s = snap
  const maxQ = s ? Math.max(1, ...s.asks.map((l) => l.qty), ...s.bids.map((l) => l.qty)) : 1
  const x = s ? s.series.last.map((_, i) => i) : []

  return (
    <ToolFrame
      meta={meta}
      hash="build-helm"
      onReset={() => {
        engine.current = null
        setCfg(BASE_CFG)
        setLim(BASE_LIM)
        setRejects(0)
        setResult(null)
        setPaused(false)
        setSnap(null)
      }}
      exportData={() => ({
        name: 'helm-tape.csv',
        text: csv([
          ['#', 'Price', 'Qty', 'Aggressor', 'Yours'],
          ...(s?.tape ?? []).map((t) => [t.n, (t.px / 100).toFixed(2), t.qty, t.side, t.mine ? 'yes' : '']),
        ]),
      })}
      inputs={
        <>
          <Group title="Market">
            <Slider
              label="Volatility"
              value={cfg.vol}
              min={0.5}
              max={8}
              step={0.1}
              fmt={(v) => `${v.toFixed(1)} ticks`}
              onChange={(v) => setCfg({ ...cfg, vol: v })}
            />
            <Slider
              label="Maker half-spread"
              value={cfg.spread}
              min={1}
              max={10}
              fmt={(v) => `${v} ticks`}
              onChange={(v) => setCfg({ ...cfg, spread: v })}
            />
            <Slider
              label="Aggressive flow"
              value={cfg.aggression}
              min={0.05}
              max={0.8}
              step={0.01}
              fmt={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => setCfg({ ...cfg, aggression: v })}
            />
            <Slider label="Speed" value={speed} min={2} max={24} fmt={(v) => `${v} steps/s`} onChange={setSpeed} />
            <Switch label="Pause the market" on={paused} onChange={setPaused} />
          </Group>
          <Group title="Your risk limits">
            <Slider
              label="Position cap"
              value={lim.maxPos}
              min={10}
              max={600}
              step={10}
              fmt={(v) => `±${v}`}
              onChange={(v) => setLim({ ...lim, maxPos: v })}
            />
            <Slider
              label="Per-order cap"
              value={lim.maxQty}
              min={5}
              max={300}
              step={5}
              onChange={(v) => setLim({ ...lim, maxQty: v })}
            />
            <Slider
              label="Price band"
              value={lim.band}
              min={0.005}
              max={0.1}
              step={0.005}
              fmt={(v) => `±${(v * 100).toFixed(1)}%`}
              onChange={(v) => setLim({ ...lim, band: v })}
            />
            <Switch label="Kill switch" note="pull everything, refuse new orders" on={lim.kill} onChange={kill} />
          </Group>
        </>
      }
    >
      <Kpis>
        <Kpi label="Last" value={s ? $(s.last) : '—'} sub={s ? `spread ${s.spread} ticks` : 'warming up'} />
        <Kpi
          label="Your position"
          value={s ? String(s.pos) : '0'}
          sub={`cap ±${lim.maxPos}`}
          tone={s && Math.abs(s.pos) > lim.maxPos * 0.8 ? 'warn' : 'neutral'}
        />
        <Kpi
          label="Your P&L"
          value={s ? `${s.pnl >= 0 ? '+' : '−'}$${Math.abs(s.pnl / 100).toFixed(2)}` : '$0.00'}
          sub="marked to mid"
          tone={s ? (s.pnl > 0 ? 'good' : s.pnl < 0 ? 'bad' : 'neutral') : 'neutral'}
        />
        <Kpi
          label="Trades / s"
          value={s ? s.tps.toFixed(0) : '—'}
          sub={s ? `${s.trades.toLocaleString()} total` : ''}
        />
        <Kpi label="Rejects" value={String(rejects)} sub="by your risk gate" tone={rejects ? 'warn' : 'neutral'} />
      </Kpis>

      <div className="kb-helm">
        <section className="kb-ladder" aria-label="Order book">
          <header>
            <span>Price</span>
            <span>Size</span>
          </header>
          <ol className="is-ask">
            {(s?.asks ?? [])
              .slice()
              .reverse()
              .map((l) => (
                <li key={l.px}>
                  <button
                    onClick={() => setTicket({ ...ticket, type: 'limit', px: l.px, side: 'buy' })}
                    aria-label={`Ask ${$(l.px)}, ${l.qty}. Click to buy at this price.`}
                  >
                    <span>{$(l.px)}</span>
                    <span>{l.qty}</span>
                    <i style={{ width: `${(l.qty / maxQ) * 100}%` }} />
                  </button>
                </li>
              ))}
          </ol>
          <p className="kb-ladder__mid">
            {s ? $(s.last) : '—'} <span>last</span>
          </p>
          <ol className="is-bid">
            {(s?.bids ?? []).map((l) => (
              <li key={l.px}>
                <button
                  onClick={() => setTicket({ ...ticket, type: 'limit', px: l.px, side: 'sell' })}
                  aria-label={`Bid ${$(l.px)}, ${l.qty}. Click to sell at this price.`}
                >
                  <span>{$(l.px)}</span>
                  <span>{l.qty}</span>
                  <i style={{ width: `${(l.qty / maxQ) * 100}%` }} />
                </button>
              </li>
            ))}
          </ol>
        </section>

        <div className="kb-helm__right">
          <ChartFrame
            title="Price"
            sub="Last trade, and the fair value only the market makers can see"
            legend={[
              { name: 'Last trade', slot: 1 },
              { name: 'Hidden fair value', slot: 2, dashed: true },
            ]}
          >
            {s && x.length > 2 ? (
              <LineChart
                x={x}
                height={200}
                xFmt={(v) => `${v - x.length + 1}`}
                yFmt={(v) => $(v)}
                series={[
                  { name: 'Last trade', slot: 1, y: s.series.last },
                  { name: 'Hidden fair value', slot: 2, y: s.series.fair, dashed: true },
                ]}
              />
            ) : (
              <p className="k-note">Opening the market…</p>
            )}
          </ChartFrame>

          <section className="kb-ticket" aria-label="Order ticket">
            <Segmented
              label="Side"
              value={ticket.side}
              options={[
                { id: 'buy', label: 'Buy' },
                { id: 'sell', label: 'Sell' },
              ]}
              onChange={(v) => setTicket({ ...ticket, side: v })}
            />
            <Segmented
              label="Type"
              value={ticket.type}
              options={[
                { id: 'limit', label: 'Limit' },
                { id: 'market', label: 'Market' },
              ]}
              onChange={(v) => setTicket({ ...ticket, type: v })}
            />
            <label className="kb-field">
              <span>Price</span>
              <input
                className="k-input"
                type="number"
                step="0.01"
                disabled={ticket.type === 'market'}
                value={(ticket.px / 100).toFixed(2)}
                onChange={(e) => setTicket({ ...ticket, px: Math.round(parseFloat(e.target.value || '0') * 100) })}
              />
            </label>
            <label className="kb-field">
              <span>Quantity</span>
              <input
                className="k-input"
                type="number"
                min={1}
                value={ticket.qty}
                onChange={(e) => setTicket({ ...ticket, qty: Math.round(+e.target.value) })}
              />
            </label>
            <button className={`kb-send is-${ticket.side}`} onClick={send}>
              {ticket.side === 'buy' ? 'Buy' : 'Sell'} {ticket.qty}{' '}
              {ticket.type === 'market' ? 'at market' : `at ${$(ticket.px)}`}
            </button>
          </section>
          {result && (
            <Verdict tone={result.tone} title={result.title}>
              {result.body}
            </Verdict>
          )}
        </div>
      </div>

      <div className="kgrid2">
        <section className="kb-list" aria-label="Your open orders">
          <h4>Your resting orders</h4>
          {s && s.open.length ? (
            <ul>
              {s.open.slice(0, 8).map((o) => (
                <li key={o.id}>
                  <span className={`kb-side is-${o.side}`}>{o.side}</span>
                  <span>
                    {o.qty} @ {$(o.px)}
                  </span>
                  <button className="k-x" onClick={() => cancel(o.id)} aria-label={`Cancel order ${o.id}`}>
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="k-note">None. Click a level in the book to fill the ticket at that price.</p>
          )}
        </section>
        <section className="kb-list" aria-label="Trade tape">
          <h4>Tape</h4>
          <ul>
            {(s?.tape ?? []).slice(0, 8).map((t) => (
              <li key={t.n} className={t.mine ? 'is-mine' : ''}>
                <span className={`kb-side is-${t.side}`}>{t.side === 'buy' ? '▲' : '▼'}</span>
                <span>{$(t.px)}</span>
                <span>{t.mine ? `${t.qty} · yours` : ''}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="kb-bench">
        <div>
          <h4>Benchmark this engine on your device</h4>
          <p className="k-note">
            80,000 orders: a realistic mix of limits, market orders and cancels, after a warm-up run. Nothing is
            precomputed.
          </p>
        </div>
        <button className="kt__btn" onClick={runBench} disabled={busy}>
          {busy ? 'Running…' : b ? 'Run again' : 'Run benchmark'}
        </button>
        {b && (
          <Kpis>
            <Kpi
              label="Orders / second"
              value={Math.round(b.perSec).toLocaleString()}
              sub={`${b.orders.toLocaleString()} in ${b.ms.toFixed(0)} ms`}
              tone="good"
            />
            <Kpi label="Latency p50" value={`${b.p50.toFixed(2)} µs`} sub="per order" />
            <Kpi label="Latency p99" value={`${b.p99.toFixed(2)} µs`} sub="per order, batch-timed" />
            <Kpi label="Fills" value={b.trades.toLocaleString()} sub="matched during the run" />
          </Kpis>
        )}
      </section>
    </ToolFrame>
  )
}
