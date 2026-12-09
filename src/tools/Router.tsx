'use client'
import { META } from './meta'
import { useMemo, useState } from 'react'
import { route, TIERS, type RouterIn, type Strategy } from './models/router'
import { BarList, ChartFrame, Scatter } from './kit/Chart'
import { Group, Kpi, Kpis, Slider, ToolFrame, Verdict, csv } from './kit/Ui'
import { ms, pct, si, usd } from './fmt'

const meta = META.router

const BASE: RouterIn = {
  perDay: 50000,
  mix: { easy: 0.6, medium: 0.3, hard: 0.1 },
  tokIn: 1500,
  tokOut: 400,
  verifierRecall: 0.8,
  verifierCost: 0.0004,
  routerAcc: 0.85,
}

const PRESETS: { name: string; v: Partial<RouterIn> }[] = [
  {
    name: 'Support assistant',
    v: { perDay: 80000, mix: { easy: 0.72, medium: 0.23, hard: 0.05 }, tokIn: 2200, tokOut: 300 },
  },
  {
    name: 'Coding agent',
    v: { perDay: 12000, mix: { easy: 0.25, medium: 0.4, hard: 0.35 }, tokIn: 9000, tokOut: 1400 },
  },
  {
    name: 'Document extraction',
    v: { perDay: 300000, mix: { easy: 0.85, medium: 0.13, hard: 0.02 }, tokIn: 3000, tokOut: 250 },
  },
  {
    name: 'Research copilot',
    v: { perDay: 4000, mix: { easy: 0.2, medium: 0.45, hard: 0.35 }, tokIn: 12000, tokOut: 1800 },
  },
]

