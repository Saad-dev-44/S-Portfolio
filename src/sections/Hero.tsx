import { lazy, Suspense, useEffect, useRef, useState, type RefObject } from 'react'
import { hero, identityCopy, offers, personas, profile } from '../content/profile'
import { identity } from '../lib/identity'
import { Decode } from '../components/Decode'
import { X } from '../components/XRay'
import { ZelligeWall } from '../zellige/Wall'
import { setPersona, usePersona, personaStore } from '../lib/persona'
import { useStore } from '../lib/store'
import { Rich } from '../components/Rich'
import { toast } from '../components/toast'
import { worldOn } from '../world/state'
import { HeroControls } from '../world/HeroControls'
import { AlienReadout } from '../alien/Readout'

const ZelligeAssembly = lazy(() => import('../zellige/Assembly'))

/** WebGL2 or bust: without it the flat, hand-drawn wall from V3 takes over. */
function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

/** Architect's dimension line — measures the headline live. */
function Dimension({ target }: { target: RefObject<HTMLElement | null> }) {
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = target.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(Math.round(el.getBoundingClientRect().width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [target])
  return (
    <div className="dim" style={{ width: w || undefined }} aria-hidden="true">
      <span className="dim__tick" />
      <span className="dim__line" />
      <span className="dim__label">{w} px · measured live</span>
      <span className="dim__line" />
      <span className="dim__tick" />
    </div>
  )
}

export function Hero() {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [gl] = useState(hasWebGL)
  const [webgl2] = useState(worldOn)
  const id = useStore(identity, (s) => s.id)
  const copy = identityCopy[id]
  const alien = id === 'alien'
  const p = usePersona()
  const sub = p.id === 'any' && copy.sub ? copy.sub : p.sub
  const changedAt = useStore(personaStore, (s) => s.changedAt)
  const pick = (id: (typeof personas)[number]['id']) => {
    const next = p.id === id ? 'any' : id
    setPersona(next)
    const np = personas.find((x) => x.id === next)!
    if (next !== 'any') toast(`Page re-composed for ${np.short}.`, 'accent')
  }

  return (
    <section id="hero" className="hero" data-section="hero" data-label="Index">
      <div className="wrap">
        <div className="hero__grid">
          <div className="hero__text">
            <div className="hero__kicker">
              <span>{profile.name}</span>
              <span className="hero__kicker-sep hide-sm" />
              <span className="hide-sm">{profile.role}</span>
              <span className="hero__kicker-sep" />
              <span className="hero__avail">
                <span className="led led--ok led--pulse" />
                {profile.availability}
              </span>
            </div>

            <X
              title="Pattern interrupt"
              note="Method first, job title never. The verb is clinical — ‘take apart’ — and the only coloured, italic phrase is the outcome. Fig. 1 does literally what the headline says: press E."
              place="r"
              className="hero__titlewrap"
            >
              <h1 className="hero__title" ref={titleRef}>
                {copy.lines.map((l, i) => (
                  <span className="hero__line" key={id + l} style={{ ['--i' as string]: i }}>
                    <span>{alien ? <Decode text={l} delay={300 + i * 380} /> : l}</span>
                  </span>
                ))}
                <span className="hero__line" key={id + 'punch'} style={{ ['--i' as string]: copy.lines.length }}>
                  <em>{alien ? <Decode text={copy.punch} delay={1100} /> : copy.punch}</em>
                </span>
              </h1>
            </X>
            <Dimension target={titleRef} />

            <X
              title="Authority by precedent"
              note="Instead of listing adjectives, one claim the whole page has to back up: the expert. The reader files me under ‘proven’ before reading a single résumé line."
              place="r"
              className="xr--fit"
            >
              <p className="hero__sub" key={p.id + id}>
                <Rich text={sub} />
              </p>
            </X>
            <div className="hero__ctas">
              <a href="#work" className="btn btn--primary" data-cursor="proof">
                {p.cta} <span aria-hidden="true">↓</span>
              </a>
              <a href="#contact" className="btn btn--ghost" data-cursor="let's go">
                Start a project
              </a>
            </div>

            <X
              title="Message–market fit"
              note="One click re-composes the page for the reader: the intro, the call to action, the order of the systems and the recommended engagement. Same proof, ordered by what this reader values."
              place="r"
              className="xr--fit"
            >
              <div className="persona" role="group" aria-label="Tailor this page for your role">
                <span className="persona__k">Tailor this page for</span>
                <div className="persona__opts">
                  {personas
                    .filter((x) => x.id !== 'any')
                    .map((x) => (
                      <button
                        key={x.id}
                        className={`persona__b ${p.id === x.id ? 'is-on' : ''}`}
                        aria-pressed={p.id === x.id}
                        onClick={() => pick(x.id)}
                        data-cursor="tailor"
                      >
                        {x.label}
                      </button>
                    ))}
                </div>
              </div>
              {p.id !== 'any' && changedAt > 0 && (
                <p className="persona__note" key={changedAt}>
                  Re-composed for {p.short}: intro rewritten · systems re-ordered ·{' '}
                  {offers.find((o) => o.id === p.featured)?.name} recommended.
                </p>
              )}
            </X>
          </div>

          <X
            title="Un-copyable identity"
            note="A template can’t produce this: it’s computed from a 1925 geometric method, lit in a custom shader, and rooted in where I’m from. Memorable beats ‘clean’."
            place="it"
            className={`hero__wall ${webgl2 && id !== 'human' ? 'hero__wall--world' : ''}`}
          >
            {webgl2 && id !== 'human' ? (
              <div className="hero__gate">{alien ? <AlienReadout /> : <HeroControls />}</div>
            ) : gl ? (
              <Suspense fallback={<div className="asm asm--loading" aria-hidden="true" />}>
                <ZelligeAssembly />
              </Suspense>
            ) : (
              <ZelligeWall tiling="488" />
            )}
            <div className="hero__plaque">
              <span className="hero__plaque-word">{copy.plaqueWord}</span>
              <span className="hero__plaque-ar" lang="ar">
                {copy.plaqueAr}
              </span>
              <p>
                <i>n.</i>
                {copy.plaqueNote}
              </p>
            </div>
          </X>
        </div>

        <X
          title="Specificity > adjectives"
          note="No ‘passionate’, no ‘innovative’. Countable claims the visitor can verify on this same page — every number here is literally true."
          place="tr"
        >
          <dl className="hero__stats">
            {hero.stats.map((s) => (
              <div key={s.label} className="hero__stat" data-rv>
                <dt>{s.value}</dt>
                <dd>{s.label}</dd>
              </div>
            ))}
          </dl>
        </X>
      </div>
    </section>
  )
}
