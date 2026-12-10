'use client'
import { useDeferredValue, useMemo, useState } from 'react'
import { money, num, pct } from '@/lib/format'
import { Field, Line, Yours, type Report } from '../lab/Yours'
import { COMPANY_DEFAULTS, companyOdds, type CompanyInputs } from './yours'

const months = (m: number) => (m > 36 ? 'beyond 36 months' : `${m} months`)

/** Cash over 36 months: the bad tenth, the middle, the good tenth. */
function Fan({ bands }: { bands: [number, number, number][] }) {
  const W = 500
  const H = 150
  const max = Math.max(1, ...bands.map((b) => b[2]))
  const min = Math.min(0, ...bands.map((b) => b[0]))
  const x = (m: number) => (m / (bands.length - 1)) * W
  const y = (v: number) => H - ((v - min) / (max - min)) * H
  const line = (k: 0 | 1 | 2) => bands.map((b, m) => `${m ? 'L' : 'M'}${x(m).toFixed(1)},${y(b[k]).toFixed(1)}`).join('')
  const area = `${line(2)}${bands
    .map((b, m) => [m, b] as const)
    .reverse()
    .map(([m, b]) => `L${x(m).toFixed(1)},${y(b[0]).toFixed(1)}`)
    .join('')}Z`
  return (
    <svg className="yours-fan" viewBox={`0 0 ${W} ${H + 18}`} role="img" aria-label="Cash over the next 36 months, range of futures">
      <path d={area} fill="var(--accent)" opacity="0.14" />
      <path d={line(1)} fill="none" stroke="var(--accent)" strokeWidth="2" />
      <path d={line(0)} fill="none" stroke="var(--bad)" strokeWidth="1" strokeDasharray="4 3" />
      <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="var(--ink)" strokeOpacity="0.35" />
      {[0, 12, 24, 36].map((m) => (
        <text key={m} x={Math.min(W - 14, x(m) + 2)} y={H + 14} fontSize="11" fill="var(--dim)">
          {m ? `m${m}` : 'now'}
        </text>
      ))}
    </svg>
  )
}