export default function Router() {
  const [p, setP] = useState<RouterIn>(BASE)
  const [floor, setFloor] = useState(0.93)
  const [pick, setPick] = useState<Strategy | null>(null)
  const set =
    <K extends keyof RouterIn>(k: K) =>
    (v: RouterIn[K]) =>
      setP((s) => ({ ...s, [k]: v }))
  const setMix = (k: 'easy' | 'medium' | 'hard') => (v: number) => {
    // keep the three shares summing to 1: the other two absorb the change in proportion
    setP((s) => {
      const others = (['easy', 'medium', 'hard'] as const).filter((x) => x !== k)
      const rest = others.reduce((a, o) => a + s.mix[o], 0) || 1
      const mix = { ...s.mix, [k]: v }
      others.forEach((o) => (mix[o] = ((1 - v) * s.mix[o]) / rest))
      return { ...s, mix }
    })
  }
  const rows = useMemo(() => route(p), [p])
  const ok = rows.filter((r) => r.quality >= floor)
  const best = [...ok].sort((a, b) => a.perMonth - b.perMonth)[0] ?? null
  const sel = rows.find((r) => r.id === (pick ?? best?.id ?? 'cascade')) ?? rows[0]
  const front = rows.find((r) => r.id === 'all-frontier')!

  return (
    <ToolFrame
      meta={meta}
      presets={PRESETS.map((x) => x.name)}
      onPreset={(i) => {
        setP({ ...BASE, ...PRESETS[i].v })
        setPick(null)
      }}
      onReset={() => {
        setP(BASE)
        setPick(null)
      }}
      exportData={() => ({
        name: 'routing-plan.csv',
        type: 'text/csv',
        text: csv([
          [
            'strategy',
            'usd_per_month',
            'quality',
            'p50_ms',
            'failures_per_day',
            'share_small',
            'share_mid',
            'share_frontier',
          ],
          ...rows.map((r) => [
            r.name,
            r.perMonth.toFixed(0),
            r.quality.toFixed(4),
            r.ms.toFixed(0),
            r.failsPerDay.toFixed(0),
            r.share.small.toFixed(3),
            r.share.mid.toFixed(3),
            r.share.frontier.toFixed(3),
          ]),
        ]),
      })}
      inputs={
        <>
          <Group title="Traffic">
            <Slider
              label="Requests / day"
              value={p.perDay}
              min={500}
              max={1000000}
              step={500}
              fmt={si}
              onChange={set('perDay')}
            />
            <Slider
              label="Input tokens"
              value={p.tokIn}
              min={100}
              max={30000}
              step={100}
              fmt={si}
              onChange={set('tokIn')}
            />
            <Slider
              label="Output tokens"
              value={p.tokOut}
              min={20}
              max={4000}
              step={10}
              fmt={si}
              onChange={set('tokOut')}
            />
          </Group>
          <Group title="Difficulty mix">
            <Slider
              label="Easy"
              value={p.mix.easy}
              min={0}
              max={1}
              step={0.01}
              fmt={(v) => pct(v, 0)}
              onChange={setMix('easy')}
            />
            <Slider
              label="Medium"
              value={p.mix.medium}
              min={0}
              max={1}
              step={0.01}
              fmt={(v) => pct(v, 0)}
              onChange={setMix('medium')}
            />
            <Slider
              label="Hard"
              value={p.mix.hard}
              min={0}
              max={1}
              step={0.01}
              fmt={(v) => pct(v, 0)}
              onChange={setMix('hard')}
            />
          </Group>
          <Group title="Routing machinery">
            <Slider
              label="Checker recall (cascade)"
              value={p.verifierRecall}
              min={0.3}
              max={0.99}
              step={0.01}
              fmt={(v) => pct(v, 0)}
              onChange={set('verifierRecall')}
              hint="share of bad answers the checker catches"
            />
            <Slider
              label="Classifier accuracy (routed)"
              value={p.routerAcc}
              min={0.5}
              max={0.99}
              step={0.01}
              fmt={(v) => pct(v, 0)}
              onChange={set('routerAcc')}
            />
            <Slider
              label="Quality floor"
              value={floor}
              min={0.75}
              max={0.98}
              step={0.005}
              fmt={(v) => pct(v, 1)}
              onChange={setFloor}
            />
          </Group>
        </>
      }
    >
      <Kpis>
        <Kpi
          big
          label={sel.name}
          value={`${usd(sel.perMonth)}/mo`}
          sub={sel.id === 'all-frontier' ? 'the baseline' : `${pct(sel.saving, 0)} cheaper than always-frontier`}
          tone={sel.quality >= floor ? 'good' : 'bad'}
        />
        <Kpi
          label="Acceptable answers"
          value={pct(sel.quality, 1)}
          sub={`${si(sel.failsPerDay)} bad answers / day`}
          tone={sel.quality >= floor ? 'good' : 'bad'}
        />
        <Kpi label="Latency" value={ms(sel.ms)} sub="p50 per request" />
        <Kpi label="Cost per good answer" value={usd(sel.perGood)} sub={`vs ${usd(front.perGood)} always-frontier`} />
      </Kpis>

      <Verdict
        tone={best ? 'good' : 'bad'}
        title={
          best
            ? `${best.name}: ${usd(front.perMonth - best.perMonth)} a month back`
            : 'Nothing reaches the quality floor'
        }
      >
        {best
          ? `Cheapest strategy above ${pct(floor, 1)} acceptable answers. ${best.id === 'cascade' ? `Every request starts on the small model; ${pct(best.share.mid, 0)} escalate to mid and ${pct(best.share.frontier, 0)} reach frontier.` : `${pct(best.share.small, 0)} of traffic goes to the small model, ${pct(best.share.frontier, 0)} to frontier.`} Over a year that is ${usd((front.perMonth - best.perMonth) * 12)}.`
          : 'Lower the floor, improve the checker, or move hard requests to a human review queue.'}
      </Verdict>

      <ChartFrame
        title="Cost against quality"
        sub="Up and to the left wins. Click a strategy to inspect it."
        table={{
          head: ['Strategy', '$ / month', 'Quality', 'p50'],
          rows: rows.map((r) => [r.name, usd(r.perMonth), pct(r.quality, 1), ms(r.ms)]),
        }}
      >
        <Scatter
          points={rows.map((r) => ({
            label: r.name,
            x: r.perMonth,
            y: r.quality,
            slot: 1,
            muted: r.quality < floor,
            mark: true,
            tip: r.note,
          }))}
          xLabel="$ / month"
          yLabel="acceptable answers"
          xFmt={(v) => usd(v)}
          yFmt={(v) => pct(v, 0)}
          refY={{ at: floor, label: `floor ${pct(floor, 1)}` }}
          onPick={(i) => setPick(rows[i].id)}
        />
      </ChartFrame>

      <ChartFrame
        title={`Where ${sel.name.toLowerCase()} sends the traffic`}
        sub="Share of requests that reach each tier (a cascade can touch more than one)"
      >
        <BarList
          items={TIERS.map((t) => ({
            label: `${t.name} model`,
            value: sel.share[t.id],
            slot: 1,
            note: `${usd(t.inPerM)} in / ${usd(t.outPerM)} out per M tokens · ${ms(t.ms)}`,
          }))}
          fmt={(v) => pct(v, 0)}
        />
        <p className="k-note">
          Generic tiers with list-price-shaped costs. Swap in your vendor sheet and the shape of the trade holds.
        </p>
      </ChartFrame>
    </ToolFrame>
  )
}
