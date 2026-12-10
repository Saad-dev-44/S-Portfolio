/**
 * LEDGERLINE — a stablecoin settlement rail, running for real in the browser.
 *
 *  · Every wallet holds a real ECDSA P-256 key pair made with WebCrypto in this tab.
 *  · Every payment is signed by its payer and verified by the gate: forged
 *    signatures, replayed nonces and overdrafts are rejected.
 *  · The sequencer seals valid payments into blocks. Each block commits to a
 *    SHA-256 Merkle root of its payments and a Merkle root of every balance.
 *  · Any payment can be proven against its block with log2(n) hashes.
 *  · A watcher re-executes every block. If the sequencer lies about the state,
 *    the roots disagree, and the block is reverted inside its challenge window.
 *
 * No library: WebCrypto for SHA-256 and ECDSA, everything else is here.
 */

export const NAMES = ['Atlas Foods', 'Medina Retail', 'Kasbah Travel', 'Sahel Logistics', 'Rif Studio', 'Mallory']
/** The last account belongs to whoever runs the sequencer. */
export const SEQ_OWNER = NAMES.length - 1
const START = 50_000_00 // cents

const enc = new TextEncoder()
export const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')

export async function sha256(data: Uint8Array | string): Promise<Uint8Array> {
  const bytes = typeof data === 'string' ? enc.encode(data) : data
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource))
}

const concat = (a: Uint8Array, b: Uint8Array) => {
  const o = new Uint8Array(a.length + b.length)
  o.set(a)
  o.set(b, a.length)
  return o
}

/* ── Merkle trees ─────────────────────────────────────────────────────────── */

/** Levels from leaves (0) to root. An odd node is carried up by hashing it with itself. */
export async function merkleLevels(leaves: Uint8Array[]): Promise<Uint8Array[][]> {
  if (!leaves.length) return [[await sha256('empty')]]
  const levels: Uint8Array[][] = [leaves]
  let cur = leaves
  while (cur.length > 1) {
    const next: Uint8Array[] = []
    for (let i = 0; i < cur.length; i += 2) {
      const a = cur[i]!
      const b = cur[i + 1] ?? a
      next.push(await sha256(concat(a, b)))
    }
    levels.push(next)
    cur = next
  }
  return levels
}

export interface ProofStep {
  sibling: string
  /** The sibling sits on the left. */
  left: boolean
  result: string
}

export async function merkleProof(leaves: Uint8Array[], index: number) {
  const levels = await merkleLevels(leaves)
  const steps: { sibling: Uint8Array; left: boolean }[] = []
  let i = index
  for (let l = 0; l < levels.length - 1; l++) {
    const lv = levels[l]!
    const isRight = i % 2 === 1
    const sib = isRight ? lv[i - 1]! : (lv[i + 1] ?? lv[i]!)
    steps.push({ sibling: sib, left: isRight })
    i = Math.floor(i / 2)
  }
  return { steps, root: levels[levels.length - 1]![0]! }
}

/** Walk a proof from the leaf to the root. Returns every intermediate hash. */
export async function verifyProof(leaf: Uint8Array, steps: { sibling: Uint8Array; left: boolean }[], root: Uint8Array) {
  let h = leaf
  const out: ProofStep[] = []
  for (const s of steps) {
    h = await sha256(s.left ? concat(s.sibling, h) : concat(h, s.sibling))
    out.push({ sibling: hex(s.sibling), left: s.left, result: hex(h) })
  }
  return { ok: hex(h) === hex(root), path: out }
}

/* ── accounts, payments, blocks ───────────────────────────────────────────── */

export interface Account {
  id: number
  name: string
  keys: CryptoKeyPair
  pub: string
  balance: number
  nonce: number
}

export type Reject = 'forged signature' | 'replayed nonce' | 'insufficient funds'

export interface Payment {
  id: number
  from: number
  to: number
  amount: number
  nonce: number
  sig: Uint8Array
  hash: Uint8Array
  status: 'pending' | 'sealed' | 'rejected'
  reason?: Reject
  block?: number
}

export interface Block {
  height: number
  prev: string
  txRoot: Uint8Array
  /** What the sequencer claims the balances are after this block. */
  stateRoot: Uint8Array
  /** What the watcher computed by re-executing it. */
  checkedRoot: Uint8Array | null
  hash: string
  payments: Payment[]
  status: 'proposed' | 'verified' | 'final' | 'reverted'
  lie: boolean
  sealedAt: number
}

