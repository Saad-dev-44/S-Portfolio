import { offers, offersNote } from '../content/profile'
import { SectionHead } from '../components/SectionHead'
import { X } from '../components/XRay'
import { track } from '../lib/leads'
import { usePersona } from '../lib/persona'
import { Emblem } from '../zellige/ornament'

/** Each commission is a piece of rising complexity — the same rule, more folds. */
const PIECE: Record<string, { fold: number; label: string }> = {
  teardown: { fold: 4, label: '4-fold · the first cut' },
  build: { fold: 8, label: '8-fold · the full piece' },
  fractional: { fold: 12, label: '12-fold · the whole wall' },
}

const NOTES: Record<string, { title: string; note: string }> = {
  teardown: {
    title: 'Foot in the door',
    note: 'A small, low-risk first purchase. Once someone has paid you once, the second ‘yes’ is far easier — and the teardown naturally scopes the build.',
  },
  build: {
    title: 'The decoy effect',
    note: 'The middle option is the one I want chosen. It’s visually loudest, labelled ‘recommended’, and flanked by a cheaper ‘too small’ and a pricier ‘too big’.',
  },
  fractional: {
    title: 'Price anchor',
    note: 'The highest number on the page resets what ‘expensive’ means. Next to a monthly retainer, a one-off build feels like the sensible choice — anchors work even when they’re rarely bought.',
  },
}

export function Offers() {
  const persona = usePersona()
  const pick = persona.featured
  return (
    <section id="offers" className="section offers" data-section="offers" data-label="06 — Engagements">
      <div className="wrap">
        <SectionHead
          n="06"
          ar="العروض"
          fold={9}
          kicker="Engagements"
          title={
            <>
              Three commissions.
              <br />
              <em>One standard.</em>
            </>
          }
          sub="Clear scopes, fixed prices. Every commission carries the architecture and the revenue side — the whole point of hiring one person who masters both."
        />
        <div className="offers__grid">
          {offers.map((o, i) => {
            const featured = o.id === pick
            return (
            <X key={o.id} title={NOTES[o.id].title} note={NOTES[o.id].note} place="in" className={`offer ${featured ? 'offer--featured' : ''}`}>
              <div className="offer__inner" data-rv style={{ ['--d' as string]: `${i * 90}ms` }}>
                {featured && (
                  <span className="offer__badge">{persona.id === 'any' ? 'Recommended' : `Recommended · ${persona.short}`}</span>
                )}
                <div className="offer__piece">
                  <Emblem n={PIECE[o.id].fold} size={58} variant={featured ? 'tile' : 'line'} className="offer__emb" />
                  <span className="offer__n">
                    0{i + 1} · {PIECE[o.id].label}
                  </span>
                </div>
                <div className="offer__head">
                  <h3>{o.name}</h3>
                  <p>{o.pitch}</p>
                </div>
                <div className="offer__price">
                  <b>{o.price}</b>
                  <span>{o.cadence}</span>
                </div>
                <ul>
                  {o.items.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ul>
                <a
                  href="#contact"
                  className={`btn ${featured ? 'btn--primary' : 'btn--ghost'} offer__cta`}
                  onClick={() => {
                    track.flag('formStart', `Chose an offer: ${o.name}`)
                    window.dispatchEvent(new CustomEvent('sb:offer', { detail: o.id }))
                  }}
                  data-cursor="choose"
                >
                  {o.cta} <span aria-hidden="true">→</span>
                </a>
              </div>
            </X>
            )
          })}
        </div>
        <div className="offers__note" data-rv>
          <Emblem n={8} size={30} variant="seal" className="offers__shield" />
          <p>
            <b>{offersNote.guarantee}</b> <span>{offersNote.fine}</span>
          </p>
        </div>
      </div>
    </section>
  )
}
