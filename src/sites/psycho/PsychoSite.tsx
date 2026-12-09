'use client'
/**
 * HOW THE PSYCHOPATH BUILT IT.
 * Not a page: a wall. He pinned his whole record to it, strung it together in red,
 * and left room for one more subject. You. Drag to look around; pinch or ctrl+scroll to lean in.
 */
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import './psycho.css'
import { contactInfo, offers, offersNote, profile } from '@/content/profile'
import { chain, disciplines, method, voice } from '@/content/site'
import { META, TOOL_COMPONENTS, type ToolId } from '@/tools/registry'
import { useToolRoute } from '@/shell/useToolRoute'
import { fitScale, flyTo, mountBoard, stringPath, swayStrings, WORLD, zoomBy, type Pin } from './board'
import { Profile } from './Profile'
import { Interrogation } from './Interrogation'
import { SceneCard, SceneFile } from './Scenes'
import { Intro, useLamp, wantsTour, type TourStep } from './Theatre'
import { BUILD_IDS } from '@/builds/registry'
import { proofLines, useProof } from '@/builds/useProof'
import { useBuildRoute } from '@/builds/useBuildRoute'

type Item = { id: string; x: number; y: number; w: number; r: number; label: string }

const EXHIBIT: Record<ToolId, string> = {
  capacity: 'A',
  stream: 'B',
  evals: 'C',
  router: 'D',
  risk: 'E',
  amm: 'F',
  unit: 'G',
  experiment: 'H',
  pipeline: 'I',
  offer: 'J',
}

/** Where everything hangs. A real wall overlaps a little; so does this one. */
const L: Record<string, Item> = {
  title: { id: 'title', x: 1480, y: 150, w: 860, r: -1, label: 'Case header' },
  subject: { id: 'subject', x: 1700, y: 640, w: 440, r: -2, label: 'Subject #1: Saad Bhalil' },
  you: { id: 'you', x: 2330, y: 700, w: 390, r: 3, label: 'Subject #2: you' },
  stopped: { id: 'stopped', x: 1140, y: 760, w: 380, r: 2.5, label: 'The others' },
  arch: { id: 'arch', x: 420, y: 250, w: 480, r: -3, label: 'File 01: Architecture' },
  ai: { id: 'ai', x: 3080, y: 230, w: 480, r: 2.5, label: 'File 02: Applied AI' },
  markets: { id: 'markets', x: 360, y: 1520, w: 480, r: 2, label: 'File 03: Markets' },
  growth: { id: 'growth', x: 3080, y: 1500, w: 500, r: -2, label: 'File 04: Business & sales' },
  capacity: { id: 'capacity', x: 120, y: 1010, w: 270, r: -5, label: 'Exhibit A' },
  stream: { id: 'stream', x: 1000, y: 170, w: 270, r: 4, label: 'Exhibit B' },
  evals: { id: 'evals', x: 2620, y: 170, w: 270, r: -3, label: 'Exhibit C' },
  router: { id: 'router', x: 3620, y: 1050, w: 270, r: 4, label: 'Exhibit D' },
  risk: { id: 'risk', x: 980, y: 1660, w: 270, r: -4, label: 'Exhibit E' },
  amm: { id: 'amm', x: 220, y: 2280, w: 270, r: 3, label: 'Exhibit F' },
  unit: { id: 'unit', x: 2640, y: 1560, w: 270, r: -4, label: 'Exhibit G' },
  experiment: { id: 'experiment', x: 3660, y: 2160, w: 270, r: 3, label: 'Exhibit H' },
  pipeline: { id: 'pipeline', x: 2900, y: 2280, w: 270, r: -2, label: 'Exhibit I' },
  offer: { id: 'offer', x: 2560, y: 2010, w: 270, r: 5, label: 'Exhibit J' },
  deal: { id: 'deal', x: 1350, y: 1640, w: 1100, r: 0, label: 'The deal' },
  method: { id: 'method', x: 1240, y: 2330, w: 1180, r: 0, label: 'Procedure' },
  confess: { id: 'confess', x: 2850, y: 1080, w: 330, r: -3, label: 'Interrogation room' },
  helm: { id: 'helm', x: 170, y: 2960, w: 820, r: -1.5, label: 'Scene 01: Helm' },
  oracle: { id: 'oracle', x: 1110, y: 3000, w: 820, r: 1, label: 'Scene 02: Oracle' },
  relay: { id: 'relay', x: 2060, y: 2950, w: 820, r: -0.8, label: 'Scene 03: Relay' },
  closer: { id: 'closer', x: 3010, y: 2990, w: 820, r: 1.6, label: 'Scene 04: Closer' },
}

