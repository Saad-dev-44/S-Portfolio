/**
 * ORACLE: retrieval that answers, and shows its working.
 * Corpus → tokens → BM25 index → ranked passages → the best sentence, cited.
 */
import { contact, contactInfo, offers, offersNote, profile } from '@/content/profile'
import { chain, disciplines, method } from '@/content/site'
import { META, TOOL_IDS } from '@/tools/meta'
import { BUILDS, BUILD_IDS } from '../meta'

export interface Doc {
  id: string
  title: string
  section: string
  text: string
}

/** Every fact on the site, chunked by meaning. */
export function corpus(): Doc[] {
  const d: Doc[] = [
    {
      id: 'who',
      title: profile.name,
      section: 'Profile',
      text: `${profile.name} is a ${profile.role}. ${profile.summary} Based in ${profile.location}, working with clients remotely. Availability: ${profile.availability}.`,
    },
    {
      id: 'contact',
      title: 'Contact',
      section: 'Contact',
      text: `Email ${contactInfo.email}. Phone and WhatsApp ${contactInfo.phoneDisplay}. Telegram @${contactInfo.telegram}. A brief can be sent by email, WhatsApp or Telegram. Typical needs: ${contact.needs.join(', ')}. Budgets: ${contact.budgets.join(', ')}.`,
    },
    {
      id: 'chain',
      title: 'Diagnose to scale, one person',
      section: 'Range',
      text: `The full chain: ${chain.steps.map((s) => `${s.k} (${s.note})`).join(', ')}. ${chain.stops.map((s) => `${s.who} stops at ${chain.steps[s.to].k}`).join('. ')}. One accountable person carries the work from diagnosis to sale with no handoffs.`,
    },
    {
      id: 'guarantee',
      title: 'Guarantee',
      section: 'Engagements',
      text: `${offersNote.guarantee} ${offersNote.fine}`,
    },
  ]
  for (const x of disciplines)
    d.push({
      id: `disc-${x.id}`,
      title: x.name,
      section: 'Disciplines',
      text: `${x.name}, at ${x.level} level. ${x.promise} ${x.owns.join('. ')}. What you get: ${x.deliver}`,
    })
  for (const m of method)
    d.push({
      id: `method-${m.n}`,
      title: `${m.n} ${m.title}`,
      section: 'Method',
      text: `${m.title}, ${m.time}. ${m.body}`,
    })
  for (const o of offers)
    d.push({
      id: `offer-${o.id}`,
      title: o.name,
      section: 'Engagements',
      text: `${o.name} costs ${o.cadence.startsWith('from') ? 'from ' + o.price + ' per project' : o.price + ' ' + o.cadence}. ${o.pitch} Includes: ${o.items.join('; ')}.`,
    })
  for (const t of TOOL_IDS)
    d.push({
      id: `tool-${t}`,
      title: META[t].name,
      section: `Instruments · ${META[t].pillar}`,
      text: `${META[t].name}. ${META[t].ask} ${META[t].line}`,
    })
  for (const b of BUILD_IDS) {
    const r = BUILDS[b]
    d.push({
      id: `build-${b}`,
      title: r.name,
      section: `Builds · ${r.pillar}`,
      text: `${r.name}: ${r.what} ${r.problem} ${r.architecture.join('. ')}. ${r.decisions.map((x) => `${x.d}: ${x.why}`).join(' ')}`,
    })
  }
  return d
}

/* ── text ──────────────────────────────────────────────────────────────── */

const STOP = new Set(
  'a an and are as at be been but by can could did do does doing for from had has have how i if in into is it its me my of on or our so than that the their them then there these they this to was we were what when where which who why will with would you your yours us also any just about'.split(
    ' ',
  ),
)

/** A light suffix stemmer: enough that price, prices, priced and pricing meet. */
export function stem(w: string) {
  if (w.length <= 3) return w
  if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y'
  if (w.endsWith('sses')) return w.slice(0, -2)
  if (w.endsWith('ing') && w.length > 5) w = w.slice(0, -3)
  else if (w.endsWith('ed') && w.length > 4) w = w.slice(0, -2)
  else if (w.endsWith('ly') && w.length > 4) w = w.slice(0, -2)
  else if (w.endsWith('es') && w.length > 4 && /(ch|sh|x|z)es$/.test(w)) w = w.slice(0, -2)
  else if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) w = w.slice(0, -1)
  if (w.endsWith('e') && w.length > 4) w = w.slice(0, -1)
  return w
}

