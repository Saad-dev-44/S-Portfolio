'use client'
import { useEffect, useRef, useState } from 'react'
import { Lab, Slider, Stat, Toggle, type Step } from '../lab/Lab'
import { flash, TwinStage, useTwin } from '../lab/TwinStage'
import type { LabProps } from '../registry'
import { work } from '@/content/work'
import { money } from '@/lib/format'
import { SurgeYours } from './SurgeYours'
import './surge.css'
import { DEFAULTS, LAUNCH_MIN, MINUTES, SLO_MS, STEP, Surge, TIERS, type Frame, type Settings, type TierId } from './engine'

const STEPS: Step[] = [
  {
    title: 'A normal evening',
    body: 'Fifteen hundred page views a second. Web and API instances across three zones, one database, everything well under half busy. Every tier here is a queue, and on a normal evening nobody waits.',
  },
  {
    title: 'The campaign lands',
    body: 'Minute ten: the email goes out and twelve times the usual crowd arrives in two minutes. The autoscaler asks for instances, which take five minutes to boot. And the database cannot autoscale at all. Watch where the red starts and what the counter in the corner says.',
  },
  {
    title: 'Protect the database',
    body: 'A cache answers most reads before they reach the database; two read replicas take the rest. Same crowd. The database survives, and what is left is the gap while new instances boot.',
  },
  {
    title: 'Faster scaling is not enough',
    body: 'Cut the boot time to one minute. The gap shrinks, but the first minutes of a launch are the ones with the most buyers in them, and they still time out. Reacting to a crowd always starts late.',
  },
  {
    title: 'Warm up before the doors open',
    body: 'You know when the email goes out. Scale to the forecast before it does, with a zone of headroom. The crowd lands on instances that are already running. No queue, no failures, and the extra hour of servers costs less than one minute of the outage.',
  },
  {
    title: 'Lose a zone at the peak',
    body: 'Three minutes into the peak, one of three zones goes dark and takes a third of the instances with it. With N+1 headroom the other two carry the whole crowd. Nobody outside the operations room notices.',
  },
]

const CHAPTERS: Settings[] = [
  { ...DEFAULTS },
  { ...DEFAULTS, surge: 12 },
  { ...DEFAULTS, surge: 12, cache: true, replicas: 2 },
  { ...DEFAULTS, surge: 12, cache: true, replicas: 2, lag: 60 },
  { ...DEFAULTS, surge: 12, cache: true, replicas: 2, prewarm: true },
  { ...DEFAULTS, surge: 12, cache: true, replicas: 2, prewarm: true, zoneLoss: true },
]

/** Sim seconds per real second: the hour plays in a minute. */
const SPEED = 60
const START_MIN = 7

const fresh = (s: Settings) => {
  const m = new Surge(s)
  while (m.t < START_MIN * 60) m.step()
  return m
}
/** The running hour. A class, so restarting it is a method call and not a write the compiler has to track. */
class Run {
  m = fresh(CHAPTERS[0]!)
  reset(s: Settings) {
    this.m = fresh(s)
  }
}

const k = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`)
const mmss = (t: number) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`
const tone = (rho: number) => (rho >= 1 ? 'down' : rho > 0.85 ? 'hot' : 'ok')

interface Snap {
  f: Frame
  failed: number
  served: number
  lost: number
  cost: number
  booting: number
  bad: number
}

/** Traffic against capacity over the hour: where the line crosses, people wait; where it stays over, they leave. */
function Chart({ frames, now }: { frames: Frame[]; now: number }) {
  const W = 600
  const H = 92
  const N = (MINUTES * 60) / STEP
  const max = Math.max(...frames.map((f) => Math.max(f.lam, f.tiers.web.cap)), 1)
  const x = (i: number) => (i / N) * W
  const y = (v: number) => H - Math.min(1, v / max) * (H - 6)
  const line = (sel: (f: Frame) => number) => frames.map((f, i) => `${i ? 'L' : 'M'}${x(f.t / STEP).toFixed(1)},${y(sel(f)).toFixed(1)}`).join('')
  return (
    <svg className="sg-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <line x1={x((LAUNCH_MIN * 60) / STEP)} x2={x((LAUNCH_MIN * 60) / STEP)} y1="0" y2={H} className="sg-chart__launch" />
      {frames.map((f, i) =>
        f.failed > 0 ? <rect key={i} x={x(f.t / STEP)} y="0" width={W / N + 0.5} height={H} className="sg-chart__fail" /> : null,
      )}
      <path d={line((f) => f.tiers.web.cap)} className="sg-chart__cap" />
      <path d={line((f) => f.tiers.api.cap / 0.6)} className="sg-chart__cap2" />
      <path d={line((f) => f.lam)} className="sg-chart__lam" />
      <line x1={x(now / STEP)} x2={x(now / STEP)} y1="0" y2={H} className="sg-chart__now" />
    </svg>
  )
}

