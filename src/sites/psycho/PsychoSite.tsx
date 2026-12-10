'use client'
/**
 * THE PSYCHOPATH — an interrogation, not a page. Nothing scrolls. One question
 * at a time, under a lamp, with a whole company on the table behind it. Every
 * answer is timed, what the visitor almost answered is kept, and their last
 * answer is sealed with SHA-256 before they give it. The answers decide which
 * case is opened, which offer is prescribed, and what the confession says.
 * The room's rules stay enforced throughout. Nothing leaves the device.
 */
import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { WORK, type ProjectId } from '@/content/work'
import { afterSend, contactInfo, nextOpening, offers, offersNote, profile } from '@/content/profile'
import { openLab } from '@/projects/registry'
import { useStore } from '@/lib/store'
import { CHANNELS, prefersReduced, useApply, useCommission, useCopy, useSiteTwin, useTelegram, useWide } from '../shared'
import { briefLinks } from '@/shell/brief'
import { Traits } from './traits'
import { markRule, room, RULES, useRoom } from './room'
import { Pulse, Signature, Typed, wrap } from './parts'
import { prescribe, prior, questions, remark, type Question } from './script'
import './psycho.css'

const TwinScene = dynamic(() => import('@/twin/TwinScene'), { ssr: false })

/* ── the sealed answer ────────────────────────────────────────────────────── */
interface Seal {
  value: string
  salt: string
  hash: string
  t: number
}
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('')
async function seal(value: string): Promise<Seal> {
  const salt = hex(crypto.getRandomValues(new Uint8Array(4)).buffer)
  const hash = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${value}:${salt}`)))
  return { value, salt, hash, t: performance.now() }
}

/** Watches the hand over the answers of the current question. */
class Watch {
  dwell: number[] = []
  over = -1
  last = performance.now()
  shown = performance.now()
  seals: Seal[] = []
  busy = false
  reset(n: number) {
    this.dwell = new Array(n).fill(0)
    this.over = -1
    this.last = this.shown = performance.now()
    this.seals = []
  }
  tick() {
    const t = performance.now()
    if (this.over >= 0) this.dwell[this.over] = (this.dwell[this.over] ?? 0) + (t - this.last)
    this.last = t
  }
  guess(head: number[]) {
    this.tick()
    let best = 0
    this.dwell.forEach((d, i) => {
      if (d + (head[i] ?? 0) > (this.dwell[best] ?? 0) + (head[best] ?? 0)) best = i
    })
    return best
  }
  /** The longest-hovered answer that was not chosen, if it was held long enough to mean something. */
  almost(chosen: number) {
    this.tick()
    let k = -1
    this.dwell.forEach((d, i) => {
      if (i !== chosen && d > 650 && (k < 0 || d > this.dwell[k]!)) k = i
    })
    return k
  }
  /** The newest seal made at least 300 ms before now: never one made by the click itself. */
  sealedNow() {
    const t = performance.now()
    let s = this.seals[0]
    for (const x of this.seals) if (x.t <= t - 300) s = x
    return s ? { s, ago: (t - s.t) / 1000 } : null
  }
}

interface Answer {
  label: string
  value: string
  ms: number
  almost: string | null
}
type Answers = Partial<Record<Question['id'], Answer>>
type Phase = 'door' | 'ask' | 'verdict' | 'files' | 'confess'

interface Snap {
  id: string
  time: number
  speed: number
  pauses: number
  verdict: string
  fine: boolean
}
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export default function PsychoSite() {
  const t = useRef<Traits>(null as unknown as Traits)
  if (t.current === null) t.current = new Traits()
  const wt = useRef<Watch>(null as unknown as Watch)
  if (wt.current === null) wt.current = new Watch()
  const ghost = useRef<HTMLDivElement>(null)
  const reticle = useRef<HTMLDivElement>(null)
  const twin = useSiteTwin()
  const wide = useWide()
  const [reduced] = useState(prefersReduced)
  const { whisper, exit, closeExit, flash, punish } = useRoom(t, reduced)
  const counts = useStore(room, (s) => s.counts)
  const roomStats = useStore(room, (s) => s)
  const { b, set, links } = useApply('the interrogation room')
  const { copied, copy } = useCopy()
  const tg = useTelegram()
  const [sig, setSig] = useState('')

  const [phase, setPhase] = useState<Phase>('door')
  const [qi, setQi] = useState(0)
  const [ans, setAns] = useState<Answers>({})
  const [said, setSaid] = useState<string | null>(null)
  const [hash, setHash] = useState('')
  const [reseals, setReseals] = useState(0)
  const [reveal, setReveal] = useState<null | { s: Seal; ago: number; hit: boolean }>(null)
  const [rules, setRules] = useState(false)
  const [snap, setSnap] = useState<Snap>({ id: '----', time: 0, speed: 0, pauses: 0, verdict: 'Still reading you.', fine: true })
  const [toConfess] = useState(() => () => setPhase('confess'))
  useCommission(toConfess)

  const proj = (ans.run?.value as ProjectId | undefined) ?? null
  const qs = questions(proj)
  const q = qs[qi]!
  const w = proj ? WORK.find((x) => x.id === proj)! : null
  const offerId = prescribe(ans.cost?.value ?? '', ans.body?.value ?? '', ans.time?.value ?? '')
  const offer = offers.find((o) => o.id === offerId)!

  // The table: where the twin sits, and how hard the company bleeds
  useEffect(() => {
    const T = twin.current
    // the model takes the space the file on the right leaves it: all of it at the door,
    // the column between the case and the file once the file has filled up
    if (!wide) T.place(0, 0.08)
    else if (phase === 'door' || phase === 'ask') T.place(0.22, -0.01, 1, [0.5, 0.84])
    else T.place(0.14, 0, 1, [0.27, 0.84])
    T.setAmbient(1 + Object.keys(ans).length * 0.3)
  }, [wide, twin, phase, ans])

  useEffect(() => {
    if (phase === 'door' || phase === 'files') twin.current.setGraph('company')
    else if (w) twin.current.setGraph(w.graph)
  }, [phase, w, twin])

  // Watch: the hand, the clicks. The reticle sits on the hand; the ghost runs ahead of it.
  useEffect(() => {
    const T = t.current
    const id = String(1000 + Math.floor(Math.random() * 9000))
    const fine = matchMedia('(pointer: fine)').matches
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') T.move(e.clientX, e.clientY)
      twin.current.point((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1)
    }
    const onClick = () => T.clicks++
    addEventListener('pointermove', onMove, { passive: true })
    addEventListener('click', onClick)
    let raf = 0
    const loop = () => {
      T.tick()
      const g = ghost.current
      const r = reticle.current
      if (r && T.moved && fine) r.style.transform = `translate3d(${T.x}px, ${T.y}px, 0)`
      if (g && T.moved && fine && !reduced) {
        const a = T.ahead(260)
        g.style.transform = `translate3d(${a.x}px, ${a.y}px, 0)`
        g.style.opacity = T.speed > 160 ? '1' : '0'
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const iv = window.setInterval(() => {
      setSnap({ id, time: (performance.now() - T.started) / 1000, speed: T.speed, pauses: T.pauses, verdict: T.verdict(), fine })
    }, 300)
    return () => {
      removeEventListener('pointermove', onMove)
      removeEventListener('click', onClick)
      cancelAnimationFrame(raf)
      window.clearInterval(iv)
    }
  }, [reduced, twin])

  // The last question: my guess at your answer, sealed, and re-sealed whenever your hand changes it
  const sealing = phase === 'ask' && q.id === 'time' && !said
  const head = prior(ans.cost?.value ?? '', ans.body?.value ?? '')
  const headKey = head.join(',')
  useEffect(() => {
    if (!sealing || !crypto?.subtle) return
    const W = wt.current
    const h = headKey.split(',').map(Number)
    const iv = window.setInterval(() => {
      if (W.busy) return
      const g = qs[4]!.options[W.guess(h)]!.value
      const last = W.seals[W.seals.length - 1]
      if (last && last.value === g) return
      W.busy = true
      void seal(g).then((s) => {
        W.seals.push(s)
        W.busy = false
        setHash(s.hash)
        setReseals(W.seals.length)
      })
    }, 200)
    return () => window.clearInterval(iv)
    // qs[4] never changes: the timeline answers are the same for everyone
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sealing, headKey])

  const begin = () => {
    wt.current.reset(qs[0]!.options.length)
    setPhase('ask')
    setQi(0)
  }

  const answer = (i: number) => {
    if (said) return
    const W = wt.current
    const o = q.options[i]!
    const ms = performance.now() - W.shown
    const k = W.almost(i)
    const almost = k >= 0 ? q.options[k]!.label : null
    if (almost) {
      markRule('almost')
      room.set((x) => ({ almost: x.almost + 1 }))
    }
    markRule('clock')
    room.set({ last: o.label })
    if (ms < 900) punish()
    let line = remark(q.id, o.value, ms, almost)
    if (q.id === 'time') {
      const r = W.sealedNow()
      if (r) {
        const hit = r.s.value === o.value
        setReveal({ s: r.s, ago: r.ago, hit })
        markRule('seal')
        line = hit ? `I wrote that down ${r.ago.toFixed(1)} seconds ago.` : 'You got away from me. This time.'
      }
    }
    if (q.id === 'run') twin.current.setGraph(WORK.find((x) => x.id === o.value)!.graph)
    const next = { ...ans, [q.id]: { label: o.label, value: o.value, ms, almost } }
    setAns(next)
    setSaid(line)
    window.setTimeout(
      () => {
        setSaid(null)
        if (qi < 4) {
          const nq = questions((next.run?.value as ProjectId) ?? null)[qi + 1]!
          wt.current.reset(nq.options.length)
          setQi(qi + 1)
        } else {
          const p = WORK.find((x) => x.id === next.run?.value)!
          const of = offers.find((x) => x.id === prescribe(next.cost?.value ?? '', next.body?.value ?? '', next.time?.value ?? ''))!
          set({
            offer: of.name,
            need: p.need,
            stage: next.body?.value ?? '',
            timeline: next.time?.value ?? '',
            note: `Where it bleeds: ${next.bleed?.label ?? '?'}. What it costs: ${next.cost?.label ?? '?'}.`,
          })
          setPhase('verdict')
        }
      },
      reduced ? 900 : 2100,
    )
  }

  // Keys 1-5 answer; arrows are for the cowardly
  useEffect(() => {
    if (phase !== 'ask') return
    const k = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const n = Number(e.key)
      if (n >= 1 && n <= q.options.length) answer(n - 1)
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  })

  const hoverRun = (i: number) => {
    wt.current.tick()
    wt.current.over = i
    if (q.id === 'run') twin.current.setGraph(WORK[i]!.graph)
  }
  const leave = () => {
    wt.current.tick()
    wt.current.over = -1
  }

  const restart = () => {
    setAns({})
    setReveal(null)
    setHash('')
    setReseals(0)
    setPhase('door')
  }

  const download = () => {
    const c = document.createElement('canvas')
    c.width = 1200
    c.height = 1500
    const g = c.getContext('2d')
    if (!g) return
    g.fillStyle = '#050303'
    g.fillRect(0, 0, 1200, 1500)
    g.fillStyle = '#ff1f1f'
    g.fillRect(0, 0, 1200, 12)
    g.font = '700 30px "Geist Mono Variable", monospace'
    g.fillText(`SUBJECT FILE ${snap.id}${w ? ` · CASE: ${w.name.toUpperCase()}` : ''}`, 80, 110)
    g.fillStyle = '#f3eded'
    g.font = '800 64px "Unbounded Variable", sans-serif'
    wrap(g, snap.verdict.toUpperCase(), 80, 240, 1040, 76)
    const rows: [string, string][] = [
      ...qs
        .filter((x) => ans[x.id])
        .map((x): [string, string] => [x.ask, `${ans[x.id]!.label} (${(ans[x.id]!.ms / 1000).toFixed(1)}s)`]),
      ['Almost said', String(roomStats.almost)],
      ['Left the room', String(roomStats.away)],
      ['Sealed answer', reveal ? (reveal.hit ? `called, ${reveal.ago.toFixed(1)}s early` : 'escaped') : 'not taken'],
    ]
    g.font = '400 24px "Geist Mono Variable", monospace'
    rows.forEach(([k, v], i) => {
      const y = 560 + i * 72
      g.fillStyle = 'rgba(255,31,31,0.3)'
      g.fillRect(80, y + 22, 1040, 2)
      g.fillStyle = '#9a8585'
      g.fillText(k.toUpperCase().slice(0, 38), 80, y)
      g.fillStyle = '#f3eded'
      g.textAlign = 'right'
      g.fillText(v.slice(0, 44), 1120, y)
      g.textAlign = 'left'
    })
    const finish = () => {
      g.fillStyle = '#f3eded'
      g.font = '400 24px "Geist Mono Variable", monospace'
      g.fillText(`${profile.name.toUpperCase()} · ${contactInfo.email}`, 80, 1440)
      c.toBlob((bl) => {
        if (!bl) return
        const a = document.createElement('a')
        a.href = URL.createObjectURL(bl)
        a.download = `subject-${snap.id}.png`
        a.click()
        window.setTimeout(() => URL.revokeObjectURL(a.href), 2000)
      })
    }
    if (sig) {
      const im = new Image()
      im.onload = () => {
        g.fillStyle = '#9a8585'
        g.font = '400 22px "Geist Mono Variable", monospace'
        g.fillText('SIGNED', 80, 1250)
        g.drawImage(im, 80, 1262, 420, (420 * im.height) / im.width)
        finish()
      }
      im.src = sig
    } else finish()
  }

  const signed = briefLinks({ ...b, note: `${b.note}${b.note ? '\n\n' : ''}Signed by hand in the room.` }, 'the interrogation room')
  const enforced = Object.values(counts).reduce((s, n) => s + (n ?? 0), 0)
  const answered = qs.filter((x) => ans[x.id])

  return (
    <main id="main" className={`ps ps--${phase}`}>
      <div className="ps-stage" aria-hidden="true">
        <TwinScene s={twin} skin="blood" />
      </div>
      <div className="ps-lamp" aria-hidden="true" />
      <div className="ps-crt" aria-hidden="true" />
      {flash > 0 && <div className="ps-flash" key={flash} aria-hidden="true" />}
      <div className="ps-reticle" ref={reticle} aria-hidden="true" />
      <div className="ps-ghost" ref={ghost} aria-hidden="true">
        <span>you, in 0.26 s</span>
      </div>

      <header className="ps-top">
        <span>
          <b className="ps-rec">● REC</b>
          <i className="ps-top__room"> Interview room 2 · {profile.name}</i>
        </span>
        <button className="ps-top__rules" onClick={() => setRules(true)}>
          Rules · {enforced ? `enforced ×${enforced}` : '8 armed'}
        </button>
        <span>
          Subject {snap.id} · {mmss(snap.time)}
        </span>
      </header>

      {/* the file the room keeps on you */}
      <aside className="ps-file" aria-label="Your file, live">
        <p className="ps-file__k">File · subject {snap.id}</p>
        <Pulse t={t} />
        <ol className="ps-file__ans">
          {answered.map((x) => (
            <li key={x.id}>
              <span>{x.ask}</span>
              <b>{ans[x.id]!.label}</b>
              <small>
                {(ans[x.id]!.ms / 1000).toFixed(1)}s{ans[x.id]!.almost ? ` · almost "${ans[x.id]!.almost}"` : ''}
              </small>
            </li>
          ))}
          {!answered.length && <li className="ps-file__none">Nothing yet. That is also something.</li>}
        </ol>
        <dl>
          <div>
            <dt>Hand</dt>
            <dd>{snap.fine ? `${Math.round(snap.speed)} px/s` : 'touch'}</dd>
          </div>
          <div>
            <dt>Hesitations</dt>
            <dd>{snap.pauses}</dd>
          </div>
          <div>
            <dt>Almost said</dt>
            <dd>{roomStats.almost}</dd>
          </div>
          <div>
            <dt>Left the room</dt>
            <dd>{roomStats.away}</dd>
          </div>
        </dl>
        <p className="ps-file__v">{snap.verdict}</p>
      </aside>

      {whisper && (
        <p className="ps-whisper" key={whisper.id} role="status">
          {whisper.rule && <span>Rule {String(RULES.findIndex((r) => r.id === whisper.rule) + 1).padStart(2, '0')}</span>}
          <Typed text={whisper.text} />
        </p>
      )}

      {exit && (
        <div className="ps-exit" role="alertdialog" aria-labelledby="ps-exit-h" onClick={closeExit}>
          <div>
            <p className="ps-k">Rule 01</p>
            <h2 id="ps-exit-h" className="ps-glitch" data-text="NOT YET.">
              NOT YET.
            </h2>
            <p>
              You reached for the door. You leave when I am done with you.{' '}
              {answered.length ? (
                <>
                  You have answered <b>{answered.length} of 5</b>. The case opens at five.
                </>
              ) : (
                <>
                  Your file so far: <b>{snap.verdict}</b> {mmss(snap.time)} observed.
                </>
              )}
            </p>
            <button className="ps-btn ps-btn--red" onClick={closeExit} autoFocus>
              Fine. Ask me.
            </button>
          </div>
        </div>
      )}

      {rules && (
        <div className="ps-rulesbox" role="dialog" aria-modal="true" aria-labelledby="ps-rules-h" onClick={() => setRules(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <p className="ps-k">House rules · enforced on you, live</p>
            <h2 id="ps-rules-h">The rules of this room.</h2>
            <RuleList counts={counts} />
            <button className="ps-btn ps-btn--red" onClick={() => setRules(false)} autoFocus>
              Understood
            </button>
          </div>
        </div>
      )}

      <section className="ps-desk" aria-live="polite">
        {phase === 'door' && (
          <div className="ps-door">
            <p className="ps-k">Intake · {profile.name} · {profile.role}</p>
            <h1 className="ps-glitch" data-text="Sit down.">
              Sit down.
            </h1>
            <p className="ps-h1b">Five questions.</p>
            <p className="ps-lede">
              I take companies apart by what they do, not what they say. Answer five questions and I put the right case on
              the table: the system that is bleeding you, opened up and running. I time every answer. I keep what you
              almost said. And I write down your last answer before you give it.
            </p>
            <div className="ps-actions">
              <button className="ps-btn ps-btn--red" onClick={begin} autoFocus>
                Sit down
              </button>
              <button className="ps-btn" onClick={() => setPhase('files')}>
                Just show me the files
              </button>
            </div>
            <RuleList counts={counts} compact />
          </div>
        )}

        {phase === 'ask' && (
          <div className="ps-q" key={qi}>
            <p className="ps-k">
              Question {qi + 1} of 5{q.id === 'time' && hash ? ' · answer sealed' : ''}
            </p>
            <h2 className="ps-ask">
              <Typed text={q.ask} />
            </h2>
            <p className="ps-sub">{q.sub}</p>
            {q.id === 'time' && (
              <div className="ps-seal">
                <span>Your answer, sealed {reseals > 1 && <small>· re-sealed {reseals}× as your hand moved</small>}</span>
                <code>{hash ? `sha256 ${hash.slice(0, 40)}…` : 'sealing…'}</code>
              </div>
            )}
            <ol className={`ps-opts ${said ? 'is-locked' : ''}`}>
              {q.options.map((o, i) => (
                <li key={o.value}>
                  <button
                    onPointerEnter={() => hoverRun(i)}
                    onPointerLeave={leave}
                    onFocus={() => hoverRun(i)}
                    onBlur={leave}
                    onClick={() => answer(i)}
                    aria-disabled={!!said}
                    className={ans[q.id]?.value === o.value && said ? 'is-picked' : ''}
                  >
                    <b>{i + 1}</b>
                    {o.label}
                  </button>
                </li>
              ))}
            </ol>
            <p className={`ps-said ${said ? 'is-on' : ''}`} role="status">
              {said ?? (snap.fine ? 'Keys 1 to 5 work too. I time those as well.' : '')}
            </p>
          </div>
        )}

        {phase === 'verdict' && w && (
          <div className="ps-verdict">
            <p className="ps-k">The verdict · the case on the table</p>
            <h1 className="ps-glitch" data-text={w.name}>
              {w.name}
            </h1>
            <p className="ps-claim">{w.claim}</p>
            {reveal && (
              <div className={`ps-reveal ${reveal.hit ? 'is-hit' : ''}`}>
                <b>{reveal.hit ? 'Called it.' : 'You got away.'}</b> I sealed &quot;{qs[4]!.options.find((o) => o.value === reveal.s.value)?.label}&quot;{' '}
                {reveal.ago.toFixed(1)} s before you answered.{' '}
                <code>
                  sha256(&quot;{reveal.s.value}:{reveal.s.salt}&quot;) = {reveal.s.hash.slice(0, 24)}…
                </code>
              </div>
            )}
            <div className="ps-grid">
              <div className="ps-ev">
                <b>You said</b>
                <p>
                  &quot;{ans.bleed?.label.replace(/\.$/, '')}.&quot;{' '}
                  {ans.cost?.value === 'I do not know' ? 'And you do not know what it costs.' : `It costs ${ans.cost?.label.replace('Under', 'under')}.`}
                </p>
              </div>
              <div className="ps-ev">
                <b>Cause of death</b>
                <p>{w.problem}</p>
              </div>
              <div className="ps-ev">
                <b>What I would do to it</b>
                <p>{w.see}</p>
              </div>
            </div>
            <dl className="ps-evidence">
              {w.proof.map((p) => (
                <div key={p.k}>
                  <dd>{p.v}</dd>
                  <dt>{p.k}</dt>
                </div>
              ))}
            </dl>
            <div className="ps-actions">
              <button className="ps-btn ps-btn--red" onClick={() => openLab(w.id, true)}>
                Run it on your numbers
              </button>
              <button className="ps-btn" onClick={() => openLab(w.id)}>
                Watch it run
              </button>
            </div>

            <div className="ps-rx">
              <span className="ps-lever">[ lever: {offer.lever.k} ]</span>
              <p className="ps-k">The prescription</p>
              <h3>{offer.name}</h3>
              <p className="ps-promise">{offer.promise}</p>
              <ul>
                {offer.items.map((it) => (
                  <li key={it}>{it}</li>
                ))}
              </ul>
              <p className="ps-why">{offer.lever.v}</p>
              <div className="ps-actions">
                <button className="ps-btn ps-btn--red" onClick={() => setPhase('confess')}>
                  Confess
                </button>
                <button className="ps-btn" onClick={restart}>
                  Start over
                </button>
              </div>
              <small>
                {offer.note}
                {offer.id === 'build' ? ` Next start: ${nextOpening()}.` : ''} {offersNote.price}
              </small>
            </div>
            <OtherFiles but={w.id} />
          </div>
        )}

        {phase === 'files' && (
          <div className="ps-verdict ps-files">
            <p className="ps-k">The files · five systems, opened up</p>
            <h1 className="ps-glitch" data-text="Coward.">
              Coward.
            </h1>
            <p className="ps-claim">Fine. Every case is a working system. Open one and it runs; give it your numbers and it prices your leak.</p>
            <ul className="ps-cases">
              {WORK.map((x) => (
                <li key={x.id} onPointerEnter={() => twin.current.setGraph(x.graph)}>
                  <span>Case {x.n}</span>
                  <b>{x.name}</b>
                  <p>{x.claim}</p>
                  <div className="ps-actions">
                    <button className="ps-btn ps-btn--red" onClick={() => openLab(x.id)}>
                      Open
                    </button>
                    <button className="ps-btn" onClick={() => openLab(x.id, true)}>
                      My numbers
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="ps-actions">
              <button className="ps-btn ps-btn--red" onClick={begin}>
                Fine. Ask me.
              </button>
              <button className="ps-btn" onClick={() => setPhase('confess')}>
                Skip to the confession
              </button>
            </div>
          </div>
        )}

        {phase === 'confess' && (
          <div className="ps-verdict ps-confess" id="contact">
            <p className="ps-k">The confession</p>
            <h2>Sign it. I answer the same day.</h2>
            <p className="ps-body">{profile.availability}. Everything you answered is already written in. Add your name and sign.</p>
            <form className="ps-form" onSubmit={(e) => e.preventDefault()}>
              <div className="ps-chips" aria-label="What goes in the brief">
                {[b.offer, b.need, b.stage, b.timeline].filter(Boolean).map((x) => (
                  <span key={x}>{x}</span>
                ))}
                {!b.offer && (
                  <button type="button" onClick={begin}>
                    Answer the five questions first
                  </button>
                )}
              </div>
              <div className="ps-two">
                <label>
                  <span>Name</span>
                  <input value={b.name} onChange={(e) => set({ name: e.target.value })} autoComplete="name" />
                </label>
                <label>
                  <span>Company</span>
                  <input value={b.company} onChange={(e) => set({ company: e.target.value })} autoComplete="organization" />
                </label>
              </div>
              <label>
                <span>The confession</span>
                <textarea rows={3} value={b.note} onChange={(e) => set({ note: e.target.value })} />
              </label>
              <Signature onChange={setSig} />
              <div className="ps-actions">
                <a className="ps-btn ps-btn--red" href={sig ? signed.whatsapp : links.whatsapp} target="_blank" rel="noreferrer">
                  {sig ? 'Confess on WhatsApp' : 'Confess unsigned (WhatsApp)'}
                </a>
                <a className="ps-btn" href={links.mail}>
                  By email
                </a>
                <a className="ps-btn" href={tg.href} target="_blank" rel="noreferrer" onClick={() => tg.send(sig ? signed.text : links.text)}>
                  On Telegram
                </a>
                <button type="button" className="ps-btn" onClick={download}>
                  Take your file
                </button>
              </div>
              <p className="ps-sent" role="status">
                {tg.sent ? 'Your confession is copied. Paste it in the Telegram chat that just opened.' : ''}
              </p>
            </form>
            <ol className="ps-after">
              {afterSend.map((x) => (
                <li key={x.k}>
                  <b>{x.k}</b> {x.v}
                </li>
              ))}
            </ol>
            <ul className="ps-channels">
              {CHANNELS.map((c) => (
                <li key={c.id}>
                  <span>{c.k}</span>
                  <a href={c.href} target={c.id === 'email' ? undefined : '_blank'} rel="noreferrer">
                    {c.v}
                  </a>
                  <button onClick={() => copy(c.v)} aria-label={`Copy ${c.k}`}>
                    {copied === c.v ? 'Copied' : 'Copy'}
                  </button>
                </li>
              ))}
            </ul>
            <p className="ps-small">
              {w ? (
                <button className="ps-link" onClick={() => setPhase('verdict')}>
                  ← Back to the verdict
                </button>
              ) : (
                <button className="ps-link" onClick={() => setPhase('files')}>
                  ← Back to the files
                </button>
              )}{' '}
              · Everything I learned about you stayed on your device. I did not.
            </p>
          </div>
        )}
      </section>
    </main>
  )
}

function RuleList({ counts, compact }: { counts: Partial<Record<string, number>>; compact?: boolean }) {
  return (
    <ol className={`ps-rules ${compact ? 'is-compact' : ''}`}>
      {RULES.map((r, i) => {
        const n = counts[r.id] ?? 0
        return (
          <li key={r.id} className={n ? 'is-hit' : ''}>
            <span className="ps-rules__n">{String(i + 1).padStart(2, '0')}</span>
            <div>
              <b>{r.k}</b>
              {!compact && <p>{r.v}</p>}
            </div>
            <span className="ps-rules__c">{n ? `×${n}` : 'armed'}</span>
          </li>
        )
      })}
    </ol>
  )
}

function OtherFiles({ but }: { but: ProjectId }) {
  return (
    <div className="ps-others">
      <p className="ps-k">The other files on the table</p>
      <ul>
        {WORK.filter((x) => x.id !== but).map((x) => (
          <li key={x.id}>
            <button onClick={() => openLab(x.id)}>
              <b>{x.name}</b> {x.claim}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
