'use client'
import { META } from './meta'
import { useMemo, useState } from 'react'
import { tornado, unitEconomics, type UnitIn } from './models/unit'
import { BarList, ChartFrame, LineChart } from './kit/Chart'
import { Group, Kpi, Kpis, Slider, ToolFrame, Verdict, csv } from './kit/Ui'
import { pct, usd } from './fmt'

const meta = META.unit

const BASE: UnitIn = {
  arpa: 120,
  margin: 0.8,
  churn: 0.03,
  expansion: 0.01,
  cac: 900,
  newPerMonth: 40,
  growth: 0.04,
  opex: 30000,
  cash: 500000,
}

const PRESETS: { name: string; v: Partial<UnitIn> }[] = [
  {
    name: 'SMB SaaS, self-serve',
    v: { arpa: 49, churn: 0.045, expansion: 0.004, cac: 260, newPerMonth: 120, opex: 25000 },
  },
  {
    name: 'Mid-market, sales-led',
    v: {
      arpa: 1400,
      margin: 0.78,
      churn: 0.012,
      expansion: 0.015,
      cac: 14000,
      newPerMonth: 6,
      opex: 60000,
      cash: 1500000,
    },
  },
  {
    name: 'Agency retainer',
    v: {
      arpa: 3500,
      margin: 0.55,
      churn: 0.06,
      expansion: 0,
      cac: 4000,
      newPerMonth: 2,
      growth: 0.02,
      opex: 18000,
      cash: 80000,
    },
  },
  { name: 'Leaky bucket', v: { churn: 0.09, cac: 1400 } },
]

