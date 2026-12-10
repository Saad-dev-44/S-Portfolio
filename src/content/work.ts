/**
 * The work. Five systems, one per field a company runs on: money that settles
 * itself, a SaaS that bills itself, marketing that knows what works, a company
 * that knows its runway, and a database that cannot lie. Each one runs live on
 * this site, on the visitor's own machine. No client logos and no invented
 * results: every number below is produced by the engines in src/projects.
 */
import type { GraphId } from '@/twin/graphs'

export type ProjectId = 'ledger' | 'meter' | 'signal' | 'boardroom' | 'simulacra'
export type Discipline = 'Blockchain' | 'SaaS' | 'Digital marketing' | 'Business systems' | 'Engineering'

export interface Work {
  id: ProjectId
  graph: GraphId
  n: string
  discipline: Discipline
  name: string
  /** Who buys this. */
  sector: string
  /** The answer it maps to in the application form. */
  need: string
  /** One sentence a buyer understands. */
  claim: string
  /** The problem it ends, in the buyer's words. */
  problem: string
  /** What you see when you open it. */
  see: string
  /** The proof, in numbers produced by the engine on this page. */
  proof: { k: string; v: string }[]
  /** Why a business pays for this. */
  why: string
  /** Under the hood, for the engineers. */
  how: string
  stack: string[]
  /** What a client walks away with. */
  ships: string[]
}

