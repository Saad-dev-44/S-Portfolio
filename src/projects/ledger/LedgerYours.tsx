'use client'
import { useState } from 'react'
import { money, num, pct } from '@/lib/format'
import { Field, Line, Yours, type Report } from '../lab/Yours'
import { LEDGER_DEFAULTS, ledgerBill, type LedgerInputs } from './yours'

const usd2 = (n: number) => `$${n.toFixed(n < 0.1 ? 3 : 2)}`

export function LedgerYours({ onSend }: { onSend: (note: string) => void }) {
  const [i, setI] = useState<LedgerInputs>(LEDGER_DEFAULTS)
  const set = (k: keyof LedgerInputs) => (v: number) => setI((x) => ({ ...x, [k]: v }))
  const r = ledgerBill(i)

  const report = (): Report => ({
    title: 'Settlement cost review',
    subtitle: `${num(i.payments)} payments a month at ${money(i.ticket, false)} average`,
    big: [
      ['Fees today, per year', money(r.todayYear)],
      ['On a batch rail, per year', money(r.railYear)],
      ['Saved per year', money(r.saved)],
      ['Cash freed, once', money(r.freed)],
    ],
    sections: [
      {
        h: 'Today',
        rows: [
          ['Monthly volume', money(r.volume)],
          ['Card fee', `${i.cardPct}% + ${usd2(i.cardFixed)}`],
          ['Cross-border share and fee', `${i.crossBorder}% at ${i.fxPct}%`],
          ['Cost per payment', usd2(r.perPaymentToday)],
          ['Money in transit', `${i.settleDays} days`],
        ],
      },
      {
        h: 'On a batch settlement rail',
        rows: [
          ['Batch every', `${i.batchMinutes} min (${num(r.perBatch)} payments each)`],
          ['Chain cost per year', money(r.chainYear)],
          ['On/off-ramp per year', money(r.rampYear)],
          ['Cost per payment', usd2(r.perPaymentRail)],
          ['Proof for any single payment', `${r.proofHashes} hashes`],
        ],
      },
    ],
    notes: [
      'Chain cost uses the gas a batch and a payment actually take in the live demo, at the gas price and ETH price entered.',
      'The rail does not remove compliance, KYC or chargeback handling. Those stay and are scoped in the X-Ray.',
      '"Cash freed" is the money that stops waiting with intermediaries when settlement goes from days to minutes. It is counted once, not per year.',
    ],
  })

  return (
    <Yours
      title="Your settlement bill"
      intro="Enter what you process today. The same engine that seals the batches in the demo prices yours, at today's gas."
      inputs={
        <>
          <Field label="Payments a month" value={i.payments} onChange={set('payments')} min={0} step={1000} />
          <Field label="Average payment" pre="$" value={i.ticket} onChange={set('ticket')} min={0} />
          <Field label="Card fee" post="%" value={i.cardPct} onChange={set('cardPct')} min={0} step={0.1} />
          <Field label="Fixed fee per payment" pre="$" value={i.cardFixed} onChange={set('cardFixed')} min={0} step={0.05} />
          <Field label="Cross-border share" post="%" value={i.crossBorder} onChange={set('crossBorder')} min={0} max={100} />
          <Field label="Cross-border / FX fee" post="%" value={i.fxPct} onChange={set('fxPct')} min={0} step={0.1} />
          <Field label="Days until money lands" post="days" value={i.settleDays} onChange={set('settleDays')} min={0} />
          <Field label="Ramp fee to and from bank" post="%" value={i.rampPct} onChange={set('rampPct')} min={0} step={0.05} />
          <Field label="Gas price" post="gwei" value={i.gwei} onChange={set('gwei')} min={0} />
          <Field label="ETH price" pre="$" value={i.ethUsd} onChange={set('ethUsd')} min={0} step={100} />
        </>
      }
      result={
        <>
          <div className="yours__big">
            <div className="is-bad">
              <span>Fees today / yr</span>
              <b>{money(r.todayYear)}</b>
            </div>
            <div className="is-good">
              <span>Saved / yr</span>
              <b>{money(r.saved)}</b>
            </div>
            <div className="is-accent">
              <span>Cash freed</span>
              <b>{money(r.freed)}</b>
            </div>
          </div>
          <Line k="Per payment, today" v={usd2(r.perPaymentToday)} />
          <Line k="Per payment, on the rail" v={usd2(r.perPaymentRail)} tone="good" />
          <Line k="Cut in settlement cost" v={pct(r.cut)} tone={r.cut > 0 ? 'good' : 'bad'} />
          <Line
            k="Proof for any one payment"
            v={`${r.proofHashes} hashes`}
            note={`Batches of ${num(r.perBatch)} payments. An auditor checks one payment without seeing the others.`}
          />
          <p className="yours__say">
            {r.saved > 0
              ? `At your volume, ${money(r.saved)} a year is paid to intermediaries for moving money you already have. That is the number the X-Ray turns into a plan.`
              : 'At these numbers a batch rail does not pay for itself yet. Worth knowing before anyone sells you one.'}
          </p>
        </>
      }
      report={report}
      onSend={onSend}
    />
  )
}
