/**
 * The palace's sound, synthesized — no files. Room tone (filtered noise), a
 * low drone that breathes, and a footstep for every stride the camera takes.
 * Off until the visitor asks for it (browsers require a gesture anyway).
 */
import { world, worldUi } from './state'

type Rig = { ctx: AudioContext; master: GainNode; noise: AudioBuffer; raf: number; lastBob: number; lastZ: number }
let rig: Rig | null = null

function noiseBuffer(ctx: AudioContext, seconds: number) {
  const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate)
  const d = b.getChannelData(0)
  let last = 0
  for (let i = 0; i < d.length; i++) {
    // brown noise: a random walk, leaky
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
    d[i] = last * 3.5
  }
  return b
}

function step(r: Rig, gain: number) {
  const { ctx } = r
  const t = ctx.currentTime
  const src = ctx.createBufferSource()
  src.buffer = r.noise
  const bp = ctx.createBiquadFilter()
  bp.type = 'lowpass'
  bp.frequency.value = 380 + Math.random() * 140
  const g = ctx.createGain()
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(0.5 * gain, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
  src.connect(bp).connect(g).connect(r.master)
  src.start(t, Math.random() * 1.5, 0.3)
}

function start() {
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = 0
  master.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 2)
  // a long hall: a short synthetic reverb tail
  const conv = ctx.createConvolver()
  const ir = ctx.createBuffer(2, ctx.sampleRate * 2.6, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c)
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2)
  }
  conv.buffer = ir
  const wet = ctx.createGain()
  wet.gain.value = 0.35
  master.connect(ctx.destination)
  master.connect(conv).connect(wet).connect(ctx.destination)

  const noise = noiseBuffer(ctx, 4)
  // room tone
  const tone = ctx.createBufferSource()
  tone.buffer = noise
  tone.loop = true
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 240
  const tg = ctx.createGain()
  tg.gain.value = 0.16
  tone.connect(lp).connect(tg).connect(master)
  tone.start()
  // drone: a fifth, slightly out of tune with itself, breathing
  for (const [f, v] of [
    [55, 0.05],
    [82.4, 0.03],
    [110.6, 0.012],
  ] as const) {
    const o = ctx.createOscillator()
    o.type = 'sine'
    o.frequency.value = f
    const g = ctx.createGain()
    g.gain.value = v
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.05 + Math.random() * 0.06
    const lg = ctx.createGain()
    lg.gain.value = v * 0.6
    lfo.connect(lg).connect(g.gain)
    o.connect(g).connect(master)
    o.start()
    lfo.start()
  }

  const r: Rig = { ctx, master, noise, raf: 0, lastBob: 0, lastZ: world.camZ }
  // a footstep for every 1.4 m walked
  let acc = 0
  const loop = () => {
    const dz = Math.abs(world.camZ - r.lastZ)
    r.lastZ = world.camZ
    acc += dz
    if (acc > 1.4) {
      acc = 0
      step(r, Math.min(1, dz * 8))
    }
    r.raf = requestAnimationFrame(loop)
  }
  r.raf = requestAnimationFrame(loop)
  return r
}

export function setSound(on: boolean) {
  worldUi.set({ sound: on })
  if (on) {
    if (!rig) rig = start()
    else {
      void rig.ctx.resume()
      rig.master.gain.cancelScheduledValues(rig.ctx.currentTime)
      rig.master.gain.linearRampToValueAtTime(0.9, rig.ctx.currentTime + 1)
    }
  } else if (rig) {
    const r = rig
    r.master.gain.cancelScheduledValues(r.ctx.currentTime)
    r.master.gain.linearRampToValueAtTime(0, r.ctx.currentTime + 0.6)
    window.setTimeout(() => {
      if (!worldUi.get().sound) void r.ctx.suspend()
    }, 700)
  }
}

export function stopSound() {
  if (!rig) return
  cancelAnimationFrame(rig.raf)
  void rig.ctx.close()
  rig = null
}
