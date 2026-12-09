'use client'
import { META } from './meta'
import { useMemo, useState } from 'react'
import { powerAt, readout, sampleSize, type ExpIn } from './models/experiment'
import { betaLogPdf } from '../lib/stats'
import { ChartFrame, LineChart } from './kit/Chart'
import { Group, Kpi, Kpis, Segmented, Slider, Tabs, ToolFrame, Verdict, csv } from './kit/Ui'
import { num, pct, si } from './fmt'

const meta = META.experiment

const BASE: ExpIn = { base: 0.04, mde: 0.1, alpha: 0.05, power: 0.8, daily: 8000, split: 1, arms: 2 }
type Obs = { nA: number; cA: number; nB: number; cB: number }
const OBS: Obs = { nA: 24000, cA: 960, nB: 24000, cB: 1056 }

const PRESETS: { name: string; v: Partial<ExpIn>; o?: Obs }[] = [
  {
    name: 'Checkout button, big store',
    v: { base: 0.032, mde: 0.05, daily: 60000 },
    o: { nA: 180000, cA: 5760, nB: 180000, cB: 6050 },
  },
  {
    name: 'Pricing page, B2B',
    v: { base: 0.018, mde: 0.25, daily: 1200 },
    o: { nA: 9000, cA: 162, nB: 9000, cB: 189 },
  },
  {
    name: 'Onboarding email, 3 variants',
    v: { base: 0.22, mde: 0.08, daily: 3000, arms: 3 },
    o: { nA: 6000, cA: 1320, nB: 6000, cB: 1400 },
  },
  {
    name: 'Underpowered (too early)',
    v: { base: 0.04, mde: 0.05, daily: 1500 },
    o: { nA: 1200, cA: 44, nB: 1200, cB: 58 },
  },
]

type Tab = 'plan' | 'read'

