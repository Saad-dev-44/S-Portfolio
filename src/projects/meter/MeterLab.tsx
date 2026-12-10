'use client'
import { useEffect, useRef, useState } from 'react'
import { Lab, Slider, Stat, Toggle, type Step } from '../lab/Lab'
import { flash, TwinStage, useTwin } from '../lab/TwinStage'
import type { LabProps } from '../registry'
import { work } from '@/content/work'
import { MeterYours } from './MeterYours'
import { HOURS, Meter, PLANS, ROGUE, SLO_MS, type Line, type Settings } from './engine'

const STEPS: Step[] = [
  {
    title: 'A month in a minute',
    body: 'Twelve companies on three plans share one platform. Every tick is an hour: usage follows the working day, every call is counted, and invoices build up line by line as the month runs.',
  },
  {
    title: 'The network repeats itself',
    body: 'Networks retry. A share of usage events arrives twice. The idempotency store remembers every event key and drops the copy, so each call is billed once. Watch the duplicates counter climb and the invoices stay exact.',
  },
  {
    title: 'Without it, you overbill',
    body: 'Same month, idempotency off. The copies go straight into rating. The invoices are now wrong, in your favour, until a customer’s finance team reconciles their own logs. That is a refund, a dispute, and a renewal at risk.',
  },
  {
    title: 'One tenant goes rogue',
    body: 'A customer ships a bug and sends twenty-five times its normal traffic. With no per-tenant limit, the shared cluster saturates and every customer’s latency breaks the SLO. One bug, twelve angry accounts.',
  },
  {
    title: 'Limit the tenant, not the platform',
    body: 'Token buckets cap each tenant at its plan’s rate. The rogue tenant gets 429s and a clear error; everyone else does not notice. The limiter turns green and the cluster cools down.',
  },
  {
    title: 'Upgrade mid-month, bill it right',
    body: 'Northwind moves to Enterprise halfway through the month. Base fee and allowance are prorated by the hour, so the invoice shows two plans, each for the days it ran, and an overage only where there was one.',
  },
]

