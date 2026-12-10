'use client'
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Lab, Stat, Toggle, type Step } from '../lab/Lab'
import { PALETTES } from '../lab/theme'
import type { LabProps } from '../registry'
import { work } from '@/content/work'
import { run, type Fault, type RunResult, type RunSpec } from './engine'
import { at, beats, NAME, timeline, type Beat } from './story'
import { makeState, MAX_U, type SimState } from './state'
import './simulacra.css'

const Scene = dynamic(() => import('./SimulacraScene'), { ssr: false })

const STEPS: Step[] = [
  {
    title: 'A database on five machines',
    body: 'Five nodes agree on every write with Raft: one leader, a majority to confirm. Clients write and read a single value. The small lights are messages. This is a normal day.',
  },
  {
    title: 'Test thousands of universes',
    body: 'Each tile is the same cluster living a different life: other delays, other crashes, other network cuts, chosen by a seed. Every answer a client gets is checked against the truth.',
  },
  {
    title: 'One universe breaks',
    body: 'A client read a value that had already been overwritten. In production that is a double-spend, an order shipped twice, a bug report nobody can reproduce.',
  },
  {
    title: 'Shrink it to the essentials',
    body: 'The failing universe had hundreds of events. Delta-debugging throws away every fault and every millisecond that is not needed to break it, until what is left fits on one screen.',
  },
  {
    title: 'Replay it, millisecond by millisecond',
    body: 'Same seed, same schedule, same failure, every time. Read the beats under the scene: who was cut off, who believed it was still in charge, and the read that went back in time.',
  },
  {
    title: 'Fix it, then prove it',
    body: 'The fix is ReadIndex: before answering a read, the leader confirms with a majority that it still leads. Same schedule: no failure. Then the wall again, ten thousand universes: zero failures. The green tile is the one that broke.',
  },
]

interface Shrunk {
  spec: RunSpec
  result: RunResult
  from: number
  to: number
  faultsFrom: number
  ms: number
}

const randSeed = () => 1 + Math.floor(Math.random() * 900000)