export default function Experiment() {
  const [p, setP] = useState<ExpIn>(BASE)
  const [o, setO] = useState<Obs>(OBS)
  const [tab, setTab] = useState<Tab>('plan')
  const set =
    <K extends keyof ExpIn>(k: K) =>
    (v: ExpIn[K]) =>
      setP((s) => ({ ...s, [k]: v }))
  const setOb = (k: keyof Obs) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setO((s) => ({ ...s, [k]: Math.max(0, Math.round(+e.target.value || 0)) }))

  const ss = useMemo(() => sampleSize(p), [p])
  const horizon = Math.max(14, Math.min(120, Math.ceil(ss.days * 1.8)))
  const days = useMemo(() => Array.from({ length: horizon }, (_, i) => i + 1), [horizon])
  const [curve, half] = useMemo(() => {
    const n = (d: number) => (d * p.daily * p.split) / p.arms
    return [days.map((d) => powerAt(p, n(d), p.mde)), days.map((d) => powerAt(p, n(d), p.mde / 2))]
  }, [days, p])
  // smallest lift detectable in two weeks
  const mde14 = useMemo(() => {
    let lo = 0.001
    let hi = 5
    for (let i = 0; i < 50; i++) {
      const m = (lo + hi) / 2
      if (powerAt(p, (14 * p.daily * p.split) / p.arms, m) < p.power) lo = m
      else hi = m
    }
    return hi
  }, [p])

  const rd = useMemo(() => readout(o.nA, o.cA, o.nB, o.cB), [o])
  const post = useMemo(() => {
    const aA = 1 + o.cA
    const bA = 1 + o.nA - o.cA
    const aB = 1 + o.cB
    const bB = 1 + o.nB - o.cB
    const sd = (a: number, b: number) => Math.sqrt((a * b) / ((a + b) ** 2 * (a + b + 1)))
    const lo = Math.max(0, Math.min(aA / (aA + bA) - 4.5 * sd(aA, bA), aB / (aB + bB) - 4.5 * sd(aB, bB)))
    const hi = Math.min(1, Math.max(aA / (aA + bA) + 4.5 * sd(aA, bA), aB / (aB + bB) + 4.5 * sd(aB, bB)))
    const xs = Array.from({ length: 121 }, (_, i) => lo + ((hi - lo) * i) / 120)
    return { xs, a: xs.map((x) => Math.exp(betaLogPdf(x, aA, bA))), b: xs.map((x) => Math.exp(betaLogPdf(x, aB, bB))) }
  }, [o])

  const long = ss.days > 28
  const decide = rd.pBbeatsA >= 0.95 && rd.lossIfB < 0.001 ? 'ship' : rd.pBbeatsA <= 0.05 ? 'kill' : 'wait'
  const pctDays = (d: number) => (d < 1 ? '< 1 day' : `${num(d, d < 10 ? 1 : 0)} days`)

  return (
    <ToolFrame
      meta={meta}
      presets={PRESETS.map((x) => x.name)}
      onPreset={(i) => {
        setP({ ...BASE, ...PRESETS[i].v })
        if (PRESETS[i].o) setO(PRESETS[i].o!)
      }}
      onReset={() => {
        setP(BASE)
        setO(OBS)
      }}
      exportData={() => ({
        name: 'test-plan.csv',
        type: 'text/csv',
        text: csv([
          ['field', 'value'],
          ['baseline', p.base],
          ['mde_relative', p.mde],
          ['alpha', p.alpha],
          ['power', p.power],
          ['arms', p.arms],
          ['per_arm', ss.perArm],
          ['total', ss.total],
          ['days', ss.days.toFixed(1)],
          ['p_b_beats_a', rd.pBbeatsA.toFixed(4)],
          ['expected_loss_if_b', rd.lossIfB.toFixed(6)],
        ]),
      })}
      inputs={
        tab === 'plan' ? (
          <>
            <Group title="Metric">
              <Slider
                label="Baseline conversion"
                value={p.base}
                min={0.002}
                max={0.6}
                step={0.001}
                fmt={(v) => pct(v, 1)}
                onChange={set('base')}
              />
              <Slider
                label="Smallest lift worth finding"
                value={p.mde}
                min={0.01}
                max={0.5}
                step={0.005}
                fmt={(v) => `+${pct(v, 1)}`}
                onChange={set('mde')}
                hint="relative: +10% of 4% is 4.4%"
              />
            </Group>
            <Group title="Rigour">
              <Segmented
                label="Significance"
                value={String(p.alpha) as '0.1' | '0.05' | '0.01'}
                options={[
                  { id: '0.1', label: '90%' },
                  { id: '0.05', label: '95%' },
                  { id: '0.01', label: '99%' },
                ]}
                onChange={(v) => set('alpha')(+v)}
              />
              <Segmented
                label="Power"
                value={String(p.power) as '0.8' | '0.9'}
                options={[
                  { id: '0.8', label: '80%' },
                  { id: '0.9', label: '90%' },
                ]}
                onChange={(v) => set('power')(+v)}
              />
              <Slider label="Arms (incl. control)" value={p.arms} min={2} max={5} onChange={set('arms')} />
            </Group>
            <Group title="Traffic">
              <Slider
                label="Visitors / day"
                value={p.daily}
                min={100}
                max={200000}
                step={100}
                fmt={si}
                onChange={set('daily')}
              />
              <Slider
                label="Share in the test"
                value={p.split}
                min={0.1}
                max={1}
                step={0.05}
                fmt={(v) => pct(v, 0)}
                onChange={set('split')}
              />
            </Group>
          </>
        ) : (
          <>
            <Group title="Control (A)">
              <label className="ks">
                <span className="ks__h">Visitors</span>
                <input className="k-input" type="number" value={o.nA} onChange={setOb('nA')} />
              </label>
              <label className="ks">
                <span className="ks__h">Conversions</span>
                <input className="k-input" type="number" value={o.cA} onChange={setOb('cA')} />
              </label>
            </Group>
            <Group title="Variant (B)">
              <label className="ks">
                <span className="ks__h">Visitors</span>
                <input className="k-input" type="number" value={o.nB} onChange={setOb('nB')} />
              </label>
              <label className="ks">
                <span className="ks__h">Conversions</span>
                <input className="k-input" type="number" value={o.cB} onChange={setOb('cB')} />
              </label>
            </Group>
          </>
        )
      }
    >
      <Tabs
        tabs={[
          { id: 'plan', label: 'Plan the test' },
          { id: 'read', label: 'Read the result' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'plan' ? (
        <>
          <Kpis>
            <Kpi big label="Per arm" value={si(ss.perArm, 1)} sub={`${si(ss.total, 1)} visitors in total`} />
            <Kpi
              label="Duration"
              value={pctDays(ss.days)}
              sub={`at ${si(p.daily * p.split)} / day in the test`}
              tone={long ? 'warn' : 'good'}
            />
            <Kpi label="Detects" value={`${pct(ss.p1, 2)} → ${pct(ss.p2, 2)}`} sub={`+${pct(p.mde, 1)} relative`} />
            <Kpi label="Two-week MDE" value={`+${pct(mde14, 1)}`} sub="smallest lift findable in 14 days" />
          </Kpis>
          <Verdict
            tone={long ? 'warn' : 'good'}
            title={
              long
                ? `This test needs ${pctDays(ss.days)}. Seasonality will move more than your variant.`
                : `Run it for ${Math.max(7, Math.ceil(ss.days))} days, and do not peek.`
            }
          >
            {long
              ? `Test a bolder change (two-week MDE is +${pct(mde14, 0)}), send more traffic, or measure a higher-funnel metric with a bigger baseline.`
              : `Minimum one full week to cover weekday cycles. ${p.arms > 2 ? `Significance is split across ${p.arms - 1} comparisons (Bonferroni). ` : ''}Stopping early when it "looks significant" inflates false positives several-fold.`}
          </Verdict>
          <ChartFrame
            title="Chance of detecting the lift, by day"
            sub="Power if the true lift is your MDE, and if it is half that"
            legend={[
              { name: `+${pct(p.mde, 0)} lift`, slot: 1 },
              { name: `+${pct(p.mde / 2, 1)} lift`, slot: 2, dashed: true },
            ]}
            table={{
              head: ['Day', `Power (+${pct(p.mde, 0)})`, `Power (+${pct(p.mde / 2, 1)})`],
              rows: days
                .filter((d) => d % 7 === 0 || d === 1)
                .map((d) => [d, pct(curve[d - 1], 0), pct(half[d - 1], 0)]),
            }}
          >
            <LineChart
              x={days}
              series={[
                { name: `+${pct(p.mde, 0)} lift`, slot: 1, y: curve, area: true },
                { name: `+${pct(p.mde / 2, 1)} lift`, slot: 2, y: half, dashed: true },
              ]}
              xFmt={(v) => `day ${v}`}
              yFmt={(v) => pct(v, 0)}
              yMin={0}
              yMax={1}
              refY={[{ at: p.power, label: `${pct(p.power, 0)} power` }]}
            />
          </ChartFrame>
        </>
      ) : (
        <>
          <Kpis>
            <Kpi
              big
              label="P(B beats A)"
              value={pct(rd.pBbeatsA, 1)}
              tone={rd.pBbeatsA >= 0.95 ? 'good' : rd.pBbeatsA <= 0.05 ? 'bad' : 'warn'}
            />
            <Kpi
              label="Lift"
              value={`${rd.liftMed >= 0 ? '+' : ''}${pct(rd.liftMed, 1)}`}
              sub={`95% ${pct(rd.liftLo, 1)} to ${pct(rd.liftHi, 1)}`}
            />
            <Kpi label="Risk if you ship B" value={pct(rd.lossIfB, 3)} sub="expected conversion lost if wrong" />
            <Kpi label="Rates" value={`${pct(rd.rateA, 2)} → ${pct(rd.rateB, 2)}`} />
          </Kpis>
          <Verdict
            tone={decide === 'ship' ? 'good' : decide === 'kill' ? 'bad' : 'warn'}
            title={decide === 'ship' ? 'Ship B' : decide === 'kill' ? 'Keep A, kill B' : 'Not yet. Keep it running.'}
          >
            {decide === 'ship'
              ? `B wins with ${pct(rd.pBbeatsA, 1)} probability, and if it is wrong the expected cost is ${pct(rd.lossIfB, 3)} of conversion: below the 0.1% threshold.`
              : decide === 'kill'
                ? `B is worse with ${pct(1 - rd.pBbeatsA, 1)} probability.`
                : `The lift interval still spans ${pct(rd.liftLo, 1)} to ${pct(rd.liftHi, 1)}. Collect until the planned ${si(ss.perArm)} per arm.`}
          </Verdict>
          <ChartFrame
            title="What we now believe about each rate"
            sub="Posterior distributions, flat prior. Overlap is uncertainty."
            legend={[
              { name: 'A · control', slot: 1 },
              { name: 'B · variant', slot: 2 },
            ]}
            table={{
              head: ['Rate', 'A density', 'B density'],
              rows: post.xs
                .filter((_, i) => i % 10 === 0)
                .map((x, i) => [pct(x, 2), num(post.a[i * 10], 1), num(post.b[i * 10], 1)]),
            }}
          >
            <LineChart
              x={post.xs}
              series={[
                { name: 'A · control', slot: 1, y: post.a, area: true },
                { name: 'B · variant', slot: 2, y: post.b, area: true },
              ]}
              xFmt={(v) => pct(v, 2)}
              yFmt={() => ''}
              zero
            />
          </ChartFrame>
        </>
      )}
    </ToolFrame>
  )
}
