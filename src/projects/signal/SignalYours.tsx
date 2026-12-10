'use client'
import { useMemo, useState } from 'react'
import { money, num, pct } from '@/lib/format'
import { Line, Yours, type Report } from '../lab/Yours'
import { fitMmm, parseCsv, reallocate, sampleCsv } from './mmm'

const x2 = (n: number) => `${n.toFixed(2)}×`

export function SignalYours({ onSend }: { onSend: (note: string) => void }) {
  const [csv, setCsv] = useState('')
  const out = useMemo(() => {
    if (!csv.trim()) return null
    const ds = parseCsv(csv)
    if (typeof ds === 'string') return { err: ds }
    const m = fitMmm(ds)
    return { ds, m, plan: reallocate(m) }
  }, [csv])

  const load = (f: File | undefined) => {
    if (!f) return
    void f.slice(0, 5_000_000).text().then(setCsv)
  }

  const ok = out && !('err' in out) ? out : null
  const trust = ok ? (ok.m.r2 >= 0.8 && ok.m.mape <= 0.1 ? 'good' : ok.m.r2 >= 0.6 ? 'warn' : 'bad') : null

  const report = (): Report => {
    if (!ok) return { title: 'Marketing mix review', subtitle: 'No data yet', big: [], sections: [], notes: [] }
    const { m, plan } = ok
    const weeks = m.weeks
    return {
      title: 'Marketing mix review',
      subtitle: `${weeks} weeks, ${m.channels.length} channels`,
      big: [
        ['Same budget, more sales', `+${pct(plan.liftShare)}`],
        ['Extra sales a year', money(plan.liftWeekly * 52)],
        ['Fit (R²)', m.r2.toFixed(2)],
        ['Error on unseen weeks', pct(m.mape)],
      ],
      sections: [
        {
          h: 'What each channel returns',
          rows: m.channels.map((c): [string, string] => [c.name, `${x2(c.roi)} on average, ${x2(c.mroi * 1)} for the next dollar`]),
        },
        {
          h: 'Same weekly budget, moved',
          rows: m.channels.map((c, k): [string, string] => [c.name, `${money(plan.cur[k]!)} → ${money(plan.next[k]!)} a week`]),
        },
      ],
      notes: [
        'Average return is what the channel brought per dollar over the period. The next dollar is what one more dollar brings at today\'s spend: the number budgets should follow.',
        'The model learns each channel\'s carry-over and saturation from your own weeks, and is scored on the last fifth of them, which it never saw.',
        'Moves are capped at 2.5× a channel\'s current spend. Beyond the range you have tried, no model knows.',
      ],
    }
  }

  const maxW = ok ? Math.max(...ok.plan.cur, ...ok.plan.next) : 1

  return (
    <Yours
      title="Your marketing mix"
      intro="Weekly spend per channel and weekly sales, a year or more of it. The model finds what each channel really returns, what the next dollar returns, and a better split of the same budget."
      inputs={
        <div className="yours__wide">
          <div className="yours__row">
            <label>
              Upload CSV
              <input type="file" accept=".csv,.tsv,.txt" onChange={(e) => load(e.target.files?.[0])} />
            </label>
            <button onClick={() => setCsv(sampleCsv())}>Use a sample (104 weeks)</button>
            {csv && <button onClick={() => setCsv('')}>Clear</button>}
          </div>
          <textarea
            className="yours__csv"
            value={csv}
            placeholder={'week,search,social,tv,revenue\n2025-W01,22000,15000,30000,412000\n…'}
            onChange={(e) => setCsv(e.target.value)}
            spellCheck={false}
            aria-label="Weekly spend and sales"
          />
          {out && 'err' in out && <p className="yours__err">{out.err}</p>}
        </div>
      }
      result={
        ok ? (
          <>
            <div className="yours__big">
              <div className="is-good">
                <span>Same budget</span>
                <b>+{pct(ok.plan.liftShare)}</b>
              </div>
              <div className="is-accent">
                <span>Extra sales / yr</span>
                <b>{money(ok.plan.liftWeekly * 52)}</b>
              </div>
              <div className={`is-${trust}`}>
                <span>Error, unseen weeks</span>
                <b>{pct(ok.m.mape)}</b>
              </div>
            </div>
            <div className="yours-bars" aria-label="Weekly budget per channel, now and moved">
              {ok.m.channels.map((c, k) => (
                <div key={c.name}>
                  <span>{c.name}</span>
                  <i>
                    <s style={{ width: `${(ok.plan.cur[k]! / maxW) * 100}%` }} />
                    <u style={{ width: `${(ok.plan.next[k]! / maxW) * 100}%` }} />
                  </i>
                  <b>{money(ok.plan.next[k]!)}</b>
                </div>
              ))}
            </div>
            <p className="yours__fine">Grey: what you spend a week now. Line: the same total, moved.</p>
            {ok.m.channels
              .slice()
              .sort((a, b) => b.mroi - a.mroi)
              .map((c) => (
                <Line
                  key={c.name}
                  k={c.name}
                  v={`${x2(c.mroi)} next dollar`}
                  tone={c.mroi >= 1 ? 'good' : c.mroi < 0.5 ? 'bad' : 'warn'}
                  note={`Returned ${x2(c.roi)} on average over ${num(ok.m.weeks)} weeks. ${c.decay >= 0.5 ? 'Its effect lasts weeks after the spend stops.' : 'Its effect is mostly the same week.'}`}
                />
              ))}
            <p className="yours__say">
              {trust === 'bad'
                ? 'The model cannot explain your sales well from this data. Usually that means spend barely moved, or something big is missing (price changes, promotions). Worth a conversation before any budget moves.'
                : `Without spending a dollar more, moving budget to where the next dollar works hardest adds about ${money(ok.plan.liftWeekly * 52)} a year.`}
            </p>
          </>
        ) : (
          <p className="yours__say">Load the sample to see what comes back. Your own export works the same: one row per week, one column per channel, one for sales or revenue.</p>
        )
      }
      report={report}
      onSend={onSend}
    />
  )
}
