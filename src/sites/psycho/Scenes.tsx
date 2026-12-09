'use client'
/**
 * The psychopath's proof: four crime scenes. Each one is a product he built,
 * taped off, photographed, and still running. Step over the tape to use it.
 */
import { Suspense, createElement, useEffect, useRef } from 'react'
import { BUILD_COMPONENTS, BUILDS, type BuildId } from '@/builds/registry'
import type { ProofLine } from '@/builds/useProof'

export const SCENE_NOTE: Record<BuildId, string> = {
  helm: 'he wrote the engine. not the screen on top of it.',
  oracle: 'it cites its sources. it admits its misses.',
  relay: 'he killed a consumer at peak. nothing was lost.',
  closer: 'the sales process. productised. priced before you ask.',
}

/** A chalk drawing of each scene, in the style of an outline on the floor. */
function Chalk({ id }: { id: BuildId }) {
  return (
    <svg viewBox="0 0 400 220" className="ps-chalk" aria-hidden="true">
      {id === 'helm' && (
        <g>
          {[28, 52, 40, 70, 60, 86].map((w, i) => (
            <rect key={`a${i}`} x={200 - w} y={20 + i * 14} width={w} height={9} className="c-ask" />
          ))}
          <path d="M60 112 H340" className="c-line" />
          {[80, 64, 96, 46, 72, 34].map((w, i) => (
            <rect key={`b${i}`} x={200 - w} y={120 + i * 14} width={w} height={9} className="c-bid" />
          ))}
          <path d="M230 40 l40 30 l30 -18 l40 46" className="c-line" />
        </g>
      )}
      {id === 'oracle' && (
        <g>
          {[0, 1, 2, 3, 4].map((i) => (
            <path key={i} d={`M40 ${40 + i * 30} H${200 - i * 18}`} className="c-line" />
          ))}
          <circle cx="270" cy="96" r="54" className="c-line" />
          <path d="M308 134 L356 186" className="c-line c-thick" />
          <path d="M240 96 h60" className="c-hi" />
        </g>
      )}
      {id === 'relay' && (
        <g>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <g key={i}>
              <rect x={40 + i * 56} y={40} width={34} height={130} className="c-line" />
              <rect
                x={40 + i * 56}
                y={170 - [90, 40, 110, 20, 70, 50][i]}
                width={34}
                height={[90, 40, 110, 20, 70, 50][i]}
                className="c-fill"
              />
            </g>
          ))}
          <path d="M140 20 l46 180 M186 20 l-46 180" className="c-x" />
        </g>
      )}
      {id === 'closer' && (
        <g>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <rect
                x={40 + i * 112}
                y={30 + (i === 1 ? -8 : 0)}
                width={96}
                height={150 + (i === 1 ? 16 : 0)}
                className="c-line"
              />
              <path
                d={`M56 ${70 + (i === 1 ? -8 : 0)} h64 M56 ${92} h48 M56 ${112} h56`}
                transform={`translate(${i * 112} 0)`}
                className="c-line c-thin"
              />
            </g>
          ))}
          <circle cx="200" cy="104" r="74" className="c-ring" />
        </g>
      )}
    </svg>
  )
}

export function SceneCard({
  id,
  n,
  line,
  style,
  open,
  hover,
}: {
  id: BuildId
  n: number
  line: ProofLine
  style: React.CSSProperties
  open: () => void
  hover: { onPointerEnter: () => void; onPointerLeave: () => void }
}) {
  const b = BUILDS[id]
  return (
    <button className="ps-card ps-scene" style={style} onClick={open} {...hover}>
      <span className="ps-scene__photo">
        <Chalk id={id} />
        <span className="ps-scene__tents" aria-hidden="true">
          {[1, 2, 3].map((k) => (
            <i key={k} style={{ ['--k' as string]: k }}>
              {k}
            </i>
          ))}
        </span>
        <span className="ps-scene__live">
          <i /> still running
        </span>
      </span>
      <span className="ps-scene__body">
        <span className="ps-type ps-scene__k">
          Scene 0{n} · {b.code} · {b.pillar}
        </span>
        <span className="ps-scene__name">{b.name}</span>
        <span className="ps-hand ps-scene__note">{SCENE_NOTE[id]}</span>
        <span className="ps-scene__m">
          <b>{line.value}</b> <span className="ps-type">{line.unit}</span>
          <small className="ps-type">{line.note}</small>
        </span>
        <span className="ps-scene__go">Cross the tape →</span>
      </span>
    </button>
  )
}

export function SceneFile({ id, onClose, onTalk }: { id: BuildId | null; onClose: () => void; onTalk: () => void }) {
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
      className="ps-file ps-file--scene"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      aria-label={b ? `Scene: ${b.name}` : 'Scene'}
    >
      {id && b && (
        <div className="ps-file__in">
          <div className="ps-tape ps-tape--file" aria-hidden="true">
            <span>Crime scene · do not cross · crime scene · do not cross · crime scene · do not cross ·</span>
          </div>
          <header className="ps-file__h">
            <div>
              <p className="ps-type ps-file__k">
                Case 0001 · {b.code} · {b.pillar}
              </p>
              <h2 className="ps-type ps-file__t">{b.name}</h2>
              <p className="ps-hand ps-file__ask">“{b.ask}”</p>
            </div>
            <button className="ps-file__x" onClick={onClose}>
              Leave the scene
            </button>
          </header>
          <div className="ps-dossier">
            <section>
              <h3 className="ps-type">Motive</h3>
              <p>{b.problem}</p>
              <h3 className="ps-type">What was found</h3>
              <p>{b.what}</p>
            </section>
            <section>
              <h3 className="ps-type">Modus operandi</h3>
              <ol>
                {b.architecture.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ol>
            </section>
            <section>
              <h3 className="ps-type">Premeditated</h3>
              {b.decisions.map((d) => (
                <p key={d.d}>
                  <b>{d.d}.</b> {d.why}
                </p>
              ))}
              <p className="ps-type ps-dossier__src">Weapon: {b.source}</p>
            </section>
          </div>
          <p className="ps-hand ps-dossier__live">it is still running. go on. touch it.</p>
          <Suspense fallback={<p className="ps-type ps-file__load">Processing the scene…</p>}>
            {createElement(BUILD_COMPONENTS[id])}
          </Suspense>
          <footer className="ps-file__f">
            <p className="ps-hand">Want one of these built for you? I will need a statement.</p>
            <button
              className="ps-file__talk"
              onClick={() => {
                onClose()
                onTalk()
              }}
            >
              Give a statement
            </button>
          </footer>
        </div>
      )}
    </dialog>
  )
}