/** What he wrote in invisible ink. Only the UV torch shows it. */
const INK = [
  { x: 980, y: 1240, r: -6, t: 'every number on this wall is measured. on your machine. right now.' },
  { x: 2440, y: 1300, r: 4, t: 'he priced the work before you asked. look at the deal.' },
  { x: 560, y: 2060, r: -3, t: 'scene 04 is the sales process. he built that too.' },
  { x: 3200, y: 2600, r: 5, t: 'saadbhl.n1@gmail.com. he answers within a day.' },
  { x: 1560, y: 1140, r: 2, t: 'follow the red string from his photo. it ends at you.' },
  { x: 2500, y: 2720, r: -4, t: 'kill a consumer in scene 03. watch nothing get lost.' },
  { x: 240, y: 700, r: 6, t: 'not a template. there is no template for this.' },
  { x: 3500, y: 760, r: -5, t: '+212 712 355 597. whatsapp works.' },
]

const TOUR: TourStep[] = [
  {
    say: 'Case 0001. The subject builds systems. Then he makes them sell.',
    x: 1910,
    y: 340,
    s: () => Math.min(fitScale(), innerWidth / 960),
    hold: 3600,
  },
  {
    say: 'Four files, one per discipline. Most people keep one. He keeps all four.',
    x: 2000,
    y: 1250,
    s: () => fitScale() * 0.42,
    hold: 3800,
  },
  {
    say: 'Four scenes. The work itself, taped off. Still running.',
    x: 2000,
    y: 3240,
    s: () => fitScale() * 0.58,
    hold: 3800,
  },
  {
    say: 'The deal. Priced in public. He has nothing to hide about money.',
    x: 1900,
    y: 1880,
    s: () => fitScale() * 0.8,
    hold: 3600,
  },
  {
    say: 'And subject #2 has just walked in. That is you.',
    x: 2525,
    y: 960,
    s: () => Math.min(fitScale(), innerWidth / 480),
    hold: 3400,
  },
]

const LINKS: [string, string][] = [
  ['subject', 'title'],
  ['subject', 'you'],
  ['subject', 'stopped'],
  ['subject', 'arch'],
  ['subject', 'ai'],
  ['subject', 'markets'],
  ['subject', 'growth'],
  ['subject', 'deal'],
  ['arch', 'capacity'],
  ['arch', 'stream'],
  ['ai', 'evals'],
  ['ai', 'router'],
  ['markets', 'risk'],
  ['markets', 'amm'],
  ['growth', 'unit'],
  ['growth', 'experiment'],
  ['growth', 'pipeline'],
  ['growth', 'offer'],
  ['you', 'confess'],
  ['deal', 'method'],
  ['markets', 'helm'],
  ['ai', 'oracle'],
  ['arch', 'relay'],
  ['growth', 'closer'],
  ['method', 'oracle'],
  ['method', 'relay'],
]

const pin = (id: string): Pin => ({ x: L[id].x + L[id].w / 2, y: L[id].y + 14 })
const STRINGS = LINKS.map(([a, b]) => ({ a: pin(a), b: pin(b), ids: [a, b] }))
const DISC_NOTES: Record<string, string> = {
  arch: 'he draws the failure before the build',
  ai: 'breaks the model first. on purpose.',
  markets: 'sizes from the downside. never the hope.',
  growth: 'this is the part that pays for the rest',
}

