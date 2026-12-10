/**
 * GENESIS — a GPT-style language model, written from scratch, trained from
 * zero in the visitor's browser. No library, no weights downloaded: token and
 * position embeddings, pre-norm transformer blocks with causal multi-head
 * self-attention and a GELU MLP, cross-entropy, a hand-written backward pass
 * and Adam. About 60,000 parameters; it learns to write in my voice in about
 * a minute on a laptop.
 */
import { gauss, mulberry32 } from '../rng'

export interface Config {
  V: number
  T: number
  D: number
  H: number
  L: number
}

interface Slot {
  o: number
  n: number
}
interface Layer {
  ln1g: Slot
  ln1b: Slot
  wq: Slot
  wk: Slot
  wv: Slot
  wo: Slot
  ln2g: Slot
  ln2b: Slot
  w1: Slot
  b1: Slot
  w2: Slot
  b2: Slot
}

export class Model {
  cfg: Config
  P: Float32Array
  G: Float32Array
  M: Float32Array
  S: Float32Array
  step = 0
  wte: Slot
  wpe: Slot
  layers: Layer[]
  lnfg: Slot
  lnfb: Slot
  wout: Slot
  bout: Slot
  private acts: Acts | null = null

  constructor(cfg: Config, seed = 7) {
    this.cfg = cfg
    const { V, T, D, L } = cfg
    const F = 4 * D
    let o = 0
    const slot = (n: number): Slot => {
      const s = { o, n }
      o += n
      return s
    }
    this.wte = slot(V * D)
    this.wpe = slot(T * D)
    this.layers = Array.from({ length: L }, () => ({
      ln1g: slot(D),
      ln1b: slot(D),
      wq: slot(D * D),
      wk: slot(D * D),
      wv: slot(D * D),
      wo: slot(D * D),
      ln2g: slot(D),
      ln2b: slot(D),
      w1: slot(D * F),
      b1: slot(F),
      w2: slot(F * D),
      b2: slot(D),
    }))
    this.lnfg = slot(D)
    this.lnfb = slot(D)
    this.wout = slot(D * V)
    this.bout = slot(V)
    this.P = new Float32Array(o)
    this.G = new Float32Array(o)
    this.M = new Float32Array(o)
    this.S = new Float32Array(o)
    const r = mulberry32(seed)
    const fill = (s: Slot, std: number) => {
      for (let i = 0; i < s.n; i++) this.P[s.o + i] = gauss(r) * std
    }
    const one = (s: Slot) => this.P.fill(1, s.o, s.o + s.n)
    fill(this.wte, 0.3)
    fill(this.wpe, 0.1)
    const res = 1 / Math.sqrt(2 * L)
    for (const l of this.layers) {
      one(l.ln1g)
      one(l.ln2g)
      fill(l.wq, 1 / Math.sqrt(D))
      fill(l.wk, 1 / Math.sqrt(D))
      fill(l.wv, 1 / Math.sqrt(D))
      fill(l.wo, res / Math.sqrt(D))
      fill(l.w1, 1 / Math.sqrt(D))
      fill(l.w2, res / Math.sqrt(F))
    }
    one(this.lnfg)
    fill(this.wout, 0.5 / Math.sqrt(D))
  }

  get size() {
    return this.P.length
  }

