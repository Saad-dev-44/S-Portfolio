'use client'
import { META } from './meta'
import { useMemo, useState } from 'react'
import { capacity, type CapIn } from './models/capacity'
import { ChartFrame, LineChart, BarList } from './kit/Chart'
import { Group, Kpi, Kpis, Slider, Switch, ToolFrame, Verdict, Segmented, csv } from './kit/Ui'
import { ms, pct, si, usd } from './fmt'

const meta = META.capacity

const BASE: CapIn = {
  rps: 1200,
  serviceMs: 40,
  workers: 8,
  sloMs: 250,
  cacheHit: 0.8,
  queriesPerReq: 3,
  dbQps: 4000,
  instanceCost: 60,
  dbCost: 380,
  azs: 3,
  survive: true,
}

const PRESETS: { name: string; v: Partial<CapIn> }[] = [
  {
    name: 'Checkout API, Black Friday',
    v: { rps: 4200, serviceMs: 55, workers: 8, sloMs: 300, cacheHit: 0.55, queriesPerReq: 5 },
  },
  {
    name: 'Content site, cached',
    v: { rps: 9000, serviceMs: 12, workers: 16, sloMs: 120, cacheHit: 0.96, queriesPerReq: 2 },
  },
  {
    name: 'LLM gateway (slow upstream)',
    v: { rps: 180, serviceMs: 900, workers: 32, sloMs: 4000, cacheHit: 0.2, queriesPerReq: 1 },
  },
  {
    name: 'Early-stage SaaS',
    v: { rps: 90, serviceMs: 35, workers: 4, sloMs: 300, cacheHit: 0.7, queriesPerReq: 4, azs: 2 },
  },
]