export const WORK: Work[] = [
  {
    id: 'ledger',
    need: 'Blockchain / payments',
    graph: 'ledger',
    n: '01',
    discipline: 'Blockchain',
    name: 'Ledgerline',
    sector: 'Fintechs · payment processors · exchanges · stablecoin issuers',
    claim: 'Money that settles itself, and proves it.',
    problem:
      'Card rails take days and a percentage. Crypto rails are instant but nobody trusts the operator. Finance wants both: speed, and proof.',
    see: 'Six merchant wallets with real keys made in your browser. Payments are signed, checked, batched into blocks and committed with Merkle roots. Forge one, replay one, make the sequencer lie: the system catches each, on screen.',
    proof: [
      { k: 'Keys and signatures, made in your browser', v: 'ECDSA P-256' },
      { k: 'Proof that 1 payment in 64 was settled', v: '6 hashes' },
      { k: 'Settlement cost per payment, 64 per block', v: '÷ 54' },
    ],
    why: 'Every payment business is a race between settlement cost and trust. A rollup-style rail settles thousands of payments for the price of one, and every user can verify their own.',
    how: 'WebCrypto ECDSA P-256 signatures, nonce and balance gating, SHA-256 Merkle trees over payments and state, a watcher that re-executes every block and reverts any state it cannot reproduce, finality after a challenge window, and a gas model for batch economics.',
    stack: ['Solidity', 'EVM / L2 rollups', 'TypeScript', 'Merkle proofs', 'Go', 'Postgres'],
    ships: [
      'Settlement architecture and threat model',
      'Smart contracts, audited-ready',
      'Sequencer, watcher and proof service',
      'Merchant SDK and reconciliation',
    ],
  },
  {
    id: 'meter',
    need: 'A SaaS platform',
    graph: 'meter',
    n: '02',
    discipline: 'SaaS',
    name: 'Meterline',
    sector: 'B2B SaaS · API companies · AI products priced by usage',
    claim: 'A SaaS that bills every unit once, and only once.',
    problem:
      'Usage pricing is where SaaS revenue leaks: retries billed twice, overages never billed, one big customer slowing everyone else down.',
    see: 'A month of a multi-tenant platform in sixty seconds. Twelve companies on three plans send usage; the network retries; one tenant goes rogue. Switch the guards off and watch the invoices go wrong.',
    proof: [
      { k: 'Overbilled in one month without idempotency', v: '$3,278' },
      { k: 'Customers hurt by one rogue tenant, no limits', v: '11 of 11' },
      { k: 'With per-tenant limits', v: '0 of 11' },
    ],
    why: 'Billing errors are refunds, disputes and churn. Rate limits are the difference between one angry customer and all of them. Both are cheap to build right the first time.',
    how: 'Tenants on tiered plans with included units and overage bands, Poisson usage with a daily curve, at-least-once delivery with configurable retries, an idempotency store keyed per event, token-bucket rate limiting per tenant, a shared queue whose latency follows load, and proration on upgrade.',
    stack: ['Next.js', 'Node / Go', 'Postgres', 'Kafka', 'Stripe Billing', 'SSO / SCIM'],
    ships: [
      'Multi-tenant architecture, RBAC and SSO',
      'Metering, rating and invoicing pipeline',
      'Per-tenant limits and isolation',
      'Revenue dashboards: MRR, NRR, cohorts',
    ],
  },
  {
    id: 'signal',
    need: 'Growth & marketing',
    graph: 'signal',
    n: '03',
    discipline: 'Digital marketing',
    name: 'Signal',
    sector: 'E-commerce · DTC brands · agencies · growth teams',
    claim: 'Know which ads make money. Then move the budget there.',
    problem:
      'Every platform claims the sale. Last-click reports credit the channel that showed up at the end, so budget flows to whoever is best at taking credit.',
    see: 'Forty thousand simulated customer journeys across five channels, with the true effect of each channel known. Compare what last-click says with what actually happened, then let the optimiser move the budget.',
    proof: [
      { k: 'Credit last click gives Search, vs its real effect', v: '+143%' },
      { k: 'Holdout-test error on the same channel', v: '−4%' },
      { k: 'Same budget, reallocated', v: '+29% sales' },
    ],
    why: 'Most marketing budgets are allocated by the attribution model with the biggest blind spot. Fixing the measurement is the cheapest growth a company will ever buy.',
    how: 'A journey simulator with known causal effects, first, last, linear and Markov-chain removal-effect attribution computed from the paths, ground truth by counterfactual re-simulation, saturating response curves per channel and marginal-return budget allocation.',
    stack: ['Server-side tagging', 'Conversions APIs', 'BigQuery', 'dbt', 'Python', 'Ads platform APIs'],
    ships: [
      'Tracking that survives ad blockers and iOS',
      'Attribution you can defend to a CFO',
      'Budget allocation, weekly, by marginal return',
      'Landing pages and funnels that convert',
    ],
  },
  {
    id: 'boardroom',
    need: 'Business systems',
    graph: 'boardroom',
    n: '04',
    discipline: 'Business systems',
    name: 'Boardroom',
    sector: 'Founders · CFOs · investors · operating partners',
    claim: 'See the month your company runs out of cash, before it does.',
    problem:
      'Spreadsheet plans have one future in them. Real companies have thousands, and the board needs to know how many of them end badly.',
    see: 'A company as a machine: marketing, pipeline, reps who take months to ramp, churn, payroll and cash. Pull a lever and a thousand futures re-run: hire, raise prices, cut spend, fix churn. Read the odds.',
    proof: [
      { k: 'Futures that run out of cash, as the company is', v: '43%' },
      { k: 'After halving marketing to “save cash”', v: '86%' },
      { k: 'After the plan', v: '8%' },
    ],
    why: 'The expensive decisions — hiring, pricing, raising — are made on a single forecast that is always wrong. A distribution is honest, and it changes the decision.',
    how: 'A monthly driver model (leads, qualification, ramped sales capacity, win rate with price elasticity, churn, expansion, gross margin, payroll), Monte Carlo over the uncertain drivers, P10/P50/P90 bands, probability of running out of cash, burn multiple and payback.',
    stack: ['Driver-based modelling', 'Monte Carlo', 'TypeScript', 'Warehouse feeds', 'Board reporting'],
    ships: [
      'Operating model wired to live data',
      'Hiring and pricing scenarios with odds',
      'Board pack generated, not assembled',
      'Sales process and pipeline design',
    ],
  },
  {
    id: 'simulacra',
    need: 'Fix what we have',
    graph: 'simulacra',
    n: '05',
    discipline: 'Engineering',
    name: 'Simulacra',
    sector: 'Infrastructure teams · databases · anyone whose outage costs money',
    claim: 'I find the outage before your users do.',
    problem:
      'Distributed systems fail in orders of events nobody thought to test. The bug shows up once a month in production and never on a laptop.',
    see: 'A five-node replicated database is tested in thousands of simulated universes until one breaks. The failure is shrunk to a few hundred events, replayed millisecond by millisecond, then fixed and re-proven.',
    proof: [
      { k: 'Universes per second', v: '~2,500' },
      { k: 'Failure rate before the fix', v: '1 in 130' },
      { k: 'After the fix', v: '0 in 20,000' },
    ],
    why: 'A stale read is a double-spend, a lost order, a ticket nobody can reproduce. Finding it on a laptop costs minutes; finding it in production costs customers.',
    how: 'Raft (elections, log replication, check-quorum) over a seeded network that delays, reorders, drops and partitions; a linearizability check on every read; delta-debugging to shrink; ReadIndex as the fix.',
    stack: ['Deterministic simulation', 'Raft', 'Go / Rust', 'Property testing', 'Chaos engineering'],
    ships: [
      'Simulation test harness for your system',
      'Failure reports with exact replays',
      'Fixes, re-proven across thousands of runs',
      'SLOs, on-call and incident playbooks',
    ],
  },
]

export const work = (id: ProjectId) => WORK.find((w) => w.id === id)!