  /** Forward pass over B sequences of length t ≤ T. Returns probabilities (B·t·V). Keeps activations for backward. */
  forward(idx: Int32Array | number[], B: number, t: number): Float32Array {
    const { V, D, H } = this.cfg
    const F = 4 * D
    const dh = D / H
    const P = this.P
    const N = B * t
    const a = (this.acts = newActs(this.cfg, B, t))
    for (let i = 0; i < N; i++) a.idx[i] = idx[i]
    // embeddings
    for (let b = 0; b < B; b++)
      for (let i = 0; i < t; i++) {
        const tok = idx[b * t + i]
        const row = (b * t + i) * D
        for (let d = 0; d < D; d++) a.x0[row + d] = P[this.wte.o + tok * D + d] + P[this.wpe.o + i * D + d]
      }
    let x = a.x0
    for (let li = 0; li < this.layers.length; li++) {
      const l = this.layers[li]
      const s = a.layers[li]
      s.xin = x
      layerNorm(x, P, l.ln1g.o, l.ln1b.o, s.h1, s.mu1, s.rs1, N, D)
      matmul(s.h1, P, l.wq.o, -1, s.q, N, D, D)
      matmul(s.h1, P, l.wk.o, -1, s.k, N, D, D)
      matmul(s.h1, P, l.wv.o, -1, s.v, N, D, D)
      // causal self-attention
      const scale = 1 / Math.sqrt(dh)
      s.att.fill(0)
      s.ao.fill(0)
      for (let b = 0; b < B; b++)
        for (let h = 0; h < H; h++) {
          const ho = h * dh
          for (let i = 0; i < t; i++) {
            const qi = (b * t + i) * D + ho
            const arow = ((b * H + h) * t + i) * t
            let mx = -Infinity
            for (let j = 0; j <= i; j++) {
              const kj = (b * t + j) * D + ho
              let dot = 0
              for (let d = 0; d < dh; d++) dot += s.q[qi + d] * s.k[kj + d]
              dot *= scale
              s.att[arow + j] = dot
              if (dot > mx) mx = dot
            }
            let sum = 0
            for (let j = 0; j <= i; j++) {
              const e = Math.exp(s.att[arow + j] - mx)
              s.att[arow + j] = e
              sum += e
            }
            const out = (b * t + i) * D + ho
            for (let j = 0; j <= i; j++) {
              const p = (s.att[arow + j] /= sum)
              const vj = (b * t + j) * D + ho
              for (let d = 0; d < dh; d++) s.ao[out + d] += p * s.v[vj + d]
            }
          }
        }
      matmul(s.ao, P, l.wo.o, -1, s.proj, N, D, D)
      for (let i = 0; i < N * D; i++) s.xmid[i] = x[i] + s.proj[i]
      layerNorm(s.xmid, P, l.ln2g.o, l.ln2b.o, s.h2, s.mu2, s.rs2, N, D)
      matmul(s.h2, P, l.w1.o, l.b1.o, s.u, N, D, F)
      for (let i = 0; i < N * F; i++) s.g[i] = gelu(s.u[i])
      matmul(s.g, P, l.w2.o, l.b2.o, s.m, N, F, D)
      for (let i = 0; i < N * D; i++) s.xout[i] = s.xmid[i] + s.m[i]
      x = s.xout
    }
    a.xf = x
    layerNorm(x, P, this.lnfg.o, this.lnfb.o, a.hf, a.muf, a.rsf, N, D)
    matmul(a.hf, P, this.wout.o, this.bout.o, a.probs, N, D, V)
    for (let i = 0; i < N; i++) {
      const o = i * V
      let mx = -Infinity
      for (let v = 0; v < V; v++) if (a.probs[o + v] > mx) mx = a.probs[o + v]
      let sum = 0
      for (let v = 0; v < V; v++) {
        const e = Math.exp(a.probs[o + v] - mx)
        a.probs[o + v] = e
        sum += e
      }
      for (let v = 0; v < V; v++) a.probs[o + v] /= sum
    }
    return a.probs
  }

  /** Mean cross-entropy of the last forward pass. */
  loss(targets: Int32Array | number[]) {
    const a = this.acts!
    const V = this.cfg.V
    let l = 0
    for (let i = 0; i < a.N; i++) l -= Math.log(Math.max(a.probs[i * V + targets[i]], 1e-9))
    return l / a.N
  }

