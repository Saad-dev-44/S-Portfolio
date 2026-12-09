'use client'
/**
 * The sheets that open over the episode: a build's case and its product, an
 * instrument, and the brief. They read as paper over the film, on purpose.
 */
import { Suspense, createElement, useEffect, useRef, useState } from 'react'
import { contact, contactInfo } from '@/content/profile'
import { META, TOOL_COMPONENTS, type ToolId } from '@/tools/registry'
import { BUILD_COMPONENTS, BUILDS, type BuildId } from '@/builds/registry'
import { briefLinks, emptyBrief, type Brief } from '@/shell/brief'
import { track } from '@/lib/leads'
import { scroller } from './play'

export const PILLAR_NOTE: Record<BuildId, string> = {
  helm: 'Markets & Web3',
  oracle: 'Applied AI',
  relay: 'Systems architecture',
  closer: 'Business & sales',
}

/** The case and the whole product, full screen. */
export function BuildSheet({ id, onClose, onBrief }: { id: BuildId | null; onClose: () => void; onBrief: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (id && !d.open) d.showModal()
    if (!id && d.open) d.close()
  }, [id])
  const b = id ? BUILDS[id] : null
  return (
    <dialog
      ref={ref}
      className="hs-sheet hs-sheet--build"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      aria-label={b ? b.name : 'Build'}
    >
      {id && b && (
        <div className="hs-sheet__in">
          <header className="hs-sheet__h">
            <div>
              <span className="hs-eyebrow">
                {b.code} · {PILLAR_NOTE[id]}
              </span>
              <h2 className="hs-sheet__title">{b.name}</h2>
              <p className="hs-sheet__ask">“{b.ask}”</p>
            </div>
            <button className="hs-sheet__x" onClick={onClose} aria-label="Close">
              ×
            </button>
          </header>
          <p className="hs-case-what">{b.what}</p>
          <div className="hs-case">
            <section>
              <h4>The problem</h4>
              <p>{b.problem}</p>
              <h4>It measures, live</h4>
              <ul className="hs-case__measures">
                {b.measures.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </section>
            <section>
              <h4>How it is built</h4>
              <ol className="hs-case__arch">
                {b.architecture.map((a, k) => (
                  <li key={a}>
                    <span>{String(k + 1).padStart(2, '0')}</span>
                    {a}
                  </li>
                ))}
              </ol>
            </section>
            <section>
              <h4>Decisions, and what each one bought</h4>
              <dl className="hs-case__dec">
                {b.decisions.map((d) => (
                  <div key={d.d}>
                    <dt>{d.d}</dt>
                    <dd>{d.why}</dd>
                  </div>
                ))}
              </dl>
              <p className="hs-case__src">
                <span>Source</span> <code>{b.source}</code> · {b.stack.join(' · ')}
              </p>
            </section>
          </div>
          <p className="hs-eyebrow hs-sheet__live">
            <i className="hs-live" aria-hidden="true" /> The product, running in your browser
          </p>
          <Suspense fallback={<div className="hs-tool-loading">Starting {b.name}…</div>}>
            {createElement(BUILD_COMPONENTS[id])}
          </Suspense>
          <footer className="hs-sheet__f">
            <p>Want one of these, built for your numbers?</p>
            <button
              className="ep-btn ep-btn--ink ep-btn--sm"
              onClick={() => {
                onClose()
                onBrief()
              }}
            >
              Start a brief
            </button>
          </footer>
        </div>
      )}
    </dialog>
  )
}

export function ToolSheet({ id, onClose }: { id: ToolId | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (id && !d.open) d.showModal()
    if (!id && d.open) d.close()
  }, [id])
  const C = id ? TOOL_COMPONENTS[id] : null
  return (
    <dialog
      ref={ref}
      className="hs-sheet"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      aria-label={id ? META[id].name : 'Instrument'}
    >
      {id && C && (
        <div className="hs-sheet__in">
          <header className="hs-sheet__h">
            <div>
              <span className="hs-eyebrow">{META[id].pillar}</span>
              <p className="hs-sheet__ask">“{META[id].ask}”</p>
            </div>
            <button className="hs-sheet__x" onClick={onClose} aria-label="Close">
              ×
            </button>
          </header>
          <Suspense fallback={<div className="hs-tool-loading">Loading {META[id].name}…</div>}>
            <C />
          </Suspense>
          <footer className="hs-sheet__f">
            <p>Need this answered with your real numbers?</p>
            <a
              className="ep-btn ep-btn--ink ep-btn--sm"
              href="#brief"
              onClick={(e) => {
                e.preventDefault()
                onClose()
                window.setTimeout(() => scroller.to('#brief'), 50)
              }}
            >
              Bring me the question
            </a>
          </footer>
        </div>
      )}
    </dialog>
  )
}

