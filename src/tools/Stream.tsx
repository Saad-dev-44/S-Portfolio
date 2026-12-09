'use client'
import { META } from './meta'
import { useMemo, useState } from 'react'
import { stream, type StreamIn } from './models/stream'
import { ChartFrame, LineChart } from './kit/Chart'
import { Group, Kpi, Kpis, Slider, ToolFrame, Verdict, csv } from './kit/Ui'
import { dur, pct, si, size } from './fmt'

const meta = META.stream

const BASE: StreamIn = {
  eventsPerSec: 20000,
  peakFactor: 2.5,
  burst: 0.3,
  partitions: 12,
  consumers: 8,
  perConsumer: 5000,
  eventBytes: 800,
  retentionDays: 7,
  replication: 3,
}

const PRESETS: { name: string; v: Partial<StreamIn> }[] = [
  {
    name: 'Clickstream analytics',
    v: {
      eventsPerSec: 60000,
      peakFactor: 3,
      burst: 0.2,
      partitions: 24,
      consumers: 24,
      perConsumer: 4000,
      eventBytes: 600,
    },
  },
  {
    name: 'Payments ledger',
    v: {
      eventsPerSec: 1500,
      peakFactor: 4,
      burst: 0.5,
      partitions: 6,
      consumers: 6,
      perConsumer: 600,
      eventBytes: 1400,
      retentionDays: 30,
    },
  },
  {
    name: 'IoT telemetry',
    v: {
      eventsPerSec: 120000,
      peakFactor: 1.4,
      burst: 0.05,
      partitions: 48,
      consumers: 32,
      perConsumer: 6000,
      eventBytes: 220,
      retentionDays: 3,
    },
  },
  { name: 'Over-provisioned consumers', v: { partitions: 8, consumers: 20 } },
]

const STEP = 5 // chart resolution: minutes