export function tokens(s: string) {
  return (
    s
      .toLowerCase()
      .replace(/[’']/g, '')
      .match(/[a-z0-9$€]+/g)
      ?.filter((w) => !STOP.has(w))
      .map(stem) ?? []
  )
}

/** How buyers ask, mapped to how the site says it. Expansions count at half weight. */
const SYN: Record<string, string[]> = {
  cost: ['price', 'budget', 'fee'],
  price: ['cost', 'fee'],
  expensive: ['price', 'cost'],
  charge: ['price', 'cost'],
  hire: ['retainer', 'engagement', 'fractional'],
  monthly: ['month', 'retainer'],
  audit: ['teardown', 'diagnose'],
  review: ['teardown', 'audit'],
  contact: ['email', 'phone', 'whatsapp', 'telegram'],
  reach: ['email', 'phone', 'contact'],
  call: ['phone', 'whatsapp'],
  based: ['location', 'casablanca', 'morocco'],
  where: ['location'],
  security: ['adversarial', 'injection', 'jailbreak', 'leak'],
  hack: ['adversarial', 'injection', 'jailbreak'],
  crypto: ['web3', 'defi', 'evm', 'liquidity', 'market'],
  defi: ['liquidity', 'amm', 'web3'],
  trading: ['position', 'leverage', 'market', 'order'],
  sale: ['revenue', 'pipeline', 'close', 'closer'],
  target: ['quota', 'number', 'forecast'],
  quarter: ['forecast', 'pipeline'],
  test: ['experiment', 'significance'],
  significant: ['experiment', 'test'],
  satisfied: ['guarantee', 'pay'],
  refund: ['guarantee', 'pay'],
  first: ['diagnose', 'day'],
  start: ['diagnose', 'teardown'],
  copy: ['headline', 'offer', 'copy'],
  available: ['availability', 'taking'],
  llm: ['ai', 'model', 'assistant'],
  chatbot: ['assistant', 'ai', 'model'],
  long: ['time', 'day', 'week'],
  timeline: ['day', 'week', 'time'],
  server: ['capacity', 'instance', 'latency'],
  scale: ['capacity', 'scale'],
  cut: ['cost', 'saving', 'router'],
  reduce: ['cut', 'cost'],
  proposal: ['closer', 'option', 'price'],
  kafka: ['event', 'partition', 'log', 'relay'],
  queue: ['event', 'pipeline', 'stream'],
  exchange: ['order', 'matching', 'book', 'helm'],
  search: ['retrieval', 'oracle'],
}
const SYN_STEMMED = new Map<string, string[]>()
for (const [k, v] of Object.entries(SYN)) SYN_STEMMED.set(stem(k), v.map(stem))

/* ── index ─────────────────────────────────────────────────────────────── */

export interface Hit {
  doc: Doc
  score: number
  terms: { t: string; w: number }[]
}

export class Index {
  docs: Doc[]
  tf: Map<string, number>[]
  len: number[]
  df = new Map<string, number>()
  avg = 0
  k1 = 1.2
  b = 0.75
  buildMs = 0

  constructor(docs: Doc[]) {
    const t0 = performance.now()
    this.docs = docs
    this.tf = []
    this.len = []
    for (const d of docs) {
      // the title counts three times: a passage named for the question usually is the answer
      const toks = [...tokens(d.title), ...tokens(d.title), ...tokens(d.title), ...tokens(d.text)]
      const m = new Map<string, number>()
      for (const t of toks) m.set(t, (m.get(t) ?? 0) + 1)
      for (const t of m.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1)
      this.tf.push(m)
      this.len.push(toks.length)
    }
    this.avg = this.len.reduce((s, l) => s + l, 0) / Math.max(1, docs.length)
    this.buildMs = performance.now() - t0
  }

  idf(t: string) {
    const n = this.df.get(t) ?? 0
    return Math.log(1 + (this.docs.length - n + 0.5) / (n + 0.5))
  }

  /** query terms with weights: asked terms 1, expansions 0.5 */
  expand(q: string) {
    const w = new Map<string, number>()
    for (const t of tokens(q)) {
      w.set(t, Math.max(w.get(t) ?? 0, 1))
      for (const s of SYN_STEMMED.get(t) ?? []) if (!w.has(s)) w.set(s, 0.5)
    }
    return w
  }

  search(q: string, k = 3): Hit[] {
    const qw = this.expand(q)
    const hits: Hit[] = []
    this.docs.forEach((doc, i) => {
      let score = 0
      const terms: Hit['terms'] = []
      for (const [t, wq] of qw) {
        const f = this.tf[i].get(t)
        if (!f) continue
        const s =
          wq * this.idf(t) * ((f * (this.k1 + 1)) / (f + this.k1 * (1 - this.b + (this.b * this.len[i]) / this.avg)))
        score += s
        terms.push({ t, w: s })
      }
      if (score > 0) hits.push({ doc, score, terms: terms.sort((a, c) => c.w - a.w) })
    })
    return hits.sort((a, c) => c.score - a.score).slice(0, k)
  }

  /** The best sentence from the best passage, and the words in it that matched. */
  answer(q: string) {
    const t0 = performance.now()
    const hits = this.search(q, 4)
    const top = hits[0]
    let sentence = ''
    if (top) {
      const qw = this.expand(q)
      const sents = top.doc.text.split(/(?<=[.!?])\s+(?=[A-Z0-9$])/)
      let best = -1
      for (const s of sents) {
        let v = 0
        for (const t of new Set(tokens(s))) if (qw.has(t)) v += qw.get(t)! * this.idf(t)
        if (v > best) {
          best = v
          sentence = s
        }
      }
    }
    return { hits, sentence, ms: performance.now() - t0, matched: this.expand(q) }
  }
}

/* ── evaluation ────────────────────────────────────────────────────────── */

/** Questions a buyer actually asks, and the passages that answer them. */
export const EVAL: { q: string; gold: string[] }[] = [
  { q: 'How much does a project cost?', gold: ['offer-build'] },
  { q: 'What is the price of an audit?', gold: ['offer-teardown'] },
  { q: 'Can I hire you monthly?', gold: ['offer-fractional'] },
  { q: 'How do I contact you?', gold: ['contact'] },
  { q: 'Where are you based?', gold: ['who'] },
  { q: 'Do you do AI security testing?', gold: ['tool-evals', 'disc-ai'] },
  { q: 'Can you model our server capacity?', gold: ['tool-capacity'] },
  { q: 'What if we are not satisfied?', gold: ['guarantee'] },
  { q: 'How long does a build take?', gold: ['method-03', 'offer-build'] },
  { q: 'Do you work with crypto and DeFi?', gold: ['disc-markets', 'tool-amm'] },
  { q: 'Will we hit our sales target this quarter?', gold: ['tool-pipeline'] },
  { q: 'Is our A/B test significant?', gold: ['tool-experiment'] },
  { q: 'What is the first step?', gold: ['method-01'] },
  { q: 'Can you reduce our LLM costs?', gold: ['tool-router'] },
  { q: 'Are you available right now?', gold: ['who'] },
  { q: 'Have you built a trading engine?', gold: ['build-helm', 'disc-markets'] },
  { q: 'How do you price a proposal?', gold: ['build-closer'] },
  { q: 'Can you handle event streaming like Kafka?', gold: ['build-relay', 'tool-stream'] },
  { q: 'Who stops before the sale?', gold: ['chain'] },
  { q: 'Does every new customer make us money?', gold: ['tool-unit'] },
]

export function evaluate(ix: Index) {
  let r1 = 0
  let r3 = 0
  let mrr = 0
  const t0 = performance.now()
  const rows = EVAL.map((e) => {
    const hits = ix.search(e.q, 10)
    const rank = hits.findIndex((h) => e.gold.includes(h.doc.id)) + 1
    if (rank === 1) r1++
    if (rank >= 1 && rank <= 3) r3++
    if (rank) mrr += 1 / rank
    return { q: e.q, gold: e.gold[0], got: hits[0]?.doc.title ?? '—', rank }
  })
  const n = EVAL.length
  return { r1: r1 / n, r3: r3 / n, mrr: mrr / n, rows, ms: (performance.now() - t0) / n }
}
