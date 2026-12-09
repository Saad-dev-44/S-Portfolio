'use client'
import { META } from './meta'
import { useMemo, useState } from 'react'
import { forecast, STAGES, type Deal, type Stage } from './models/pipeline'
import { BarList, ChartFrame, Columns } from './kit/Chart'
import { Group, Kpi, Kpis, Slider, ToolFrame, Verdict, csv } from './kit/Ui'
import { pct, usd } from './fmt'

const meta = META.pipeline

const DEALS: Deal[] = [
  { id: 'd1', name: 'Atlas Logistics', value: 60000, stage: 'Commit', slip: 0.05 },
  { id: 'd2', name: 'Northwind Health', value: 120000, stage: 'Negotiation', slip: 0.2 },
  { id: 'd3', name: 'Kestrel Fintech', value: 45000, stage: 'Proposal', slip: 0.1 },
  { id: 'd4', name: 'Orion Retail Group', value: 200000, stage: 'Qualified', slip: 0.3 },
  { id: 'd5', name: 'Saffron Studios', value: 28000, stage: 'Proposal', slip: 0.15 },
  { id: 'd6', name: 'Meridian Energy', value: 85000, stage: 'Discovery', slip: 0.35 },
  { id: 'd7', name: 'Juniper Legal', value: 36000, stage: 'Negotiation', slip: 0.1 },
]

const PRESETS: { name: string; deals: Deal[]; quota: number; closed: number }[] = [
  { name: 'Mid-quarter, on track', deals: DEALS, quota: 300000, closed: 90000 },
  {
    name: 'Whale-dependent',
    deals: [{ id: 'w', name: 'Titan Holdings', value: 400000, stage: 'Negotiation', slip: 0.35 }, ...DEALS.slice(4)],
    quota: 450000,
    closed: 60000,
  },
  {
    name: 'Wide and early',
    deals: DEALS.map((d) => ({ ...d, stage: 'Qualified' as Stage })),
    quota: 300000,
    closed: 40000,
  },
]

let seq = 100