export default function SimulacraLab({ theme, onClose, onCommission }: LabProps) {
  const pal = PALETTES[theme]
  const w = work('simulacra')
  const sRef = useRef<SimState>(null as unknown as SimState)
  if (sRef.current === null) sRef.current = makeState(pal)
  const [step, setStepRaw] = useState(0)
  const [ready, setReady] = useState(false)
  const [view, setView] = useState<'cluster' | 'wall'>('cluster')
  const [ui, setUi] = useState({
    vt: 0,
    end: 1,
    leader: -1,
    term: 0,
    msgs: 0,
    reads: 0,
    stale: false,
    total: 0,
    fails: 0,
    shown: 0,
  })
  const [readIndex, setReadIndex] = useState(false)
  const [found, setFound] = useState<{ index: number; seed: number } | null>(null)
  const [shrunk, setShrunk] = useState<Shrunk | null>(null)
  const [verify, setVerify] = useState<{ n: number; fails: number } | null>(null)
  const [beatList, setBeatList] = useState<Beat[]>([])
  const [busyText, setBusyText] = useState('')
  const setStep = useCallback((i: number) => {
    setReady(false)
    setBusyText('')
    setStepRaw(i)
  }, [])
  const [startSeed] = useState(randSeed)
  const [firstSeed, setFirstSeed] = useState(startSeed)
  const start = useRef(startSeed)
  const worker = useRef<Worker | null>(null)
  const pending = useRef(new Map<number, (m: MessageEvent['data']) => void>())
  const nextId = useRef(1)
  const fuzzId = useRef(0)
  const foundRef = useRef<{ index: number; seed: number } | null>(null)
  const shrunkRef = useRef<Shrunk | null>(null)

  // the worker: fuzzing and shrinking live off the main thread
  useEffect(() => {
    const wk = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' })
    worker.current = wk
    const S = sRef.current
    wk.onmessage = (e) => {
      const m = e.data
      if (m.type === 'batch' && m.id === fuzzId.current) {
        S.results.set(m.results, m.start)
        S.total = Math.max(S.total, m.start + m.results.length)
      }
      pending.current.get(m.id)?.(m)
    }
    return () => wk.terminate()
  }, [])

  const load = useCallback((spec: RunSpec, opts: { live: boolean; rate: number; vt?: number }) => {
    const S = sRef.current
    const r = run({ ...spec, record: true })
    S.spec = spec
    S.result = r
    S.tl = timeline(r)
    S.vt = Math.min(opts.vt ?? 0, S.tl.end)
    S.rate = opts.rate
    S.live = opts.live
    S.playing = true
    S.slowAt = r.violation ? r.violation.at : -1
    S.view = 'cluster'
    setView('cluster')
    setBeatList(beats(r))
    return r
  }, [])

  const startLive = useCallback(
    (ri: boolean) =>
      load({ seed: randSeed(), faults: [], duration: 9000, clients: 3, readIndex: ri }, { live: true, rate: 170 }),
    [load],
  )

  const fuzz = useCallback((from: number, count: number, ri: boolean, stopOnFail: boolean, reveal: number) => {
    const S = sRef.current
    const id = nextId.current++
    fuzzId.current = id
    S.results.fill(0)
    S.total = 0
    S.shown = 0
    S.revealRate = reveal
    S.failIdx = -1
    S.healed = -1
    S.dive = 0
    S.diveTo = 0
    S.view = 'wall'
    setView('wall')
    return new Promise<{ fail?: { index: number; seed: number }; n: number }>((resolve) => {
      pending.current.set(id, (m) => {
        if (m.type === 'fail') {
          pending.current.delete(id)
          S.failIdx = m.index
          resolve({ fail: { index: m.index, seed: m.seed }, n: m.index + 1 })
        } else if (m.type === 'done') {
          pending.current.delete(id)
          resolve({ n: count })
        }
      })
      worker.current?.postMessage({ type: 'fuzz', id, from, count, readIndex: ri, stopOnFail })
    })
  }, [])

  const waitReveal = useCallback(
    (n: number) =>
      new Promise<void>((resolve) => {
        const t = window.setInterval(() => {
          if (sRef.current.shown >= n - 0.5) {
            window.clearInterval(t)
            resolve()
          }
        }, 80)
      }),
    [],
  )

  const ensureFail = useCallback(async () => {
    if (foundRef.current) return foundRef.current
    const id = nextId.current++
    const plan = await new Promise<{ start: number }>((resolve) => {
      pending.current.set(id, (m) => {
        pending.current.delete(id)
        resolve(m)
      })
      worker.current?.postMessage({ type: 'plan', id, seed: startSeed })
    })
    start.current = plan.start
    setFirstSeed(plan.start)
    const r = await fuzz(start.current, MAX_U, false, true, 150)
    const f = r.fail ?? { index: 0, seed: start.current }
    foundRef.current = f
    setFound(f)
    return f
  }, [fuzz, startSeed])

  const ensureShrunk = useCallback(async () => {
    if (shrunkRef.current) return shrunkRef.current
    const f = await ensureFail()
    const id = nextId.current++
    const s = await new Promise<Shrunk>((resolve) => {
      pending.current.set(id, (m) => {
        pending.current.delete(id)
        resolve(m as Shrunk)
      })
      worker.current?.postMessage({ type: 'shrink', id, seed: f.seed })
    })
    shrunkRef.current = s
    setShrunk(s)
    return s
  }, [ensureFail])

  // each step does one thing, then says it is ready
  useEffect(() => {
    let alive = true
    const S = sRef.current
    const later = (ms: number, f: () => void) => window.setTimeout(() => alive && f(), ms)
    const timers: number[] = []
    const go = async () => {
      if (step === 0) {
        startLive(false)
        timers.push(later(4500, () => setReady(true)))
      } else if (step === 1) {
        S.diveTo = 0
        if (foundRef.current) {
          await fuzz(start.current, foundRef.current.index + 1, false, true, 150)
        } else await ensureFail()
        await waitReveal((foundRef.current?.index ?? 0) + 1)
        if (alive) setReady(true)
      } else if (step === 2) {
        const f = await ensureFail()
        if (!alive) return
        if (S.view !== 'wall' || S.total < f.index + 1) {
          await fuzz(start.current, f.index + 1, false, true, 600)
          await waitReveal(f.index + 1)
        }
        S.failIdx = f.index
        S.diveTo = 1
        timers.push(later(2600, () => setReady(true)))
      } else if (step === 3) {
        setBusyText('Shrinking…')
        const s = await ensureShrunk()
        if (!alive) return
        setBusyText('')
        load(s.spec, { live: false, rate: 0 })
        S.playing = false
        timers.push(later(900, () => setReady(true)))
      } else if (step === 4) {
        const s = await ensureShrunk()
        if (!alive) return
        load(s.spec, { live: false, rate: 70 })
        const wait = window.setInterval(() => {
          if (sRef.current.vt >= (sRef.current.tl?.end ?? 0) - 0.5) {
            window.clearInterval(wait)
            if (alive) setReady(true)
          }
        }, 150)
        timers.push(wait)
      } else if (step === 5) {
        const s = await ensureShrunk()
        if (!alive) return
        load({ ...s.spec, readIndex: true, duration: s.spec.duration + 300 }, { live: false, rate: 110 })
        setReadIndex(true)
        await new Promise((r) => window.setTimeout(r, 4200))
        if (!alive) return
        const healed = foundRef.current?.index ?? -1
        const pending10k = fuzz(start.current, 10000, true, false, 2600)
        S.healed = healed
        const res = await pending10k
        await waitReveal(res.n)
        if (!alive) return
        let fails = 0
        for (let i = 0; i < res.n; i++) if (S.results[i] === 2) fails++
        setVerify({ n: res.n, fails })
        setReady(true)
      }
    }
    void go()
    return () => {
      alive = false
      timers.forEach((t) => {
        window.clearTimeout(t)
        window.clearInterval(t)
      })
    }
  }, [step, startLive, fuzz, waitReveal, ensureFail, ensureShrunk, load])

  // keep the live cluster living: loop, and pause on a failure so it can be read
  useEffect(() => {
    let hold = 0
    const t = window.setInterval(() => {
      const S = sRef.current
      if (S.live && S.view === 'cluster' && S.tl && S.vt >= S.tl.end - 0.5) {
        hold += 1
        if (!S.result?.violation || hold > 30) {
          hold = 0
          load({ ...(S.spec as RunSpec), seed: randSeed(), faults: [] }, { live: true, rate: 170 })
        }
      }
      // a small snapshot for the numbers
      const tl = S.tl
      let leader = -1
      let term = 0
      if (tl)
        for (let i = 0; i < 5; i++) {
          const r = at(tl.role[i], S.vt)
          const down = tl.down[i].some((d) => S.vt >= d.at && S.vt < d.until)
          if (r.role === 'L' && !down && r.term >= term) {
            leader = i
            term = r.term
          }
        }
      let fails = 0
      const shown = Math.floor(S.shown)
      for (let i = 0; i < shown; i++) if (S.results[i] === 2) fails++
      const msgs = tl ? tl.msgs.filter((m) => m.t <= S.vt).length : 0
      const reads = tl ? tl.ops.filter((o) => o.t <= S.vt && o.phase === 'ok' && o.op === 'r').length : 0
      setUi({
        vt: S.vt,
        end: tl?.end ?? 1,
        leader,
        term,
        msgs,
        reads,
        stale: !!S.result?.violation && S.vt >= S.result.violation.at,
        total: S.total,
        fails,
        shown,
      })
    }, 120)
    return () => window.clearInterval(t)
  }, [load])

  // sandbox: inject faults into the running universe without changing its past
  const inject = (make: (now: number, S: SimState) => Fault | null) => {
    const S = sRef.current
    if (!S.live || S.view !== 'cluster' || !S.spec) {
      startLive(readIndex)
      return
    }
    const f = make(Math.round(S.vt) + 1, S)
    if (!f) return
    load({ ...S.spec, faults: [...S.spec.faults, f] }, { live: true, rate: 170, vt: S.vt })
  }
  const isolate = (n: number) => inject((now) => ({ kind: 'split', at: now, until: now + 700, side: [n] }))
  const isolateLeader = () =>
    inject((now, S) => {
      const tl = S.tl!
      for (let i = 0; i < 5; i++)
        if (at(tl.role[i], S.vt).role === 'L')
          return { kind: 'split', at: now, until: now + 800, side: [i, (i + 1) % 5].sort() }
      return { kind: 'split', at: now, until: now + 800, side: [0, 1] }
    })
  const crashLeader = () =>
    inject((now, S) => {
      const tl = S.tl!
      for (let i = 0; i < 5; i++)
        if (at(tl.role[i], S.vt).role === 'L') return { kind: 'crash', at: now, until: now + 600, node: i }
      return null
    })
  const toggleFix = (on: boolean) => {
    setReadIndex(on)
    startLive(on)
  }

  const S0 = ui
  const replaying = view === 'cluster' && step >= 3 && step <= 5
  const readout =
    view === 'wall' ? (
      <>
        <Stat k="Universes tested" v={S0.shown.toLocaleString()} />
        <Stat k="Failures" v={S0.fails} tone={S0.fails ? 'bad' : 'good'} />
        <Stat k="Seed of #1" v={firstSeed.toLocaleString()} />
        <Stat k="Reads checked" v="All" sub="every read, in every universe" />
      </>
    ) : (
      <>
        <Stat
          k="Leader"
          v={S0.leader >= 0 ? NAME[S0.leader] : '—'}
          sub={S0.leader >= 0 ? `term ${S0.term}` : 'electing'}
          tone="accent"
        />
        <Stat k="Time" v={`${(S0.vt / 1000).toFixed(2)}s`} sub="simulated" />
        <Stat k="Messages" v={S0.msgs.toLocaleString()} />
        <Stat
          k="Stale reads"
          v={S0.stale ? 1 : 0}
          tone={S0.stale ? 'bad' : 'good'}
          sub={readIndex ? 'ReadIndex on' : 'ReadIndex off'}
        />
      </>
    )

  const controls = (
    <>
      <div className="lab-row">
        {NAME.map((n, i) => (
          <button key={n} className="lab-btn" onClick={() => isolate(i)} title={`Cut node ${n} off for 0.7 s`}>
            Cut {n}
          </button>
        ))}
      </div>
      <div className="lab-row">
        <button className="lab-btn lab-btn--bad" onClick={isolateLeader}>
          Cut the leader off
        </button>
        <button className="lab-btn lab-btn--bad" onClick={crashLeader}>
          Crash the leader
        </button>
      </div>
      <Toggle
        label="ReadIndex (the fix)"
        hint="Restarts the cluster with or without it"
        on={readIndex}
        onChange={toggleFix}
      />
      <p className="lab-note">
        Cut the leader off a few times with the fix off: sooner or later a client reads the past. Turn the fix on and
        try again.
      </p>
    </>
  )

  const shown = Math.min(ui.vt, ui.end)
  let current = -1
  for (let i = 0; i < beatList.length; i++) if (beatList[i].t <= shown) current = i

  const overlay = (
    <div className="lab-strip sim-strip">
      {view === 'wall' ? (
        <div className="sim-wall">
          <div>
            <b>{ui.shown.toLocaleString()}</b> universes · <b className={ui.fails ? 'is-bad' : ''}>{ui.fails}</b>{' '}
            {ui.fails === 1 ? 'failure' : 'failures'}
            {found && step === 2 && (
              <span>
                {' '}
                · universe #{(found.index + 1).toLocaleString()} (seed {found.seed})
              </span>
            )}
            {verify && step === 5 && <span> · with the fix</span>}
          </div>
          <i style={{ ['--p' as string]: Math.min(1, ui.shown / Math.max(1, ui.total || 1)) }} />
        </div>
      ) : replaying || (step >= 3 && shrunk) ? (
        <div className="sim-replay">
          <div className="sim-replay__bar">
            <button
              className="lab-btn"
              onClick={() => {
                const S = sRef.current
                if (S.vt >= (S.tl?.end ?? 0) - 1) S.vt = 0
                S.playing = !S.playing
                if (!S.rate) S.rate = 70
              }}
            >
              ▶︎ / ❚❚
            </button>
            <input
              type="range"
              min={0}
              max={ui.end}
              value={shown}
              onChange={(e) => {
                const S = sRef.current
                S.vt = +e.target.value
                S.playing = false
              }}
              aria-label="Scrub through the replay"
            />
            <span className="sim-t">{Math.round(shown)} ms</span>
          </div>
          {shrunk && (
            <p className="sim-shrunk">
              Shrunk from <b>{shrunk.from.toLocaleString()}</b> events and {shrunk.faultsFrom}{' '}
              {shrunk.faultsFrom === 1 ? 'fault' : 'faults'} to <b>{shrunk.to.toLocaleString()}</b> events and{' '}
              {shrunk.spec.faults.length} {shrunk.spec.faults.length === 1 ? 'fault' : 'faults'}.
            </p>
          )}
          <ol className="sim-beats">
            {beatList
              .map((b, i) => ({ b, i }))
              .filter(({ i }) => i <= Math.max(current, 0) + 1 && i >= current - 2)
              .map(({ b, i }) => (
                <li key={i} className={`is-${b.tone} ${i === current ? 'is-now' : i < current ? 'is-past' : ''}`}>
                  <span>{b.t} ms</span>
                  {b.text}
                </li>
              ))}
            {readIndex && step === 5 && (
              <li className={`is-good ${ui.vt >= ui.end - 1 ? 'is-now' : ''}`}>
                <span>✓</span>Same schedule with ReadIndex: every read is current.
                {verify && ` ${verify.n.toLocaleString()} fresh universes: ${verify.fails} failures.`}
              </li>
            )}
          </ol>
        </div>
      ) : (
        <div className="sim-live">
          <span className="sim-dot" /> Live cluster · {(ui.vt / 1000).toFixed(2)} s
          {ui.stale ? (
            <b className="is-bad"> · a client just read the past</b>
          ) : (
            <span> · {ui.reads} reads served</span>
          )}
          {busyText && <span> · {busyText}</span>}
        </div>
      )}
    </div>
  )

  return (
    <Lab
      theme={theme}
      kicker={`${w.discipline} · ${w.sector}`}
      name={w.name}
      claim={w.claim}
      steps={STEPS}
      step={step}
      onStep={setStep}
      ready={ready}
      readout={readout}
      controls={controls}
      why={w.why}
      scene={<Scene s={sRef} pal={pal} />}
      overlay={overlay}
      onClose={onClose}
      onCommission={onCommission}
    />
  )
}