export default function Capacity() {
  const [p, setP] = useState<CapIn>(BASE)
  const set =
    <K extends keyof CapIn>(k: K) =>
    (v: CapIn[K]) =>
      setP((s) => ({ ...s, [k]: v }))
  const r = useMemo(() => capacity(p), [p])

  const ok = r.p99 <= p.sloMs && r.util <= 0.7
  const dbHot = r.dbUtil > 0.7
  const tone = !ok ? 'bad' : dbHot ? 'warn' : 'good'
  const x = r.curve.map((c) => c.n)
  const cap = p.sloMs * 3

  return (
    <ToolFrame
      meta={meta}
      presets={PRESETS.map((x) => x.name)}
      onPreset={(i) => setP({ ...BASE, ...PRESETS[i].v })}
      onReset={() => setP(BASE)}
      exportData={() => ({
        name: 'capacity-plan.csv',
        type: 'text/csv',
        text: csv([
          ['metric', 'value'],
          ['peak rps', p.rps],
          ['instances', r.fleet],
          ['p50 ms', r.p50.toFixed(1)],
          ['p99 ms', r.p99.toFixed(1)],
          ['utilisation', r.util.toFixed(3)],
          ['db nodes', r.dbNodes],
          ['db qps', r.dbLoad.toFixed(0)],
          ['monthly cost usd', r.total.toFixed(0)],
          ...r.curve.map((c) => [`p99 at ${c.n} instances`, c.p99.toFixed(1)]),
        ]),
      })}
      inputs={
        <>
          <Group title="Traffic">
            <Slider
              label="Peak requests / s"
              value={p.rps}
              min={20}
              max={12000}
              step={10}
              fmt={si}
              onChange={set('rps')}
            />
            <Slider
              label="Service time"
              value={p.serviceMs}
              min={2}
              max={1500}
              step={1}
              fmt={ms}
              onChange={set('serviceMs')}
              hint="CPU time per request, mean"
            />
            <Slider label="p99 target" value={p.sloMs} min={50} max={5000} step={10} fmt={ms} onChange={set('sloMs')} />
          </Group>
          <Group title="App tier">
            <Slider label="Workers per instance" value={p.workers} min={1} max={64} onChange={set('workers')} />
            <Slider
              label="Instance cost / mo"
              value={p.instanceCost}
              min={10}
              max={600}
              step={5}
              fmt={(v) => usd(v)}
              onChange={set('instanceCost')}
            />
            <Segmented
              label="Availability zones"
              value={String(p.azs) as '1' | '2' | '3'}
              options={[
                { id: '1', label: '1' },
                { id: '2', label: '2' },
                { id: '3', label: '3' },
              ]}
              onChange={(v) => set('azs')(+v)}
            />
            <Switch
              label="Survive a zone outage"
              note="hold the SLO with one zone down"
              on={p.survive}
              onChange={set('survive')}
            />
          </Group>
          <Group title="Data tier">
            <Slider
              label="Cache hit rate"
              value={p.cacheHit}
              min={0}
              max={0.99}
              step={0.01}
              fmt={(v) => pct(v, 0)}
              onChange={set('cacheHit')}
            />
            <Slider label="Queries per miss" value={p.queriesPerReq} min={1} max={20} onChange={set('queriesPerReq')} />
            <Slider
              label="DB node capacity"
              value={p.dbQps}
              min={500}
              max={20000}
              step={250}
              fmt={(v) => `${si(v)} qps`}
              onChange={set('dbQps')}
            />
            <Slider
              label="DB node cost / mo"
              value={p.dbCost}
              min={50}
              max={3000}
              step={10}
              fmt={(v) => usd(v)}
              onChange={set('dbCost')}
            />
          </Group>
        </>
      }
    >
      <Kpis>
        <Kpi
          big
          label="Instances"
          value={String(r.fleet)}
          sub={`${r.need} to hold the SLO · ${r.fleet - r.need} for resilience`}
          tone={ok ? 'good' : 'bad'}
        />
        <Kpi
          label="p99 at peak"
          value={ms(r.p99)}
          sub={`p50 ${ms(r.p50)} · target ${ms(p.sloMs)}`}
          tone={r.p99 <= p.sloMs ? 'good' : 'bad'}
        />
        <Kpi label="Utilisation" value={pct(r.util, 0)} sub="ceiling 70%" tone={r.util <= 0.7 ? 'good' : 'warn'} />
        <Kpi
          label="Database"
          value={`${r.dbNodes} node${r.dbNodes > 1 ? 's' : ''}`}
          sub={`${si(r.dbLoad)} qps · ${pct(r.dbUtil, 0)} busy`}
          tone={dbHot ? 'warn' : 'good'}
        />
        <Kpi label="Monthly cost" value={usd(r.total)} sub={`${usd(r.perMillion)} per million requests`} />
      </Kpis>

      <Verdict
        tone={tone}
        title={
          !ok
            ? 'This fleet will not hold the target'
            : dbHot
              ? 'The app tier is fine. The database is the bottleneck.'
              : 'Ship it. This plan holds at peak.'
        }
      >
        {!ok
          ? `Even at the cap the p99 sits above ${ms(p.sloMs)}. Cut service time (profile the hot path) or relax the target.`
          : dbHot
            ? `${si(r.dbLoad)} queries per second land on the database. Each point of cache hit rate removes ${si((p.rps * p.queriesPerReq) / 100)} qps: cheaper than another node.`
            : `${r.fleet} instances across ${p.azs} zone${p.azs > 1 ? 's' : ''} keep p99 at ${ms(r.p99)} with ${pct(1 - r.util, 0)} headroom${r.degraded && p.survive ? `, and ${ms(r.degraded.p99)} with a zone down` : ''}.`}
      </Verdict>

      <ChartFrame
        title="Latency as the fleet grows"
        sub="M/M/c queue. The knee is where adding machines stops buying speed."
        legend={[
          { name: 'p99', slot: 1 },
          { name: 'p50', slot: 2 },
        ]}
        table={{
          head: ['Instances', 'p50', 'p99', 'Utilisation'],
          rows: r.curve.map((c) => [c.n, ms(c.p50), ms(c.p99), pct(c.util, 0)]),
        }}
      >
        <LineChart
          x={x}
          series={[
            { name: 'p99', slot: 1, y: r.curve.map((c) => Math.min(cap, c.p99)), area: true },
            { name: 'p50', slot: 2, y: r.curve.map((c) => Math.min(cap, c.p50)) },
          ]}
          xFmt={(v) => `${v}`}
          yFmt={ms}
          zero
          refY={[{ at: p.sloMs, label: `target ${ms(p.sloMs)}` }]}
          refX={[{ at: r.fleet, label: `plan · ${r.fleet}` }]}
        />
      </ChartFrame>

      <ChartFrame title="Where the money goes" sub="Monthly, at the planned size">
        <BarList
          items={[
            { label: 'App instances', value: r.cost.app, slot: 1, note: `${r.fleet} × ${usd(p.instanceCost)}` },
            { label: 'Database', value: r.cost.db, slot: 1, note: `${r.dbNodes} × ${usd(p.dbCost)}` },
          ]}
          fmt={(v) => usd(v)}
        />
      </ChartFrame>
    </ToolFrame>
  )
}