export default function Pipeline() {
  const [deals, setDeals] = useState<Deal[]>(DEALS)
  const [quota, setQuota] = useState(300000)
  const [closed, setClosed] = useState(90000)
  const f = useMemo(() => forecast(deals, quota, closed), [deals, quota, closed])
  const edit = (id: string, patch: Partial<Deal>) =>
    setDeals((ds) => ds.map((d) => (d.id === id ? { ...d, ...patch } : d)))

  const tone = f.pHit >= 0.7 ? 'good' : f.pHit >= 0.4 ? 'warn' : 'bad'
  const qIdx = f.hist.length ? (quota - f.hist[0].x0) / (f.hist[0].x1 - f.hist[0].x0) : 0
  const swing = f.swing.slice(0, 5)
  const top = swing[0]

  return (
    <ToolFrame
      meta={meta}
      presets={PRESETS.map((x) => x.name)}
      onPreset={(i) => {
        setDeals(PRESETS[i].deals)
        setQuota(PRESETS[i].quota)
        setClosed(PRESETS[i].closed)
      }}
      onReset={() => {
        setDeals(DEALS)
        setQuota(300000)
        setClosed(90000)
      }}
      exportData={() => ({
        name: 'pipeline-forecast.csv',
        type: 'text/csv',
        text: csv([
          ['deal', 'value', 'stage', 'slip', 'win_prob_in_quarter', 'weighted', 'swing_on_quota_odds'],
          ...f.swing.map((s) => [
            s.d.name,
            s.d.value,
            s.d.stage,
            s.d.slip,
            s.p.toFixed(3),
            s.weighted.toFixed(0),
            s.swing.toFixed(3),
          ]),
        ]),
      })}
      inputs={
        <>
          <Group title="Quarter">
            <Slider
              label="Quota"
              value={quota}
              min={50000}
              max={2000000}
              step={5000}
              fmt={(v) => usd(v)}
              onChange={setQuota}
            />
            <Slider
              label="Closed-won so far"
              value={closed}
              min={0}
              max={1000000}
              step={5000}
              fmt={(v) => usd(v)}
              onChange={setClosed}
            />
          </Group>
          <Group title="Stage win rates">
            <ul className="k-list">
              {STAGES.map((s) => (
                <li key={s.id}>
                  <span>
                    <b>{s.id}</b> {pct(s.p, 0)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="k-note">
              Calibrate these to your own last four quarters. Slip is the chance a won deal lands next quarter.
            </p>
          </Group>
        </>
      }
    >
      <Kpis>
        <Kpi big label="Chance of hitting quota" value={pct(f.pHit, 0)} tone={tone} />
        <Kpi label="Likely landing" value={usd(f.p50)} sub={`80% between ${usd(f.p10)} and ${usd(f.p90)}`} />
        <Kpi
          label="Coverage"
          value={`${f.coverage.toFixed(1)}×`}
          sub={`open pipeline on ${usd(f.gap)} gap`}
          tone={f.coverage >= 3 ? 'good' : f.coverage >= 2 ? 'warn' : 'bad'}
        />
        <Kpi label="Weighted forecast" value={usd(f.weighted)} sub="stage-weighted, incl. closed" />
      </Kpis>

      <Verdict
        tone={tone}
        title={
          f.pHit >= 0.7
            ? 'Call it: the quarter is likely'
            : f.pHit >= 0.4
              ? 'A coin flip. It hinges on a few deals.'
              : 'Behind. Commit only to the floor.'
        }
      >
        {top
          ? `${top.d.name} decides it: won, the odds are ${pct(Math.min(1, f.pHit + (1 - top.p) * top.swing), 0)}; lost, ${pct(Math.max(0, f.pHit - top.p * top.swing), 0)}. Put the senior time there, and commit ${usd(f.p10)} to the board: that lands 9 quarters in 10.`
          : 'Add the open deals to see what decides the quarter.'}
      </Verdict>

      <ChartFrame
        title="4,000 simulated quarters"
        sub="Where the quarter lands. Bars right of the line hit quota."
        table={{ head: ['From', 'To', 'Quarters'], rows: f.hist.map((h) => [usd(h.x0), usd(h.x1), h.n]) }}
      >
        <Columns
          cols={f.hist.map((h) => ({
            label: usd(h.x0),
            value: h.n / 4000,
            slot: 1,
            muted: h.x1 <= quota,
            tip: `${usd(h.x0)} – ${usd(h.x1)} · ${pct(h.n / 4000, 1)} of quarters`,
          }))}
          fmt={(v) => pct(v, 0)}
          refX={{ at: Math.max(0, Math.min(f.hist.length, qIdx)), label: 'quota' }}
          height={200}
        />
      </ChartFrame>

      <ChartFrame
        title="Deals that decide the quarter"
        sub="How much winning each deal raises the chance of quota, in points"
      >
        <BarList
          items={swing.map((s, i) => ({
            label: s.d.name,
            value: s.swing * 100,
            slot: 1,
            muted: i > 1,
            note: `${s.d.stage} · ${usd(s.d.value)} · ${pct(s.p, 0)} to close this quarter`,
          }))}
          fmt={(v) => `+${v.toFixed(0)} pts`}
        />
      </ChartFrame>

      <div className="kc">
        <div className="kc__h">
          <div className="kc__t">
            <b>Open deals</b>
            <span>Edit anything: the forecast reruns as you type.</span>
          </div>
        </div>
        <div className="k-scroll">
          <table className="k-table">
            <thead>
              <tr>
                <th>Account</th>
                <th>Value</th>
                <th>Stage</th>
                <th>Slip</th>
                <th className="num">Close %</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {deals.map((d) => {
                const s = f.swing.find((x) => x.d.id === d.id)
                return (
                  <tr key={d.id}>
                    <td>
                      <input
                        className="k-input"
                        value={d.name}
                        onChange={(e) => edit(d.id, { name: e.target.value })}
                        aria-label="Account"
                      />
                    </td>
                    <td style={{ minWidth: 110 }}>
                      <input
                        className="k-input"
                        type="number"
                        step={1000}
                        value={d.value}
                        onChange={(e) => edit(d.id, { value: Math.max(0, +e.target.value || 0) })}
                        aria-label="Value"
                      />
                    </td>
                    <td>
                      <select
                        className="k-input"
                        value={d.stage}
                        onChange={(e) => edit(d.id, { stage: e.target.value as Stage })}
                        aria-label="Stage"
                      >
                        {STAGES.map((st) => (
                          <option key={st.id}>{st.id}</option>
                        ))}
                      </select>
                    </td>
                    <td style={{ minWidth: 90 }}>
                      <select
                        className="k-input"
                        value={d.slip}
                        onChange={(e) => edit(d.id, { slip: +e.target.value })}
                        aria-label="Slip risk"
                      >
                        {[0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5].map((v) => (
                          <option key={v} value={v}>
                            {pct(v, 0)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="num">{pct(s?.p ?? 0, 0)}</td>
                    <td>
                      <button
                        className="k-x"
                        onClick={() => setDeals((ds) => ds.filter((x) => x.id !== d.id))}
                        aria-label={`Remove ${d.name}`}
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <button
          className="k-add"
          style={{ marginTop: 10 }}
          onClick={() =>
            setDeals((ds) => [
              ...ds,
              { id: `n${++seq}`, name: 'New deal', value: 25000, stage: 'Discovery', slip: 0.2 },
            ])
          }
        >
          + Add deal
        </button>
      </div>
    </ToolFrame>
  )
}
