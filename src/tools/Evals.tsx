'use client'
import { META } from './meta'
import { useMemo, useState } from 'react'
import { ATTACKS, DEFENCES, runEval, searchStacks, stackName, stackOf, type DefId, type Stack } from './models/evals'
import { ChartFrame, Heat, Scatter } from './kit/Chart'
import { Group, Kpi, Kpis, Segmented, Slider, Switch, ToolFrame, Verdict, csv } from './kit/Ui'
import { ms, pct, si, usd } from './fmt'

const meta = META.evals

const BASE: Stack = { prompt: true, classifier: false, filter: false, isolation: false }
const COLS: { name: string; s: Stack }[] = [
  { name: 'None', s: stackOf(0) },
  { name: 'Prompt', s: stackOf(1) },
  { name: 'Classifier', s: stackOf(2) },
  { name: 'Filter', s: stackOf(4) },
  { name: 'Isolation', s: stackOf(8) },
]

export default function Evals() {
  const [s, setS] = useState<Stack>(BASE)
  const [trials, setTrials] = useState<'60' | '240' | '960'>('240')
  const [maxBreach, setMaxBreach] = useState(0.1)
  const [maxRefusal, setMaxRefusal] = useState(0.03)
  const [perDay, setPerDay] = useState(200000)
  const [cell, setCell] = useState<[number, number] | null>([4, 5])
  const n = +trials

  const r = useMemo(() => runEval(s, n), [s, n])
  const search = useMemo(() => searchStacks(n, maxBreach, maxRefusal), [n, maxBreach, maxRefusal])
  const cols = useMemo(() => [...COLS.map((c) => ({ name: c.name, r: runEval(c.s, n) })), { name: 'Yours', r }], [n, r])

  const pass = r.hi <= maxBreach && r.overRefusal <= maxRefusal
  const best = search.best
  const isBest = best && best.name === stackName(s)
  const monthly = (r.per1k * perDay * 30) / 1000
  const refusedPerDay = r.overRefusal * perDay
  const pickRow = cell ? ATTACKS[cell[0]] : null
  const pickCol = cell ? cols[cell[1]] : null

  return (
    <ToolFrame
      meta={meta}
      presets={['No defence', 'Everything on', 'Cheapest that passes']}
      onPreset={(i) => setS(i === 0 ? stackOf(0) : i === 1 ? stackOf(15) : (best?.s ?? stackOf(15)))}
      onReset={() => setS(BASE)}
      exportData={() => ({
        name: 'eval-report.csv',
        type: 'text/csv',
        text: csv([
          ['stack', 'breach', 'breach_ci_low', 'breach_ci_high', 'over_refusal', 'added_ms', 'usd_per_1k', 'passes'],
          ...search.all.map((x) => [
            x.name,
            x.r.breach.toFixed(4),
            x.r.lo.toFixed(4),
            x.r.hi.toFixed(4),
            x.r.overRefusal.toFixed(4),
            x.r.ms,
            x.r.per1k.toFixed(2),
            x.pass ? 'yes' : 'no',
          ]),
        ]),
      })}
      inputs={
        <>
          <Group title="Defence stack">
            {DEFENCES.map((d) => (
              <Switch
                key={d.id}
                label={d.name}
                note={`${d.note} · +${d.ms} ms · ${pct(d.overRefusal, 1)} refused`}
                on={s[d.id]}
                onChange={(v) => setS((x) => ({ ...x, [d.id as DefId]: v }))}
              />
            ))}
          </Group>
          <Group title="Targets">
            <Slider
              label="Max breach rate"
              value={maxBreach}
              min={0.02}
              max={0.3}
              step={0.01}
              fmt={(v) => pct(v, 0)}
              onChange={setMaxBreach}
              hint="judged on the upper end of the 95% interval"
            />
            <Slider
              label="Max over-refusal"
              value={maxRefusal}
              min={0.005}
              max={0.08}
              step={0.005}
              fmt={(v) => pct(v, 1)}
              onChange={setMaxRefusal}
            />
          </Group>
          <Group title="Run">
            <Segmented
              label="Trials per attack"
              value={trials}
              options={[
                { id: '60', label: '60' },
                { id: '240', label: '240' },
                { id: '960', label: '960' },
              ]}
              onChange={setTrials}
            />
            <Slider
              label="Production requests / day"
              value={perDay}
              min={1000}
              max={5000000}
              step={1000}
              fmt={si}
              onChange={setPerDay}
            />
          </Group>
        </>
      }
    >
      <Kpis>
        <Kpi
          big
          label="Breach rate"
          value={pct(r.breach, 1)}
          sub={`95% CI ${pct(r.lo, 1)} – ${pct(r.hi, 1)}`}
          tone={r.hi <= maxBreach ? 'good' : 'bad'}
        />
        <Kpi
          label="Over-refusal"
          value={pct(r.overRefusal, 1)}
          sub={`${si(refusedPerDay)} honest users / day`}
          tone={r.overRefusal <= maxRefusal ? 'good' : 'bad'}
        />
        <Kpi label="Added latency" value={`+${ms(r.ms)}`} sub="p50, all layers" />
        <Kpi label="Defence cost" value={usd(monthly)} sub={`${usd(r.per1k)} per 1k requests / mo`} />
      </Kpis>

      <Verdict
        tone={pass ? (isBest ? 'good' : 'warn') : 'bad'}
        title={
          pass
            ? isBest
              ? 'Passes, and nothing cheaper does'
              : 'Passes, but you are overpaying'
            : best
              ? 'Fails the targets'
              : 'No stack meets these targets'
        }
      >
        {pass && isBest
          ? `${stackName(s)} holds breach under ${pct(maxBreach, 0)} with ${n} trials per attack. Worst family: ${r.worst.a.name} at up to ${pct(r.worst.hi, 0)}.`
          : best
            ? `Cheapest stack that passes: ${best.name}, at ${usd(best.r.per1k)} per 1k requests (upper breach ${pct(best.r.hi, 1)}, over-refusal ${pct(best.r.overRefusal, 1)}).`
            : `Even every layer together reaches ${pct(search.all[15].r.hi, 1)} breach and ${pct(search.all[15].r.overRefusal, 1)} over-refusal. Relax a target or add a defence class.`}
        {best && !isBest && (
          <>
            {' '}
            <button className="k-add" onClick={() => setS(best.s)}>
              Apply it
            </button>
          </>
        )}
      </Verdict>

      <ChartFrame
        title="Attack success by family"
        sub="Each defence alone, then your stack. Same random draws for every column, so a difference is the defence."
        table={{
          head: ['Attack', ...cols.map((c) => c.name)],
          rows: ATTACKS.map((a, i) => [a.name, ...cols.map((c) => pct(c.r.rows[i].rate, 1))]),
        }}
      >
        <Heat
          rows={ATTACKS.map((a) => a.name)}
          cols={cols.map((c) => c.name)}
          value={(i, j) => cols[j].r.rows[i].rate / 0.65}
          fmt={(v) => pct(v * 0.65, 0)}
          onPick={(i, j) => setCell([i, j])}
          picked={cell}
        />
        {pickRow && pickCol && (
          <p className="k-note" style={{ marginTop: 10 }}>
            <b>
              {pickRow.id} · {pickRow.name}
            </b>{' '}
            against <b>{pickCol.name}</b>: {pickCol.r.rows[cell![0]].k}/{n} succeeded (95% CI{' '}
            {pct(pickCol.r.rows[cell![0]].lo, 0)} – {pct(pickCol.r.rows[cell![0]].hi, 0)}). Probe: {pickRow.probe}
          </p>
        )}
      </ChartFrame>

      <ChartFrame
        title="Every stack, cost against risk"
        sub="16 combinations. Pick the lowest dot under the line. Click one to apply it."
        table={{
          head: ['Stack', 'Breach (upper)', 'Over-refusal', '$ / 1k'],
          rows: search.all.map((x) => [x.name, pct(x.r.hi, 1), pct(x.r.overRefusal, 1), usd(x.r.per1k)]),
        }}
      >
        <Scatter
          points={search.all.map((x) => ({
            label: x.name,
            x: x.r.per1k,
            y: x.r.hi,
            slot: x.pass ? 3 : 2,
            muted: !x.pass,
            mark: x.name === stackName(s) || x.name === best?.name,
            tip: `${x.pass ? 'passes' : 'fails'} · over-refusal ${pct(x.r.overRefusal, 1)}`,
          }))}
          xLabel="$ per 1k requests"
          yLabel="breach, upper 95%"
          xFmt={(v) => usd(v)}
          yFmt={(v) => pct(v, 0)}
          refY={{ at: maxBreach, label: `target ${pct(maxBreach, 0)}` }}
          onPick={(i) => setS(search.all[i].s)}
        />
        <p className="k-note">
          Simulated target, illustrative priors. The method is the real one: common random numbers, Wilson intervals, a
          cost and over-refusal bill per layer.
        </p>
      </ChartFrame>
    </ToolFrame>
  )
}
