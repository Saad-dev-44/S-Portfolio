'use client'
/**
 * The proof, as a pinned horizontal reel: four builds, each with a poster that is
 * the real engine running small. Open one and you get the case and the whole product.
 */
import { Suspense, createElement, useEffect, useRef, type ComponentType } from 'react'
import { BUILD_COMPONENTS, BUILD_IDS, BUILDS, type BuildId } from '@/builds/registry'
import { proofLines } from '@/builds/useProof'
import type { Proof } from '@/builds/proof'
import { CloserPoster, HelmPoster, OraclePoster, RelayPoster } from './posters'

const POSTER: Record<BuildId, ComponentType> = {
  helm: HelmPoster,
  oracle: OraclePoster,
  relay: RelayPoster,
  closer: CloserPoster,
}
export const PILLAR_NOTE: Record<BuildId, string> = {
  helm: 'Markets & Web3',
  oracle: 'Applied AI',
  relay: 'Systems architecture',
  closer: 'Business & sales',
}

export default function Showcase({ p, open }: { p: Proof; open: (id: BuildId) => void }) {
  const lines = proofLines(p)
  return (
    <section className="hs-show" id="proof" data-show>
      <div className="hs-show__pin">
        <div className="hs-show__track" data-track>
          <header className="hs-show__intro">
            <span className="hs-eyebrow">Proof · four builds</span>
            <h2 data-show-title>
              Don’t take
              <br />
              my word.
              <br />
              <em>Run the work.</em>
            </h2>
            <p>
              No client logos and no screenshots. Four products I built and keep inside this site, each running here,
              now. The numbers were measured on the device you are reading this on.
            </p>
            <span className="hs-show__hint" aria-hidden="true">
              Keep scrolling <i>→</i>
            </span>
          </header>
          {BUILD_IDS.map((id, i) => {
            const b = BUILDS[id]
            const l = lines.find((x) => x.id === id)!
            return (
              <article key={id} className="hs-slide" id={`case-${id}`}>
                <div className="hs-slide__poster" data-cursor="Open">
                  <button className="hs-slide__hit" onClick={() => open(id)} aria-label={`Open ${b.name}`} />
                  {createElement(POSTER[id])}
                </div>
                <div className="hs-slide__copy">
                  <span className="hs-slide__n" aria-hidden="true">
                    0{i + 1}
                  </span>
                  <span className="hs-eyebrow">
                    {b.code} · {PILLAR_NOTE[id]}
                  </span>
                  <h3>{b.name}</h3>
                  <p className="hs-slide__ask">“{b.ask}”</p>
                  <p className="hs-slide__what">{b.line}</p>
                  <p className="hs-slide__m">
                    <b>{l.value}</b>
                    <span>
                      {l.unit}
                      <small>{l.note}</small>
                    </span>
                  </p>
                  <button className="hs-btn hs-btn--light" onClick={() => open(id)} data-magnet>
                    <Roll t={`Open ${b.name}`} /> <span aria-hidden="true">↗</span>
                  </button>
                </div>
              </article>
            )
          })}
        </div>
        <div className="hs-show__bar" aria-hidden="true">
          <i data-show-bar />
        </div>
      </div>
    </section>
  )
}

/** Text that rolls up on hover: the label slides out and an identical one slides in. */
export function Roll({ t }: { t: string }) {
  return (
    <span className="hs-roll" data-t={t}>
      <span>{t}</span>
    </span>
  )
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
              className="hs-btn hs-btn--ink hs-btn--sm"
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
