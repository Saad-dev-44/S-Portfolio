'use client'
import { META } from './meta'
import { useMemo, useState } from 'react'
import { analyze, classify, grade, offerValue, type OfferIn } from './models/copy'
import { BarList, ChartFrame } from './kit/Chart'
import { Group, Kpi, Kpis, Slider, Switch, Tabs, ToolFrame, Verdict, csv } from './kit/Ui'
import { pct, usd } from './fmt'

const meta = META.offer

const EXAMPLES = [
  { label: 'Typical agency', text: 'We provide innovative digital solutions for your business' },
  { label: 'Meh', text: 'Grow your business with our marketing services' },
  { label: 'Strong', text: 'Book 30% more sales calls in 60 days — without more ad spend' },
  { label: 'Sharp', text: 'Stop losing leads: the 3-step follow-up system that closes while you sleep' },
]

const OFFER: OfferIn = {
  outcome: 120000,
  dream: 8,
  likelihood: 6,
  time: 4,
  effort: 3,
  guarantee: false,
  bonuses: 1,
  scarcity: false,
}

type Tab = 'headline' | 'offer'

export default function Offer() {
  const [tab, setTab] = useState<Tab>('headline')
  const [text, setText] = useState(EXAMPLES[0].text)
  const [o, setO] = useState<OfferIn>(OFFER)
  const set =
    <K extends keyof OfferIn>(k: K) =>
    (v: OfferIn[K]) =>
      setO((s) => ({ ...s, [k]: v }))
  const r = useMemo(() => analyze(text), [text])
  const g = grade(r.total)
  const v = useMemo(() => offerValue(o), [o])
  const tokens = text.split(/(\s+)/)

  return (
    <ToolFrame
      meta={meta}
      presets={EXAMPLES.map((e) => `Headline: ${e.label}`)}
      onPreset={(i) => {
        setTab('headline')
        setText(EXAMPLES[i].text)
      }}
      onReset={() => {
        setText(EXAMPLES[0].text)
        setO(OFFER)
      }}
      exportData={() => ({
        name: 'offer-brief.csv',
        type: 'text/csv',
        text: csv([
          ['field', 'value'],
          ['headline', text],
          ['headline_score', r.total],
          ['grade', g.g],
          ...r.tips.map((t, i) => [`fix_${i + 1}`, t]),
          ['buyer_upside_usd_per_year', o.outcome],
          ['value_index', v.index.toFixed(1)],
          ['price_low', v.low.toFixed(0)],
          ['price_fair', v.fair.toFixed(0)],
          ['price_high', v.high.toFixed(0)],
          ['next_lever', v.levers[0].k],
        ]),
      })}
      inputs={
        tab === 'headline' ? (
          <>
            <Group title="Your headline">
              <textarea
                className="k-text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={4}
                spellCheck={false}
                aria-label="Headline to analyse"
              />
              <div className="kseg__o" style={{ flexWrap: 'wrap' }}>
                {EXAMPLES.map((e) => (
                  <button key={e.label} className={text === e.text ? 'is-on' : ''} onClick={() => setText(e.text)}>
                    {e.label}
                  </button>
                ))}
              </div>
            </Group>
            <Group title="Key">
              <p className="k-note">
                <span className="k-tok k-tok--power">underlined</span> lifts the score: numbers, deadlines, stakes,
                “you”. <span className="k-tok k-tok--vague">struck</span> costs it: vague words, hedges, “we”.
              </p>
            </Group>
          </>
        ) : (
          <>
            <Group title="The outcome">
              <Slider
                label="Buyer's upside / year"
                value={o.outcome}
                min={1000}
                max={2000000}
                step={1000}
                fmt={(x) => usd(x)}
                onChange={set('outcome')}
                hint="what the result is worth to them, in money"
              />
              <Slider label="How badly they want it" value={o.dream} min={1} max={10} onChange={set('dream')} />
              <Slider
                label="Proof it will work"
                value={o.likelihood}
                min={1}
                max={10}
                onChange={set('likelihood')}
                hint="case studies, specificity, track record"
              />
            </Group>
            <Group title="The cost to them">
              <Slider
                label="Time to first result"
                value={o.time}
                min={1}
                max={10}
                fmt={(x) => (x <= 2 ? `${x} · days` : x <= 5 ? `${x} · weeks` : `${x} · months`)}
                onChange={set('time')}
              />
              <Slider
                label="Effort on their side"
                value={o.effort}
                min={1}
                max={10}
                fmt={(x) => (x <= 3 ? `${x} · done for you` : x <= 6 ? `${x} · done with you` : `${x} · DIY`)}
                onChange={set('effort')}
              />
            </Group>
            <Group title="The wrapper">
              <Switch
                label="Guarantee"
                note="outcome-based or money back"
                on={o.guarantee}
                onChange={set('guarantee')}
              />
              <Slider label="Bonuses" value={o.bonuses} min={0} max={4} onChange={set('bonuses')} />
              <Switch
                label="Real scarcity"
                note="limited seats you can defend"
                on={o.scarcity}
                onChange={set('scarcity')}
              />
            </Group>
          </>
        )
      }
    >
      <Tabs
        tabs={[
          { id: 'headline', label: 'Headline' },
          { id: 'offer', label: 'Offer & price' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'headline' ? (
        <>
          <div
            className="kc"
            aria-label="Annotated headline"
            style={{ fontSize: 22, lineHeight: 1.45, padding: '18px 18px', fontWeight: 500, letterSpacing: '-0.01em' }}
          >
            {tokens.map((t, i) => {
              const k = /\s+/.test(t) ? '' : classify(t)
              return (
                <span key={i} className={k ? `k-tok k-tok--${k}` : undefined}>
                  {t}
                </span>
              )
            })}
          </div>
          <Kpis>
            <Kpi
              big
              label="Score"
              value={`${r.total}`}
              sub={`${g.g} · ${g.t}`}
              tone={r.total >= 70 ? 'good' : r.total >= 45 ? 'warn' : 'bad'}
            />
            <Kpi
              label="Words"
              value={String(r.wc)}
              sub="6–14 is the band that gets read"
              tone={r.wc >= 6 && r.wc <= 14 ? 'good' : 'warn'}
            />
            <Kpi
              label="Hooks"
              value={r.hooks.length ? r.hooks.join(' · ') : 'none'}
              sub="patterns that earn the second line"
            />
          </Kpis>
          <div className="kc">
            <div className="kc__h">
              <div className="kc__t">
                <b>Why it scored that</b>
                <span>Five dimensions, each explainable to the word</span>
              </div>
            </div>
            {(
              [
                ['Clarity', r.clarity],
                ['Specificity', r.specificity],
                ['Emotional pull', r.emotion],
                ['Reader focus', r.focus],
              ] as const
            ).map(([k, val]) => (
              <div key={k} className="k-meter" style={{ ['--v' as string]: val / 100, margin: '8px 0' }}>
                <span>{k}</span>
                <i />
                <b>{val}</b>
              </div>
            ))}
            {r.friction > 0 && (
              <p className="k-note">− {r.friction} for friction: hedges, passive voice, stacked exclamation marks.</p>
            )}
          </div>
          <Verdict
            tone={r.total >= 70 ? 'good' : r.total >= 45 ? 'warn' : 'bad'}
            title={r.tips.length ? 'Fix these, in this order' : 'Nothing to fix. Test it.'}
          >
            {r.tips.length
              ? r.tips.join(' ')
              : 'Run it against your current control. The analyser predicts attention, the market decides.'}
          </Verdict>
        </>
      ) : (
        <>
          <Kpis>
            <Kpi big label="Defensible price" value={usd(v.fair)} sub={`${usd(v.low)} – ${usd(v.high)} band`} />
            <Kpi
              label="Value index"
              value={`${Math.round(v.index)} / 100`}
              sub="dream × proof ÷ (time × effort)"
              tone={v.index >= 65 ? 'good' : v.index >= 40 ? 'warn' : 'bad'}
            />
            <Kpi
              label="Buyer ROI"
              value={`${v.roi.toFixed(1)}×`}
              sub="first-year upside over price"
              tone={v.roi >= 5 ? 'good' : v.roi >= 3 ? 'warn' : 'bad'}
            />
            <Kpi label="Share of upside" value={pct(v.share, 0)} sub="what buyers concede at this conviction" />
          </Kpis>
          <Verdict tone={v.index >= 65 ? 'good' : 'warn'} title={`Next move: ${v.levers[0].k.toLowerCase()}`}>
            {`It adds ${v.levers[0].gain.toFixed(0)} points of value, worth about ${usd((v.levers[0].gain / 100) * 0.22 * o.outcome)} on the price. Raising the price without raising the value only lowers the close rate.`}
          </Verdict>
          <ChartFrame
            title="What raises the value fastest"
            sub="Points of value index gained from one honest improvement on each lever"
            table={{ head: ['Lever', 'Gain'], rows: v.levers.map((l) => [l.k, l.gain.toFixed(1)]) }}
          >
            <BarList
              items={v.levers.map((l, i) => ({
                label: l.k,
                value: l.gain,
                slot: 1,
                muted: i > 0 && l.gain < v.levers[0].gain * 0.5,
              }))}
              fmt={(x) => `+${x.toFixed(1)}`}
            />
          </ChartFrame>
          <p className="k-note">
            A model of how buyers judge value, not a law of nature. Use it to decide what to build into the offer before
            you argue about the price.
          </p>
        </>
      )}
    </ToolFrame>
  )
}
