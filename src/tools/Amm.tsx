'use client'
import { META } from './meta'
import { useMemo, useState } from 'react'
import { amm, type AmmIn } from './models/amm'
import { ChartFrame, LineChart } from './kit/Chart'
import { Group, Kpi, Kpis, Slider, ToolFrame, Verdict, csv } from './kit/Ui'
import { pct, si, usd } from './fmt'

const meta = META.amm

const BASE: AmmIn = { tvl: 2_000_000, fee: 0.003, dailyVolume: 800_000, tradeSize: 25_000, days: 30, rangeK: 1 }

const PRESETS: { name: string; v: Partial<AmmIn> }[] = [
  {
    name: 'Blue-chip pair, busy',
    v: { tvl: 40_000_000, fee: 0.0005, dailyVolume: 60_000_000, tradeSize: 250_000, rangeK: 1.1 },
  },
  { name: 'Long-tail token, thin', v: { tvl: 300_000, fee: 0.01, dailyVolume: 90_000, tradeSize: 15_000, rangeK: 1 } },
  {
    name: 'Stable pair, tight range',
    v: { tvl: 10_000_000, fee: 0.0001, dailyVolume: 25_000_000, tradeSize: 500_000, rangeK: 1.01 },
  },
  { name: 'Concentrated, ±50%', v: { rangeK: 1.5 } },
]

const ratio = (r: number) => `${r >= 1 ? '+' : '−'}${Math.abs((r - 1) * 100).toFixed(0)}%`

