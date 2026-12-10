'use client'
import { useDeferredValue, useMemo, useState } from 'react'
import { money, num, pct } from '@/lib/format'
import { Toggle } from '../lab/Lab'
import { Field, Line, Yours, type Report } from '../lab/Yours'
import { BASE_RPS, breakingPoint, DEFAULTS, REV_PER_REQ, Surge, type Settings } from './engine'

interface Inputs {
  base: number
  surge: number
  bootMin: number
  revHour: number
  cache: boolean
  replicas: number
}
const START: Inputs = { base: 800, surge: 10, bootMin: 5, revHour: 40_000, cache: false, replicas: 0 }

/** Runs the hour at the engine's scale, then converts money and instances to yours. */
function plan(i: Inputs) {
  const scale = i.base / BASE_RPS
  const revScale = i.revHour / (BASE_RPS * 3600 * REV_PER_REQ) / scale
  const today: Settings = { ...DEFAULTS, surge: i.surge, lag: i.bootMin * 60, cache: i.cache, replicas: i.replicas }
  const fixed: Settings = { ...today, cache: true, replicas: Math.max(2, i.replicas), prewarm: true }
  const a = new Surge(today).finish()
  const b = new Surge(fixed).finish()
  const share = (m: Surge) => m.failed / Math.max(1, m.served + m.failed)
  const peak = (m: Surge, id: 'web' | 'api') => Math.max(...m.frames.map((f) => f.tiers[id].n))
  const first = a.firstBreak()
  return {
    failToday: share(a),
    lostToday: a.lost * scale * revScale,
    sloMin: a.badSeconds / 60,
    first,
    failPlan: share(b),
    lostPlan: b.lost * scale * revScale,
    extraCost: Math.max(0, (b.cost - a.cost) * scale),
    web: Math.ceil(peak(b, 'web') * scale),
    api: Math.ceil(peak(b, 'api') * scale),
    breaks: breakingPoint({ ...today, surge: 1 }),
    breaksPlan: breakingPoint({ ...fixed, surge: 1 }),
  }
}

const TIER = { web: 'the web tier', api: 'the API tier', db: 'the database' }

export function SurgeYours({ onSend }: { onSend: (note: string) => void }) {
  const [i, setI] = useState<Inputs>(START)
  const set = (k: keyof Inputs) => (v: number) => setI((x) => ({ ...x, [k]: v }))
  const d = useDeferredValue(i)
  const r = useMemo(() => plan(d), [d])

  const report = (): Report => ({
    title: 'Launch-day capacity plan',
    subtitle: `${num(i.base)} pages/s on a normal peak, ${i.surge}× expected`,
    big: [
      ['Pages failed, as you are', pct(r.failToday)],
      ['Revenue at risk', money(r.lostToday)],
      ['Pages failed, with the plan', pct(r.failPlan)],
      ['Extra cost of the plan', money(r.extraCost, false)],
    ],
    sections: [
      {
        h: 'As you are today',
        rows: [
          ['First to break', r.first ? `${TIER[r.first.id]}, ${Math.max(0, Math.round(r.first.t / 60 - 10))} min after launch` : 'nothing breaks'],
          ['Breaks at', r.breaks ? `${r.breaks.toFixed(1)}× normal traffic` : 'beyond 40×'],
          ['Minutes over the SLO', `${Math.round(r.sloMin)}`],
          ['Instance boot time', `${i.bootMin} min`],
        ],
      },
      {
        h: 'The plan',
        rows: [
          ['Cache in front of the database', 'on'],
          ['Read replicas', String(Math.max(2, i.replicas))],
          ['Warm up before the send', `${num(r.web)} web and ${num(r.api)} API instances, N+1 across three zones`],
          ['Holds up to', r.breaksPlan ? `${r.breaksPlan.toFixed(1)}× normal traffic` : 'beyond 40×'],
          ['Revenue lost with the plan', money(r.lostPlan)],
        ],
      },
    ],
    notes: [
      'An hour of traffic simulated in five-second steps: the campaign lands at minute ten and reaches its peak in two minutes.',
      'Assumes your stack has the shape of the demo (web, API, one primary database with about 2.5× headroom). The X-Ray measures your real one.',
      'Revenue at risk counts pages that timed out, at your revenue per hour, and a lighter page as worth 60% of a normal one.',
    ],
  })

  return (
    <Yours
      title="Your launch day"
      intro="Your normal peak, the crowd you expect and what an hour of peak is worth. The same queue model runs your launch twice: as you are, and with the plan."
      inputs={
        <>
          <Field label="Normal peak" post="pages/s" value={i.base} onChange={set('base')} min={1} step={100} />
          <Field label="Expected surge" post="×" value={i.surge} onChange={set('surge')} min={1} max={40} step={1} />
          <Field label="Revenue per hour at a normal peak" pre="$" value={i.revHour} onChange={set('revHour')} min={0} step={5000} />
          <Field label="Instance boot time" post="min" value={i.bootMin} onChange={set('bootMin')} min={0.5} max={15} step={0.5} />
          <Field label="Read replicas today" value={i.replicas} onChange={set('replicas')} min={0} max={4} step={1} />
          <Toggle label="Cache in front of the database" on={i.cache} onChange={(v) => setI((x) => ({ ...x, cache: v }))} />
        </>
      }
      result={
        <>
          <div className="yours__big">
            <div className={r.failToday > 0.01 ? 'is-bad' : 'is-good'}>
              <span>Pages failed today</span>
              <b>{pct(r.failToday, r.failToday < 0.1 ? 1 : 0)}</b>
            </div>
            <div className="is-bad">
              <span>Revenue at risk</span>
              <b>{money(r.lostToday)}</b>
            </div>
            <div className="is-good">
              <span>With the plan</span>
              <b>{pct(r.failPlan, 1)}</b>
            </div>
          </div>
          <Line
            k="First to break"
            v={r.first ? TIER[r.first.id] : 'nothing'}
            tone={r.first ? 'bad' : 'good'}
            note={r.first ? `${Math.max(0, Math.round(r.first.t / 60 - 10))} min after the send. As you are, it breaks at ${r.breaks ? `${r.breaks.toFixed(1)}×` : 'over 40×'} normal traffic.` : undefined}
          />
          <Line k="Warm up before the send" v={`${num(r.web)} web · ${num(r.api)} API`} note="Instances running before the email goes out, with a zone of headroom." />
          <Line k="Extra cost of the plan, for the hour" v={money(r.extraCost, false)} tone="good" />
          <Line k="The plan holds up to" v={r.breaksPlan ? `${r.breaksPlan.toFixed(1)}×` : 'over 40×'} tone="good" />
          <p className="yours__say">
            {r.lostToday > r.extraCost * 10
              ? `As you are, the biggest hour of the year puts ${money(r.lostToday)} at risk. The plan costs ${money(r.extraCost, false)} in servers for that hour.`
              : 'Your setup carries this crowd. The plan is insurance for the crowd you did not forecast.'}
          </p>
        </>
      }
      report={report}
      onSend={onSend}
    />
  )
}
