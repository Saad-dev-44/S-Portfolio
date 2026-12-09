'use client'
import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { BarList, ChartFrame } from '@/tools/kit/Chart'
import { Group, Kpi, Kpis, Tabs, ToolFrame, csv } from '@/tools/kit/Ui'
import { BUILDS } from '../meta'
import { EVAL, Index, corpus, evaluate, stem } from './engine'
import '../builds.css'

const meta = BUILDS.oracle
const SUGGEST = [
  'How much does a project cost?',
  'Can I hire you monthly?',
  'Do you do AI security testing?',
  'What if we are not satisfied?',
  'Have you built a trading engine?',
  'How do I contact you?',
]

/** Mark the words in a sentence whose stems matched the query. */
function highlight(s: string, matched: Map<string, number>): ReactNode {
  return s.split(/(\s+)/).map((w, i) => {
    const t = stem(w.toLowerCase().replace(/[^a-z0-9$€]/g, ''))
    return matched.has(t) ? <mark key={i}>{w}</mark> : <Fragment key={i}>{w}</Fragment>
  })
}

export default function Oracle() {
  const ix = useMemo(() => new Index(corpus()), [])
  const ev = useMemo(() => evaluate(ix), [ix])
  const [tab, setTab] = useState<'ask' | 'eval' | 'index'>('ask')
  const [q, setQ] = useState(SUGGEST[0])
  const [asked, setAsked] = useState(SUGGEST[0])
  const res = useMemo(() => ix.answer(asked), [ix, asked])
  const top = res.hits[0]

  const ask = (v: string) => {
    setQ(v)
    setAsked(v)
    setTab('ask')
  }

  return (
    <ToolFrame
      meta={meta}
      hash="build-oracle"
      exportData={() => ({
        name: 'oracle-eval.csv',
        text: csv([
          ['Question', 'Expected', 'Top result', 'Rank of expected'],
          ...ev.rows.map((r) => [r.q, r.gold, r.got, r.rank || 'not in top 10']),
        ]),
      })}
      inputs={
        <>
          <Group title="Ask the record">
            <form
              className="kb-ask"
              onSubmit={(e) => {
                e.preventDefault()
                if (q.trim()) ask(q.trim())
              }}
            >
              <textarea
                className="k-text"
                rows={3}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Your question"
              />
              <button className="kt__btn" type="submit">
                Ask
              </button>
            </form>
          </Group>
          <Group title="Try">
            <ul className="kb-suggest">
              {SUGGEST.map((s) => (
                <li key={s}>
                  <button onClick={() => ask(s)}>{s}</button>
                </li>
              ))}
            </ul>
          </Group>
        </>
      }
    >
      <Tabs
        tabs={[
          { id: 'ask', label: 'Answer' },
          { id: 'eval', label: `Evaluation · R@1 ${Math.round(ev.r1 * 100)}%` },
          { id: 'index', label: 'Index' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'ask' && (
        <>
          <section className="kb-answer" aria-live="polite">
            <p className="kb-answer__q">{asked}</p>
            {top ? (
              <>
                <blockquote>{highlight(res.sentence, res.matched)}</blockquote>
                <p className="kb-answer__src">
                  Source: <b>{top.doc.title}</b> · {top.doc.section} · score {top.score.toFixed(2)} ·{' '}
                  {res.ms < 1 ? `${(res.ms * 1000).toFixed(0)} µs` : `${res.ms.toFixed(1)} ms`}
                </p>
              </>
            ) : (
              <p className="k-note">
                Nothing on this site answers that. Ask it directly: the brief form goes to a person.
              </p>
            )}
          </section>
          {top && (
            <div className="kgrid2">
              <ChartFrame title="Why it ranked first" sub="Each matched word's share of the BM25 score">
                <BarList
                  items={top.terms.slice(0, 7).map((t) => ({ label: t.t, value: t.w, slot: 1 }))}
                  fmt={(v) => v.toFixed(2)}
                />
              </ChartFrame>
              <section className="kb-list">
                <h4>Also relevant</h4>
                <ul>
                  {res.hits.slice(1).map((h) => (
                    <li key={h.doc.id}>
                      <span>{h.doc.title}</span>
                      <span className="k-note">{h.doc.section}</span>
                      <span>{h.score.toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}
        </>
      )}

      {tab === 'eval' && (
        <>
          <Kpis>
            <Kpi
              label="Recall@1"
              value={`${Math.round(ev.r1 * 100)}%`}
              sub="right passage ranked first"
              tone={ev.r1 >= 0.85 ? 'good' : 'warn'}
            />
            <Kpi
              label="Recall@3"
              value={`${Math.round(ev.r3 * 100)}%`}
              sub="in the top three"
              tone={ev.r3 >= 0.95 ? 'good' : 'warn'}
            />
            <Kpi label="MRR" value={ev.mrr.toFixed(3)} sub="mean reciprocal rank" />
            <Kpi label="Per query" value={`${(ev.ms * 1000).toFixed(0)} µs`} sub="measured on this device" />
          </Kpis>
          <p className="k-note">
            {EVAL.length} buyer questions, each with the passage that should answer it. The synonym layer was written
            alongside this set, so read the score as a regression test: it proves the system does what it says, and it
            will drop if a change breaks retrieval. Misses are left in.
          </p>
          <div className="k-scroll">
            <table className="k-table">
              <thead>
                <tr>
                  <th>Question</th>
                  <th>Ranked first</th>
                  <th className="num">Rank of right passage</th>
                </tr>
              </thead>
              <tbody>
                {ev.rows.map((r) => (
                  <tr key={r.q}>
                    <td>
                      <button className="kb-link" onClick={() => ask(r.q)}>
                        {r.q}
                      </button>
                    </td>
                    <td>{r.got}</td>
                    <td className="num">
                      <span
                        className={`k-tag k-tag--${r.rank === 1 ? 'good' : r.rank && r.rank <= 3 ? 'warn' : 'bad'}`}
                      >
                        {r.rank ? `#${r.rank}` : 'missed'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'index' && (
        <>
          <Kpis>
            <Kpi label="Passages" value={String(ix.docs.length)} sub="built from this site's record" />
            <Kpi label="Vocabulary" value={String(ix.df.size)} sub="distinct stems" />
            <Kpi label="Index build" value={`${ix.buildMs.toFixed(1)} ms`} sub="on this device, at load" />
            <Kpi label="Ranking" value="BM25" sub={`k1 ${ix.k1} · b ${ix.b} · title ×3`} />
          </Kpis>
          <div className="k-scroll">
            <table className="k-table">
              <thead>
                <tr>
                  <th>Passage</th>
                  <th>Section</th>
                  <th className="num">Length</th>
                </tr>
              </thead>
              <tbody>
                {ix.docs.map((d, i) => (
                  <tr key={d.id}>
                    <td>{d.title}</td>
                    <td>{d.section}</td>
                    <td className="num">{ix.len[i]} tokens</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </ToolFrame>
  )
}
