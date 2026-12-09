'use client'
/**
 * HOW THE GENIUS HUMAN BUILT IT: Episode 01, "The Architect".
 *
 * Not a page about the work: an episode set inside it. One painted dusk, a sea of
 * cloud, and four landmarks that are the four disciplines: a tower being built
 * (architecture), an observatory that searches (AI), a canyon of bids and asks
 * (markets) and a bridge that reaches you (business and sales). Scroll is the
 * playhead. The camera cuts between scenes, subtitles carry the voice, and every
 * landmark opens a product that actually runs. Then the credits, the price, and
 * the next episode.
 */
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import './human.css'
import '@fontsource/noto-serif-jp/700.css'
import { contactInfo, offers, offersNote, profile } from '@/content/profile'
import { disciplines, method } from '@/content/site'
import { META, TOOLS, type ToolId } from '@/tools/registry'
import { useToolRoute } from '@/shell/useToolRoute'
import { canGL, tier } from '@/shell/gl'
import { track } from '@/lib/leads'
import { switchIdentity } from '@/lib/identity'
import { loadSite } from '@/shell/sites'
import { proofLines, useProof } from '@/builds/useProof'
import { useBuildRoute } from '@/builds/useBuildRoute'
import { BUILDS, type BuildId } from '@/builds/registry'
import type { Proof } from '@/builds/proof'
import { film, SCENES, type SceneId } from './film'
import { scroller, startPlay } from './play'
import { BriefForm, BuildSheet, PILLAR_NOTE, ToolSheet } from './Sheets'
import { CloserPoster, HelmPoster, OraclePoster, RelayPoster } from './posters'

const World = lazy(() => import('./world/World'))

/** the four chapters: where each discipline lives in the world, and what runs there */
const CHAPTERS: {
  scene: SceneId
  n: string
  title: string
  jp: string
  disc: (typeof disciplines)[number]
  build: BuildId
  poster: () => ReactNode
  subs: [string, string]
  side: 'l' | 'r'
}[] = [
  {
    scene: 'tower',
    n: '01',
    title: 'The Tower',
    jp: '塔',
    disc: disciplines[0],
    build: 'relay',
    poster: () => <RelayPoster />,
    subs: ['First, the part nobody sees.', 'Boundaries, failure and cost, decided before a line of code.'],
    side: 'r',
  },
  {
    scene: 'observatory',
    n: '02',
    title: 'The Observatory',
    jp: '観測所',
    disc: disciplines[1],
    build: 'oracle',
    poster: () => <OraclePoster />,
    subs: ['Then the intelligence inside it.', 'Tested like an attacker would. Priced like an accountant would.'],
    side: 'l',
  },
  {
    scene: 'exchange',
    n: '03',
    title: 'The Exchange',
    jp: '取引所',
    disc: disciplines[2],
    build: 'helm',
    poster: () => <HelmPoster />,
    subs: ['Money moves through it.', 'Every position sized from the downside, with the emotion removed.'],
    side: 'r',
  },
  {
    scene: 'bridge',
    n: '04',
    title: 'The Bridge',
    jp: '橋',
    disc: disciplines[3],
    build: 'closer',
    poster: () => <CloserPoster />,
    subs: ['And none of it matters…', '…until someone on the other side signs.'],
    side: 'l',
  },
]

const H = (id: SceneId) => `${SCENES.find((s) => s.id === id)!.vh}vh`

