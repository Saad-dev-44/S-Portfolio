/**
 * Genesis training loop, off the main thread. Trains in short slices so the
 * worker stays responsive, and reports what the page needs to draw: the loss,
 * where each letter sits in the model's memory, and what it writes now.
 */
import { CORPUS } from './corpus'
import { Model, pca3 } from './model'
import { CHARS, V, dec, enc } from './vocab'
import { mulberry32 } from '../rng'

const postMessage = (m: unknown) => (self as unknown as Worker).postMessage(m)

const T = 32
const B = 4
const LR = 4.5e-3
/** It has learned what it can from this corpus by here; stop and save the battery. */
const MAX_STEPS = 4000
const data = enc(CORPUS)

let model: Model
let rand = mulberry32(1)
let training = false
let ema = 0
let hist: number[] = []
let prevPca: Float32Array | undefined
let lastSnap = 0
let lastSample = -1e9
let sample = ''
let sampleStep = 0
let rate = 0
const idx = new Int32Array(B * T)
const tg = new Int32Array(B * T)

function reset(seed: number) {
  model = new Model({ V, T, D: 48, H: 4, L: 2 }, seed)
  rand = mulberry32(seed * 31 + 7)
  ema = 0
  hist = []
  prevPca = undefined
  sample = write('the ', 60, 0.8)
  sampleStep = 0
  lastSample = performance.now()
  snapshot(true)
}

function write(prompt: string, n: number, temp: number) {
  const ctx = enc(prompt)
  if (!ctx.length) ctx.push(CHARS.indexOf(' '))
  return dec(model.sample(ctx, n, temp, rand))
}

/**
 * Each letter as the model's output layer sees it: the direction it pushes
 * towards when it decides to write that letter. Normalised, so the cloud shows
 * which letters it treats alike rather than which it writes most often.
 */
function letters() {
  const D = model.cfg.D
  const W = model.P
  const o = model.wout.o
  const E = new Float32Array(V * D)
  for (let v = 0; v < V; v++) {
    let n = 0
    for (let k = 0; k < D; k++) n += W[o + k * V + v] ** 2
    n = Math.sqrt(n) || 1
    for (let k = 0; k < D; k++) E[v * D + k] = W[o + k * V + v] / n
  }
  return E
}

function snapshot(force = false) {
  const now = performance.now()
  if (!force && now - lastSnap < 220) return
  lastSnap = now
  const pos = pca3(letters(), V, model.cfg.D, prevPca)
  prevPca = pos
  if (training && now - lastSample > 1400) {
    sample = write('the ', 60, 0.8)
    sampleStep = model.step
    lastSample = now
  }
  postMessage({
    type: 'snap',
    step: model.step,
    loss: ema,
    hist,
    pos,
    sample,
    sampleStep,
    rate,
    seen: model.step * B * T,
    training,
  })
}

function trainSlice() {
  if (!training) return
  const t0 = performance.now()
  let n = 0
  while (performance.now() - t0 < 40) {
    for (let b = 0; b < B; b++) {
      const o = Math.floor(rand() * (data.length - T - 1))
      for (let i = 0; i < T; i++) {
        idx[b * T + i] = data[o + i]
        tg[b * T + i] = data[o + i + 1]
      }
    }
    model.forward(idx, B, T)
    const l = model.loss(tg)
    model.backward(tg)
    const s = model.step + 1
    // warm up, then cool down slowly so it settles instead of wandering
    const lr = LR * Math.min(1, s / 30) * (s > 1800 ? Math.max(0.35, 1 - (s - 1800) / 3000) : 1)
    model.update(lr)
    ema = model.step === 1 ? l : ema * 0.96 + l * 0.04
    if (model.step % 5 === 0) hist.push(ema)
    n++
    if (model.step >= MAX_STEPS) {
      training = false
      break
    }
  }
  const dt = (performance.now() - t0) / 1000
  rate = rate ? rate * 0.8 + (n / dt) * 0.2 : n / dt
  snapshot(!training)
  if (training) setTimeout(trainSlice, 0)
}

/** What the model thinks comes next after a text, and where each head looked to decide it. */
function probe(text: string) {
  const ctx = enc(text).slice(-T)
  if (!ctx.length) ctx.push(CHARS.indexOf(' '))
  const p = model.next(ctx)
  const att = model.attention()
  const t = ctx.length
  // the last row of each head: how much the newest letter looks at every earlier one
  const rows = att.map((heads) => heads.map((a) => Array.from(a.slice((t - 1) * t, t * t))))
  return { ctx: dec(ctx), probs: Array.from(p), rows }
}

let genId = 0
function generate(id: number, prompt: string, n: number, temp: number) {
  genId = id
  const ctx = enc(prompt.toLowerCase())
  if (!ctx.length) ctx.push(CHARS.indexOf(' '))
  let k = 0
  const tick = () => {
    if (genId !== id || k >= n) {
      if (genId === id) postMessage({ type: 'gen-done', id })
      return
    }
    const p = model.next(ctx)
    let sum = 0
    const w = new Float32Array(V)
    for (let v = 0; v < V; v++) sum += w[v] = Math.pow(p[v], 1 / temp)
    let x = rand() * sum
    let pick = V - 1
    for (let v = 0; v < V; v++) {
      x -= w[v]
      if (x <= 0) {
        pick = v
        break
      }
    }
    ctx.push(pick)
    k++
    postMessage({ type: 'gen', id, ch: CHARS[pick], pick, probs: Array.from(p) })
    setTimeout(tick, 45)
  }
  tick()
}

self.onmessage = (e: MessageEvent) => {
  const m = e.data
  if (m.type === 'init') {
    reset(m.seed ?? 1)
    postMessage({ type: 'meta', chars: CHARS, params: model.size, T })
  } else if (m.type === 'train') {
    const was = training
    training = !!m.on
    if (training && !was) trainSlice()
    snapshot(true)
  } else if (m.type === 'reset') {
    training = false
    reset(m.seed ?? 1 + Math.floor(Math.random() * 1e6))
  } else if (m.type === 'probe') {
    postMessage({ type: 'probe', id: m.id, ...probe(m.text) })
  } else if (m.type === 'generate') {
    generate(m.id, m.prompt, m.n ?? 90, m.temp ?? 0.7)
  } else if (m.type === 'stop-gen') {
    genId = -1
  }
}
