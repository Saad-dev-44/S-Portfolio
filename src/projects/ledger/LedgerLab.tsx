'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Lab, Slider, Stat, Toggle, type Step } from '../lab/Lab'
import { flash, TwinStage, useTwin } from '../lab/TwinStage'
import type { LabProps } from '../registry'
import { work } from '@/content/work'
import { LedgerYours } from './LedgerYours'
import { hex, Ledger, NAMES, SEQ_OWNER, settlement, type Block, type ProofStep } from './engine'

const STEPS: Step[] = [
  {
    title: 'Keys on the payer’s device',
    body: 'Six merchant wallets were just created in this tab, each with a real ECDSA P-256 key pair. Every payment you see is signed by the wallet that sends it. The private keys never leave the wallet.',
  },
  {
    title: 'The gate says no',
    body: 'Three attacks, live: a payment signed with the wrong key, a valid payment sent a second time, and a payment for more than the account holds. Each one is rejected at the gate, before it can touch a balance.',
  },
  {
    title: 'Seal a block',
    body: 'The sequencer orders valid payments and seals them into a block. The block commits to a Merkle root of its payments and a Merkle root of every balance after them: two hashes that stand for everything.',
  },
  {
    title: 'Prove one payment',
    body: 'A merchant asks: was my payment really included? The answer is a handful of hashes, one per level of the tree, checked against the root on chain. No need to trust the operator, or to download the block.',
  },
  {
    title: 'The operator lies',
    body: 'Now the sequencer credits itself a million dollars that nobody sent. The watcher re-executes the block from the last honest state, gets a different root, and the block is reverted inside its challenge window. The honest payments go back in the queue.',
  },
  {
    title: 'Why it costs less',
    body: 'One block settles many payments for roughly the price of one transaction. Move the batch size and gas price: the cost of each payment falls as the batch grows, and the proof stays a few hashes long.',
  },
]

const usd = (c: number) => `$${(c / 100).toLocaleString('en-US', { maximumFractionDigits: 0 })}`
const cents = (v: number) => (v < 0.01 ? `$${v.toFixed(4)}` : `$${v.toFixed(2)}`)

interface Proof {
  payment: { id: number; from: string; to: string; amount: number }
  block: number
  n: number
  leaf: string
  root: string
  path: ProofStep[]
  ok: boolean
}

interface Snap {
  height: number
  sealed: number
  mempool: number
  forged: number
  replayed: number
  overdraft: number
  reverted: number
  rate: number
  balances: string
  blocks: { h: number; n: number; status: Block['status']; root: string; lie: boolean }[]
  log: { t: string; tone: 'ok' | 'bad' | 'good' }[]
}