export default function Amm() {
  const [p, setP] = useState<AmmIn>(BASE)
  const set =
    <K extends keyof AmmIn>(k: K) =>
    (v: AmmIn[K]) =>
      setP((s) => ({ ...s, [k]: v }))
  const r = useMemo(() => amm(p), [p])
  const conc = p.rangeK > 1.0001
  const net = r.feeHold * (conc ? r.eff : 1)

  return (
    <ToolFrame
      meta={meta}
      presets={PRESETS.map((x) => x.name)}
      onPreset={(i) => setP({ ...BASE, ...PRESETS[i].v })}
      onReset={() => setP(BASE)}
      exportData={() => ({
        name: 'lp-scenarios.csv',
        type: 'text/csv',
        text: csv([
          ['price_move', 'il_full_range', 'il_your_range', 'fees_full_range', 'fees_your_range'],
          ...r.ilCurve.map((c) => [
            ratio(c.r),
            c.full.toFixed(5),
            c.conc.toFixed(5),
            c.feesFull.toFixed(5),
            c.feesConc.toFixed(5),
          ]),
        ]),
      })}
      inputs={
        <>
          <Group title="Pool">
            <Slider
              label="Liquidity (TVL)"
              value={p.tvl}
              min={50_000}
              max={100_000_000}
              step={50_000}
              fmt={(v) => usd(v)}
              onChange={set('tvl')}
            />
            <Slider
              label="Fee tier"
              value={p.fee}
              min={0.0001}
              max={0.01}
              step={0.0001}
              fmt={(v) => pct(v, 2)}
              onChange={set('fee')}
            />
            <Slider
              label="Daily volume"
              value={p.dailyVolume}
              min={10_000}
              max={100_000_000}
              step={10_000}
              fmt={(v) => usd(v)}
              onChange={set('dailyVolume')}
            />
          </Group>
          <Group title="You">
            <Slider
              label="Trade to price"
              value={p.tradeSize}
              min={500}
              max={2_000_000}
              step={500}
              fmt={(v) => usd(v)}
              onChange={set('tradeSize')}
            />
            <Slider
              label="Holding period"
              value={p.days}
              min={1}
              max={365}
              fmt={(v) => `${v} d`}
              onChange={set('days')}
            />
            <Slider
              label="Range"
              value={p.rangeK}
              min={1}
              max={3}
              step={0.01}
              fmt={(v) =>
                v <= 1.0001 ? 'full' : `−${((1 - 1 / v) * 100).toFixed(0)}% / +${((v - 1) * 100).toFixed(0)}%`
              }
              onChange={set('rangeK')}
              hint="concentrated liquidity: price band you provide in"
            />
          </Group>
        </>
      }
    >
      <Kpis>
        <Kpi
          big
          label="Fee APR"
          value={pct(r.feeApr * (conc ? r.eff : 1), 1)}
          sub={conc ? `${r.eff.toFixed(1)}× full range, while in range` : 'full range'}
        />
        <Kpi
          label={`Slippage on ${usd(p.tradeSize)}`}
          value={pct(r.slip, 2)}
          sub={`fee ${pct(p.fee, 2)} + impact`}
          tone={r.slip > 0.02 ? 'bad' : r.slip > 0.005 ? 'warn' : 'good'}
        />
        <Kpi label="Fees over the period" value={pct(net, 2)} sub={usd(net * p.tvl)} />
        <Kpi
          label="Break-even price move"
          value={`${ratio(r.beDown)} / ${ratio(r.beUp)}`}
          sub="full range: IL eats the fees beyond this"
        />
      </Kpis>

      <Verdict
        tone={r.feeApr > 0.2 ? 'good' : r.feeApr > 0.05 ? 'warn' : 'bad'}
        title={
          r.feeApr > 0.2
            ? 'Fees pay for a lot of volatility'
            : r.feeApr > 0.05
              ? 'Thin cushion: only in a calm market'
              : 'Fees will not cover impermanent loss'
        }
      >
        {`Volume turns the pool over ${(p.dailyVolume / p.tvl).toFixed(2)}× a day. Over ${p.days} days, fees cover a price move of ${ratio(r.beDown)} to ${ratio(r.beUp)} before impermanent loss wins.`}
        {conc &&
          ` Your range earns ${r.eff.toFixed(1)}× the fees, and the loss is also ${r.eff.toFixed(1)}× steeper inside the band; outside it you earn nothing and hold the losing asset.`}
      </Verdict>

      <ChartFrame
        title="Impermanent loss against fees"
        sub={`Value versus simply holding, by price move. Fees earned over ${p.days} days shown flat.`}
        legend={[
          { name: 'IL, full range', slot: 1 },
          ...(conc ? [{ name: 'IL, your range', slot: 2 }] : []),
          { name: 'Fees earned', slot: 3, dashed: true },
        ]}
        table={{
          head: ['Move', 'IL full', 'IL range', 'Fees'],
          rows: r.ilCurve
            .filter((_, i) => i % 5 === 0)
            .map((c) => [ratio(c.r), pct(c.full, 2), pct(c.conc, 2), pct(conc ? c.feesConc : c.feesFull, 2)]),
        }}
      >
        <LineChart
          x={r.ilCurve.map((c) => Math.log(c.r))}
          series={[
            { name: 'IL, full range', slot: 1, y: r.ilCurve.map((c) => c.full) },
            ...(conc ? [{ name: 'IL, your range', slot: 2, y: r.ilCurve.map((c) => c.conc) }] : []),
            { name: 'Fees earned', slot: 3, y: r.ilCurve.map((c) => (conc ? c.feesConc : c.feesFull)), dashed: true },
          ]}
          xFmt={(v) => ratio(Math.exp(v))}
          yFmt={(v) => pct(v, 0)}
          zero
        />
      </ChartFrame>

      <ChartFrame
        title="Slippage by trade size"
        sub="What a taker pays above the spot price, fee included"
        legend={
          conc
            ? [
                { name: 'Full range', slot: 1 },
                { name: 'Your range', slot: 2 },
              ]
            : undefined
        }
        table={{
          head: ['Trade', 'Full range', 'Your range'],
          rows: r.slipCurve.filter((_, i) => i % 4 === 0).map((c) => [usd(c.v), pct(c.full, 2), pct(c.conc, 2)]),
        }}
      >
        <LineChart
          x={r.slipCurve.map((c) => c.v)}
          series={[
            { name: 'Full range', slot: 1, y: r.slipCurve.map((c) => c.full), area: !conc },
            ...(conc ? [{ name: 'Your range', slot: 2, y: r.slipCurve.map((c) => c.conc) }] : []),
          ]}
          xFmt={(v) => `$${si(v)}`}
          yFmt={(v) => pct(v, 1)}
          zero
          height={190}
        />
      </ChartFrame>
    </ToolFrame>
  )
}
