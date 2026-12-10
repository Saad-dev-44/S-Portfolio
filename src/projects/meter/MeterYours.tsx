'use client'
import { useState } from 'react'
import { money, num, pct } from '@/lib/format'
import { Toggle } from '../lab/Lab'
import { Field, Line, Yours, type Report } from '../lab/Yours'
import { audit, METER_DEFAULTS, meterLeak, parseEvents, sampleEvents, type MeterInputs } from './yours'

export function MeterYours({ onSend }: { onSend: (note: string) => void }) {
  const [i, setI] = useState<MeterInputs>(METER_DEFAULTS)
  const [csv, setCsv] = useState('')
  const set = (k: keyof MeterInputs) => (v: number) => setI((x) => ({ ...x, [k]: v }))
  const r = meterLeak(i)
  const rows = csv ? parseEvents(csv) : []
  const a = rows.length ? audit(rows) : null

  const load = (f: File | undefined) => {
    if (!f) return
    void f.slice(0, 5_000_000).text().then(setCsv)
  }

  const report = (): Report => ({
    title: 'Billing leak review',
    subtitle: `${money(i.mrr)} MRR, ${i.usageShare}% usage-priced`,
    big: [
      ['Billed twice / yr', money(r.overbilled)],
      ['Never billed / yr', money(r.underbilled)],
      ['Total leak / yr', money(r.total)],
      ['Of annual revenue', pct(r.share)],
    ],
    sections: [
      {
        h: 'Where it leaks',
        rows: [
          ['Retried events counted twice', money(r.overbilled)],
          ['Overage used but not invoiced', money(r.unbilledOverage)],
          ['Plan changes without proration', money(r.planLeak)],
        ] as [string, string][],
      },
      ...(a
        ? [
            {
              h: `Audit of ${num(a.events)} of your own events`,
              rows: [
                ['Duplicate events', `${num(a.dupes)}`] as [string, string],
                ['Units billed twice', `${num(a.dupUnits)} of ${num(a.units)} (${pct(a.share)})`] as [string, string],
                ...a.tenants.map(([t, v]): [string, string] => [`Customer ${t}`, `${v.dupes} dupes, ${num(v.units)} units`]),
              ],
            },
          ]
        : []),
    ],
    notes: [
      'Billing twice is the expensive one: it comes back as refunds, disputes and the customers who quietly leave.',
      'Duplicates are counted by the event id within each customer. An event id that repeats is a retry the meter should have ignored.',
      'Assumes an average 40% price gap when a customer changes plan mid-month.',
    ],
  })

  return (
    <Yours
      title="Your billing leak"
      intro="Six numbers give the estimate. Drop a usage export and the same idempotency check the demo runs finds the exact duplicates in it."
      inputs={
        <>
          <Field label="Monthly recurring revenue" pre="$" value={i.mrr} onChange={set('mrr')} min={0} step={10000} />
          <Field label="Usage-priced share" post="%" value={i.usageShare} onChange={set('usageShare')} min={0} max={100} />
          <Field label="Events retried" post="%" value={i.retry} onChange={set('retry')} min={0} max={100} step={0.5} hint="network or client retries" />
          <Field label="Events without an idempotency key" post="%" value={i.noKey} onChange={set('noKey')} min={0} max={100} />
          <Field label="Overage share of usage revenue" post="%" value={i.overage} onChange={set('overage')} min={0} max={100} />
          <Field label="Overage actually invoiced" post="%" value={i.overageBilled} onChange={set('overageBilled')} min={0} max={100} />
          <Field label="Customers changing plan a month" post="%" value={i.planChanges} onChange={set('planChanges')} min={0} max={100} step={0.5} />
          <Toggle label="Plan changes prorated" on={i.prorated} onChange={(v) => setI((x) => ({ ...x, prorated: v }))} />
        </>
      }
      extra={
        <div className="yours__audit">
          <Line k="Exact audit" v={a ? `${num(a.events)} events` : 'optional'} note="Columns: event_id, customer, units. A header line is fine. Stays in your browser." />
          <div className="yours__row">
            <label>
              Upload CSV
              <input type="file" accept=".csv,.tsv,.txt" onChange={(e) => load(e.target.files?.[0])} />
            </label>
            <button onClick={() => setCsv(sampleEvents())}>Use a sample</button>
            {csv && <button onClick={() => setCsv('')}>Clear</button>}
          </div>
          {csv && (
            <textarea className="yours__csv" value={csv.length > 20000 ? csv.slice(0, 20000) : csv} onChange={(e) => setCsv(e.target.value)} spellCheck={false} aria-label="Usage events" />
          )}
          {csv && !rows.length && <p className="yours__err">No rows read. Expected: event_id, customer, units.</p>}
        </div>
      }
      result={
        <>
          <div className="yours__big">
            <div className="is-bad">
              <span>Billed twice / yr</span>
              <b>{money(r.overbilled)}</b>
            </div>
            <div className="is-warn">
              <span>Never billed / yr</span>
              <b>{money(r.underbilled)}</b>
            </div>
            <div className="is-accent">
              <span>Of revenue</span>
              <b>{pct(r.share)}</b>
            </div>
          </div>
          <Line k="Unbilled overage" v={money(r.unbilledOverage)} />
          <Line k="Plan changes without proration" v={money(r.planLeak)} tone={r.planLeak ? 'warn' : 'good'} />
          {a && (
            <>
              <Line
                k={`Duplicates in your ${num(a.events)} events`}
                v={`${num(a.dupes)} · ${pct(a.share)} of units`}
                tone={a.dupes ? 'bad' : 'good'}
                note={a.dupes ? `Hardest hit: ${a.tenants.map(([t, v]) => `${t} (${num(v.units)} units)`).join(', ')}.` : 'No event id repeats. Your meter is doing its job.'}
              />
            </>
          )}
          <p className="yours__say">
            {money(r.total)} a year in both directions. The half you overbill costs more than it shows: it comes back as refunds and as the customers who leave without saying why.
          </p>
        </>
      }
      report={report}
      onSend={onSend}
    />
  )
}
