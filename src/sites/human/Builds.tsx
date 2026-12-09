'use client'
/**
 * The human's proof: four products, each a chapter. Read the case, then use the
 * thing itself, running on this page. No client logos, no invented numbers.
 */
import { Suspense, createElement, useEffect, useRef, useState } from 'react'
import { BUILD_COMPONENTS, BUILD_IDS, BUILDS, type BuildId } from '@/builds/registry'
import { proofLines, type ProofLine } from '@/builds/useProof'
import { useNear } from '@/builds/useNear'
import type { Proof } from '@/builds/proof'
import { track } from '@/lib/leads'
import { scroller } from './motion'

const PILLAR_NOTE: Record<BuildId, string> = {
  helm: 'Markets & Web3',
  oracle: 'Applied AI',
  relay: 'Systems architecture',
  closer: 'Business & sales',
}

export default function Builds({ p }: { p: Proof }) {
  const [on, setOn] = useState<BuildId>('helm')
  const lines = proofLines(p)

  useEffect(() => {
    const els = BUILD_IDS.map((id) => document.getElementById(`case-${id}`)).filter(Boolean) as HTMLElement[]
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es) if (e.isIntersecting) setOn(e.target.id.replace('case-', '') as BuildId)
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  return (
    <section className="hs-builds" id="builds">
      <header className="hs-builds__head" data-rise>
        <span className="hs-eyebrow">Proof · four builds</span>
        <h2>
          Don’t take my word. <em>Run the work.</em>
        </h2>
        <p>
          Four products I built and keep inside this site: a matching engine, a retrieval engine, an event log and a
          proposal engine. Each chapter is the case and the product itself, live. The numbers are measured on the device
          you are reading this on.
        </p>
      </header>

      <nav className="hs-builds__rail" aria-label="Builds">
        {BUILD_IDS.map((id, i) => (
          <a
            key={id}
            href={`#case-${id}`}
            className={on === id ? 'is-on' : ''}
            aria-current={on === id ? 'true' : undefined}
            onClick={(e) => {
              e.preventDefault()
              scroller.to(`#case-${id}`, -120)
            }}
          >
            <span>0{i + 1}</span>
            <b>{BUILDS[id].name}</b>
            <i>{PILLAR_NOTE[id]}</i>
          </a>
        ))}
      </nav>

      {BUILD_IDS.map((id, i) => (
        <Case key={id} id={id} n={i + 1} line={lines.find((l) => l.id === id)!} />
      ))}
    </section>
  )
}

function Case({ id, n, line }: { id: BuildId; n: number; line: ProofLine }) {
  const b = BUILDS[id]
  const stage = useRef<HTMLDivElement>(null)
  const near = useNear(stage, '500px')
  const seen = useRef(false)
  useEffect(() => {
    if (near && !seen.current) {
      seen.current = true
      track.demo(`build-${id}`, b.name)
    }
  }, [near, id, b.name])

  return (
    <article className="hs-case" id={`case-${id}`}>
      <header className="hs-case__head" data-rise>
        <span className="hs-case__n" aria-hidden="true">
          0{n}
        </span>
        <div className="hs-case__title">
          <span className="hs-eyebrow">
            {b.code} · {PILLAR_NOTE[id]}
          </span>
          <h3>{b.name}</h3>
          <p className="hs-case__ask">“{b.ask}”</p>
        </div>
        <div className="hs-case__measure" aria-live="polite">
          <b>{line.value}</b>
          <span>{line.unit}</span>
          <small>{line.note}</small>
        </div>
      </header>

      <p className="hs-case__what" data-rise>
        {b.what}
      </p>

      <div className="hs-case__grid">
        <section data-rise>
          <h4>The problem</h4>
          <p>{b.problem}</p>
          <h4>It measures, live</h4>
          <ul className="hs-case__measures">
            {b.measures.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </section>
        <section data-rise>
          <h4>How it is built</h4>
          <ol className="hs-case__arch" data-draw>
            {b.architecture.map((a, k) => (
              <li key={a}>
                <span>{String(k + 1).padStart(2, '0')}</span>
                {a}
              </li>
            ))}
          </ol>
        </section>
        <section data-rise>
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

      <div className="hs-case__stage" ref={stage}>
        <div className="hs-case__bar">
          <span>
            <i className="hs-live" aria-hidden="true" /> {b.name} is running in your browser
          </span>
          <span>Use it. Break it. Export what you find.</span>
        </div>
        {near ? (
          <Suspense fallback={<div className="hs-tool-loading">Starting {b.name}…</div>}>
            {createElement(BUILD_COMPONENTS[id])}
          </Suspense>
        ) : (
          <div className="hs-tool-loading">{b.name} starts when you get here.</div>
        )}
      </div>
    </article>
  )
}
