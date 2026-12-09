/// <reference lib="webworker" />
/** The engine's own thread. The page sends commands and receives snapshots. */
import { benchLog, Relay, type RelayCfg } from './engine'

export type In =
  | { type: 'start'; cfg: RelayCfg }
  | { type: 'cfg'; cfg: RelayCfg }
  | { type: 'kill' }
  | { type: 'add' }
  | { type: 'bench' }
  | { type: 'pause'; on: boolean }

let relay: Relay | null = null
let paused = false
let last = performance.now()

const ctx = self as unknown as DedicatedWorkerGlobalScope

ctx.onmessage = (e: MessageEvent<In>) => {
  const m = e.data
  if (m.type === 'start') relay = new Relay(m.cfg)
  else if (m.type === 'cfg') relay?.configure(m.cfg)
  else if (m.type === 'kill') relay?.kill()
  else if (m.type === 'add') relay?.add()
  else if (m.type === 'pause') paused = m.on
  else if (m.type === 'bench') {
    benchLog(300_000)
    ctx.postMessage({ type: 'bench', result: benchLog(3_000_000) })
  }
}

setInterval(() => {
  const now = performance.now()
  const dt = Math.min(0.25, (now - last) / 1000)
  last = now
  if (!relay || paused) return
  relay.step(dt)
}, 20)

setInterval(() => {
  if (relay) ctx.postMessage({ type: 'snap', snap: relay.snap() })
}, 100)