export default function Unit() {
  const [p, setP] = useState<UnitIn>(BASE)
  const set =
    <K extends keyof UnitIn>(k: K) =>
    (v: UnitIn[K]) =>
      setP((s) => ({ ...s, [k]: v }))
  const r = useMemo(() => unitEconomics(p), [p])
  const tor = useMemo(() => tornado(p), [p])
  const m = r.series.map((s) => s.m)

  const tone =
    r.ratio >= 3 && r.payback <= 12 && r.cashOut === null
      ? 'good'
      : r.ratio < 1.5 || r.cashOut !== null
        ? 'bad'
        : 'warn'
  const top = tor[0]

  return (
    <ToolFrame
      meta={meta}
      presets={PRESETS.map((x) => x.name)}
      onPreset={(i) => setP({ ...BASE, ...PRESETS[i].v })}
      onReset={() => setP(BASE)}
      exportData={() => ({
        name: 'unit-economics-36m.csv',
        type: 'text/csv',
        text: csv([
          ['month', 'accounts', 'mrr', 'cash', 'burn'],
          ...r.series.map((s) => [s.m, s.accounts.toFixed(1), s.mrr.toFixed(0), s.cash.toFixed(0), s.burn.toFixed(0)]),
        ]),
      })}
      inputs={
        <>
          <Group title="Revenue">
            <Slider
              label="Revenue per account / mo"
              value={p.arpa}
              min={10}
              max={5000}
              step={5}
              fmt={(v) => usd(v)}
              onChange={set('arpa')}
            />
            <Slider
              label="Gross margin"
              value={p.margin}
              min={0.2}
              max={0.95}
              step={0.01}
              fmt={(v) => pct(v, 0)}
              onChange={set('margin')}
            />
            <Slider
              label="Monthly churn"
              value={p.churn}
              min={0.003}
              max={0.15}
              step={0.001}
              fmt={(v) => pct(v, 1)}
              onChange={set('churn')}
            />
            <Slider
              label="Monthly expansion"
              value={p.expansion}
              min={0}
              max={0.04}
              step={0.001}
              fmt={(v) => pct(v, 1)}
              onChange={set('expansion')}
            />
          </Group>
          <Group title="Acquisition">
            <Slider
              label="CAC"
              value={p.cac}
              min={20}
              max={30000}
              step={10}
              fmt={(v) => usd(v)}
              onChange={set('cac')}
            />
            <Slider label="New accounts / mo" value={p.newPerMonth} min={1} max={500} onChange={set('newPerMonth')} />
            <Slider
              label="Acquisition growth / mo"
              value={p.growth}
              min={0}
              max={0.15}
              step={0.005}
              fmt={(v) => pct(v, 1)}
              onChange={set('growth')}
            />
          </Group>
          <Group title="Company">
            <Slider
              label="Fixed costs / mo"
              value={p.opex}
              min={0}
              max={300000}
              step={1000}
              fmt={(v) => usd(v)}
              onChange={set('opex')}
            />
            <Slider
              label="Cash in the bank"
              value={p.cash}
              min={0}
              max={5000000}
              step={10000}
              fmt={(v) => usd(v)}
              onChange={set('cash')}
            />
          </Group>
        </>
      }
    >
      <Kpis>
        <Kpi
          big
          label="LTV : CAC"
          value={`${r.ratio.toFixed(1)}×`}
          sub={`LTV ${usd(r.ltv)} · CAC ${usd(p.cac)}`}
          tone={r.ratio >= 3 ? 'good' : r.ratio >= 1.5 ? 'warn' : 'bad'}
        />
        <Kpi
          label="CAC payback"
          value={`${r.payback.toFixed(1)} mo`}
          sub="gross-margin basis"
          tone={r.payback <= 12 ? 'good' : r.payback <= 24 ? 'warn' : 'bad'}
        />
        <Kpi
          label="Profitable from"
          value={r.breakeven ? `month ${r.breakeven}` : 'not in 36 mo'}
          sub={`MRR at 36 mo ${usd(r.endMrr)}`}
          tone={r.breakeven ? 'good' : 'warn'}
        />
        <Kpi
          label="Cash trough"
          value={usd(r.minCash)}
          sub={r.cashOut ? `runs out in month ${r.cashOut}` : 'never below zero'}
          tone={r.cashOut ? 'bad' : 'good'}
        />
      </Kpis>

      <Verdict
        tone={tone}
        title={
          r.cashOut
            ? `Out of cash in month ${r.cashOut}`
            : r.ratio < 1.5
              ? 'Every customer loses money'
              : r.ratio >= 3 && r.payback <= 12
                ? 'A machine worth feeding'
                : 'It works, slowly'
        }
      >
        {r.cashOut
          ? `The model needs ${usd(-r.minCash)} more before it turns. Biggest lever: ${top.name} (±20% moves month-36 cash by ${usd(top.swing / 2)}).`
          : `Work on ${top.name} first: a 20% improvement adds ${usd(top.good)} of cash by month 36, more than any other lever.`}
      </Verdict>

      <ChartFrame
        title="36 months of cash"
        sub="Cumulative cash after acquisition spend and fixed costs"
        legend={[
          { name: 'Cash', slot: 1 },
          { name: 'MRR', slot: 2 },
        ]}
        table={{
          head: ['Month', 'Accounts', 'MRR', 'Cash'],
          rows: r.series
            .filter((s) => s.m % 3 === 0)
            .map((s) => [s.m, Math.round(s.accounts), usd(s.mrr), usd(s.cash)]),
        }}
      >
        <LineChart
          x={m}
          series={[
            { name: 'Cash', slot: 1, y: r.series.map((s) => s.cash), area: true },
            { name: 'MRR', slot: 2, y: r.series.map((s) => s.mrr) },
          ]}
          xFmt={(v) => `M${v}`}
          yFmt={(v) => usd(v)}
          zero
          refX={r.breakeven ? [{ at: r.breakeven, label: 'profitable' }] : undefined}
        />
      </ChartFrame>

      <ChartFrame
        title="Which lever matters"
        sub="Change in month-36 cash from a 20% improvement in each input"
        table={{ head: ['Lever', '+20% better', '20% worse'], rows: tor.map((t) => [t.name, usd(t.good), usd(t.bad)]) }}
      >
        <BarList
          items={tor.map((t, i) => ({
            label: t.name,
            value: t.good,
            slot: 1,
            muted: i > 2,
            note: `20% worse: ${usd(t.bad)}`,
          }))}
          fmt={(v) => usd(v)}
        />
      </ChartFrame>
    </ToolFrame>
  )
}
