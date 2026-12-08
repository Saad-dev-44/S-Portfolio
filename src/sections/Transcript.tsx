import { useRef, type PointerEvent } from 'react'
import { transcript } from '../content/profile'
import { SectionHead } from '../components/SectionHead'
import { X } from '../components/XRay'

const POINTS: Record<string, number> = { 'A+': 4, A: 4, 'A−': 3.7, 'B+': 3.3, B: 3 }

export function Transcript() {
  const paper = useRef<HTMLDivElement>(null)
  const graded = transcript.courses.filter((c) => c.grade in POINTS)
  const gpa = graded.reduce((a, c) => a + POINTS[c.grade], 0) / graded.length

  const tilt = (e: PointerEvent<HTMLDivElement>) => {
    const el = paper.current
    if (!el || e.pointerType !== 'mouse') return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    el.style.setProperty('--rx', `${(-y * 6).toFixed(2)}deg`)
    el.style.setProperty('--ry', `${(x * 8).toFixed(2)}deg`)
    el.style.setProperty('--gx', `${((x + 0.5) * 100).toFixed(1)}%`)
    el.style.setProperty('--gy', `${((y + 0.5) * 100).toFixed(1)}%`)
  }
  const untilt = () => {
    paper.current?.style.setProperty('--rx', '0deg')
    paper.current?.style.setProperty('--ry', '0deg')
  }

  return (
    <section id="transcript" className="section transcript" data-section="transcript" data-label="04 — The degree">
      <div className="wrap transcript__wrap">
        <div className="transcript__copy">
          <SectionHead
            n="04"
            kicker="The degree I didn’t get"
            title={
              <>
                No diploma.
                <br />
                <em>Here’s my transcript.</em>
              </>
            }
          />
          <X
            title="Reframe"
            note="Humour disarms; specifics convince. The joke format lets me list real disciplines without sounding defensive about the missing paper."
            place="tr"
          >
            <p className="transcript__lead" data-rv>
              Universities teach the theory, then you go learn the job. I skipped to the job. Everything I know was learned by building
              it, breaking it, and building it again — then selling it to someone who had a real problem.
            </p>
          </X>
          <p className="transcript__lead transcript__lead--dim" data-rv>
            Self-taught isn’t a gap in the CV. It’s the CV: proof I can learn anything fast, without anyone making me.
          </p>
        </div>

        <div className="transcript__stage" onPointerMove={tilt} onPointerLeave={untilt}>
          <div className="paper" ref={paper} data-rv>
            <div className="paper__glare" />
            <header className="paper__head">
              <div>
                <span className="paper__k">Official transcript of record</span>
                <h3>{transcript.institution}</h3>
              </div>
              <span className="paper__seal" aria-hidden="true">
                <svg viewBox="0 0 100 100">
                  <defs>
                    <path id="circ" d="M50,50 m-36,0 a36,36 0 1,1 72,0 a36,36 0 1,1 -72,0" />
                  </defs>
                  <circle cx="50" cy="50" r="46" />
                  <circle cx="50" cy="50" r="28" />
                  <text>
                    <textPath href="#circ">SELF-ISSUED · NOT ACCREDITED · STILL WORKS ·</textPath>
                  </text>
                  <text x="50" y="56" textAnchor="middle" className="paper__seal-c">
                    S.B.
                  </text>
                </svg>
              </span>
            </header>
            <dl className="paper__meta">
              <div>
                <dt>Student</dt>
                <dd>{transcript.student}</dd>
              </div>
              <div>
                <dt>Program</dt>
                <dd>{transcript.program}</dd>
              </div>
              <div>
                <dt>Tuition</dt>
                <dd>{transcript.tuition}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{transcript.status}</dd>
              </div>
            </dl>
            <table className="paper__table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Course</th>
                  <th className="hide-sm">Instructor</th>
                  <th>Grade</th>
                </tr>
              </thead>
              <tbody>
                {transcript.courses.map((c) => (
                  <tr key={c.code}>
                    <td className="mono">{c.code}</td>
                    <td>{c.name}</td>
                    <td className="hide-sm paper__instr">{c.instructor}</td>
                    <td className="paper__grade">{c.grade}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <footer className="paper__foot">
              <div>
                <span className="paper__k">Cumulative GPA</span>
                <b>{gpa.toFixed(2)}</b>
                <span className="paper__small">weighted by pain</span>
              </div>
              <div className="paper__sign">
                <span className="paper__signature">Saad Bhalil</span>
                <span className="paper__k">Verified by: six running systems ↑</span>
              </div>
            </footer>
          </div>
        </div>
      </div>
    </section>
  )
}