export default function Stream() {
  const [p, setP] = useState<StreamIn>(BASE)
  const set =
    <K extends keyof StreamIn>(k: K) =>
    (v: StreamIn[K]) =>
      setP((s) => ({ ...s, [k]: v }))
  const r = useMemo(() => stream(p), [p])

  const idx = useMemo(() => Array.from({ length: Math.floor(1440 / STEP) }, (_, i) => i * STEP), [])
  const hours = idx.map((m) => m / 60)
  const pick = (a: number[]) => idx.map((m) => a[m])
  const lagSec = r.lag.map((q) => q / Math.max(1, r.throughput))

  const tone = r.headroom < 0 ? 'bad' : r.idle > 0 || r.maxLagSec > 60 ? 'warn' : 'good'
  const hh = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:00`

  return (
    <ToolFrame
      meta={meta}
      presets={PRESETS.map((x) => x.name)}
      onPreset={(i) => setP({ ...BASE, ...PRESETS[i].v })}
      onReset={() => setP(BASE)}
      exportData={() => ({
        name: 'stream-day.csv',
        type: 'text/csv',
        text: csv([
          ['minute', 'ingest_eps', 'throughput_eps', 'lag_events'],
          ...idx.map((m) => [m, r.ingest[m].toFixed(0), r.throughput, r.lag[m].toFixed(0)]),
        ]),
      })}
      inputs={
        <>
          <Group title="Load">
            <Slider
              label="Average events / s"
              value={p.eventsPerSec}
              min={100}
              max={200000}
              step={100}
              fmt={si}
              onChange={set('eventsPerSec')}
            />
            <Slider
              label="Daily peak"
              value={p.peakFactor}
              min={1}
              max={6}
              step={0.1}
              fmt={(v) => `${v.toFixed(1)}× avg`}
              onChange={set('peakFactor')}
            />
            <Slider
              label="Bursts"
              value={p.burst}
              min={0}
              max={1}
              step={0.05}
              fmt={(v) => `${pct(v, 0)} / h`}
              onChange={set('burst')}
              hint="chance per hour of a 3× spike for a few minutes"
            />
          </Group>
          <Group title="Topology">
            <Slider label="Partitions" value={p.partitions} min={1} max={128} onChange={set('partitions')} />
            <Slider label="Consumers" value={p.consumers} min={1} max={128} onChange={set('consumers')} />
            <Slider
              label="Per-consumer rate"
              value={p.perConsumer}
              min={100}
              max={20000}
              step={100}
              fmt={(v) => `${si(v)} / s`}
              onChange={set('perConsumer')}
            />
          </Group>
          <Group title="Storage">
            <Slider
              label="Event size"
              value={p.eventBytes}
              min={50}
              max={8000}
              step={50}
              fmt={(v) => size(v)}
              onChange={set('eventBytes')}
            />
            <Slider
              label="Retention"
              value={p.retentionDays}
              min={1}
              max={90}
              fmt={(v) => `${v} d`}
              onChange={set('retentionDays')}
            />
            <Slider
              label="Replication"
              value={p.replication}
              min={1}
              max={5}
              fmt={(v) => `×${v}`}
              onChange={set('replication')}
            />
          </Group>
        </>
      }
    >
      <Kpis>
        <Kpi
          big
          label="Throughput"
          value={`${si(r.throughput)}/s`}
          sub={`${r.active} active consumers${r.idle ? ` · ${r.idle} idle` : ''}`}
          tone={r.idle ? 'warn' : 'neutral'}
        />
        <Kpi
          label="Peak headroom"
          value={pct(r.headroom, 0)}
          sub={`daily peak ${si(r.peakRate)}/s · bursts to ${si(r.burstPeak)}/s`}
          tone={r.headroom < 0 ? 'bad' : r.headroom < 0.3 ? 'warn' : 'good'}
        />
        <Kpi
          label="Worst lag"
          value={dur(r.maxLagSec)}
          sub={r.maxLag ? `${si(r.maxLag)} events at ${hh(r.maxAt / 60)}` : 'never behind'}
          tone={r.maxLagSec > 60 ? 'bad' : r.maxLagSec > 5 ? 'warn' : 'good'}
        />
        <Kpi
          label="Storage held"
          value={size(r.storage)}
          sub={`${size(r.perDay)} / day × ${p.retentionDays} d × ${p.replication}`}
        />
      </Kpis>

      <Verdict
        tone={tone}
        title={
          r.headroom < 0
            ? 'Lag will grow every evening and never fully recover'
            : r.idle
              ? `${r.idle} consumer${r.idle > 1 ? 's are' : ' is'} paying rent for nothing`
              : r.maxLagSec > 60
                ? 'It keeps up on average, not at the peak'
                : 'Healthy: the pipeline keeps up with the day'
        }
      >
        {r.headroom < 0
          ? `The evening peak is ${si(r.peakRate)}/s against ${si(r.throughput)}/s of capacity. Go to ${r.needPartitions} partitions and as many consumers.`
          : r.idle
            ? `A partition is read by one consumer at a time, so consumers beyond ${p.partitions} sit idle. Raise partitions to ${Math.max(p.consumers, r.needPartitions)} or cut consumers to ${p.partitions}.`
            : r.maxLagSec > 60
              ? `Bursts push it ${dur(r.maxLagSec)} behind. ${r.needPartitions} partitions absorb the peak with 30% to spare.`
              : `Headroom of ${pct(r.headroom, 0)} at peak. Partitions cap future scaling at ${si(p.partitions * p.perConsumer)}/s without a re-partition.`}
      </Verdict>

      <ChartFrame
        title="Ingest against capacity, one day"
        sub="Events per second, minute resolution, sampled every 5 min"
        legend={[
          { name: 'Ingest', slot: 1 },
          { name: 'Capacity', slot: 2, dashed: true },
        ]}
        table={{
          head: ['Time', 'Ingest / s', 'Capacity / s'],
          rows: idx.filter((_, i) => i % 6 === 0).map((m) => [hh(m / 60), si(r.ingest[m]), si(r.throughput)]),
        }}
      >
        <LineChart
          x={hours}
          series={[
            { name: 'Ingest', slot: 1, y: pick(r.ingest), area: true },
            { name: 'Capacity', slot: 2, y: hours.map(() => r.throughput), dashed: true },
          ]}
          xFmt={hh}
          yFmt={si}
          zero
        />
      </ChartFrame>

      <ChartFrame
        title="Consumer lag"
        sub="How far behind real time the consumers are, in seconds"
        table={{
          head: ['Time', 'Lag'],
          rows: idx.filter((_, i) => i % 6 === 0).map((m) => [hh(m / 60), dur(lagSec[m])]),
        }}
      >
        <LineChart
          x={hours}
          series={[{ name: 'Lag', slot: 3, y: pick(lagSec), area: true }]}
          xFmt={hh}
          yFmt={(v) => dur(v)}
          zero
          height={180}
        />
      </ChartFrame>
    </ToolFrame>
  )
}
