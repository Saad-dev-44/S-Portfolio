/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  CONTENT — every word on the site lives in this file.
 *  Search for "EDIT ME" to find the values to confirm before deploying.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export const identity = {
  name: 'Saad Bhalil',
  first: 'Saad',
  last: 'Bhalil',
  monogram: 'SB',
  positioning: ['Full-Stack Systems Architect', 'AI & Web3 Strategist', 'Growth Operator'],
  location: 'Casablanca, Morocco',
  coordinates: '33.5731° N · 7.5898° W',
  timezone: 'Africa/Casablanca',
  /** EDIT ME — keep this line true. */
  availability: 'Selectively available · Q1 2027',
} as const

export const contact = {
  email: 'saadbhl.n1@gmail.com',
  phoneDisplay: '+212 712 355 597',
  phoneHref: 'tel:+212712355597',
  whatsappHref: 'https://wa.me/212712355597',
  /** EDIT ME — your Telegram handle, without the @. */
  telegramHandle: 'your_handle',
} as const

export const telegramHref = `https://t.me/${contact.telegramHandle}`

export const nav = [
  { label: 'Index', href: '#top', index: '00' },
  { label: 'Thesis', href: '#thesis', index: '01' },
  { label: 'Capabilities', href: '#capabilities', index: '02' },
  { label: 'Work', href: '#work', index: '03' },
  { label: 'Contact', href: '#contact', index: '04' },
] as const

export const hero = {
  eyebrow: 'Engineering · Intelligence · Distribution',
  lead: 'I build the system, stress-test the intelligence inside it, and engineer the demand that pays for it.',
  ctaPrimary: 'Selected work',
  ctaSecondary: 'Start a conversation',
} as const

export const thesis = {
  index: '01',
  label: 'Thesis',
  statement:
    'Most people operate in one silo. They build, or they sell. I bridge architecture, intelligence and distribution.',
  body: [
    'I engineer high-craft software systems, stress-test frontier AI, navigate high-conviction crypto markets, and build commercial pipelines that turn technical leverage into revenue.',
    'The work compounds because it is one practice, not four: the architecture is designed to be sold, the intelligence is tested before it is trusted, and the distribution is engineered like a system.',
  ],
  ledger: [
    { k: 'Disciplines', v: '04' },
    { k: 'Operator', v: '01' },
    { k: 'Handoffs', v: '00' },
  ],
} as const

export type Pillar = {
  id: string
  title: string
  short: string
  body: string
  competencies: string[]
  signal: string
  glyph: 'grid' | 'lattice' | 'chart' | 'vector'
}

export const capabilities: { index: string; label: string; title: string; intro: string; pillars: Pillar[] } = {
  index: '02',
  label: 'Capabilities',
  title: 'Four disciplines. One operator.',
  intro: 'Each pillar stands on its own. Together they remove the handoffs where most projects lose speed, signal and margin.',
  pillars: [
    {
      id: '01',
      title: 'Full-Stack Engineering & Systems Architecture',
      short: 'Engineering',
      body: 'Designing and shipping scalable web applications, decoupled backend architectures and precision-crafted interfaces — with obsessive attention to performance and design control.',
      competencies: ['TypeScript · React · Next.js', 'Node services & APIs', 'Event streams & data pipelines', 'WebGL & real-time graphics', 'Performance engineering'],
      signal: 'Systems that stay calm under load.',
      glyph: 'grid',
    },
    {
      id: '02',
      title: 'AI Engineering, Red Teaming & Evaluation',
      short: 'Intelligence',
      body: 'Adversarial prompt engineering, LLM vulnerability discovery, RLHF data evaluation, and integrating AI workflows into real-world production systems.',
      competencies: ['Adversarial prompting', 'Jailbreak & injection discovery', 'RLHF data evaluation', 'Eval harnesses & rubrics', 'LLM workflow integration'],
      signal: 'Intelligence, tested before it is trusted.',
      glyph: 'lattice',
    },
    {
      id: '03',
      title: 'Crypto, Web3 & High-Conviction Execution',
      short: 'Markets',
      body: 'Deep fluency in EVM ecosystems, market microstructure, high-leverage trading systems and risk-managed execution across digital asset markets.',
      competencies: ['EVM & smart-contract ecosystems', 'Market microstructure', 'Derivatives & leverage', 'Position sizing & risk', 'On-chain analysis'],
      signal: 'Conviction, sized by risk.',
      glyph: 'chart',
    },
    {
      id: '04',
      title: 'Marketing, Positioning & High-Ticket Sales',
      short: 'Distribution',
      body: 'Commercial strategy, partnership pitching, brand positioning and conversion-focused distribution — translating complex technical products into clear market demand.',
      competencies: ['Positioning & narrative', 'Offer & pricing design', 'Partnership pitching', 'Funnels & conversion', 'High-ticket closing'],
      signal: 'Technical leverage, converted into revenue.',
      glyph: 'vector',
    },
  ],
}

