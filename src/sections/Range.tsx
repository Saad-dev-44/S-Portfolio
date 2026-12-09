import { range } from '../content/profile'
import { SectionHead } from '../components/SectionHead'
import { X } from '../components/XRay'

/** The range: the whole chain from diagnosis to revenue, and where everyone else stops. */
export function Range() {
  const n = range.chain.length
  return (
    <section id="range" className="section range" data-section="range" data-label="01b — The range">
      <div className="wrap">
        <SectionHead
          n="01b"
          kicker="The range"
          ar="المدى"
          fold={6}
          title={
            <>
              Architect, engineer, operator, closer. <em>One invoice.</em>
            </>
          }
          sub="Most expertise stops at a handoff. Mine runs the whole chain — from the first diagnosis to the signed contract and the quarter after it."
        />

        <X
          title="Category of one"
          note="Draw the value chain, then mark where each familiar alternative stops. The reader does the maths: three vendors and two handoffs, or one person accountable for all of it."
          place="tr"
        >
          <div className="chain" data-rv style={{ ['--n' as string]: n }}>
            <ol className="chain__steps">
              {range.chain.map((c, i) => (
                <li key={c.k} className="chain__step" style={{ ['--i' as string]: i }}>
                  <span className="chain__i">{String(i + 1).padStart(2, '0')}</span>
                  <b>{c.k}</b>
                  <span>{c.note}</span>
                </li>
              ))}
            </ol>
            <div className="chain__bars">
              {range.stops.map((s) => (
                <div
                  key={s.who}
                  className="chain__bar"
                  style={{ ['--a' as string]: s.from ?? 0, ['--b' as string]: s.at }}
                >
                  <span>{s.who}</span>
                </div>
              ))}
              <div className="chain__bar chain__bar--me" style={{ ['--a' as string]: 0, ['--b' as string]: n }}>
                <span>Saad — the whole chain</span>
              </div>
            </div>
          </div>
        </X>

        <div className="range__grid">
          {range.columns.map((c, i) => (
            <article key={c.id} className={`rcol rcol--${c.id}`} data-rv style={{ ['--d' as string]: `${i * 90}ms` }}>
              <header className="rcol__h">
                <span className="rcol__n">{String(i + 1).padStart(2, '0')}</span>
                <h3>{c.name}</h3>
                <span className="rcol__lvl">{c.level}</span>
              </header>
              <ul className="rcol__owns">
                {c.owns.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
              <p className="rcol__hold">
                <span>You hold</span>
                {c.hold}
              </p>
              <div className="rcol__proof">
                <span>Proof on this page</span>
                {c.proof.map((p) => (
                  <a key={p.href} href={p.href} data-cursor="open">
                    {p.label} ↘
                  </a>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
