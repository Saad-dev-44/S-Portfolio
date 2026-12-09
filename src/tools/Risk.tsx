'use client'
import { META } from './meta'
import { useMemo, useState } from 'react'
import { monteCarlo, ruinCurve, sizing, type RiskIn } from './models/risk'
import { ChartFrame, Columns, LineChart } from './kit/Chart'
import { Group, Kpi, Kpis, Slider, ToolFrame, Verdict, csv } from './kit/Ui'
import { num, pct, usd } from './fmt'

const meta = META.risk

const BASE: RiskIn = {
  account: 10000,
  riskPct: 0.01,
  entry: 60000,
  stopPct: 0.02,
  leverage: 10,
  winRate: 0.45,
  rr: 2,
  trades: 200,
}

const PRESETS: { name: string; v: Partial<RiskIn> }[] = [
  { name: 'Disciplined swing trader', v: { riskPct: 0.0075, stopPct: 0.04, leverage: 5, winRate: 0.42, rr: 2.4 } },
  { name: 'Degen scalper', v: { riskPct: 0.05, stopPct: 0.004, leverage: 50, winRate: 0.55, rr: 1, trades: 400 } },
  { name: 'No edge, high hopes', v: { riskPct: 0.02, winRate: 0.33, rr: 2 } },
  { name: 'Liquidation before stop', v: { stopPct: 0.08, leverage: 20 } },
]

const RISK_LEVELS = [0.0025, 0.005, 0.01, 0.015, 0.02, 0.03, 0.04, 0.05, 0.075, 0.1]