export default function SurgeLab({ theme, onClose, onCommission }: LabProps) {
  const w = work('surge')
  const twin = useTwin('surge')
  const [step, setStepRaw] = useState(0)
  const [ready, setReady] = useState(false)
  const [set, setSet] = useState<Settings>(CHAPTERS[0]!)
  const [sim] = useState(() => new Run())
  const [snap, setSnap] = useState<Snap | null>(null)
  const [frames, setFrames] = useState<Frame[]>([])
  const cfg = useRef(set)
  useEffect(() => {
    cfg.current = set
    sim.m.setSettings(set)
  }, [set, sim])

  const restart = (s: Settings) => sim.reset(s)

  const setStep = (i: number) => {
    setReady(false)
    setStepRaw(i)
    const s = CHAPTERS[i] ?? CHAPTERS[0]!
    setSet(s)
    restart(s)
  }

  // the clock: a minute of launch day per second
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
      const m = sim.m
      if (m.done) {
        if (!closed) closed = now
        if (now - closed > 15000) {
          closed = 0
          sim.reset(cfg.current)
        }
      } else {
        closed = 0
        acc += dt * SPEED
      }
      let f: Frame | null = null
      while (acc >= STEP && !sim.m.done) {
        acc -= STEP
        f = sim.m.step()
      }
      if (f) {
        const s = cfg.current
        const flow = (v: number) => Math.min(9, Math.log10(1 + v) * 1.5)
        const t = f.tiers
        T.flow('campaign', 'users', f.t >= LAUNCH_MIN * 60 && s.surge > 1 ? 4 : 0.3)
        T.flow('users', 'cdn', flow(f.lam))
        T.flow('cdn', 'lb', flow(f.lam * 0.9))
        T.flow('lb', 'web', flow(f.lam))
        T.flow('web', 'api', flow(f.lam * 0.6))
        T.flow('api', 'cache', s.cache ? flow(f.lam * 1.5) : 0)
        T.flow('api', 'db', flow(t.db.rho * t.db.cap))
        T.flow('db', 'rep', s.replicas ? flow(f.lam * 0.5) : 0)
        T.flow('api', 'checkout', flow(f.ok * 0.05))
        T.flow('api', 'slo', 0.8)
        const booting = sim.m.tiers.web.pending.length + sim.m.tiers.api.pending.length
        T.flow('scaler', 'web', booting ? 3 : 0.3)
        T.flow('scaler', 'api', booting ? 3 : 0.3)
        for (const id of ['web', 'api', 'db'] as TierId[]) {
          T.setHeat(id, Math.min(1, t[id].rho))
          T.tone(id, tone(t[id].rho))
          T.setStat(
            id,
            `${id === 'db' ? `${t[id].n} cores` : `${t[id].n} instances`} · ${Math.round(Math.min(1.5, t[id].rho) * 100)}% busy${t[id].fail > 0.005 ? ` · ${Math.round(t[id].fail * 100)}% failing` : ''}`,
          )
        }
        T.tone('cache', s.cache ? 'guard' : 'ok')
        T.tone('rep', s.replicas ? 'guard' : 'ok')
        T.tone('scaler', s.prewarm ? 'good' : booting ? 'hot' : 'ok')
        T.tone('checkout', f.failed > 0 ? 'bad' : 'ok')
        T.tone('slo', f.p99 > SLO_MS ? 'bad' : 'good')
        T.setStat('users', `${k(f.lam)} pages/s · ${(f.lam / 1500).toFixed(1)}× normal`)
        T.setStat('scaler', s.prewarm ? 'warmed to the forecast, N+1' : booting ? `instances booting (${s.lag / 60} min)` : 'idle')
        T.setStat('checkout', `${money(sim.m.lost)} lost so far`)
        T.setStat('slo', `p99 ${f.p99 >= 3000 ? 'timeouts' : `${Math.round(f.p99)} ms`} · SLO ${SLO_MS} ms`)
        T.setStat('cache', s.cache ? '85% of reads answered here' : 'off')
        T.setStat('rep', s.replicas ? `${s.replicas} replicas taking reads` : 'none')
        if (f.failed > 0 && Math.random() < 0.4) T.pulse('api', 'checkout', 'bad', 2)
        if (sim.m.zoneDone && f.t < (LAUNCH_MIN + 3) * 60 + 10) flash(T, 'lb', 'bad', 3000)
      }
      if (now - lastUi > 200 && sim.m.frames.length) {
        lastUi = now
        const mm = sim.m
        const lf = mm.frames[mm.frames.length - 1]!
        setSnap({
          f: lf,
          failed: mm.failed,
          served: mm.served,
          lost: mm.lost,
          cost: mm.cost,
          booting: mm.tiers.web.pending.reduce((a, p) => a + p.k, 0) + mm.tiers.api.pending.reduce((a, p) => a + p.k, 0),
          bad: mm.badSeconds,
        })
        setFrames(mm.frames.slice())
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [twin, sim])

  // the story's timing and the twin's attention
  useEffect(() => {
    const T = twin.current
    T.setFocus(['users', 'db', 'cache', 'scaler', 'scaler', 'lb'][step] ?? null)
    if (step === 1) flash(T, 'campaign', 'bad', 3000)
    const t = window.setTimeout(() => setReady(true), [4000, 14000, 14000, 12000, 12000, 14000][step] ?? 4000)
    return () => window.clearTimeout(t)
  }, [step, twin])

  const failShare = snap ? snap.failed / Math.max(1, snap.served + snap.failed) : 0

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
      yours={{ label: 'Plan my launch', title: 'Your launch day', body: <SurgeYours onSend={onCommission} /> }}
      scene={<TwinStage s={twin} theme={theme} />}
      overlay={
        <div className="lab-strip sg-strip">
          <div className="sg-head">
            <span>
              Minute <b>{snap ? mmss(snap.f.t) : '07:00'}</b> of 60
            </span>
            <span className="sg-key">
              <i className="is-lam" /> traffic <i className="is-cap" /> web capacity <i className="is-fail" /> failing
            </span>
          </div>
          <Chart frames={frames} now={snap?.f.t ?? 0} />
          <div className="sg-tiers">
            {snap &&
              (['web', 'api', 'db'] as TierId[]).map((id) => {
                const t = snap.f.tiers[id]
                return (
                  <div key={id} className={`is-${tone(t.rho)}`}>
                    <span>{TIERS[id].name}</span>
                    <i style={{ ['--p' as string]: `${Math.min(100, t.rho * 100)}%` }} />
                    <b>{Math.round(Math.min(1.5, t.rho) * 100)}%</b>
                  </div>
                )
              })}
          </div>
        </div>
      }
      readout={
        snap && (
          <>
            <Stat
              k="Traffic now"
              v={`${(snap.f.lam / 1500).toFixed(1)}×`}
              sub={`${k(snap.f.lam)} pages a second · ${snap.booting ? `${snap.booting} instances booting` : set.prewarm ? 'warmed up before launch' : 'nothing booting'}`}
            />
            <Stat
              k="Pages failed"
              v={`${(failShare * 100).toFixed(failShare < 0.1 ? 1 : 0)}%`}
              tone={failShare > 0.001 ? 'bad' : 'good'}
              sub={`${k(snap.failed)} timeouts this hour`}
            />
            <Stat k="Revenue lost" v={money(snap.lost)} tone={snap.lost > 0 ? 'bad' : undefined} sub="carts that timed out, at $0.012 a page view" />
            <Stat
              k="p99, end to end"
              v={snap.f.p99 >= 3000 ? 'timeouts' : `${Math.round(snap.f.p99)} ms`}
              tone={snap.f.p99 > SLO_MS ? 'bad' : 'good'}
              sub={`SLO ${SLO_MS} ms · broken for ${Math.round(snap.bad / 60)} min`}
            />
            <Stat k="Servers so far" v={money(snap.cost, false)} sub={`${snap.f.tiers.web.n} web · ${snap.f.tiers.api.n} API instances now`} />
          </>
        )
      }
      controls={
        <>
          <Slider label="Surge" value={set.surge} min={1} max={20} fmt={(v) => `${v}×`} onChange={(v) => setSet((s) => ({ ...s, surge: v }))} />
          <Slider
            label="Instance boot time"
            value={set.lag}
            min={30}
            max={600}
            step={30}
            fmt={(v) => (v < 60 ? `${v} s` : `${(v / 60).toFixed(1)} min`)}
            onChange={(v) => setSet((s) => ({ ...s, lag: v }))}
          />
          <Toggle label="Cache" on={set.cache} onChange={(v) => setSet((s) => ({ ...s, cache: v }))} hint="85% of reads never reach the database" />
          <Slider label="Read replicas" value={set.replicas} min={0} max={4} onChange={(v) => setSet((s) => ({ ...s, replicas: v }))} />
          <Toggle label="Warm up to the forecast" on={set.prewarm} onChange={(v) => setSet((s) => ({ ...s, prewarm: v }))} hint="scale before the email, N+1" />
          <Toggle label="Lose a zone at the peak" on={set.zoneLoss} onChange={(v) => setSet((s) => ({ ...s, zoneLoss: v }))} hint="a third of instances, gone" />
          <Toggle label="Shed load gracefully" on={set.shed} onChange={(v) => setSet((s) => ({ ...s, shed: v }))} hint="a lighter page instead of a timeout" />
          <button className="lab-btn" onClick={() => restart(cfg.current)}>
            Replay the hour
          </button>
        </>
      }
    />
  )
}