export default function PsychoSite() {
  const viewRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const [tool, setTool] = useToolRoute()
  const [room, setRoom] = useState(false)
  const [index, setIndex] = useState(false)
  const [hot, setHot] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)
  const [scene, setScene] = useBuildRoute()
  const [uv, setUv] = useState(false)
  const [tour, setTour] = useState(wantsTour)
  const rootRef = useRef<HTMLDivElement>(null)
  const p = useProof()
  const lines = proofLines(p)
  useLamp(rootRef, uv)
  const endTour = useCallback(() => {
    try {
      sessionStorage.setItem('ps-tour', '1')
    } catch {}
    setTour(false)
    flyTo(pin('subject').x + 140, pin('subject').y + 110, fitScale(), 1.6)
  }, [])

  useEffect(() => {
    const v = viewRef.current
    const w = worldRef.current
    if (!v || !w) return
    const off = mountBoard(v, w, (c) => setZoom((z) => (Math.abs(z - c.s) > 0.02 ? c.s : z)))
    // the lights come on: start far away, then lean in on the subject
    flyTo(WORLD.w / 2, WORLD.h / 2, 0.14, 0)
    const t = wantsTour()
      ? 0
      : window.setTimeout(() => flyTo(pin('subject').x + 140, pin('subject').y + 110, fitScale(), 2.2), 650)
    const sway = svgRef.current ? swayStrings(svgRef.current, STRINGS) : () => {}
    return () => {
      off()
      sway()
      clearTimeout(t)
    }
  }, [])

  const go = (id: string) => {
    const it = L[id]
    setIndex(false)
    flyTo(it.x + it.w / 2, it.y + 260, Math.max(0.7, fitScale()))
  }
  const near = (id: string) => ({
    onPointerEnter: () => setHot(id),
    onPointerLeave: () => setHot((h) => (h === id ? null : h)),
  })
  const pos = (id: string) => ({
    left: L[id].x,
    top: L[id].y,
    width: L[id].w,
    ['--r' as string]: `${L[id].r}deg`,
  })

  return (
    <div className={`ps ${uv ? 'is-uv' : ''}`} ref={rootRef}>
      <header className="ps-bar">
        <div className="ps-bar__case">
          <b>Case 0001</b>
          <span>S. Bhalil · the expert</span>
        </div>
        <div className="ps-bar__act">
          <button onClick={() => setIndex((x) => !x)} aria-expanded={index}>
            Index
          </button>
          <button className={`ps-bar__uv ${uv ? 'is-on' : ''}`} onClick={() => setUv((x) => !x)} aria-pressed={uv}>
            UV torch
          </button>
          <button onClick={() => zoomBy(1 / 1.25)} aria-label="Lean back">
            −
          </button>
          <span className="ps-bar__z" aria-live="off">
            {Math.round(zoom * 100)}%
          </span>
          <button onClick={() => zoomBy(1.25)} aria-label="Lean in">
            +
          </button>
          <button className="ps-bar__room" onClick={() => setRoom(true)}>
            Interrogation room
          </button>
        </div>
      </header>

      {index && (
        <nav className="ps-index" aria-label="Board index" data-nodrag data-nowheel>
          <p className="ps-type">Everything on the wall</p>
          <ul>
            {Object.values(L).map((it) => (
              <li key={it.id}>
                <button onClick={() => go(it.id)}>
                  {it.label}
                  {it.id in META && <span> · {META[it.id as ToolId].name}</span>}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className="ps-view" ref={viewRef} aria-label="Investigation wall. Drag to look around.">
        <div className="ps-world" ref={worldRef} style={{ width: WORLD.w, height: WORLD.h }}>
          <svg ref={svgRef} className="ps-strings" width={WORLD.w} height={WORLD.h} aria-hidden="true">
            {STRINGS.map((s, i) => (
              <path
                key={i}
                data-s=""
                d={stringPath(s.a, s.b, 0, i * 1.7)}
                pathLength={1}
                style={{ ['--i' as string]: i }}
                className={hot && s.ids.includes(hot) ? 'is-hot' : ''}
              />
            ))}
          </svg>

          {/* case header */}
          <section className="ps-card ps-title" style={pos('title')} {...near('title')}>
            <p className="ps-type ps-title__k">{voice.psycho.kicker}</p>
            <h1 className="ps-title__h">
              {voice.psycho.title[0]}
              <br />
              <span>{voice.psycho.title[1]}</span>
            </h1>
            <p className="ps-title__sub">{voice.psycho.sub}</p>
            <span className="ps-stamp ps-stamp--tr">Open</span>
          </section>

          {/* subject #1 */}
          <section className="ps-card ps-polaroid" style={pos('subject')} {...near('subject')}>
            <div className="ps-polaroid__photo">
              <span className="ps-polaroid__init">S.B.</span>
              <span className="ps-polaroid__scan" aria-hidden="true" />
            </div>
            <p className="ps-hand ps-polaroid__cap">{profile.name}. the expert.</p>
            <dl className="ps-facts">
              <div>
                <dt>Occupation</dt>
                <dd>{profile.role}</dd>
              </div>
              <div>
                <dt>Last seen</dt>
                <dd>{profile.location}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{profile.availability}</dd>
              </div>
              <div>
                <dt>Method</dt>
                <dd>
                  Takes the system apart. <Redact>Then makes it sell.</Redact>
                </dd>
              </div>
            </dl>
            <span className="ps-circle" aria-hidden="true" />
          </section>

          {/* subject #2 */}
          <section className="ps-card ps-paper" style={pos('you')} {...near('you')}>
            <Profile />
          </section>

          {/* the others */}
          <section className="ps-card ps-note" style={pos('stopped')} {...near('stopped')}>
            <h3 className="ps-type">Known associates</h3>
            <ul className="ps-struck">
              {chain.stops.map((s) => (
                <li key={s.who}>
                  <s>{s.who}</s>
                  <span className="ps-hand">stopped at {chain.steps[s.to].k.toLowerCase()}</span>
                </li>
              ))}
            </ul>
            <p className="ps-type ps-note__line">He did not stop. {chain.steps.map((s) => s.k).join(' → ')}.</p>
          </section>

          {/* the four files */}
          {disciplines.map((d) => (
            <section key={d.id} className="ps-card ps-folder" style={pos(d.id)} {...near(d.id)}>
              <span className="ps-folder__tab ps-type">
                File {d.n} — {d.name}
              </span>
              <p className="ps-folder__promise">{d.promise}</p>
              <ul className="ps-folder__list">
                {d.owns.map((o, i) => (
                  <li key={o}>{i === 1 ? <Redact>{o}</Redact> : o}</li>
                ))}
              </ul>
              <p className="ps-folder__deliver">
                <b className="ps-type">Evidence left behind:</b> {d.deliver}
              </p>
              <p className="ps-hand ps-folder__note">{DISC_NOTES[d.id]}</p>
              <span className="ps-folder__rank ps-type">Rank: {d.level}</span>
            </section>
          ))}

          {/* exhibits */}
          {(Object.keys(EXHIBIT) as ToolId[]).map((t) => (
            <button key={t} className="ps-card ps-exhibit" style={pos(t)} onClick={() => setTool(t)} {...near(t)}>
              <span className="ps-exhibit__tag ps-type">Exhibit {EXHIBIT[t]}</span>
              <span className="ps-hand ps-exhibit__ask">{META[t].ask}</span>
              <span className="ps-exhibit__name ps-type">{META[t].name}</span>
              <span className="ps-exhibit__open">Open the file →</span>
            </button>
          ))}

          {/* the deal: ransom notes */}
          <section className="ps-deal" style={pos('deal')} {...near('deal')}>
            <h2 className="ps-type ps-deal__h">The deal</h2>
            <div className="ps-deal__notes">
              {offers.map((o, i) => (
                <article key={o.id} className="ps-ransom" style={{ ['--r' as string]: `${[-3, 2, -1.5][i]}deg` }}>
                  <p className="ps-ransom__name">
                    <Ransom text={o.name} seed={i * 7} />
                  </p>
                  <p className="ps-ransom__price">
                    <Ransom text={o.price} seed={i * 13 + 3} big />
                  </p>
                  <p className="ps-ransom__cad ps-type">{o.cadence}</p>
                  <ul className="ps-type">
                    {o.items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                  <button className="ps-ransom__go" onClick={() => setRoom(true)}>
                    {o.cta}
                  </button>
                </article>
              ))}
            </div>
            <p className="ps-hand ps-deal__fine">{offersNote.guarantee}</p>
          </section>

          {/* procedure */}
          <section className="ps-method" style={pos('method')} {...near('method')}>
            {method.map((m, i) => (
              <article key={m.n} className="ps-index-card" style={{ ['--r' as string]: `${[-2, 1.5, -1, 2.5][i]}deg` }}>
                <h3 className="ps-type">
                  {m.n}. {m.title}
                </h3>
                <span className="ps-hand">{m.time}</span>
                <p>{m.body}</p>
              </article>
            ))}
          </section>

          {/* the scenes: the work itself, taped off */}
          <div className="ps-tape ps-tape--wall" style={{ left: 60, top: 2850, width: 3880 }} aria-hidden="true">
            <span>{'Crime scene · do not cross · '.repeat(14)}</span>
          </div>
          <p className="ps-type ps-scenes__h" style={{ left: 170, top: 2895 }}>
            Scenes 01–04 · the work itself, still running · measured on your machine
          </p>
          {BUILD_IDS.map((id, i) => (
            <SceneCard
              key={id}
              id={id}
              n={i + 1}
              line={lines.find((l) => l.id === id)!}
              style={pos(id)}
              open={() => setScene(id)}
              hover={near(id)}
            />
          ))}

          {/* invisible ink */}
          {INK.map((k) => (
            <p
              key={k.t}
              className="ps-ink"
              aria-hidden={!uv}
              style={{ left: k.x, top: k.y, ['--r' as string]: `${k.r}deg` }}
            >
              {k.t}
            </p>
          ))}

          {/* the door */}
          <button className="ps-card ps-door" style={pos('confess')} onClick={() => setRoom(true)} {...near('confess')}>
            <span className="ps-type ps-door__k">Room B · Interviews</span>
            <span className="ps-door__h">Ready to talk?</span>
            <span className="ps-hand">one question at a time. nothing leaves until you say so.</span>
            <span className="ps-door__go">Step inside →</span>
          </button>
        </div>
      </div>

      <div className="ps-fx" aria-hidden="true">
        <i className="ps-fx__grain" />
        <i className="ps-fx__vignette" />
        <i className="ps-fx__lamp" />
      </div>
      <i className="ps-fx__uv" aria-hidden="true" />
      <Cctv />
      {tour && <Intro steps={TOUR} onDone={endTour} />}
      <SceneFile id={scene} onClose={() => setScene(null)} onTalk={() => setRoom(true)} />

      <ExhibitFile id={tool} onClose={() => setTool(null)} onTalk={() => setRoom(true)} />
      <Interrogation open={room} onClose={() => setRoom(false)} />
      <p className="sr-only">
        Contact: {contactInfo.email}, {contactInfo.phoneDisplay}.
      </p>
    </div>
  )
}

function Redact({ children }: { children: React.ReactNode }) {
  return (
    <span className="ps-redact" tabIndex={0}>
      {children}
    </span>
  )
}

const RANSOM = [
  { f: 'var(--f-type)', bg: '#efe6d4', c: '#14110d' },
  { f: 'var(--f-serif)', bg: '#14110d', c: '#efe6d4' },
  { f: 'var(--f-wide)', bg: '#b3221a', c: '#f6ecdc' },
  { f: 'var(--f-sans)', bg: '#d8c7a4', c: '#14110d' },
  { f: 'var(--f-hand)', bg: '#f6ecdc', c: '#b3221a' },
  { f: 'var(--f-mono)', bg: '#2b2520', c: '#f2d9a8' },
]

/** Every letter cut from a different magazine. Deterministic, so it doesn't reshuffle on every render. */
function Ransom({ text, seed, big }: { text: string; seed: number; big?: boolean }) {
  return (
    <span className={`ps-cut ${big ? 'is-big' : ''}`} aria-label={text}>
      {[...text].map((ch, i) => {
        if (ch === ' ') return <span key={i} className="ps-cut__sp" />
        const k = (i * 5 + seed * 3 + ch.charCodeAt(0)) % RANSOM.length
        const s = RANSOM[k]
        const rot = (((i * 37 + seed * 11) % 13) - 6) * 1.1
        return (
          <span
            key={i}
            aria-hidden="true"
            style={{ fontFamily: s.f, background: s.bg, color: s.c, transform: `rotate(${rot}deg)` }}
          >
            {ch}
          </span>
        )
      })}
    </span>
  )
}

function ExhibitFile({ id, onClose, onTalk }: { id: ToolId | null; onClose: () => void; onTalk: () => void }) {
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
      className="ps-file"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      aria-label={id ? `Exhibit ${EXHIBIT[id]}: ${META[id].name}` : 'Exhibit'}
    >
      {id && C && (
        <div className="ps-file__in">
          <header className="ps-file__h">
            <div>
              <p className="ps-type ps-file__k">
                Case 0001 · Exhibit {EXHIBIT[id]} · {META[id].pillar}
              </p>
              <h2 className="ps-type ps-file__t">{META[id].name}</h2>
              <p className="ps-hand ps-file__ask">“{META[id].ask}”</p>
            </div>
            <button className="ps-file__x" onClick={onClose}>
              Close the file
            </button>
          </header>
          <span className="ps-stamp ps-file__stamp">Evidence</span>
          <Suspense fallback={<p className="ps-type ps-file__load">Retrieving exhibit…</p>}>
            <C />
          </Suspense>
          <footer className="ps-file__f">
            <p className="ps-hand">Want this run on your numbers? I will need a statement.</p>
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

function Cctv() {
  const [t, setT] = useState(() => stamp())
  useEffect(() => {
    const i = window.setInterval(() => setT(stamp()), 1000)
    return () => clearInterval(i)
  }, [])
  return (
    <div className="ps-cctv" aria-hidden="true">
      <span>
        <i className="ps-rec" /> REC · CAM 03
      </span>
      <span>{t}</span>
    </div>
  )
}
function stamp() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}
