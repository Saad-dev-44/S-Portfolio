/**
 * The record. Three sites tell it three ways; none of them changes a fact.
 * Facts about the person (name, contact, prices) live in profile.ts.
 */
import type { ToolId } from '@/tools/meta'

export type DisciplineId = 'arch' | 'ai' | 'markets' | 'growth'

/** The four things I am hired for. Business and sales sit level with the engineering, on purpose. */
export const disciplines: {
  id: DisciplineId
  n: string
  name: string
  level: string
  promise: string
  owns: string[]
  deliver: string
  tools: ToolId[]
}[] = [
  {
    id: 'arch',
    n: '01',
    name: 'Systems architecture',
    level: 'Principal',
    promise: 'Software that holds on its worst day and stays cheap on its best.',
    owns: [
      'Domain models, service boundaries and the boring decisions that keep a system cheap',
      'Capacity, failure and cost models written before the first line of code',
      'Event-driven pipelines, multi-tenant SaaS, auth, billing',
      'Next.js, React, Node and TypeScript end to end; Python for data',
    ],
    deliver: 'A system diagram, a decision log and a cost model before you sign the build.',
    tools: ['capacity', 'stream'],
  },
  {
    id: 'ai',
    n: '02',
    name: 'Applied AI',
    level: 'Staff',
    promise: 'Models in production that are safe to put in front of customers, and priced to scale.',
    owns: [
      'Adversarial testing: injection, jailbreaks, data leakage, with measured breach rates',
      'Evaluation harnesses and rubrics, RLHF data review',
      'Model routing and cost control for agents and assistants',
      'Retrieval, guardrails and the monitoring that catches drift',
    ],
    deliver: 'An eval report with confidence intervals and a routing plan with a monthly bill on it.',
    tools: ['evals', 'router'],
  },
  {
    id: 'markets',
    n: '03',
    name: 'Markets & Web3',
    level: 'Operator',
    promise: 'Capital decisions sized from the downside, with the emotion removed.',
    owns: [
      'Position sizing, leverage, liquidation and drawdown maths',
      'AMM and liquidity economics: slippage, impermanent loss, fee yield',
      'EVM ecosystems and smart-contract product design',
      'Microstructure, derivatives and hard risk caps',
    ],
    deliver: 'A written risk policy with the numbers that justify every cap.',
    tools: ['risk', 'amm'],
  },
  {
    id: 'growth',
    n: '04',
    name: 'Business & sales',
    level: 'Closer',
    promise: 'Demand that signs: the offer, the price, the pipeline and the close.',
    owns: [
      'Unit economics, pricing and the margin each feature has to earn',
      'Positioning, offers and proposals that close, scoped and de-risked',
      'Experiment design that reaches a decision instead of a debate',
      'Pipelines and forecasts that report to the cent; discovery, negotiation, closing',
    ],
    deliver: 'A pricing model, a forecast and a working pipeline: live, not on slides.',
    tools: ['unit', 'experiment', 'pipeline', 'offer'],
  },
]

/** Where most people hand off, and where I keep going. */
export const chain = {
  steps: [
    { k: 'Diagnose', note: 'find the real constraint' },
    { k: 'Architect', note: 'design what survives growth' },
    { k: 'Build', note: 'ship it, measured' },
    { k: 'Price', note: 'make the economics work' },
    { k: 'Sell', note: 'put it in front of buyers' },
    { k: 'Scale', note: 'compound what works' },
  ],
  stops: [
    { who: 'A consultant', from: 0, to: 1 },
    { who: 'An agency', from: 1, to: 2 },
    { who: 'A sales hire', from: 4, to: 4 },
  ],
}

export const method = [
  {
    n: '01',
    title: 'Diagnose',
    time: 'Days 1–3',
    body: 'Funnel and stack taken apart together: where the money leaks, where the system will crack. A ranked list of findings, each with a number on it.',
  },
  {
    n: '02',
    title: 'Blueprint',
    time: 'Days 3–7',
    body: 'Data model, components, integrations, tracking, the offer and the price. Every decision written down with its trade-off, so nothing depends on my memory.',
  },
  {
    n: '03',
    title: 'Build',
    time: 'Weeks 2–5',
    body: 'Weekly demos of deployed software. Typed, tested, measured, with analytics wired in from the first commit.',
  },
  {
    n: '04',
    title: 'Sell',
    time: 'Ongoing',
    body: 'Launch, read the numbers, tune the funnel and the system. The engagement ends when the metric moves, not when the code ships.',
  },
]

export const proof = [
  { v: '10', l: 'working instruments on this page' },
  { v: '4', l: 'disciplines, one accountable person' },
  { v: '0', l: 'handoffs between design, build and sale' },
  { v: '3', l: 'interfaces, one record' },
]

/** Per-identity first screens. */
export const voice = {
  human: {
    kicker: 'Saad Bhalil · The Expert',
    title: ['Systems that scale.', 'Revenue that compounds.'],
    sub: 'I architect software, AI and market systems for companies that cannot afford to get them wrong, then build the go-to-market that pays for them. One accountable expert, from the first diagram to the signed contract.',
  },
  psycho: {
    kicker: 'Case file 0001 · Subject: Saad Bhalil',
    title: ['I take systems apart.', 'Then they sell.'],
    sub: 'Everything here is evidence. The board is mine. The pins are yours: I have been taking notes since you arrived.',
  },
  alien: {
    kicker: 'Signal · origin unverified',
    title: ['Signal acquired.', 'Origin: not standard.'],
    sub: 'One intelligence running four disciplines in parallel: architecture, applied AI, markets and revenue. No handoffs. No latency.',
  },
} as const