const msg = (p: { from: number; to: number; amount: number; nonce: number }) =>
  enc.encode(`ledgerline:v1|${p.from}|${p.to}|${p.amount}|${p.nonce}`)

const SIG = { name: 'ECDSA', hash: 'SHA-256' } as const

export interface Events {
  accepted: (p: Payment) => void
  rejected: (p: Payment) => void
  sealed: (b: Block) => void
  challenged: (b: Block) => void
  finalised: (b: Block) => void
}

export class Ledger {
  accounts: Account[] = []
  mempool: Payment[] = []
  blocks: Block[] = []
  payments: Payment[] = []
  /** Pending view used by the gate, so two payments in the same block cannot both spend the same money. */
  private pendBal: number[] = []
  private pendNonce: number[] = []
  private nextId = 1
  /** The next block will be sealed with a forged state. */
  lieNext = false
  /** Blocks after which a verified block becomes final. */
  window = 2
  stats = { accepted: 0, sealed: 0, forged: 0, replayed: 0, overdraft: 0, reverted: 0, verifyMs: 0, verifies: 0 }
  on: Partial<Events> = {}

  async init() {
    for (let i = 0; i < NAMES.length; i++) {
      const keys = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
        'sign',
        'verify',
      ])) as CryptoKeyPair
      const raw = new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey))
      this.accounts.push({ id: i, name: NAMES[i]!, keys, pub: hex(raw.slice(1, 9)), balance: START, nonce: 0 })
    }
    this.pendBal = this.accounts.map((a) => a.balance)
    this.pendNonce = this.accounts.map((a) => a.nonce)
  }

  /** The payer signs on their own device. */
  async sign(from: number, to: number, amount: number, nonce = this.pendNonce[from]!) {
    const body = { from, to, amount: Math.round(amount), nonce }
    const sig = new Uint8Array(await crypto.subtle.sign(SIG, this.accounts[from]!.keys.privateKey, msg(body)))
    const hash = await sha256(concat(msg(body), sig))
    return { ...body, sig, hash }
  }

  /** The gate: signature, nonce, balance. In that order, like the real thing. */
  async submit(tx: Omit<Payment, 'id' | 'status'>): Promise<Payment> {
    const p: Payment = { ...tx, id: this.nextId++, status: 'pending' }
    const acct = this.accounts[p.from]!
    const t0 = performance.now()
    const ok = await crypto.subtle.verify(SIG, acct.keys.publicKey, p.sig as BufferSource, msg(p))
    this.stats.verifyMs += performance.now() - t0
    this.stats.verifies++
    if (!ok) p.reason = 'forged signature'
    else if (p.nonce !== this.pendNonce[p.from]) p.reason = 'replayed nonce'
    else if (p.amount > this.pendBal[p.from]!) p.reason = 'insufficient funds'
    this.payments.push(p)
    if (this.payments.length > 400) this.payments.shift()
    if (p.reason) {
      p.status = 'rejected'
      if (p.reason === 'forged signature') this.stats.forged++
      else if (p.reason === 'replayed nonce') this.stats.replayed++
      else this.stats.overdraft++
      this.on.rejected?.(p)
      return p
    }
    this.pendNonce[p.from]!++
    this.pendBal[p.from]! -= p.amount
    this.pendBal[p.to]! += p.amount
    this.mempool.push(p)
    this.stats.accepted++
    this.on.accepted?.(p)
    return p
  }

  /* convenience: the attacks */
  async pay(from: number, to: number, amount: number) {
    return this.submit(await this.sign(from, to, amount))
  }
  /** Re-submit a payment that already went through, byte for byte. */
  async replay() {
    const last = [...this.payments].reverse().find((p) => p.status !== 'rejected')
    if (!last) return null
    const { from, to, amount, nonce, sig, hash } = last
    return this.submit({ from, to, amount, nonce, sig, hash })
  }
  /** Mallory signs a payment out of someone else's account with her own key. */
  async forge(victim: number) {
    const body = { from: victim, to: SEQ_OWNER, amount: 9_999_00, nonce: this.pendNonce[victim]! }
    const sig = new Uint8Array(await crypto.subtle.sign(SIG, this.accounts[SEQ_OWNER]!.keys.privateKey, msg(body)))
    return this.submit({ ...body, sig, hash: await sha256(concat(msg(body), sig)) })
  }
  async overdraw(from: number) {
    return this.pay(from, (from + 1) % (NAMES.length - 1), this.pendBal[from]! + 1_000_00)
  }

  private async stateLeaves(bal: number[], non: number[]) {
    return Promise.all(this.accounts.map((a, i) => sha256(`${a.pub}|${bal[i]}|${non[i]}`)))
  }

  /** The sequencer seals up to `max` payments into a block. */
  async seal(max: number): Promise<Block | null> {
    if (!this.mempool.length) return null
    const batch = this.mempool.splice(0, max)
    // apply honestly to the canonical state
    for (const p of batch) {
      this.accounts[p.from]!.balance -= p.amount
      this.accounts[p.from]!.nonce++
      this.accounts[p.to]!.balance += p.amount
    }
    const bal = this.accounts.map((a) => a.balance)
    const non = this.accounts.map((a) => a.nonce)
    const lie = this.lieNext
    this.lieNext = false
    if (lie) bal[SEQ_OWNER]! += 1_000_000_00 // a million dollars, from nowhere
    const txRoot = (await merkleLevels(batch.map((p) => p.hash))).at(-1)![0]!
    const stateRoot = (await merkleLevels(await this.stateLeaves(bal, non))).at(-1)![0]!
    const prev = this.blocks.at(-1)?.hash ?? '0'.repeat(64)
    const height = this.blocks.length + 1
    const hash = hex(await sha256(`${height}|${prev}|${hex(txRoot)}|${hex(stateRoot)}`))
    const b: Block = {
      height,
      prev,
      txRoot,
      stateRoot,
      checkedRoot: null,
      hash,
      payments: batch,
      status: 'proposed',
      lie,
      sealedAt: performance.now(),
    }
    batch.forEach((p) => {
      p.status = 'sealed'
      p.block = height
    })
    this.blocks.push(b)
    this.stats.sealed += batch.length
    this.on.sealed?.(b)
    return b
  }

  /** The watcher re-executes the block from the honest state and compares roots. */
  async watch(b: Block) {
    const bal = this.accounts.map((a) => a.balance)
    const non = this.accounts.map((a) => a.nonce)
    b.checkedRoot = (await merkleLevels(await this.stateLeaves(bal, non))).at(-1)![0]!
    if (hex(b.checkedRoot) !== hex(b.stateRoot)) {
      b.status = 'reverted'
      this.stats.reverted++
      this.on.challenged?.(b)
      // the honest state stands; the payments inside were valid, so they go back in the queue
      for (const p of [...b.payments].reverse()) {
        this.accounts[p.from]!.balance += p.amount
        this.accounts[p.from]!.nonce--
        this.accounts[p.to]!.balance -= p.amount
        p.status = 'pending'
        p.block = undefined
        this.mempool.unshift(p)
      }
      this.stats.sealed -= b.payments.length
      b.payments = []
      return false
    }
    b.status = 'verified'
    return true
  }

  /** Verified blocks older than the challenge window become final. */
  finalise() {
    const top = this.blocks.length
    for (const b of this.blocks) {
      if (b.status === 'verified' && top - b.height >= this.window) {
        b.status = 'final'
        this.on.finalised?.(b)
      }
    }
  }

  async prove(b: Block, index: number) {
    const leaves = b.payments.map((p) => p.hash)
    const { steps, root } = await merkleProof(leaves, index)
    const res = await verifyProof(leaves[index]!, steps, b.txRoot)
    return { ...res, root: hex(root), leaf: hex(leaves[index]!), n: leaves.length }
  }

  get verifyRate() {
    return this.stats.verifies ? (1000 * this.stats.verifies) / this.stats.verifyMs : 0
  }
}

/* ── settlement economics (a model; every input is on screen) ──────────────── */

/** Gas to settle one stablecoin transfer directly on L1. */
export const GAS_DIRECT = 65_000
/** Gas to post one batch (root + header + verification), independent of its size. */
export const GAS_BATCH = 60_000
/** Gas per payment inside a batch (compressed call data). */
export const GAS_PER_TX = 260

export function settlement(batch: number, gwei: number, ethUsd: number) {
  const usd = (gas: number) => gas * gwei * 1e-9 * ethUsd
  const direct = usd(GAS_DIRECT)
  const batched = usd(GAS_BATCH / Math.max(1, batch) + GAS_PER_TX)
  return { direct, batched, ratio: direct / batched }
}