const money = (v: number) => `$${v.toLocaleString('en-US', { maximumFractionDigits: v < 100 ? 2 : 0, minimumFractionDigits: v < 100 ? 2 : 0 })}`
const big = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}k` : `${Math.round(v)}`)

interface Snap {
  hour: number
  rps: number
  rho: number
  p99: number
  dupDropped: number
  dupBilled: number
  throttled: number
  breached: number
  over: { usd: number; tenants: number }
  totals: { base: number; usage: number; mrr: number }
  rows: { name: string; plan: string; calls: number; total: number; lines: Line[]; rogue: boolean }[]
}

export default function MeterLab({ theme, onClose, onCommission }: LabProps) {
  const w = work('meter')
  const twin = useTwin('meter')
  const M = useRef(new Meter())
  const [step, setStepRaw] = useState(0)
  const [ready, setReady] = useState(false)
  const [set, setSet] = useState<Settings>({ idempotency: true, limiter: true, retry: 0.03, rogue: false })
  const [speed, setSpeed] = useState(12)
  const [open, setOpen] = useState<number | null>(0)
  const [snap, setSnap] = useState<Snap | null>(null)
  const cfg = useRef({ set, speed })
  useEffect(() => {
    cfg.current = { set, speed }
  }, [set, speed])

  const reset = () => {
    M.current = new Meter(1 + Math.floor(Math.random() * 1e6))
  }

  // each chapter of the story sets the switches as it opens
  const setStep = (i: number) => {
    setReady(false)
    setStepRaw(i)
    // each chapter starts the month it needs: the overbilling chapter runs fast so
    // overages appear, the limiter chapter starts clean so "nobody hurt" is visible
    const chapter: [boolean, Settings, number][] = [
      [true, { idempotency: true, limiter: true, retry: 0.03, rogue: false }, 12],
      [false, { idempotency: true, limiter: true, retry: 0.05, rogue: false }, 12],
      [true, { idempotency: false, limiter: true, retry: 0.05, rogue: false }, 48],
      [true, { idempotency: true, limiter: false, retry: 0.03, rogue: true }, 12],
      [true, { idempotency: true, limiter: true, retry: 0.03, rogue: true }, 12],
      [true, { idempotency: true, limiter: true, retry: 0.03, rogue: false }, 30],
    ]
    const [fresh, next, h] = chapter[i] ?? chapter[0]!
    if (fresh) reset()
    setSet(next)
    setSpeed(h)
    if (i === 3 || i === 4) setOpen(ROGUE)
    if (i === 5) setOpen(0)
  }

  // the clock: N simulated hours per second
  useEffect(() => {
    const T = twin.current
    let acc = 0
    let last = performance.now()
    let raf = 0
    let lastUi = 0
    let closed = 0
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const m = M.current
      const s = cfg.current.set
      // a finished month stays on screen for a few seconds before the next one opens
      if (m.hour >= HOURS) {
        if (!closed) closed = now
        if (now - closed > 20000) {
          closed = 0
          M.current = new Meter(1 + Math.floor(Math.random() * 1e6))
        }
      } else {
        closed = 0
        acc += dt * cfg.current.speed
      }
      while (acc >= 1) {
        acc -= 1
        if (!m.tick(s)) {
          acc = 0
          break
        }
        // the twin follows the hour
        const flow = (v: number) => Math.min(9, Math.log10(1 + v) * 1.6)
        T.flow('apps', 'gw', flow(m.rps * 0.8))
        T.flow('sdk', 'gw', flow(m.rps * 0.2))
        T.flow('gw', 'rl', flow(m.rps))
        T.flow('rl', 'svc', flow(m.admitted))
        T.flow('svc', 'col', flow(m.admitted))
        T.flow('col', 'log', flow(m.admitted))
        T.flow('log', 'dedupe', flow(m.admitted))
        T.flow('dedupe', 'rating', flow(m.admitted))
        T.flow('rating', 'inv', 1.2)
        T.flow('rating', 'wh', 1.2)
        T.setHeat('svc', Math.min(1, m.rho))
        T.setHeat('rl', s.limiter && s.rogue ? 0.8 : 0.1)
        T.tone('svc', m.rho >= 0.97 ? 'down' : m.rho > 0.85 ? 'hot' : 'ok')
        T.tone('rl', s.limiter && m.hourThrottled > 0 ? 'guard' : s.limiter ? 'ok' : 'hot')
        T.tone('dedupe', s.idempotency ? 'guard' : 'bad')
        if (!s.idempotency && m.hourDup > 0 && Math.random() < 0.5) T.pulse('dedupe', 'rating', 'bad', 2)
        if (s.idempotency && Math.random() < 0.3) T.pulse('log', 'dedupe', 'good', 1)
        if (m.hourThrottled > 0 && Math.random() < 0.6) T.pulse('gw', 'rl', 'bad', 2)
        T.setStat('svc', `${Math.round(m.rho * 100)}% busy · p99 ${m.p99 >= 5000 ? 'timeouts' : `${Math.round(m.p99)} ms`}`)
        T.setStat('rl', s.limiter ? `${big(m.hourThrottled)} calls throttled this hour` : 'off')
        T.setStat('dedupe', s.idempotency ? `${big(m.tenants.reduce((a, t) => a + t.dupDropped, 0))} duplicates dropped` : 'off: duplicates billed')
        T.setStat('apps', `${big(m.rps)} requests/s`)
        T.setStat('inv', `${money(m.totals().base + m.totals().usage)} invoiced so far`)
        if (!s.idempotency && m.overbilled().usd > 0) T.tone('inv', 'bad')
        else T.tone('inv', 'ok')
      }
      if (now - lastUi > 200) {
        lastUi = now
        setSnap({
          hour: m.hour,
          rps: m.rps,
          rho: m.rho,
          p99: m.p99,
          dupDropped: m.tenants.reduce((a, t) => a + t.dupDropped, 0),
          dupBilled: m.tenants.reduce((a, t) => a + t.dupBilled, 0),
          throttled: m.tenants.reduce((a, t) => a + t.throttled, 0),
          breached: m.breached.size,
          over: m.overbilled(),
          totals: m.totals(),
          rows: m.tenants.map((t, i) => {
            const inv = m.invoice(t)
            return {
              name: t.name,
              plan: t.segs.map((x) => PLANS[x.plan].name).join(' → '),
              calls: t.calls,
              total: inv.total,
              lines: inv.lines,
              rogue: s.rogue && i === ROGUE,
            }
          }),
        })
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [twin])

  // the story's timing and the twin's attention
  useEffect(() => {
    const T = twin.current
    T.setFocus(['apps', 'dedupe', 'inv', 'svc', 'rl', 'inv'][step] ?? null)
    if (step === 3) flash(T, 'apps', 'bad', 2500)
    if (step === 5) {
      const iv = window.setInterval(() => {
        if (M.current.hour >= HOURS / 2) {
          M.current.change(0, 'enterprise')
          window.clearInterval(iv)
          flash(T, 'inv', 'good', 2500)
          T.pulse('rating', 'inv', 'good', 6)
          setReady(true)
        }
      }, 100)
      return () => window.clearInterval(iv)
    }
    const t = window.setTimeout(() => setReady(true), [3500, 3000, 15500, 4000, 4500][step] ?? 3000)
    return () => window.clearTimeout(t)
  }, [step, twin])

  const day = snap ? Math.min(30, Math.floor(snap.hour / 24) + 1) : 1
  const row = snap && open !== null ? snap.rows[open] : null

  return (
    <Lab
      theme={theme}
      kicker={`${w.discipline} · ${w.sector}`}
      name={w.name}
      claim={w.claim}
      steps={STEPS}
      step={step}
      onStep={setStep}
      ready={ready}
      why={w.why}
      onClose={onClose}
      onCommission={onCommission}
      yours={{ label: 'Find my billing leak', title: 'Your billing leak', body: <MeterYours onSend={onCommission} /> }}
      scene={<TwinStage s={twin} theme={theme} />}
      overlay={
        <div className="lab-strip cx-strip">
          <div className="cx-month">
            <span>
              Day <b>{day}</b> of 30
            </span>
            <i style={{ ['--p' as string]: `${((snap?.hour ?? 0) / HOURS) * 100}%` }} />
            <span>{snap ? `${big(snap.rps)} req/s` : ''}</span>
          </div>
          <div className="cx-tenants" role="list">
            {snap?.rows.map((r, i) => (
              <button
                key={r.name}
                role="listitem"
                className={`${open === i ? 'is-on' : ''} ${r.rogue ? 'is-bad' : ''}`}
                onClick={() => setOpen(open === i ? null : i)}
              >
                <b>{r.name}</b>
                <span>{money(r.total)}</span>
              </button>
            ))}
          </div>
          {row && (
            <div className="cx-invoice">
              <header>
                <b>Invoice · {row.name}</b>
                <span>
                  {row.plan} · {big(row.calls)} calls
                </span>
              </header>
              <ul>
                {row.lines.map((l) => (
                  <li key={l.label}>
                    <span>{l.label}</span>
                    <b>{money(l.amount)}</b>
                  </li>
                ))}
                <li className="is-total">
                  <span>Month to date</span>
                  <b>{money(row.total)}</b>
                </li>
              </ul>
            </div>
          )}
        </div>
      }
      readout={
        snap && (
          <>
            <Stat
              k="Revenue this month"
              v={money(snap.totals.base + snap.totals.usage)}
              sub={`${money(snap.totals.mrr)} MRR in base fees · ${money(snap.totals.usage)} usage`}
            />
            <Stat
              k={set.idempotency ? 'Duplicates dropped' : 'Duplicates BILLED'}
              v={big(set.idempotency ? snap.dupDropped : snap.dupBilled)}
              tone={set.idempotency ? 'good' : 'bad'}
              sub={`${(set.retry * 100).toFixed(0)}% of events delivered twice by the network`}
            />
            <Stat
              k="Overbilled"
              v={money(snap.over.usd)}
              tone={snap.over.usd > 0 ? 'bad' : undefined}
              sub={snap.over.tenants ? `${snap.over.tenants} customers invoiced for calls they never made` : 'every invoice matches real usage'}
            />
            <Stat
              k="Shared p99 latency"
              v={snap.p99 >= 5000 ? 'timeouts' : `${Math.round(snap.p99)} ms`}
              tone={snap.p99 > SLO_MS ? 'bad' : 'good'}
              sub={`cluster ${Math.round(snap.rho * 100)}% busy · SLO ${SLO_MS} ms`}
            />
            <Stat
              k="Neighbours hurt"
              v={snap.breached}
              tone={snap.breached ? 'bad' : undefined}
              sub={`${big(snap.throttled)} calls throttled (429) on the rogue tenant`}
            />
          </>
        )
      }
      controls={
        <>
          <Toggle
            label="Idempotency store"
            on={set.idempotency}
            onChange={(v) => setSet((s) => ({ ...s, idempotency: v }))}
            hint="drop events seen before"
          />
          <Toggle
            label="Per-tenant rate limits"
            on={set.limiter}
            onChange={(v) => setSet((s) => ({ ...s, limiter: v }))}
            hint="token bucket at the plan's rate"
          />
          <Toggle
            label="Rogue tenant"
            on={set.rogue}
            onChange={(v) => setSet((s) => ({ ...s, rogue: v }))}
            hint={`${snap?.rows[ROGUE]?.name ?? 'Northwind'} sends 25× its traffic`}
          />
          <Slider
            label="Network retries"
            value={Math.round(set.retry * 100)}
            min={0}
            max={15}
            fmt={(v) => `${v}%`}
            onChange={(v) => setSet((s) => ({ ...s, retry: v / 100 }))}
          />
          <Slider label="Speed" value={speed} min={2} max={60} fmt={(v) => `${v} h/s`} onChange={setSpeed} />
          <div className="lab-row">
            <button
              className="lab-btn"
              onClick={() => {
                const m = M.current
                const i = open ?? 0
                const cur = m.plan(m.tenants[i]!).id
                m.change(i, cur === 'starter' ? 'growth' : cur === 'growth' ? 'enterprise' : 'growth')
                setOpen(i)
              }}
            >
              Change plan now
            </button>
            <button className="lab-btn" onClick={reset}>
              New month
            </button>
          </div>
          <p className="lab-note">
            Plans: {Object.values(PLANS)
              .map((p) => `${p.name} ${money(p.base)}/mo, ${big(p.included)} calls, ${money(p.overage)}/M over, ${p.limit} req/s`)
              .join(' · ')}
            . Shared cluster: 3,000 req/s.
          </p>
        </>
      }
    />
  )
}