  /** Backward pass from cross-entropy against targets. Accumulates into G. */
  backward(targets: Int32Array | number[]) {
    const a = this.acts!
    const { V, D, H } = this.cfg
    const F = 4 * D
    const dh = D / H
    const { B, t, N } = a
    const P = this.P
    const G = this.G
    const dlog = new Float32Array(N * V)
    for (let i = 0; i < N; i++) {
      for (let v = 0; v < V; v++) dlog[i * V + v] = a.probs[i * V + v] / N
      dlog[i * V + targets[i]] -= 1 / N
    }
    const dhf = new Float32Array(N * D)
    matmulBack(a.hf, P, this.wout.o, this.bout.o, dlog, dhf, G, N, D, V)
    let dx = new Float32Array(N * D)
    layerNormBack(a.xf, a.hf, P, G, this.lnfg.o, this.lnfb.o, a.muf, a.rsf, dhf, dx, N, D)
    for (let li = this.layers.length - 1; li >= 0; li--) {
      const l = this.layers[li]
      const s = a.layers[li]
      // x_out = x_mid + mlp(ln2(x_mid))
      const dg = new Float32Array(N * F)
      matmulBack(s.g, P, l.w2.o, l.b2.o, dx, dg, G, N, F, D)
      for (let i = 0; i < N * F; i++) dg[i] *= geluGrad(s.u[i])
      const dh2 = new Float32Array(N * D)
      matmulBack(s.h2, P, l.w1.o, l.b1.o, dg, dh2, G, N, D, F)
      const dmid = dx // residual: gradient flows straight through
      layerNormBack(s.xmid, s.h2, P, G, l.ln2g.o, l.ln2b.o, s.mu2, s.rs2, dh2, dmid, N, D)
      // x_mid = x_in + attn(ln1(x_in))
      const dao = new Float32Array(N * D)
      matmulBack(s.ao, P, l.wo.o, -1, dmid, dao, G, N, D, D)
      const dq = new Float32Array(N * D)
      const dk = new Float32Array(N * D)
      const dv = new Float32Array(N * D)
      const scale = 1 / Math.sqrt(dh)
      const dp = new Float32Array(t)
      for (let b = 0; b < B; b++)
        for (let h = 0; h < H; h++) {
          const ho = h * dh
          for (let i = 0; i < t; i++) {
            const arow = ((b * H + h) * t + i) * t
            const oi = (b * t + i) * D + ho
            let dot = 0
            for (let j = 0; j <= i; j++) {
              const vj = (b * t + j) * D + ho
              let s2 = 0
              for (let d = 0; d < dh; d++) {
                s2 += dao[oi + d] * s.v[vj + d]
                dv[vj + d] += s.att[arow + j] * dao[oi + d]
              }
              dp[j] = s2
              dot += s2 * s.att[arow + j]
            }
            for (let j = 0; j <= i; j++) {
              const ds = s.att[arow + j] * (dp[j] - dot) * scale
              const kj = (b * t + j) * D + ho
              for (let d = 0; d < dh; d++) {
                dq[oi + d] += ds * s.k[kj + d]
                dk[kj + d] += ds * s.q[oi + d]
              }
            }
          }
        }
      const dh1 = new Float32Array(N * D)
      matmulBack(s.h1, P, l.wq.o, -1, dq, dh1, G, N, D, D)
      matmulBack(s.h1, P, l.wk.o, -1, dk, dh1, G, N, D, D)
      matmulBack(s.h1, P, l.wv.o, -1, dv, dh1, G, N, D, D)
      layerNormBack(s.xin, s.h1, P, G, l.ln1g.o, l.ln1b.o, s.mu1, s.rs1, dh1, dmid, N, D)
      dx = dmid
    }
    // embeddings
    const idx = a.idx
    for (let b = 0; b < B; b++)
      for (let i = 0; i < t; i++) {
        const row = (b * t + i) * D
        const tok = idx[b * t + i]
        for (let d = 0; d < D; d++) {
          G[this.wte.o + tok * D + d] += dx[row + d]
          G[this.wpe.o + i * D + d] += dx[row + d]
        }
      }
  }

  /** Adam with global-norm clipping. Clears gradients. Returns the gradient norm. */
  update(lr: number, clip = 1) {
    const { P, G, M, S } = this
    let n2 = 0
    for (let i = 0; i < G.length; i++) n2 += G[i] * G[i]
    const norm = Math.sqrt(n2)
    const k = norm > clip ? clip / norm : 1
    this.step++
    const b1 = 0.9
    const b2 = 0.99
    const c1 = 1 - Math.pow(b1, this.step)
    const c2 = 1 - Math.pow(b2, this.step)
    for (let i = 0; i < P.length; i++) {
      const g = G[i] * k
      M[i] = b1 * M[i] + (1 - b1) * g
      S[i] = b2 * S[i] + (1 - b2) * g * g
      P[i] -= (lr * (M[i] / c1)) / (Math.sqrt(S[i] / c2) + 1e-8)
      G[i] = 0
    }
    return norm
  }

  /** Attention weights of the last forward pass, for B = 1: [layer][head] → t×t. */
  attention(): Float32Array[][] {
    const a = this.acts!
    const { H } = this.cfg
    return a.layers.map((s) => Array.from({ length: H }, (_, h) => s.att.slice(h * a.t * a.t, (h + 1) * a.t * a.t)))
  }

  /** Next-token distribution after a context. */
  next(ctx: number[]): Float32Array {
    const T = this.cfg.T
    const c = ctx.slice(-T)
    if (!c.length) c.push(0)
    const p = this.forward(c, 1, c.length)
    const V = this.cfg.V
    return p.slice((c.length - 1) * V, c.length * V)
  }