export function BriefForm() {
  const [b, setB] = useState<Brief>(emptyBrief)
  const set = (k: keyof Brief) => (x: string) => setB((s) => ({ ...s, [k]: x }))
  const links = briefLinks(b, 'the Human site')
  const ready = b.need && b.name
  return (
    <section className="hs-sec hs-brief" id="brief">
      <div className="hs-brief__grid">
        <header className="hs-head" data-rise>
          <span className="hs-eyebrow">Brief</span>
          <h2>
            Tell me the problem. <em>I reply within a working day.</em>
          </h2>
          <p>Thirty seconds of context saves a week of calls. Nothing is sent until you choose a channel.</p>
          <ul className="hs-lines">
            <li>
              <span>Email</span>
              <a href={`mailto:${contactInfo.email}`}>{contactInfo.email}</a>
            </li>
            <li>
              <span>Phone · WhatsApp</span>
              <a href={contactInfo.whatsappHref} target="_blank" rel="noreferrer">
                {contactInfo.phoneDisplay}
              </a>
            </li>
            <li>
              <span>Telegram</span>
              <a href={contactInfo.telegramHref} target="_blank" rel="noreferrer">
                @{contactInfo.telegram}
              </a>
            </li>
          </ul>
        </header>
        <form className="hs-form" onSubmit={(e) => e.preventDefault()} data-rise>
          <Pick b={b} set={set} k="need" label="What do you need?" opts={contact.needs} />
          <Pick b={b} set={set} k="budget" label="Budget" opts={contact.budgets} />
          <Pick b={b} set={set} k="timeline" label="Timeline" opts={contact.timelines} />
          <div className="hs-form__two">
            <label>
              <span>Your name</span>
              <input value={b.name} onChange={(e) => set('name')(e.target.value)} autoComplete="name" />
            </label>
            <label>
              <span>Company</span>
              <input value={b.company} onChange={(e) => set('company')(e.target.value)} autoComplete="organization" />
            </label>
          </div>
          <label>
            <span>Anything I should know</span>
            <textarea
              rows={3}
              value={b.note}
              onChange={(e) => set('note')(e.target.value)}
              placeholder="The number you want to move, the deadline, what has been tried."
            />
          </label>
          <div className="hs-form__send">
            <a
              className={`ep-btn ep-btn--ink ${ready ? '' : 'is-dim'}`}
              href={links.mail}
              onClick={() => track.flag('brief-mail', 'Sent a brief by email')}
            >
              Send by email
            </a>
            <a
              className={`ep-btn ep-btn--line ${ready ? '' : 'is-dim'}`}
              href={links.whatsapp}
              target="_blank"
              rel="noreferrer"
              onClick={() => track.flag('brief-wa', 'Sent a brief on WhatsApp')}
            >
              WhatsApp
            </a>
            <a className="ep-btn ep-btn--line" href={links.telegram} target="_blank" rel="noreferrer">
              Telegram
            </a>
            {!ready && <small>Pick a need and add your name to send a complete brief.</small>}
          </div>
        </form>
      </div>
    </section>
  )
}

function Pick({
  b,
  set,
  k,
  label,
  opts,
}: {
  b: Brief
  set: (k: keyof Brief) => (x: string) => void
  k: 'need' | 'budget' | 'timeline'
  label: string
  opts: string[]
}) {
  return (
    <fieldset className="hs-pick">
      <legend>{label}</legend>
      <div>
        {opts.map((o) => (
          <button
            type="button"
            key={o}
            className={b[k] === o ? 'is-on' : ''}
            aria-pressed={b[k] === o}
            onClick={() => set(k)(b[k] === o ? '' : o)}
          >
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
