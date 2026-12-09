'use client'
import { useMemo, useState } from 'react'
import { Group, Kpi, Kpis, Segmented, Slider, Switch, Tabs, ToolFrame, Verdict } from '@/tools/kit/Ui'
import { offersNote, profile } from '@/content/profile'
import { briefLinks, emptyBrief } from '@/shell/brief'
import { track } from '@/lib/leads'
import { BUILDS } from '../meta'
import {
  propose,
  WORK,
  type Biz,
  type Confidence,
  type Discovery,
  type Option,
  type Stage,
  type WorkId,
} from './engine'
import '../builds.css'

const meta = BUILDS.closer
const usd = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`

const BASE: Discovery = {
  company: '',
  biz: 'saas',
  stage: 'growth',
  revenue: 40000,
  target: 20000,
  scope: ['funnel', 'tracking', 'product'],
  confidence: 'base',
  fast: false,
}

const BIZ: { id: Biz; label: string }[] = [
  { id: 'saas', label: 'SaaS' },
  { id: 'ecom', label: 'E-commerce' },
  { id: 'fintech', label: 'Fintech' },
  { id: 'marketplace', label: 'Marketplace' },
  { id: 'services', label: 'Services' },
]

const BASIS: Record<Option['basis'], string> = {
  value: 'set by value: 12% of the first-year gain',
  cost: 'set by effort: the work done properly costs this',
  floor: 'the minimum for this engagement',
}

export default function Closer() {
  const [d, setD] = useState(BASE)
  const [tab, setTab] = useState<'options' | 'doc'>('options')
  const [pick, setPick] = useState<Option['key']>('recommended')
  const res = useMemo(() => propose(d), [d])
  const chosen = res.options.find((o) => o.key === pick) ?? res.options[1]
  const set = (p: Partial<Discovery>) => setD((x) => ({ ...x, ...p }))
  const toggle = (id: WorkId) =>
    set({ scope: d.scope.includes(id) ? d.scope.filter((x) => x !== id) : [...d.scope, id] })
  const today = useMemo(
    () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
    [],
  )

  const links = briefLinks(
    {
      ...emptyBrief,
      company: d.company,
      need: `${chosen.name} option`,
      budget: usd(chosen.price),
      note: `From the Closer proposal: ${chosen.name}, ${usd(chosen.price)}, about ${chosen.weeks} weeks. Scope: ${chosen.scope.map((s) => s.name).join('; ')}.`,
    },
    'the Closer proposal engine',
  )

  return (
    <ToolFrame
      meta={meta}
      hash="build-closer"
      onReset={() => setD(BASE)}
      exportData={() => ({
        name: 'proposal.txt',
        text: res.options
          .map(
            (o) =>
              `${o.name}: ${usd(o.price)} · ${o.weeks} weeks · ROI ${o.roi.toFixed(1)}x\n${o.scope.map((s) => `  - ${s.name} (${s.days} days)`).join('\n')}\n  Terms: ${o.terms}`,
          )
          .join('\n\n'),
      })}
      inputs={
        <>
          <Group title="Who">
            <label className="kb-field">
              <span>Company</span>
              <input
                className="k-input"
                value={d.company}
                placeholder="Your company"
                onChange={(e) => set({ company: e.target.value })}
              />
            </label>
            <label className="kb-field">
              <span>Business</span>
              <select className="k-input" value={d.biz} onChange={(e) => set({ biz: e.target.value as Biz })}>
                {BIZ.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>
            </label>
            <Segmented<Stage>
              label="Stage"
              value={d.stage}
              options={[
                { id: 'pre', label: 'Pre-revenue' },
                { id: 'early', label: 'Early' },
                { id: 'growth', label: 'Growth' },
                { id: 'established', label: 'Mature' },
              ]}
              onChange={(v) => set({ stage: v })}
            />
          </Group>
          <Group title="Numbers">
            {d.stage === 'pre' ? (
              <Slider
                label="Target monthly revenue in a year"
                value={d.target}
                min={2000}
                max={300000}
                step={1000}
                fmt={usd}
                onChange={(v) => set({ target: v })}
              />
            ) : (
              <Slider
                label="Monthly revenue now"
                value={d.revenue}
                min={1000}
                max={500000}
                step={1000}
                fmt={usd}
                onChange={(v) => set({ revenue: v })}
              />
            )}
            <Segmented<Confidence>
              label="Assumptions"
              value={d.confidence}
              options={[
                { id: 'conservative', label: 'Cautious' },
                { id: 'base', label: 'Base' },
                { id: 'ambitious', label: 'Bold' },
              ]}
              onChange={(v) => set({ confidence: v })}
            />
            <Switch
              label="Faster delivery"
              note="25% sooner, 25% more"
              on={d.fast}
              onChange={(v) => set({ fast: v })}
            />
          </Group>
          <Group title="What you need">
            <ul className="kb-checks">
              {(Object.keys(WORK) as WorkId[])
                .filter((w) => w !== 'diagnose')
                .map((w) => (
                  <li key={w}>
                    <button aria-pressed={d.scope.includes(w)} onClick={() => toggle(w)}>
                      {WORK[w].name}
                    </button>
                  </li>
                ))}
            </ul>
          </Group>
        </>
      }
    >
      <Tabs
        tabs={[
          { id: 'options', label: 'Three options' },
          { id: 'doc', label: 'Proposal document' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'options' && (
        <>
          <Kpis>
            <Kpi
              label="Revenue base"
              value={usd(res.base)}
              sub={d.stage === 'pre' ? 'a year at your target' : 'a year at today’s revenue'}
            />
            <Kpi
              label="Value at stake"
              value={usd(res.options[1].value)}
              sub="first-year gain, recommended option"
              tone="good"
            />
            <Kpi
              label="Day rate behind the floor"
              value={usd(res.dayRate * (d.fast ? 1.25 : 1))}
              sub="cost basis, never the price"
            />
          </Kpis>
          {res.warning && (
            <Verdict tone="warn" title="Honest answer">
              {res.warning}
            </Verdict>
          )}
          <ol className="kb-options">
            {res.options.map((o) => (
              <li
                key={o.key}
                className={`${o.key === 'recommended' ? 'is-rec' : ''} ${o.key === pick ? 'is-pick' : ''}`}
              >
                <p className="kb-options__k">{o.key === 'recommended' ? 'Recommended' : o.name}</p>
                <h4>{o.name}</h4>
                <p className="kb-options__pitch">{o.pitch}</p>
                <p className="kb-options__price">
                  {usd(o.price)}
                  {o.monthly > 0 && <span>incl. 3 months at {usd(o.monthly)}</span>}
                </p>
                <dl>
                  <div>
                    <dt>Timeline</dt>
                    <dd>{o.weeks} weeks</dd>
                  </div>
                  <div>
                    <dt>First-year value</dt>
                    <dd>{usd(o.value)}</dd>
                  </div>
                  <div>
                    <dt>Return</dt>
                    <dd className={o.roi >= 1 ? 'is-good' : 'is-bad'}>{o.roi.toFixed(1)}×</dd>
                  </div>
                  <div>
                    <dt>Pays back in</dt>
                    <dd>{o.payback > 24 ? 'over 2 years' : `${o.payback.toFixed(1)} months`}</dd>
                  </div>
                </dl>
                <ul className="k-list">
                  {o.scope.map((s) => (
                    <li key={s.name}>
                      {s.name} <b>{s.days}d</b>
                    </li>
                  ))}
                </ul>
                <p className="k-note">Price {BASIS[o.basis]}.</p>
                <button className="kt__btn" aria-pressed={o.key === pick} onClick={() => setPick(o.key)}>
                  {o.key === pick ? 'Selected' : 'Choose this'}
                </button>
              </li>
            ))}
          </ol>
          <p className="k-note">
            How it prices: each option costs the larger of the effort (days × day rate) and 12% of the gain it should
            produce in year one, never below the published floor. Gains assume{' '}
            {res.options.map((o, i) => `${['5%', '12%', '20%'][i]} for ${o.name}`).join(', ')} revenue uplift, scaled by
            your assumptions and stage. Change anything on the left and every number follows.
          </p>
        </>
      )}

      {tab === 'doc' && (
        <>
          <div className="kb-row">
            <button className="kt__btn" onClick={() => window.print()}>
              Print or save as PDF
            </button>
            <a className="kt__btn" href={links.mail} onClick={() => track.flag('formSent', 'Sent a Closer proposal')}>
              Send this to {profile.first}
            </a>
          </div>
          <article className="kb-doc">
            <header>
              <p>Proposal · {today}</p>
              <h3>{d.company || 'Your company'}</h3>
              <p>
                Prepared by {profile.name}, {profile.role}
              </p>
            </header>
            <section>
              <h5>What we heard</h5>
              <p>
                {d.biz === 'ecom' ? 'An' : 'A'} {BIZ.find((b) => b.id === d.biz)?.label} business at the{' '}
                {d.stage === 'pre'
                  ? 'pre-revenue stage, aiming at ' + usd(d.target) + ' a month within a year'
                  : `${d.stage} stage, at ${usd(d.revenue)} a month`}
                , that needs {d.scope.map((s) => WORK[s].name.toLowerCase()).join(', ') || 'a clear diagnosis first'}.
              </p>
            </section>
            <section>
              <h5>Options</h5>
              <table>
                <thead>
                  <tr>
                    <th />
                    {res.options.map((o) => (
                      <th key={o.key} className={o.key === pick ? 'is-pick' : ''}>
                        {o.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>Investment</th>
                    {res.options.map((o) => (
                      <td key={o.key}>{usd(o.price)}</td>
                    ))}
                  </tr>
                  <tr>
                    <th>Timeline</th>
                    {res.options.map((o) => (
                      <td key={o.key}>{o.weeks} weeks</td>
                    ))}
                  </tr>
                  <tr>
                    <th>Expected first-year gain</th>
                    {res.options.map((o) => (
                      <td key={o.key}>{usd(o.value)}</td>
                    ))}
                  </tr>
                  <tr>
                    <th>Return</th>
                    {res.options.map((o) => (
                      <td key={o.key}>{o.roi.toFixed(1)}×</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </section>
            <section>
              <h5>Scope of the {chosen.name} option</h5>
              <ol>
                {chosen.scope.map((s) => (
                  <li key={s.name}>
                    <b>{s.name}</b> ({s.days} days): {s.outcome}.
                  </li>
                ))}
              </ol>
            </section>
            <section>
              <h5>Terms</h5>
              <p>{chosen.terms}</p>
              <p>{offersNote.guarantee}</p>
            </section>
            <footer>
              <p>To accept, reply to this proposal. Work starts within five business days of the first payment.</p>
              <p className="kb-doc__sign">{profile.name}</p>
            </footer>
          </article>
        </>
      )}
    </ToolFrame>
  )
}