  sample(ctx: number[], n: number, temp: number, r: () => number): number[] {
    const out: number[] = []
    const c = ctx.slice()
    for (let k = 0; k < n; k++) {
      const p = this.next(c)
      let sum = 0
      const w = new Float32Array(p.length)
      for (let v = 0; v < p.length; v++) sum += w[v] = Math.pow(p[v], 1 / temp)
      let x = r() * sum
      let pick = p.length - 1
      for (let v = 0; v < p.length; v++) {
        x -= w[v]
        if (x <= 0) {
          pick = v
          break
        }
      }
      out.push(pick)
      c.push(pick)
    }
    return out
  }

  /** Token embeddings, V × D. */
  embeddings() {
    return this.P.slice(this.wte.o, this.wte.o + this.wte.n)
  }
}

interface LayerActs {
  xin: Float32Array
  h1: Float32Array
  mu1: Float32Array
  rs1: Float32Array
  q: Float32Array
  k: Float32Array
  v: Float32Array
  att: Float32Array
  ao: Float32Array
  proj: Float32Array
  xmid: Float32Array
  h2: Float32Array
  mu2: Float32Array
  rs2: Float32Array
  u: Float32Array
  g: Float32Array
  m: Float32Array
  xout: Float32Array
}
interface Acts {
  B: number
  t: number
  N: number
  idx: Int32Array
  x0: Float32Array
  layers: LayerActs[]
  xf: Float32Array
  hf: Float32Array
  muf: Float32Array
  rsf: Float32Array
  probs: Float32Array
}

function newActs(cfg: Config, B: number, t: number): Acts {
  const { V, D, H, L } = cfg
  const N = B * t
  const F = 4 * D
  const f = (n: number) => new Float32Array(n)
  return {
    B,
    t,
    N,
    idx: new Int32Array(N),
    x0: f(N * D),
    layers: Array.from({ length: L }, () => ({
      xin: f(0),
      h1: f(N * D),
      mu1: f(N),
      rs1: f(N),
      q: f(N * D),
      k: f(N * D),
      v: f(N * D),
      att: f(B * H * t * t),
      ao: f(N * D),
      proj: f(N * D),
      xmid: f(N * D),
      h2: f(N * D),
      mu2: f(N),
      rs2: f(N),
      u: f(N * F),
      g: f(N * F),
      m: f(N * D),
      xout: f(N * D),
    })),
    xf: f(0),
    hf: f(N * D),
    muf: f(N),
    rsf: f(N),
    probs: f(N * V),
  }
}

/** out[n×m] = x[n×k] · W[k×m] (+ bias) */
function matmul(
  x: Float32Array,
  P: Float32Array,
  wo: number,
  bo: number,
  out: Float32Array,
  n: number,
  k: number,
  m: number,
) {
  for (let i = 0; i < n; i++) {
    const oi = i * m
    if (bo >= 0) for (let j = 0; j < m; j++) out[oi + j] = P[bo + j]
    else for (let j = 0; j < m; j++) out[oi + j] = 0
    for (let kk = 0; kk < k; kk++) {
      const a = x[i * k + kk]
      if (a === 0) continue
      const wr = wo + kk * m
      for (let j = 0; j < m; j++) out[oi + j] += a * P[wr + j]
    }
  }
}

/** dx[n×k] += dy · Wᵀ ;  dW += xᵀ · dy ;  db += Σ dy */
function matmulBack(
  x: Float32Array,
  P: Float32Array,
  wo: number,
  bo: number,
  dy: Float32Array,
  dx: Float32Array,
  G: Float32Array,
  n: number,
  k: number,
  m: number,
) {
  for (let i = 0; i < n; i++) {
    const yi = i * m
    if (bo >= 0) for (let j = 0; j < m; j++) G[bo + j] += dy[yi + j]
    for (let kk = 0; kk < k; kk++) {
      const a = x[i * k + kk]
      const wr = wo + kk * m
      let s = 0
      for (let j = 0; j < m; j++) {
        const g = dy[yi + j]
        s += g * P[wr + j]
        G[wr + j] += a * g
      }
      dx[i * k + kk] += s
    }
  }
}