export default function Risk() {
  const [p, setP] = useState<RiskIn>(BASE)
  const set =
    <K extends keyof RiskIn>(k: K) =>
    (v: RiskIn[K]) =>
      setP((s) => ({ ...s, [k]: v }))
  const s = useMemo(() => sizing(p), [p])
  const mc = useMemo(() => monteCarlo(p), [p])
  const curve = useMemo(() => ruinCurve(p, RISK_LEVELS), [p])
  const near = RISK_LEVELS.reduce(
    (b, r, i) => (Math.abs(r - p.riskPct) < Math.abs(RISK_LEVELS[b] - p.riskPct) ? i : b),
    0,
  )
  const x = mc.fan.p50.map((_, i) => i)
  const eq = (a: number[]) => a.map((v) => v * p.account)

  const halfKelly = Math.max(0, s.kelly / 2)
  const tone = s.liqFirst || s.edgeR <= 0 ? 'bad' : mc.ruin > 0.05 || p.riskPct > halfKelly ? 'warn' : 'good'

  return (
    <ToolFrame
      meta={meta}
      presets={PRESETS.map((x) => x.name)}
      onPreset={(i) => setP({ ...BASE, ...PRESETS[i].v })}
      onReset={() => setP(BASE)}
      exportData={() => ({
        name: 'equity-fan.csv',
        type: 'text/csv',
        text: csv([
          ['trade', 'p5', 'p25', 'median', 'p75', 'p95'],
          ...x.map((t) => [
            t,
            ...[mc.fan.p5, mc.fan.p25, mc.fan.p50, mc.fan.p75, mc.fan.p95].map((a) => (a[t] * p.account).toFixed(2)),
          ]),
        ]),
      })}
      inputs={
        <>
          <Group title="Account">
            <Slider
              label="Equity"
              value={p.account}
              min={500}
              max={500000}
              step={500}
              fmt={(v) => usd(v)}
              onChange={set('account')}
            />
            <Slider
              label="Risk per trade"
              value={p.riskPct}
              min={0.0025}
              max={0.1}
              step={0.0025}
              fmt={(v) => pct(v, 2)}
              onChange={set('riskPct')}
            />
          </Group>
          <Group title="Trade">
            <Slider
              label="Entry"
              value={p.entry}
              min={1}
              max={120000}
              step={1}
              fmt={(v) => usd(v, true)}
              onChange={set('entry')}
            />
            <Slider
              label="Stop distance"
              value={p.stopPct}
              min={0.002}
              max={0.15}
              step={0.001}
              fmt={(v) => pct(v, 1)}
              onChange={set('stopPct')}
            />
            <Slider
              label="Leverage"
              value={p.leverage}
              min={1}
              max={100}
              fmt={(v) => `${v}×`}
              onChange={set('leverage')}
            />
          </Group>
          <Group title="Strategy">
            <Slider
              label="Win rate"
              value={p.winRate}
              min={0.2}
              max={0.8}
              step={0.01}
              fmt={(v) => pct(v, 0)}
              onChange={set('winRate')}
            />
            <Slider
              label="Reward : risk"
              value={p.rr}
              min={0.5}
              max={5}
              step={0.1}
              fmt={(v) => `${v.toFixed(1)} R`}
              onChange={set('rr')}
            />
            <Slider label="Trades simulated" value={p.trades} min={50} max={500} step={10} onChange={set('trades')} />
          </Group>
        </>
      }
    >
      <Kpis>
        <Kpi
          big
          label="Position size"
          value={usd(s.notional)}
          sub={`${num(s.qty, s.qty < 1 ? 4 : 2)} units · margin ${usd(s.margin)}`}
        />
        <Kpi
          label="Liquidation"
          value={usd(s.liq, true)}
          sub={`stop at ${usd(s.stop, true)}`}
          tone={s.liqFirst ? 'bad' : 'good'}
        />
        <Kpi
          label="Edge per trade"
          value={`${s.edgeR >= 0 ? '+' : ''}${s.edgeR.toFixed(2)} R`}
          sub={`after ${s.feeR.toFixed(2)} R of fees`}
          tone={s.edgeR > 0 ? 'good' : 'bad'}
        />
        <Kpi
          label="Kelly fraction"
          value={pct(Math.max(0, s.kelly), 1)}
          sub={`half-Kelly ${pct(halfKelly, 1)}`}
          tone={p.riskPct <= halfKelly ? 'good' : 'warn'}
        />
        <Kpi
          label="Ruin (−50% drawdown)"
          value={pct(mc.ruin, 1)}
          sub={`median max drawdown ${pct(mc.ddMed, 0)}`}
          tone={mc.ruin > 0.05 ? 'bad' : mc.ruin > 0.01 ? 'warn' : 'good'}
        />
      </Kpis>

      <Verdict
        tone={tone}
        title={
          s.liqFirst
            ? 'The exchange closes you before your stop does'
            : s.edgeR <= 0
              ? 'There is no edge here, only variance'
              : mc.ruin > 0.05
                ? 'Positive edge, but sized to blow up'
                : p.riskPct > halfKelly
                  ? 'Above half-Kelly: more pain than growth'
                  : 'Sized to survive the bad runs'
        }
      >
        {s.liqFirst
          ? `At ${p.leverage}× isolated, liquidation sits at ${usd(s.liq, true)}, above the stop at ${usd(s.stop, true)}. Lower leverage to ${Math.floor(1 / (p.stopPct + 0.005 + 0.002))}× or tighten the stop.`
          : s.edgeR <= 0
            ? `${pct(p.winRate, 0)} at ${p.rr.toFixed(1)} R loses ${Math.abs(s.edgeR).toFixed(2)} R a trade after fees. Break-even win rate is ${pct((1 + s.feeR) / (p.rr + 1), 1)}.`
            : `Median path ends at ${usd(mc.endMed * p.account)} after ${p.trades} trades; ${pct(mc.lossShare, 0)} of paths end below the start. One in twenty sees a ${pct(mc.dd95, 0)} drawdown.`}
      </Verdict>

      <ChartFrame
        title="400 possible futures"
        sub="Equity after each trade: median, middle half, and 90% of paths"
        legend={[{ name: 'Median', slot: 1 }]}
        table={{
          head: ['Trade', 'p5', 'Median', 'p95'],
          rows: x
            .filter((t) => t % 20 === 0)
            .map((t) => [
              t,
              usd(mc.fan.p5[t] * p.account),
              usd(mc.fan.p50[t] * p.account),
              usd(mc.fan.p95[t] * p.account),
            ]),
        }}
      >
        <LineChart
          x={x}
          bands={[
            { slot: 1, lo: eq(mc.fan.p5), hi: eq(mc.fan.p95), opacity: 0.08 },
            { slot: 1, lo: eq(mc.fan.p25), hi: eq(mc.fan.p75), opacity: 0.16 },
          ]}
          series={[{ name: 'Median', slot: 1, y: eq(mc.fan.p50) }]}
          xFmt={(v) => `#${v}`}
          yFmt={(v) => usd(v)}
          refY={[{ at: p.account, label: 'start' }]}
        />
      </ChartFrame>

      <ChartFrame
        title="Ruin by size"
        sub="Chance of a 50% drawdown at each risk-per-trade, same strategy. Yours is highlighted."
      >
        <Columns
          cols={curve.map((c, i) => ({
            label: pct(c.r, c.r < 0.01 ? 2 : 1),
            value: c.ruin,
            slot: 1,
            muted: i !== near,
            tip: `ruin ${pct(c.ruin, 1)} · median end ${usd(c.endMed * p.account)}`,
          }))}
          fmt={(v) => pct(v, 0)}
          height={180}
        />
      </ChartFrame>
    </ToolFrame>
  )
}
