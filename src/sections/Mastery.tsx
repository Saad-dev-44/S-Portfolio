import { useRef, type PointerEvent } from 'react'
import { Frieze } from '../zellige/ornament'
import { mastery } from '../content/profile'
import { SectionHead } from '../components/SectionHead'
import { X } from '../components/XRay'

function Seal() {
  const pts = (r: number, rot: number) =>
    Array.from({ length: 4 }, (_, i) => {
      const a = rot + (i * Math.PI) / 2
      return `${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`
    }).join(' ')
  return (
    <svg viewBox="0 0 100 100">
      <defs>
        <path id="sealpath" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0" />
      </defs>
      <circle cx="50" cy="50" r="47" />
      <circle cx="50" cy="50" r="30" />
      <polygon points={pts(24, Math.PI / 4)} />
      <polygon points={pts(24, 0)} />
      <circle cx="50" cy="50" r="7" />
      <text>
        <textPath href="#sealpath">MAÂLEM · SYSTEMS × GROWTH · VERIFIED BY THE WORK ·</textPath>
      </text>
    </svg>
  )
}

export function Mastery() {
  const paper = useRef<HTMLDivElement>(null)

  const tilt = (e: PointerEvent<HTMLDivElement>) => {
    const el = paper.current
    if (!el || e.pointerType !== 'mouse') return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    el.style.setProperty('--rx', `${(-y * 5).toFixed(2)}deg`)
    el.style.setProperty('--ry', `${(x * 7).toFixed(2)}deg`)
    el.style.setProperty('--gx', `${((x + 0.5) * 100).toFixed(1)}%`)
    el.style.setProperty('--gy', `${((y + 0.5) * 100).toFixed(1)}%`)
  }
  const untilt = () => {
    paper.current?.style.setProperty('--rx', '0deg')
    paper.current?.style.setProperty('--ry', '0deg')
  }

  return (
    <section id="mastery" className="section transcript" data-section="mastery" data-label="04 — Mastery">
      <div className="wrap transcript__wrap">
        <div className="transcript__copy">
          <SectionHead
            n="04"
            ar="الإتقان"
            fold={10}
            kicker="Mastery"
            title={
              <>
                Titles are given.
                <br />
                <em>Mastery is shown.</em>
              </>
            }
          />
          <X
            title="Verifiable authority"
            note="The certificate format borrows the weight of an institution; the links make it impossible to fake. Every claim on it opens a running system."
            place="tr"
          >
            <p className="transcript__lead" data-rv>
              An expert is not a title you claim; it is a record you can audit. Mine is on this page: eleven
              disciplines, each one linked to a working system you can open, stress and judge for yourself.
            </p>
          </X>
          <p className="transcript__lead transcript__lead--dim" data-rv>
            The learning never stops — that is the edge. New tools, same rule: master it, ship it, make it pay.
          </p>
        </div>

        <div className="transcript__stage" onPointerMove={tilt} onPointerLeave={untilt}>
          <div className="paper" ref={paper} data-rv>
            <div className="paper__glare" />
            <Frieze height={16} className="paper__frieze" />
            <header className="paper__head">
              <div>
                <span className="paper__k">{mastery.issuer}</span>
                <h3>{mastery.title}</h3>
              </div>
              <span className="paper__seal" aria-hidden="true">
                <Seal />
              </span>
            </header>
            <dl className="paper__meta">
              <div>
                <dt>Holder</dt>
                <dd>{mastery.holder}</dd>
              </div>
              <div>
                <dt>Rank</dt>
                <dd>{mastery.rank}</dd>
              </div>
              <div>
                <dt>Standard</dt>
                <dd>{mastery.standard}</dd>
              </div>
              <div>
                <dt>Disciplines</dt>
                <dd>{mastery.disciplines.length}, each with live proof</dd>
              </div>
            </dl>
            <table className="paper__table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Discipline</th>
                  <th className="hide-sm">Proof</th>
                  <th>Level</th>
                </tr>
              </thead>
              <tbody>
                {mastery.disciplines.map((c) => (
                  <tr key={c.code}>
                    <td className="mono">{c.code}</td>
                    <td>{c.name}</td>
                    <td className="hide-sm">
                      <a className="paper__proof" href={c.href} data-cursor="open">
                        {c.proof} ↗
                      </a>
                    </td>
                    <td className="paper__grade">Master</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <footer className="paper__foot">
              <div>
                <span className="paper__k">Standing</span>
                <b>The Expert</b>
                <span className="paper__small">rank read from the work, not the résumé</span>
              </div>
              <div className="paper__sign">
                <span className="paper__signature">{mastery.holder}</span>
                <span className="paper__k">Countersigned by ten running systems</span>
              </div>
            </footer>
            <Frieze height={16} className="paper__frieze paper__frieze--b" />
          </div>
        </div>
      </div>
    </section>
  )
}