function layerNorm(
  x: Float32Array,
  P: Float32Array,
  go: number,
  bo: number,
  y: Float32Array,
  mu: Float32Array,
  rs: Float32Array,
  n: number,
  D: number,
) {
  for (let i = 0; i < n; i++) {
    const o = i * D
    let m = 0
    for (let d = 0; d < D; d++) m += x[o + d]
    m /= D
    let v = 0
    for (let d = 0; d < D; d++) {
      const c = x[o + d] - m
      v += c * c
    }
    const r = 1 / Math.sqrt(v / D + 1e-5)
    mu[i] = m
    rs[i] = r
    for (let d = 0; d < D; d++) y[o + d] = (x[o + d] - m) * r * P[go + d] + P[bo + d]
  }
}

/** dx += LN backward. y is the LN output (used to recover x̂). */
function layerNormBack(
  x: Float32Array,
  _y: Float32Array,
  P: Float32Array,
  G: Float32Array,
  go: number,
  bo: number,
  mu: Float32Array,
  rs: Float32Array,
  dy: Float32Array,
  dx: Float32Array,
  n: number,
  D: number,
) {
  for (let i = 0; i < n; i++) {
    const o = i * D
    const r = rs[i]
    const m = mu[i]
    let s1 = 0
    let s2 = 0
    for (let d = 0; d < D; d++) {
      const xh = (x[o + d] - m) * r
      const dxh = dy[o + d] * P[go + d]
      G[go + d] += dy[o + d] * xh
      G[bo + d] += dy[o + d]
      s1 += dxh
      s2 += dxh * xh
    }
    s1 /= D
    s2 /= D
    for (let d = 0; d < D; d++) {
      const xh = (x[o + d] - m) * r
      const dxh = dy[o + d] * P[go + d]
      dx[o + d] += r * (dxh - s1 - xh * s2)
    }
  }
}

const C = Math.sqrt(2 / Math.PI)
function gelu(u: number) {
  return 0.5 * u * (1 + Math.tanh(C * (u + 0.044715 * u * u * u)))
}
function geluGrad(u: number) {
  const th = Math.tanh(C * (u + 0.044715 * u * u * u))
  return 0.5 * (1 + th) + 0.5 * u * (1 - th * th) * C * (1 + 3 * 0.044715 * u * u)
}

/** Top-3 principal axes of the rows of X (n×d), by power iteration with deflation. Returns n×3 coordinates. */
export function pca3(X: Float32Array, n: number, d: number, prev?: Float32Array): Float32Array {
  const mean = new Float64Array(d)
  for (let i = 0; i < n; i++) for (let j = 0; j < d; j++) mean[j] += X[i * d + j] / n
  const C = new Float64Array(d * d)
  for (let i = 0; i < n; i++)
    for (let a = 0; a < d; a++) {
      const xa = X[i * d + a] - mean[a]
      for (let b = a; b < d; b++) C[a * d + b] += xa * (X[i * d + b] - mean[b])
    }
  for (let a = 0; a < d; a++) for (let b = 0; b < a; b++) C[a * d + b] = C[b * d + a]
  const axes: Float64Array[] = []
  for (let c = 0; c < 3; c++) {
    let v = new Float64Array(d).map((_, j) => Math.sin(j * 1.7 + c * 2.3) + 0.01)
    for (let it = 0; it < 60; it++) {
      const w = new Float64Array(d)
      for (let a = 0; a < d; a++) {
        let s = 0
        for (let b = 0; b < d; b++) s += C[a * d + b] * v[b]
        w[a] = s
      }
      for (const u of axes) {
        let dot = 0
        for (let j = 0; j < d; j++) dot += w[j] * u[j]
        for (let j = 0; j < d; j++) w[j] -= dot * u[j]
      }
      let nn = 0
      for (let j = 0; j < d; j++) nn += w[j] * w[j]
      nn = Math.sqrt(nn) || 1
      v = w.map((x) => x / nn)
    }
    axes.push(v)
  }
  const out = new Float32Array(n * 3)
  for (let i = 0; i < n; i++)
    for (let c = 0; c < 3; c++) {
      let s = 0
      for (let j = 0; j < d; j++) s += (X[i * d + j] - mean[j]) * axes[c][j]
      out[i * 3 + c] = s
    }
  // keep orientation stable between snapshots: flip an axis if it points away from the previous one
  if (prev && prev.length === out.length)
    for (let c = 0; c < 3; c++) {
      let dot = 0
      for (let i = 0; i < n; i++) dot += out[i * 3 + c] * prev[i * 3 + c]
      if (dot < 0) for (let i = 0; i < n; i++) out[i * 3 + c] *= -1
    }
  return out
}