export default function LedgerLab({ theme, onClose, onCommission }: LabProps) {
  const w = work('ledger')
  const twin = useTwin('ledger')
  const L = useRef<Ledger | null>(null)
  const [ready0, setReady0] = useState(false)
  const [step, setStepRaw] = useState(0)
  const [ready, setReady] = useState(false)
  const [live, setLive] = useState(true)
  const [batch, setBatch] = useState(16)
  const [gwei, setGwei] = useState(20)
  const [eth, setEth] = useState(3000)
  const [proof, setProof] = useState<Proof | null>(null)
  const [snap, setSnap] = useState<Snap>({
    height: 0,
    sealed: 0,
    mempool: 0,
    forged: 0,
    replayed: 0,
    overdraft: 0,
    reverted: 0,
    rate: 0,
    balances: '…',
    blocks: [],
    log: [],
  })
  const log = useRef<Snap['log']>([])
  const batchRef = useRef(batch)
  const liveRef = useRef(live)
  useEffect(() => {
    batchRef.current = batch
    liveRef.current = live
  }, [batch, live])
  const sealing = useRef(false)

  const note = (t: string, tone: 'ok' | 'bad' | 'good' = 'ok') => {
    log.current = [{ t, tone }, ...log.current].slice(0, 7)
  }

  const setStep = useCallback((i: number) => {
    setReady(false)
    setStepRaw(i)
    // the proof card belongs to its own chapter; the last one shows a full-size batch
    if (i !== 3) setProof(null)
    if (i === 5) setBatch(64)
  }, [])

  // boot: keys, wiring to the twin
  useEffect(() => {
    let alive = true
    const T = twin.current
    const l = new Ledger()
    l.on = {
      accepted: (p) => {
        T.pulse(p.from % 2 ? 'pos' : 'wallet', 'gw')
        T.pulse('gw', 'sig')
        T.pulse('sig', 'mem', 'good')
      },
      rejected: (p) => {
        T.pulse('wallet', 'gw', 'bad', 2)
        T.pulse('gw', 'sig', 'bad', 3)
        flash(T, 'sig', 'bad', 1400)
        note(`Rejected #${p.id}: ${p.reason} (${NAMES[p.from]})`, 'bad')
      },
      sealed: (b) => {
        T.pulse('mem', 'seq', 'accent', Math.min(8, b.payments.length))
        T.pulse('seq', 'state', b.lie ? 'bad' : 'accent', 3)
        T.pulse('seq', 'merkle', 'accent', 2)
        if (b.lie) flash(T, 'seq', 'bad', 3000)
        note(`Block ${b.height} sealed: ${b.payments.length} payments, root ${hex(b.txRoot).slice(0, 10)}…`)
      },
      challenged: (b) => {
        flash(T, 'watch', 'guard', 3200)
        flash(T, 'seq', 'down', 3200)
        T.pulse('state', 'watch', 'bad', 4)
        T.pulse('watch', 'bridge', 'bad', 6)
        note(`Block ${b.height} REVERTED: claimed state root does not match re-execution`, 'bad')
      },
      finalised: (b) => {
        T.pulse('merkle', 'bridge', 'good', 2)
        T.pulse('bridge', 'l1', 'good', 2)
        note(`Block ${b.height} final`, 'good')
      },
    }
    void l.init().then(() => {
      if (!alive) return
      L.current = l
      setReady0(true)
      note(`${NAMES.length} wallets created, keys generated on this device`, 'good')
    })
    return () => {
      alive = false
      L.current = null
    }
  }, [twin])

  const sealNow = useCallback(async () => {
    const l = L.current
    if (!l || sealing.current) return null
    sealing.current = true
    try {
      const b = await l.seal(batchRef.current)
      if (b) {
        await new Promise((r) => window.setTimeout(r, 650))
        const ok = await l.watch(b)
        if (ok) twin.current.pulse('state', 'watch', 'good', 2)
        l.finalise()
      }
      return b
    } finally {
      sealing.current = false
    }
  }, [twin])

  // traffic, sealing, snapshot
  useEffect(() => {
    if (!ready0) return
    const T = twin.current
    let sent = 0
    let t0 = performance.now()
    const traffic = window.setInterval(() => {
      const l = L.current
      if (!l || !liveRef.current) return
      const from = Math.floor(Math.random() * (NAMES.length - 1))
      let to = Math.floor(Math.random() * (NAMES.length - 1))
      if (to === from) to = (to + 1) % (NAMES.length - 1)
      void l.pay(from, to, Math.round(500 + Math.random() * 90_000))
      sent++
    }, 380)
    const sealer = window.setInterval(() => {
      if (liveRef.current) void sealNow()
    }, 2400)
    const ui = window.setInterval(() => {
      const l = L.current
      if (!l) return
      const now = performance.now()
      const tps = (sent * 1000) / Math.max(1, now - t0)
      if (now - t0 > 4000) {
        sent = 0
        t0 = now
      }
      T.flow('wallet', 'gw', tps * 0.6)
      T.flow('pos', 'gw', tps * 0.4)
      T.flow('gw', 'sig', tps)
      T.flow('sig', 'mem', tps * 0.9)
      T.setHeat('mem', Math.min(1, l.mempool.length / 40))
      T.setHeat('sig', Math.min(1, tps / 6))
      T.setStat('sig', `${Math.round(l.verifyRate).toLocaleString('en-US')} signatures/s on this device`)
      T.setStat('mem', `${l.mempool.length} payments waiting`)
      T.setStat('seq', `block ${l.blocks.length}`)
      const lastB = l.blocks.at(-1)
      T.setStat('state', lastB ? `state root ${hex(lastB.stateRoot).slice(0, 12)}…` : '')
      T.setStat('watch', `${l.stats.reverted} lies caught`)
      T.setStat('bridge', `${l.blocks.filter((b) => b.status === 'final').length} blocks final`)
      T.setStat('wallet', `${NAMES.length} wallets · real P-256 keys`)
      setSnap({
        height: l.blocks.length,
        sealed: l.stats.sealed,
        mempool: l.mempool.length,
        forged: l.stats.forged,
        replayed: l.stats.replayed,
        overdraft: l.stats.overdraft,
        reverted: l.stats.reverted,
        rate: l.verifyRate,
        balances: l.accounts.map((a) => `${a.name.split(' ')[0]} ${usd(a.balance)}`).join(' · '),
        blocks: l.blocks.slice(-6).map((b) => ({
          h: b.height,
          n: b.payments.length,
          status: b.status,
          root: hex(b.txRoot).slice(0, 8),
          lie: b.lie,
        })),
        log: log.current,
      })
    }, 250)
    return () => {
      window.clearInterval(traffic)
      window.clearInterval(sealer)
      window.clearInterval(ui)
    }
  }, [ready0, twin, sealNow])

  const prove = async () => {
    const l = L.current
    const T = twin.current
    if (!l) return
    let b = [...l.blocks].reverse().find((x) => x.status !== 'reverted' && x.payments.length > 1)
    if (!b) b = (await sealNow()) ?? undefined
    if (!b || !b.payments.length) return
    const i = Math.floor(b.payments.length / 2)
    const p = b.payments[i]!
    const r = await l.prove(b, i)
    setProof({
      payment: { id: p.id, from: NAMES[p.from]!, to: NAMES[p.to]!, amount: p.amount },
      block: b.height,
      n: r.n,
      leaf: r.leaf,
      root: r.root,
      path: r.path,
      ok: r.ok,
    })
    flash(T, 'merkle', 'good', 2400)
    T.pulse('merkle', 'bridge', 'good', r.path.length)
  }

  const lie = async () => {
    const l = L.current
    if (!l) return
    l.lieNext = true
    if (!l.mempool.length) await l.pay(0, 1, 1200)
    await sealNow()
  }

  // the story effect reaches the latest actions through a ref, so it reruns only when the step changes
  const actions = useRef({ prove, lie })
  useEffect(() => {
    actions.current = { prove, lie }
  })

  // the story drives the system
  useEffect(() => {
    const l = L.current
    const T = twin.current
    const focus = ['wallet', 'sig', 'seq', 'merkle', 'watch', 'bridge'][step] ?? null
    T.setFocus(focus)
    if (!ready0 || !l) return
    let alive = true
    const done = () => alive && setReady(true)
    const go = async () => {
      if (step === 0) done()
      if (step === 1) {
        await l.forge(1)
        await new Promise((r) => window.setTimeout(r, 700))
        await l.replay()
        await new Promise((r) => window.setTimeout(r, 700))
        await l.overdraw(2)
        done()
      }
      if (step === 2) {
        await sealNow()
        done()
      }
      if (step === 3) {
        await actions.current.prove()
        done()
      }
      if (step === 4) {
        await actions.current.lie()
        window.setTimeout(done, 1500)
      }
      if (step === 5) done()
    }
    void go()
    return () => {
      alive = false
    }
  }, [step, ready0, twin, sealNow])

  const econ = settlement(batch, gwei, eth)
  const rejected = snap.forged + snap.replayed + snap.overdraft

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
      why={w.why}
      onClose={onClose}
      onCommission={onCommission}
      yours={{ label: 'Price my settlement', title: 'Your settlement bill', body: <LedgerYours onSend={onCommission} /> }}
      scene={<TwinStage s={twin} theme={theme} />}
      overlay={
        <div className="lab-strip cx-strip">
          {proof && step >= 3 && step !== 4 ? (
            <div className="cx-proof">
              <header>
                <b>
                  Payment #{proof.payment.id}: {usd(proof.payment.amount)} {proof.payment.from} → {proof.payment.to}
                </b>
                <span>
                  block {proof.block} · {proof.n} payments · {proof.path.length} hashes
                </span>
                <button className="cx-x" onClick={() => setProof(null)} aria-label="Close proof">
                  ×
                </button>
              </header>
              <ol>
                <li>
                  <span>leaf</span>
                  <code>{proof.leaf.slice(0, 16)}…</code>
                </li>
                {proof.path.map((s, i) => (
                  <li key={i}>
                    <span>{s.left ? 'H(sibling ‖ h)' : 'H(h ‖ sibling)'}</span>
                    <code>{s.result.slice(0, 16)}…</code>
                  </li>
                ))}
                <li className={proof.ok ? 'is-good' : 'is-bad'}>
                  <span>{proof.ok ? '= block root ✓' : '≠ block root ✗'}</span>
                  <code>{proof.root.slice(0, 16)}…</code>
                </li>
              </ol>
            </div>
          ) : (
            <div className="cx-chain" aria-label="Latest blocks">
              {snap.blocks.length === 0 && <span className="cx-dim">{ready0 ? 'Waiting for the first block…' : 'Generating keys…'}</span>}
              {snap.blocks.map((b) => (
                <div key={b.h} className={`cx-block is-${b.status}`}>
                  <b>#{b.h}</b>
                  <span>{b.status === 'reverted' ? 'reverted' : `${b.n} pay`}</span>
                  <code>{b.root}</code>
                </div>
              ))}
            </div>
          )}
        </div>
      }
      readout={
        <>
          <Stat k="Blocks" v={snap.height} sub={`${snap.sealed} payments settled · ${snap.mempool} waiting`} />
          <Stat
            k="Rejected at the gate"
            v={rejected}
            tone={rejected ? 'bad' : undefined}
            sub={`${snap.forged} forged · ${snap.replayed} replayed · ${snap.overdraft} overdrawn`}
          />
          <Stat k="Lies caught" v={snap.reverted} tone={snap.reverted ? 'good' : undefined} sub="blocks reverted by the watcher" />
          <Stat k="Signature checks" v={`${Math.round(snap.rate).toLocaleString('en-US')}/s`} sub="ECDSA P-256, measured on this device" />
          <Stat
            k="Cost per payment"
            v={cents(econ.batched)}
            tone="accent"
            sub={`vs ${cents(econ.direct)} direct on L1 · ÷${econ.ratio.toFixed(0)}`}
          />
          <ul className="cx-log" aria-live="polite">
            {snap.log.map((x, i) => (
              <li key={i} className={`is-${x.tone}`}>
                {x.t}
              </li>
            ))}
          </ul>
        </>
      }
      controls={
        <>
          <Toggle label="Live traffic" on={live} onChange={setLive} hint="random payments between merchants" />
          <div className="lab-row">
            <button className="lab-btn" onClick={() => void L.current?.pay(0, 3, 25_000)} disabled={!ready0}>
              Send a payment
            </button>
            <button className="lab-btn" onClick={() => void sealNow()} disabled={!ready0}>
              Seal now
            </button>
          </div>
          <div className="lab-row">
            <button className="lab-btn lab-btn--bad" onClick={() => void L.current?.forge(0)} disabled={!ready0}>
              Forge
            </button>
            <button className="lab-btn lab-btn--bad" onClick={() => void L.current?.replay()} disabled={!ready0}>
              Replay
            </button>
            <button className="lab-btn lab-btn--bad" onClick={() => void L.current?.overdraw(4)} disabled={!ready0}>
              Overdraw
            </button>
          </div>
          <div className="lab-row">
            <button className="lab-btn lab-btn--bad" onClick={() => void lie()} disabled={!ready0}>
              Make the operator lie
            </button>
            <button className="lab-btn lab-btn--ink" onClick={() => void prove()} disabled={!ready0}>
              Prove a payment
            </button>
          </div>
          <Slider label="Payments per block" value={batch} min={2} max={256} onChange={setBatch} />
          <Slider label="Gas price" value={gwei} min={1} max={120} fmt={(v) => `${v} gwei`} onChange={setGwei} />
          <Slider
            label="ETH price (assumption)"
            value={eth}
            min={500}
            max={8000}
            step={100}
            fmt={(v) => `$${v.toLocaleString('en-US')}`}
            onChange={setEth}
          />
          <p className="lab-note">
            Balances: {snap.balances}.
            {` ${NAMES[SEQ_OWNER]} runs the sequencer.`} Gas model: {`65k gas per direct transfer; 60k per batch + 260 per payment.`}
          </p>
        </>
      }
    />
  )
}
