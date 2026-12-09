/**
 * The flagship builds: four working products that live inside this repository.
 * They are the proof. Nothing on these records is a client claim: every number
 * a visitor sees is measured by the product itself, in their browser.
 */
import type { ToolMeta } from '@/tools/kit/Ui'

export type BuildId = 'helm' | 'oracle' | 'relay' | 'closer'

export interface BuildRecord extends ToolMeta {
  id: BuildId
  /** the one-line product */
  what: string
  problem: string
  /** how it is built, in the order a reviewer would read the code */
  architecture: string[]
  /** decisions with the trade-off each one bought */
  decisions: { d: string; why: string }[]
  /** what the product measures about itself, live */
  measures: string[]
  stack: string[]
  /** where the source lives in this repository */
  source: string
}

export const BUILDS = {
  helm: {
    id: 'helm',
    code: 'B-01',
    name: 'Helm',
    pillar: 'Markets',
    ask: 'Can you build the engine, not just the screen on top of it?',
    line: 'A limit order book and matching engine with a live simulated market and a pre-trade risk gate.',
    what: 'An exchange matching engine: price-time priority, partial fills, cancels, self-trade prevention and hard risk limits, trading against a simulated market in real time.',
    problem:
      'Trading products fail in the engine, not the UI: a wrong fill, a race on cancel, a limit that is checked after the order already went through. Helm is the core, built so it cannot do those things.',
    architecture: [
      'Integer tick prices end to end: no floating-point fills, ever',
      'Each side of the book is a best-first array of price levels found by binary search; each level is a FIFO queue with lazy deletion',
      'Matching walks the opposite side level by level, filling oldest first, and settles cash and position on every fill',
      'A pre-trade gate sits in front of the book: per-order cap, position cap, price band and a kill switch that also pulls your resting orders',
      'Market makers, takers and a momentum agent trade around a hidden fair value that follows a random walk',
    ],
    decisions: [
      {
        d: 'Lazy deletion on cancel',
        why: 'A cancel is O(1); dead orders are skipped when the matcher reaches them. Cancels outnumber fills in real markets, so that is the path worth making cheap.',
      },
      {
        d: 'Self-trade prevention cancels the resting order',
        why: 'A desk can never trade with itself, which is both a regulatory requirement and the cheapest way to stop wash volume.',
      },
      {
        d: 'Risk is checked before the book is touched',
        why: 'A limit checked after matching is a report, not a limit.',
      },
    ],
    measures: [
      'orders matched per second on this device',
      'per-order latency, p50 and p99',
      'fills, rejects, position and P&L',
    ],
    stack: ['TypeScript', 'React', 'a deterministic RNG for replayable markets'],
    source: 'src/builds/helm',
  },
  oracle: {
    id: 'oracle',
    code: 'B-02',
    name: 'Oracle',
    pillar: 'AI',
    ask: 'Can it answer questions about us, and show where the answer came from?',
    line: 'A retrieval engine over this site: ask anything, get the passage that answers it, its source, and why it ranked first.',
    what: 'Search that answers. A BM25 index with stemming, synonyms and field boosts over every fact on this site, extractive answers with citations, and an evaluation harness that scores it live.',
    problem:
      'Most "AI search" is a model guessing. Before any model generates a word, retrieval has to find the right passage, and nobody can see whether it did. Oracle is that layer, built to be inspected.',
    architecture: [
      'A corpus built from the site record: disciplines, prices, method, instruments and these builds, chunked by meaning',
      'Tokeniser with stop words and a light suffix stemmer, so "pricing", "priced" and "price" meet',
      'BM25 ranking (k1 1.2, b 0.75) with title boost and a synonym layer for how buyers actually ask',
      'Extractive answers: the best sentence from the best passage, matched terms highlighted, sources cited',
      'An evaluation set of real buyer questions with the passage each should return, scored as recall@1, recall@3 and MRR',
    ],
    decisions: [
      {
        d: 'Extractive, not generative',
        why: 'An answer quoted from the source cannot invent a price. For anything a buyer will hold you to, that matters more than fluency.',
      },
      {
        d: 'Every score is explained',
        why: 'The ranking shows which words carried it. Retrieval you can inspect is retrieval you can fix.',
      },
      {
        d: 'The evaluation runs in front of you',
        why: 'A search system without a measured hit rate is an opinion.',
      },
    ],
    measures: ['recall@1, recall@3 and MRR on the evaluation set', 'query latency on this device', 'index size'],
    stack: ['TypeScript', 'BM25', 'no external model or API'],
    source: 'src/builds/oracle',
  },
  relay: {
    id: 'relay',
    code: 'B-03',
    name: 'Relay',
    pillar: 'Architecture',
    ask: 'What happens to the events when a consumer dies at peak?',
    line: 'An event log engine running in a Web Worker: partitions, consumer groups, rebalancing and backpressure, under faults you inject.',
    what: 'A partitioned event log, the core idea behind Kafka, running off the main thread. Produce, consume, kill consumers, skew the keys, and watch lag, rebalances and backpressure in real time.',
    problem:
      'Event pipelines are sold as diagrams. What matters is what they do when a consumer dies during a burst and one customer sends half the traffic. Relay lets you break it and watch.',
    architecture: [
      'Runs in a dedicated Web Worker; the page only renders snapshots, so the UI stays at 60 fps however hard the engine works',
      'Topics split into partitions, each a bounded ring buffer with a head offset and a committed offset per consumer group',
      'Keys hashed (FNV-1a) to partitions, so order is kept per key; a skew control sends a hot key',
      'Range assignment of partitions to consumers, with a rebalance pause whenever a consumer joins or dies',
      'Three backpressure policies when a partition is full: block the producer, drop the oldest, or reject the write',
    ],
    decisions: [
      {
        d: 'Bounded buffers',
        why: 'Unbounded queues do not fail, they eat memory until the process dies. A bound turns an outage into a policy you chose.',
      },
      {
        d: 'Order per key, not global',
        why: 'Global order caps throughput at one consumer. Per-key order is what the business actually needs.',
      },
      {
        d: 'The engine never touches the DOM',
        why: 'Snapshots ten times a second are enough for a human; the worker keeps the rest of its time for events.',
      },
    ],
    measures: [
      'events appended and read per second on this device',
      'lag per partition',
      'rebalances, blocked writes and dropped events',
    ],
    stack: ['TypeScript', 'Web Workers', 'typed arrays'],
    source: 'src/builds/relay',
  },
  closer: {
    id: 'closer',
    code: 'B-04',
    name: 'Closer',
    pillar: 'Sales',
    ask: 'What would this cost us, and what is it worth?',
    line: 'A proposal engine: answer five discovery questions and get three priced options, the ROI of each, a timeline and terms. Printable.',
    what: 'The sales process, productised. Discovery in, a scoped, value-priced proposal out, with the reasoning behind every number and a document you can print or send.',
    problem:
      'Proposals take days, price by the hour and leave the buyer to work out the value. Closer prices from the value to the buyer, shows the maths, and does it in seconds.',
    architecture: [
      'Discovery model: business type, stage, revenue, conversion, traffic and the objective',
      'Scope library: every workstream with an effort range and the skills it needs',
      'Value model: the revenue a credible improvement is worth over twelve months',
      'Pricing: the higher of a cost floor and a share of the value, anchored by three options',
      'Output: a proposal document with scope, timeline, terms, ROI and payback, printable to PDF',
    ],
    decisions: [
      {
        d: 'Three options, always',
        why: 'One price invites a yes-or-no. Three invites a which. The middle option is the one built to be chosen.',
      },
      {
        d: 'Value-based with a cost floor',
        why: 'Price is set by what the work is worth to the buyer, but never below what it costs to do well.',
      },
      {
        d: 'The maths is shown',
        why: 'A buyer who can see why a number is what it is negotiates scope, not discounts.',
      },
    ],
    measures: [
      'value at stake for your numbers',
      'price, ROI multiple and payback per option',
      'timeline from the critical path',
    ],
    stack: ['TypeScript', 'React', 'print stylesheet'],
    source: 'src/builds/closer',
  },
} satisfies Record<BuildId, BuildRecord>

export const BUILD_IDS = Object.keys(BUILDS) as BuildId[]