export type Project = {
  id: string
  title: string
  kicker: string
  year: string
  pillar: string
  role: string[]
  stack: string[]
  summary: string
  challenge: string
  approach: string
  metrics: { value: string; label: string }[]
  /** Visual key for the generated hover preview. */
  visual: 'stream' | 'eval' | 'orderbook' | 'funnel'
  /** EDIT ME — set false once you've replaced the placeholder details. */
  placeholder?: boolean
}

export const work: { index: string; label: string; title: string; intro: string; projects: Project[] } = {
  index: '03',
  label: 'Selected Work',
  title: 'Proof, not promises.',
  intro: 'A cross-section of systems built across the four pillars. Each one was engineered end to end — from architecture to the number it moves.',
  projects: [
    {
      id: '01',
      title: 'Data River',
      kicker: 'Streaming data platform, simulated live',
      year: '2026',
      pillar: 'Engineering',
      role: ['Architecture', 'Data engineering'],
      stack: ['TypeScript', 'Canvas', 'HyperLogLog', 'Count-Min'],
      summary: 'A partitioned event log feeding a consumer group, with offset commits, stop-the-world rebalances and exactly-once semantics you can break on purpose.',
      challenge: 'Make the trade-offs of stream processing — at-least-once replays, hot partitions, rebalance stalls — visible and measurable in a browser tab.',
      approach: 'A simulated cluster around real data structures: every generated event flows through a HyperLogLog and a Count-Min sketch, checked live against the exact answer.',
      metrics: [
        { value: '4 KB', label: 'HyperLogLog, p = 12' },
        { value: '~1.6%', label: 'Cardinality error' },
        { value: '~15%', label: 'Throughput cost of exactly-once' },
      ],
      visual: 'stream',
    },
    {
      id: '02',
      title: 'Adversarial Eval Harness',
      kicker: 'LLM red teaming & evaluation pipeline',
      year: '2026',
      pillar: 'Intelligence',
      role: ['Red teaming', 'Evaluation design'],
      stack: ['Python', 'TypeScript', 'LLM APIs', 'Rubric scoring'],
      summary: 'A structured pipeline for discovering, reproducing and scoring LLM failure modes — from prompt injection to policy evasion — with human-graded rubrics.',
      challenge: 'Turn ad-hoc jailbreak hunting into a repeatable, auditable process that model teams can act on.',
      approach: 'Attack taxonomy, seeded adversarial prompt sets, multi-turn probes and calibrated rubrics feeding a regression suite that runs on every model revision.',
      // EDIT ME — replace with your real figures.
      metrics: [
        { value: '6', label: 'Attack classes covered' },
        { value: 'Multi-turn', label: 'Probe depth' },
        { value: 'Per release', label: 'Regression cadence' },
      ],
      visual: 'eval',
      placeholder: true,
    },
    {
      id: '03',
      title: 'Execution Console',
      kicker: 'Risk-managed digital asset execution',
      year: '2025',
      pillar: 'Markets',
      role: ['Strategy', 'Risk systems'],
      stack: ['EVM', 'WebSockets', 'TypeScript', 'Order-book data'],
      summary: 'A personal execution and risk layer for leveraged digital-asset positions: sizing from invalidation, exposure caps and real-time order-book context.',
      challenge: 'Keep conviction and risk discipline in the same place when markets move faster than judgement.',
      approach: 'Position size derived from the invalidation level, hard exposure limits, and a live microstructure view of depth and liquidity before every entry.',
      // EDIT ME — replace with your real figures.
      metrics: [
        { value: 'Fixed-R', label: 'Risk per position' },
        { value: 'Real-time', label: 'Depth & funding feed' },
        { value: 'Hard caps', label: 'Exposure limits' },
      ],
      visual: 'orderbook',
      placeholder: true,
    },
    {
      id: '04',
      title: 'Funnel Engine & Lead Radar',
      kicker: 'Revenue modelling and live lead scoring',
      year: '2026',
      pillar: 'Distribution',
      role: ['Growth', 'Sales systems'],
      stack: ['React', 'TypeScript', 'Bayesian stats', 'Lead scoring'],
      summary: 'A revenue model you can pull levers on — spend, CPC, conversion, close rate, churn — paired with a scoring engine that grades a visitor from cold to sales-ready in real time.',
      challenge: 'Show founders, in their own numbers, where a funnel leaks and which lever is worth pulling first.',
      approach: 'Live unit economics (clients, revenue, LTV:CAC, 12-month profit) beside Bayesian A/B testing with a minimum-sample guard, so nobody ships a winner on noise.',
      metrics: [
        { value: '6', label: 'Revenue levers modelled' },
        { value: 'LTV:CAC', label: 'Computed live' },
        { value: '4-stage', label: 'Cold → sales-ready scoring' },
      ],
      visual: 'funnel',
    },
  ],
}

export const contactSection = {
  index: '04',
  label: 'Contact',
  title: 'Let’s build something that pays.',
  body: 'For engineering mandates, AI evaluation work, market strategy and commercial partnerships. Direct lines only — replies within one business day.',
} as const