export default function HumanSite() {
  const root = useRef<HTMLDivElement>(null)
  const [tool, setTool] = useToolRoute()
  const [build, setBuild] = useBuildRoute()
  const [gl] = useState(canGL)
  const [low] = useState(() => tier() === 'low')
  const p = useProof()

  useEffect(() => {
    film.low = low
    return root.current ? startPlay(root.current) : undefined
  }, [low])
  useEffect(() => {
    film.paused = !!(tool || build)
    if (tool || build) scroller.stop()
    else scroller.start()
  }, [tool, build])

  const go = (e: React.MouseEvent, id: string) => {
    e.preventDefault()
    scroller.to(`#${id}`)
  }
  const lines = proofLines(p)

  return (
    <div className="hs ep" ref={root} data-now="cold">
      {/* ── the film ─────────────────────────────────────────── */}
      <div className="ep-stage" aria-hidden="true">
        {gl ? (
          <Suspense fallback={<Painted />}>
            <World low={low} />
          </Suspense>
        ) : (
          <Painted />
        )}
      </div>
      <div className="ep-fx" aria-hidden="true">
        <canvas className="ep-speed" data-speed />
        <i className="ep-flash" data-flash />
        <i className="ep-bars ep-bars--t" />
        <i className="ep-bars ep-bars--b" />
        <i className="ep-grain" />
      </div>

      {/* ── the player ───────────────────────────────────────── */}
      <header className="ep-hud">
        <a className="ep-logo" href="#main" onClick={(e) => (e.preventDefault(), scroller.toScene('op', 0.3))}>
          <b>THE EXPERT</b>
          <span lang="ja">第一話「設計者」</span>
        </a>
        <nav className="ep-chapters" aria-label="Chapters">
          {SCENES.filter((s) => s.id !== 'eyecatch').map((s) => (
            <button
              key={s.id}
              data-tick={s.id}
              onClick={() => (s.id === 'ed' ? scroller.to('#credits') : scroller.toScene(s.id, 0.04))}
            >
              <span>{s.label}</span>
            </button>
          ))}
        </nav>
        <div className="ep-hud__r">
          <span className="ep-tc">
            <i className="ep-rec" /> <b data-tc>00:00</b> / 22:00
          </span>
          <a className="ep-btn ep-btn--sm ep-btn--glass" href="#commission" onClick={(e) => go(e, 'commission')}>
            Commission
          </a>
        </div>
        <i className="ep-progress" aria-hidden="true">
          <i data-bar />
        </i>
      </header>
      <button className="ep-skip" onClick={() => scroller.to('#credits')}>
        Skip to the credits <span aria-hidden="true">⏭</span>
      </button>

      <main id="main">
        {/* ── cold open ──────────────────────────────────────── */}
        <section className="ep-scene" data-scene="cold" style={{ height: H('cold') }} aria-label="Cold open">
          <div className="ep-pin">
            <i className="ep-curtain" />
            <p className="ep-slate">
              <span>Prologue</span>
              <span lang="ja">序</span>
            </p>
            <Sub cue="0.06,0.28">Every system I’ve watched fail…</Sub>
            <Sub cue="0.28,0.5">…failed at a handoff.</Sub>
            <Sub cue="0.5,0.76">The architect handed it to the builders. The builders handed it to sales.</Sub>
            <Sub cue="0.76,1.01" strong>
              So I stopped handing off.
            </Sub>
            <p className="ep-hint" data-cue="0,0.2">
              Scroll to play <i aria-hidden="true">↓</i>
            </p>
          </div>
        </section>

        {/* ── title ──────────────────────────────────────────── */}
        <section className="ep-scene ep-op" data-scene="op" style={{ height: H('op') }} aria-label="Title">
          <div className="ep-pin">
            <div className="ep-title" data-cue="0.04,0.86">
              <p className="ep-title__ep">Episode 01 · The Architect</p>
              <h1>
                <span>The</span>
                <span>Expert</span>
              </h1>
              <p className="ep-title__jp" lang="ja">
                第一話
                <br />
                設計者
              </p>
              <p className="ep-title__by">
                {profile.name} <i>·</i> {profile.location}
              </p>
            </div>
            <div className="ep-pitch" data-cue="0.3,0.86">
              <p className="ep-pitch__h">
                Systems that scale. <em>Revenue that compounds.</em>
              </p>
              <p className="ep-pitch__p">
                I architect software, AI and market systems, then build the sales that pay for them. One person, from
                the first diagram to the signed contract.
              </p>
              <div className="ep-pitch__cta">
                <button className="ep-btn ep-btn--sun" onClick={() => scroller.toScene('tower', 0.03)}>
                  Watch the work <span aria-hidden="true">▶</span>
                </button>
                <a className="ep-btn ep-btn--glass" href="#commission" onClick={(e) => go(e, 'commission')}>
                  Commission from {offers[0].price}
                </a>
              </div>
              <p className="ep-avail">
                <i className="ep-live" /> {profile.availability}
              </p>
            </div>
            <ProofStrip p={p} />
          </div>
        </section>

        {/* ── the four chapters ──────────────────────────────── */}
        {CHAPTERS.slice(0, 2).map((c) => (
          <Chapter key={c.scene} c={c} p={p} open={setBuild} tool={setTool} />
        ))}

        {/* ── eyecatch ───────────────────────────────────────── */}
        <section className="ep-scene ep-eye" data-scene="eyecatch" style={{ height: H('eyecatch') }} aria-hidden="true">
          <div className="ep-pin">
            <div className="ep-eye__card" data-cue="0.02,0.98">
              <span className="ep-eye__sun" />
              <b>THE EXPERT</b>
              <span lang="ja">後半へ</span>
              <small>Part B · markets and money</small>
            </div>
          </div>
        </section>

        {CHAPTERS.slice(2).map((c) => (
          <Chapter key={c.scene} c={c} p={p} open={setBuild} tool={setTool} />
        ))}

        {/* ── finale ─────────────────────────────────────────── */}
        <section className="ep-scene ep-fin" data-scene="finale" style={{ height: H('finale') }} aria-label="One head">
          <div className="ep-pin">
            <Sub cue="0.06,0.26">Four disciplines.</Sub>
            <Sub cue="0.26,0.46" strong>
              One accountable head.
            </Sub>
            <div className="ep-fin__chain" data-cue="0.5,1.01">
              <p style={{ ['--i' as string]: 0 }}>
                A consultant stops at the <s>diagnosis</s>.
              </p>
              <p style={{ ['--i' as string]: 1 }}>
                An agency stops at the <s>build</s>.
              </p>
              <p style={{ ['--i' as string]: 2 }}>
                A sales hire starts at the <s>sale</s>.
              </p>
              <p className="ep-fin__me" style={{ ['--i' as string]: 3 }}>
                I don’t stop.
              </p>
            </div>
          </div>
        </section>

        {/* ── the credits: who made it, what it costs, how to reach him ── */}
        <section className="ep-scene ep-ed" data-scene="ed" id="credits" aria-label="Credits">
          <Credits lines={lines} open={setBuild} />

          <section className="ep-sec" id="commission">
            <header className="ep-head">
              <span className="ep-kicker">Commission</span>
              <h2>
                Priced in public. <em>Scoped in writing.</em>
              </h2>
            </header>
            <div className="ep-offers">
              {offers.map((o, i) => (
                <article key={o.id} className={`ep-offer ${o.featured ? 'is-featured' : ''}`}>
                  <span className="ep-offer__n">{['Pilot', 'Season', 'Series'][i]}</span>
                  {o.featured && <span className="ep-offer__flag">Most chosen</span>}
                  <h3>{o.name}</h3>
                  <p className="ep-offer__pitch">{o.pitch}</p>
                  <p className="ep-offer__price">
                    <b>{o.price}</b> <span>{o.cadence}</span>
                  </p>
                  <ul>
                    {o.items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                  <a
                    className={`ep-btn ${o.featured ? 'ep-btn--sun' : 'ep-btn--glass'}`}
                    href="#brief"
                    onClick={(e) => {
                      track.flag(`offer-${o.id}`, `Chose ${o.name}`)
                      go(e, 'brief')
                    }}
                  >
                    {o.cta}
                  </a>
                </article>
              ))}
            </div>
            <button className="ep-own" onClick={() => setBuild('closer')}>
              <span className="ep-kicker">Or price it yourself</span>
              <b>Five questions in Closer: three priced options, the return on each, and a proposal you can print.</b>
              <span aria-hidden="true">→</span>
            </button>
            <p className="ep-guarantee">
              <span aria-hidden="true">✓</span> {offersNote.guarantee} <small>{offersNote.fine}</small>
            </p>
          </section>

          <section className="ep-sec" id="instruments">
            <header className="ep-head ep-head--row">
              <div>
                <span className="ep-kicker">Bonus features</span>
                <h2>
                  Ten instruments <em>for expensive questions.</em>
                </h2>
              </div>
              <p>Each runs real models in your browser: queueing theory, Monte Carlo, Bayesian statistics.</p>
            </header>
            <ul className="ep-tools">
              {TOOLS.map((t) => (
                <li key={t.id}>
                  <button onClick={() => setTool(t.id as ToolId)}>
                    <span className="ep-tools__c">{t.code}</span>
                    <b>{t.name}</b>
                    <span className="ep-tools__a">“{t.ask}”</span>
                    <span className="ep-tools__p">{t.pillar}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="ep-sec" id="method">
            <header className="ep-head">
              <span className="ep-kicker">How an engagement runs</span>
              <h2>
                Four steps. <em>Each ends with something you can hold.</em>
              </h2>
            </header>
            <ol className="ep-method">
              {method.map((m) => (
                <li key={m.n}>
                  <span>{m.n}</span>
                  <h3>{m.title}</h3>
                  <small>{m.time}</small>
                  <p>{m.body}</p>
                </li>
              ))}
            </ol>
          </section>

          <BriefForm />

          <NextEpisode />

          <footer className="ep-end">
            <p className="ep-end__tbc" lang="ja">
              つづく
            </p>
            <p className="ep-end__en">To be continued, with you.</p>
            <ul className="ep-end__lines">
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
            <p className="ep-end__row">
              <span>{profile.role}</span>
              <span>
                © {new Date().getFullYear()} {profile.name}
              </span>
            </p>
          </footer>
        </section>
      </main>

      <ToolSheet id={tool} onClose={() => setTool(null)} />
      <BuildSheet
        id={build}
        onClose={() => setBuild(null)}
        onBrief={() => window.setTimeout(() => scroller.to('#brief'), 60)}
      />
    </div>
  )
}

/** A subtitle: white with a dark edge, the way an episode is subtitled. */
function Sub({ cue, children, strong }: { cue: string; children: ReactNode; strong?: boolean }) {
  return (
    <p className={`ep-sub ${strong ? 'ep-sub--strong' : ''}`} data-cue={cue}>
      <span>{children}</span>
    </p>
  )
}

function ProofStrip({ p }: { p: Proof }) {
  return (
    <div className="ep-proof" data-cue="0.45,0.86" data-state={p.state}>
      <p>
        <i className="ep-live" />{' '}
        {p.state === 'done' ? 'Measured on your device, just now' : 'Measuring on your device…'}
      </p>
      <ul>
        {proofLines(p).map((l) => (
          <li key={l.id}>
            <b>{l.value}</b>
            <span>{l.unit}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Chapter({
  c,
  p,
  open,
  tool,
}: {
  c: (typeof CHAPTERS)[number]
  p: Proof
  open: (id: BuildId) => void
  tool: (id: ToolId) => void
}) {
  const b = BUILDS[c.build]
  const l = proofLines(p).find((x) => x.id === c.build)!
  return (
    <section
      className={`ep-scene ep-ch ep-ch--${c.side}`}
      data-scene={c.scene}
      id={`case-${c.build}`}
      style={{ height: H(c.scene) }}
      aria-label={`${c.title}: ${c.disc.name}`}
    >
      <div className="ep-pin">
        {/* the subtitle card: the cut into the chapter */}
        <div className="ep-card" data-cue="0,0.14">
          <span className="ep-card__n">{c.n}</span>
          <div>
            <p className="ep-card__d">{c.disc.name}</p>
            <h2>{c.title}</h2>
          </div>
          <span className="ep-card__jp" lang="ja">
            {c.jp}
          </span>
        </div>
        <Sub cue="0.12,0.32">{c.subs[0]}</Sub>
        <Sub cue="0.32,0.52">{c.subs[1]}</Sub>

        <article className="ep-panel" data-cue="0.42,1.01">
          <header>
            <span className="ep-kicker">
              {c.n} · {c.disc.name} · {c.disc.level}
            </span>
            <h3>{c.disc.promise}</h3>
          </header>
          <ul className="ep-panel__owns">
            {c.disc.owns.slice(0, 3).map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
          <p className="ep-panel__hold">
            <span>You hold</span> {c.disc.deliver}
          </p>
          <div className="ep-panel__tools">
            {c.disc.tools.map((t) => (
              <button key={t} onClick={() => tool(t)}>
                {META[t].name} <span aria-hidden="true">↗</span>
              </button>
            ))}
          </div>
        </article>

        <aside className="ep-screen" data-cue="0.5,1.01">
          <header>
            <span>
              <i className="ep-live" /> {b.code} · {b.name} · live
            </span>
            <span>{PILLAR_NOTE[c.build]}</span>
          </header>
          <div className="ep-screen__view">
            <button className="ep-screen__hit" onClick={() => open(c.build)} aria-label={`Open ${b.name}`} />
            {c.poster()}
          </div>
          <footer>
            <p>
              <b>{l.value}</b> {l.unit}
              <small>{l.note}</small>
            </p>
            <button className="ep-btn ep-btn--sun ep-btn--sm" onClick={() => open(c.build)}>
              Run {b.name} <span aria-hidden="true">↗</span>
            </button>
          </footer>
        </aside>
      </div>
    </section>
  )
}

/** The ending credits: one name on every line. That is the point. */
function Credits({ lines, open }: { lines: ReturnType<typeof proofLines>; open: (id: BuildId) => void }) {
  const staff: [string, string][] = [
    ['Systems architecture', profile.name],
    ['Applied AI', profile.name],
    ['Markets & Web3', profile.name],
    ['Business & sales', profile.name],
    ['Copy, pricing & proposals', profile.name],
    ['Handoffs', 'none'],
    ['Filmed in', profile.location],
  ]
  return (
    <div className="ep-credits">
      <p className="ep-credits__t">
        THE EXPERT <span lang="ja">第一話「設計者」</span>
      </p>
      <dl>
        {staff.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd className={v === 'none' ? 'is-none' : ''}>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="ep-credits__s">Running on this page, right now</p>
      <ul className="ep-credits__builds">
        {lines.map((l) => (
          <li key={l.id}>
            <button onClick={() => open(l.id)}>
              <span>{BUILDS[l.id].name}</span>
              <b>{l.value}</b>
              <small>{l.unit}</small>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Next time: the other two sites, as the next episodes. */
function NextEpisode() {
  const go = (id: 'psycho' | 'alien') => (e: React.MouseEvent) =>
    void switchIdentity(id, { x: e.clientX, y: e.clientY }, () => loadSite(id))
  return (
    <section className="ep-sec ep-next" aria-label="Next episode">
      <p className="ep-next__k">
        <span lang="ja">次回予告</span> Next time
      </p>
      <div className="ep-next__grid">
        <button className="ep-next__card ep-next__card--psycho" onClick={go('psycho')}>
          <small>Episode 02</small>
          <b>The Psychopath</b>
          <span>The same record, told by someone who has been watching you read it.</span>
          <i aria-hidden="true">▶</i>
        </button>
        <button className="ep-next__card ep-next__card--alien" onClick={go('alien')}>
          <small>Episode 03</small>
          <b>The Alien</b>
          <span>The same record, received as a signal from somewhere else.</span>
          <i aria-hidden="true">▶</i>
        </button>
      </div>
    </section>
  )
}

/** Without WebGL or with reduced motion: the same dusk, painted flat. */
function Painted() {
  return (
    <div className="ep-painted">
      <i />
      <i />
      <i />
    </div>
  )
}