export function BoardroomYours({ onSend }: { onSend: (note: string) => void }) {
  const [i, setI] = useState<CompanyInputs>(COMPANY_DEFAULTS)
  const set = (k: keyof CompanyInputs) => (v: number) => setI((x) => ({ ...x, [k]: v }))
  const d = useDeferredValue(i)
  const r = useMemo(() => companyOdds(d), [d])
  const lean = useMemo(() => (d.hires ? companyOdds({ ...d, hires: 0 }) : null), [d])

  const verdict =
    r.p24 <= 0.1
      ? 'Safe for two years in nine futures out of ten. The question is not survival, it is how fast you can go.'
      : r.p24 <= 0.35
        ? `One future in ${Math.round(1 / r.p24)} runs out of cash within two years. Plan the raise now, not when it shows.`
        : `In ${pct(r.p24, 0)} of futures the cash is gone within two years. This plan needs changing before the next hire.`

  const report = (): Report => ({
    title: 'Runway and raise plan',
    subtitle: `${money(i.cash)} in the bank, ${money(i.revenue)} monthly revenue, ${num(1000)} futures`,
    big: [
      ['Out of cash in 12 mo', pct(r.p12, 0)],
      ['Out of cash in 24 mo', pct(r.p24, 0)],
      ['Median runway', months(r.runway[1])],
      ['Start raising', r.raiseBy === null ? 'no rush' : r.raiseBy === 0 ? 'now' : `in ${r.raiseBy} months`],
    ],
    sections: [
      {
        h: 'Your inputs',
        rows: [
          ['Cash', money(i.cash)],
          ['Revenue / month', money(i.revenue)],
          ['Growth / month', `${i.growth}% ± ${i.growthSd} pts`],
          ['Churn / month', `${i.churn}%`],
          ['Gross margin', `${i.margin}%`],
          ['Operating costs / month', money(i.opex)],
          ['Planned hires', `${i.hires} at ${money(i.hireCost)} from month ${i.hireMonth}`],
        ],
      },
      {
        h: 'What the futures say',
        rows: [
          ['Burn this month', money(r.burn)],
          ['Runway, bad tenth / median / good tenth', `${months(r.runway[0])} / ${months(r.runway[1])} / ${months(r.runway[2])}`],
          ['Out of cash within 36 months', pct(r.p36, 0)],
          ['Extra cash for a safe 24 months', r.need ? money(r.need) : 'none needed'],
          ...(lean ? [['Out of cash in 24 mo without the hires', pct(lean.p24, 0)] as [string, string]] : []),
        ],
      },
    ],
    notes: [
      'Each future draws its own growth rate from the range you gave, plus month-to-month noise. 1,000 futures.',
      '"Start raising" plans for the bad-but-plausible future (one in five) and allows nine months, because a round takes about six.',
      '"Safe" means at most one future in ten runs out of cash within 24 months.',
    ],
  })

  return (
    <Yours
      title="Your next 36 months"
      intro="Your cash, your growth and how unsure you are of it. A thousand futures in under a second: the odds of running out, when to start raising, and what the hires do to both."
      inputs={
        <>
          <Field label="Cash in the bank" pre="$" value={i.cash} onChange={set('cash')} min={0} step={100000} />
          <Field label="Revenue this month" pre="$" value={i.revenue} onChange={set('revenue')} min={0} step={10000} />
          <Field label="Growth a month" post="%" value={i.growth} onChange={set('growth')} step={0.5} />
          <Field label="Give or take" post="pts" value={i.growthSd} onChange={set('growthSd')} min={0} step={0.5} hint="how unsure you are" />
          <Field label="Churn a month" post="%" value={i.churn} onChange={set('churn')} min={0} step={0.1} />
          <Field label="Gross margin" post="%" value={i.margin} onChange={set('margin')} min={0} max={100} />
          <Field label="Operating costs a month" pre="$" value={i.opex} onChange={set('opex')} min={0} step={10000} />
          <Field label="Hires planned" value={i.hires} onChange={set('hires')} min={0} step={1} />
          <Field label="Cost per hire a month" pre="$" value={i.hireCost} onChange={set('hireCost')} min={0} step={1000} />
          <Field label="Hires start in month" value={i.hireMonth} onChange={set('hireMonth')} min={0} max={36} step={1} />
        </>
      }
      result={
        <>
          <div className="yours__big">
            <div className={r.p24 > 0.35 ? 'is-bad' : r.p24 > 0.1 ? 'is-warn' : 'is-good'}>
              <span>Out of cash in 24 mo</span>
              <b>{pct(r.p24, 0)}</b>
            </div>
            <div className="is-accent">
              <span>Median runway</span>
              <b>{r.runway[1] > 36 ? '36+ mo' : `${r.runway[1]} mo`}</b>
            </div>
            <div>
              <span>Start raising</span>
              <b>{r.raiseBy === null ? 'No rush' : r.raiseBy === 0 ? 'Now' : `Month ${r.raiseBy}`}</b>
            </div>
          </div>
          <Fan bands={r.bands} />
          <Line k="Burn this month" v={money(r.burn)} tone={r.burn > 0 ? 'warn' : 'good'} />
          <Line k="Out of cash within 12 months" v={pct(r.p12, 0)} tone={r.p12 > 0.05 ? 'bad' : undefined} />
          <Line
            k="Extra cash for a safe 24 months"
            v={r.need ? money(r.need) : 'None needed'}
            tone={r.need ? 'warn' : 'good'}
            note="The smallest raise that leaves at most one future in ten out of cash by month 24."
          />
          {lean && (
            <Line
              k={`Without the ${i.hires} hires`}
              v={`${pct(lean.p24, 0)} out of cash in 24 mo`}
              note={
                lean.p24 < r.p24
                  ? `The hires add ${pct(r.p24 - lean.p24, 0)} of risk. Worth it only if they move growth by more than you assumed.`
                  : 'The hires pay for themselves in your numbers.'
              }
            />
          )}
          <p className="yours__say">{verdict}</p>
        </>
      }
      report={report}
      onSend={onSend}
    />
  )
}
