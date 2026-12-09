'use client'
import { useEffect, useRef, useState } from 'react'
import { ChartFrame, LineChart } from '@/tools/kit/Chart'
import { Group, Kpi, Kpis, Segmented, Slider, Switch, ToolFrame, Verdict } from '@/tools/kit/Ui'
import { si } from '@/tools/fmt'
import { BUILDS } from '../meta'
import { benchLog, Relay as Engine, type LogBench, type Policy, type RelayCfg, type RelaySnap } from './engine'
import '../builds.css'

const meta = BUILDS.relay
const BASE: RelayCfg = {
  partitions: 8,
  capacity: 20000,
  produce: 18000,
  consume: 6000,
  consumers: 4,
  skew: 0,
  policy: 'block',
  burst: false,
}
const KEEP = 120
const HUES = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)']

type Out = { type: 'snap'; snap: RelaySnap } | { type: 'bench'; result: LogBench }
type Cmd =
  | { type: 'start'; cfg: RelayCfg }
  | { type: 'cfg'; cfg: RelayCfg }
  | { type: 'kill' }
  | { type: 'add' }
  | { type: 'bench' }
  | { type: 'pause'; on: boolean }

/** The engine runs in a Web Worker; where workers are refused it runs here, same code, same messages. */
function host(onMsg: (m: Out) => void): { send: (c: Cmd) => void; stop: () => void; where: 'worker' | 'main' } {
  try {
    const w = new Worker(new URL('./relay.worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<Out>) => onMsg(e.data)
    return { send: (c) => w.postMessage(c), stop: () => w.terminate(), where: 'worker' }
  } catch {
    let r: Engine | null = null
    let paused = false
    let last = performance.now()
    const a = window.setInterval(() => {
      const now = performance.now()
      const dt = Math.min(0.25, (now - last) / 1000)
      last = now
      if (r && !paused) r.step(dt)
    }, 20)
    const b = window.setInterval(() => r && onMsg({ type: 'snap', snap: r.snap() }), 100)
    return {
      where: 'main',
      stop: () => {
        clearInterval(a)
        clearInterval(b)
      },
      send: (c) => {
        if (c.type === 'start') r = new Engine(c.cfg)
        else if (c.type === 'cfg') r?.configure(c.cfg)
        else if (c.type === 'kill') r?.kill()
        else if (c.type === 'add') r?.add()
        else if (c.type === 'pause') paused = c.on
        else if (c.type === 'bench') {
          benchLog(300_000)
          onMsg({ type: 'bench', result: benchLog(3_000_000) })
        }
      },
    }
  }
}

export default function Relay() {
  const [cfg, setCfg] = useState(BASE)
  const [snap, setSnap] = useState<RelaySnap | null>(null)
  const [hist, setHist] = useState<{ lag: number[]; inn: number[]; out: number[] }>({ lag: [], inn: [], out: [] })
  const [bench, setBench] = useState<LogBench | null>(null)
  const [busy, setBusy] = useState(false)
  const [paused, setPaused] = useState(false)
  const [where, setWhere] = useState<'worker' | 'main' | null>(null)
  const h = useRef<ReturnType<typeof host> | null>(null)

  useEffect(() => {
    const x = host((m) => {
      if (m.type === 'bench') {
        setBench(m.result)
        setBusy(false)
        return
      }
      setSnap(m.snap)
      setHist((p) => ({
        lag: [...p.lag, m.snap.totalLag].slice(-KEEP),
        inn: [...p.inn, m.snap.inRate].slice(-KEEP),
        out: [...p.out, m.snap.outRate].slice(-KEEP),
      }))
      // the group size can change inside the engine (a killed consumer); keep the control honest
      setCfg((c) => (c.consumers === m.snap.consumers ? c : { ...c, consumers: m.snap.consumers }))
    })
    h.current = x
    x.send({ type: 'start', cfg: BASE })
    const t = window.setTimeout(() => setWhere(x.where), 0)
    return () => {
      clearTimeout(t)
      x.stop()
      h.current = null
    }
  }, [])

  const apply = (next: RelayCfg) => {
    setCfg(next)
    h.current?.send({ type: 'cfg', cfg: next })
  }

  const s = snap
  const P = s?.lag.length ?? cfg.partitions
  const x = hist.lag.map((_, i) => i)
  const load = Array.from({ length: Math.max(1, s?.consumers ?? 0) }, (_, c) =>
    s ? s.owner.filter((o) => o === c).length : 0,
  )
  const uneven = s && s.consumers > 0 && Math.max(...load) > Math.min(...load)
  const capacity = (s?.consumers ?? cfg.consumers) * cfg.consume
  const demand = cfg.produce * (cfg.burst ? 5 : 1)

  let verdict: { tone: 'good' | 'warn' | 'bad'; title: string; body: string }
  if (!s)
    verdict = { tone: 'warn', title: 'Starting the engine', body: 'Spinning up the topic and the consumer group.' }
  else if (s.rebalancing)
    verdict = {
      tone: 'warn',
      title: 'Rebalancing',
      body: 'Partitions are changing hands. Nothing is consumed until the group settles; lag builds in the meantime.',
    }
  else if (s.consumers === 0)
    verdict = { tone: 'bad', title: 'No consumers', body: 'Everything written is waiting. Add a consumer.' }
  else if (s.pending > 0)
    verdict = {
      tone: 'bad',
      title: 'Producers are blocked',
      body: `${si(s.pending)} events are waiting to be written because partitions are full. Upstream is now slower, by design: nothing is lost.`,
    }
  else if (demand > capacity)
    verdict = {
      tone: 'bad',
      title: 'Falling behind',
      body: `Producers write ${si(demand)}/s; the group can read ${si(capacity)}/s at most. Lag grows until the buffers fill, then the ${cfg.policy} policy decides what happens.`,
    }
  else if (uneven)
    verdict = {
      tone: 'warn',
      title: 'Uneven assignment',
      body: `${P} partitions over ${s.consumers} consumers: some consumers own ${Math.max(...load)} partitions, others ${Math.min(...load)}. The busiest one sets the pace. Use a partition count the group divides evenly.`,
    }
  else
    verdict = {
      tone: 'good',
      title: 'Keeping up',
      body: `Reading ${si(s.outRate)}/s against ${si(s.inRate)}/s written. Order per key holds: ${s.violations} violations in ${si(s.delivered)} deliveries.`,
    }

  return (
    <ToolFrame
      meta={meta}
      hash="build-relay"
      onReset={() => {
        apply(BASE)
        setHist({ lag: [], inn: [], out: [] })
      }}
      inputs={
        <>
          <Group title="Producers">
            <Slider
              label="Write rate"
              value={cfg.produce}
              min={1000}
              max={120000}
              step={1000}
              fmt={(v) => `${si(v)}/s`}
              onChange={(v) => apply({ ...cfg, produce: v })}
            />
            <Switch
              label="Burst ×5"
              note="a launch, a sale, a retry storm"
              on={cfg.burst}
              onChange={(v) => apply({ ...cfg, burst: v })}
            />
            <Slider
              label="Hot key"
              value={cfg.skew}
              min={0}
              max={0.7}
              step={0.01}
              fmt={(v) => `${Math.round(v * 100)}% of events`}
              onChange={(v) => apply({ ...cfg, skew: v })}
              hint="one customer sending a share of all traffic"
            />
          </Group>
          <Group title="Topic">
            <Slider
              label="Partitions"
              value={cfg.partitions}
              min={1}
              max={16}
              onChange={(v) => apply({ ...cfg, partitions: v })}
            />
            <Slider
              label="Buffer per partition"
              value={cfg.capacity}
              min={1000}
              max={100000}
              step={1000}
              fmt={(v) => si(v)}
              onChange={(v) => apply({ ...cfg, capacity: v })}
            />
            <Segmented<Policy>
              label="When full"
              value={cfg.policy}
              options={[
                { id: 'block', label: 'Block' },
                { id: 'drop', label: 'Drop oldest' },
                { id: 'reject', label: 'Reject' },
              ]}
              onChange={(v) => apply({ ...cfg, policy: v })}
            />
          </Group>
          <Group title="Consumer group">
            <Slider
              label="Per consumer"
              value={cfg.consume}
              min={500}
              max={40000}
              step={500}
              fmt={(v) => `${si(v)}/s`}
              onChange={(v) => apply({ ...cfg, consume: v })}
            />
            <div className="kb-row">
              <button
                className="kt__btn"
                onClick={() => h.current?.send({ type: 'kill' })}
                disabled={(s?.consumers ?? 0) === 0}
              >
                Kill a consumer
              </button>
              <button className="kt__btn" onClick={() => h.current?.send({ type: 'add' })}>
                Add one
              </button>
            </div>
            <Switch
              label="Freeze the world"
              on={paused}
              onChange={(v) => {
                setPaused(v)
                h.current?.send({ type: 'pause', on: v })
              }}
            />
          </Group>
        </>
      }
    >
      <p className="kb-where">
        <i data-on={where === 'worker' ? '' : undefined} />
        {where === 'worker'
          ? 'Engine running in its own Web Worker. This page only draws.'
          : where === 'main'
            ? 'Workers unavailable here: the engine runs on the main thread.'
            : 'Starting…'}
      </p>
      <Kpis>
        <Kpi label="Written" value={s ? `${si(s.inRate)}/s` : '—'} sub={cfg.burst ? 'burst on' : 'steady'} />
        <Kpi label="Read" value={s ? `${si(s.outRate)}/s` : '—'} sub={`${s?.consumers ?? cfg.consumers} consumers`} />
        <Kpi
          label="Lag"
          value={s ? si(s.totalLag) : '—'}
          sub="events waiting"
          tone={s && s.totalLag > cfg.capacity * P * 0.5 ? 'bad' : s && s.totalLag > cfg.capacity ? 'warn' : 'neutral'}
        />
        <Kpi
          label={cfg.policy === 'block' ? 'Blocked writes' : cfg.policy === 'drop' ? 'Dropped' : 'Rejected'}
          value={s ? si(cfg.policy === 'block' ? s.pending : cfg.policy === 'drop' ? s.dropped : s.rejected) : '0'}
          sub={`policy: ${cfg.policy}`}
          tone={
            s && (s.pending || (cfg.policy === 'drop' && s.dropped) || (cfg.policy === 'reject' && s.rejected))
              ? 'bad'
              : 'neutral'
          }
        />
        <Kpi
          label="Order violations"
          value={s ? String(s.violations) : '0'}
          sub={`${s?.rebalances ?? 0} rebalances`}
          tone={s?.violations ? 'bad' : 'good'}
        />
      </Kpis>
      <Verdict tone={verdict.tone} title={verdict.title}>
        {verdict.body}
      </Verdict>

      <section className="kb-parts" aria-label="Partitions">
        <header>
          <h4>Partitions</h4>
          <span className="k-note">
            Fill is unconsumed events against the buffer. Colour is the consumer that owns it.
          </span>
        </header>
        <ol>
          {Array.from({ length: P }, (_, p) => {
            const lag = s?.lag[p] ?? 0
            const o = s?.owner[p] ?? -1
            return (
              <li key={p} style={{ ['--c' as string]: o >= 0 ? HUES[o % 4] : 'var(--k-fg-3)' }}>
                <span className="kb-parts__bar">
                  <i style={{ height: `${Math.min(100, (lag / cfg.capacity) * 100)}%` }} />
                </span>
                <b>p{p}</b>
                <span>{si(lag)}</span>
                <em>{o >= 0 ? `c${o}` : 'none'}</em>
              </li>
            )
          })}
        </ol>
      </section>

      <div className="kgrid2">
        <ChartFrame title="Lag" sub="Events written but not yet read, last 12 s" legend={[{ name: 'Lag', slot: 3 }]}>
          {x.length > 2 ? (
            <LineChart
              x={x}
              height={180}
              xFmt={(v) => `${((v - x.length + 1) / 10).toFixed(0)}s`}
              yFmt={si}
              zero
              series={[{ name: 'Lag', slot: 3, y: hist.lag, area: true }]}
            />
          ) : (
            <p className="k-note">Collecting…</p>
          )}
        </ChartFrame>
        <ChartFrame
          title="Throughput"
          sub="Events per second"
          legend={[
            { name: 'Written', slot: 1 },
            { name: 'Read', slot: 2 },
          ]}
        >
          {x.length > 2 ? (
            <LineChart
              x={x}
              height={180}
              xFmt={(v) => `${((v - x.length + 1) / 10).toFixed(0)}s`}
              yFmt={si}
              zero
              series={[
                { name: 'Written', slot: 1, y: hist.inn },
                { name: 'Read', slot: 2, y: hist.out },
              ]}
            />
          ) : (
            <p className="k-note">Collecting…</p>
          )}
        </ChartFrame>
      </div>

      <section className="kb-bench">
        <div>
          <h4>Benchmark the log on your device</h4>
          <p className="k-note">
            Three million events appended to eight partitions and read back, inside the worker, after a warm-up.
          </p>
        </div>
        <button
          className="kt__btn"
          disabled={busy}
          onClick={() => {
            setBusy(true)
            h.current?.send({ type: 'bench' })
          }}
        >
          {busy ? 'Running…' : bench ? 'Run again' : 'Run benchmark'}
        </button>
        {bench && (
          <Kpis>
            <Kpi
              label="Events / second"
              value={si(bench.perSec)}
              sub={`${si(bench.events)} in ${bench.ms.toFixed(0)} ms`}
              tone="good"
            />
            <Kpi
              label="Per event"
              value={`${((bench.ms * 1e6) / bench.events).toFixed(1)} ns`}
              sub="append + read, amortised"
            />
          </Kpis>
        )}
      </section>
    </ToolFrame>
  )
}
