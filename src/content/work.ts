/**
 * The work. Five systems, one per field a company runs on: money that settles
 * itself, a SaaS that bills itself, marketing that knows what works, a company
 * that knows its runway, and a database that cannot lie. Each one runs live on
 * this site, on the visitor's own machine. No client logos and no invented
 * results: every number below is produced by the engines in src/projects.
 */
import type { GraphId } from '@/twin/graphs'

export type ProjectId = 'ledger' | 'meter' | 'signal' | 'boardroom' | 'surge'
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
      'Smart contracts, audit-ready',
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
    id: 'surge',
    need: 'Fix what we have',
    graph: 'surge',
    n: '05',
    discipline: 'Engineering',
    name: 'Surge',
    sector: 'E-commerce · ticketing · media · fintech · anyone with a launch day',
    claim: 'Your biggest day, without the outage.',
    problem:
      'The campaign works and the site falls over. Autoscaling arrives minutes late, the database never scales at all, and every timeout is a customer who was holding a card.',
    see: 'An hour of launch-day traffic through web, API and database, queue by queue. Twelve times the usual crowd lands in two minutes. Watch what breaks first, what it costs, and what fixes it: cache, replicas, warming up before the doors open, losing a zone at the peak.',
    proof: [
      { k: 'Pages failed at 12× with a typical setup', v: '96%' },
      { k: 'With cache, replicas and a warm-up', v: '0%' },
      { k: 'Extra cost of the warm-up for the hour', v: '~$60' },
    ],
    why: 'A launch-day outage costs the revenue of the biggest hour of the year and the trust of everyone who came for it. Capacity planned from the numbers costs a fraction of one minute of that.',
    how: 'Each tier is an M/M/c queue: Erlang C below capacity, a backlog with a timeout above it. The autoscaler polls every 30 seconds and its instances arrive after a boot lag; the database does not scale. Three zones, N+1 headroom, load shedding to a lighter page.',
    stack: ['Capacity planning', 'Kubernetes / ECS autoscaling', 'Postgres replicas', 'Redis', 'Load testing (k6)', 'SLOs'],
    ships: [
      'A capacity plan for your next launch, tier by tier',
      'Load tests that reproduce the real crowd',
      'Pre-scaling tied to the marketing calendar',
      'Caching, replicas and graceful degradation',
      'SLOs, dashboards and on-call playbooks',
    ],
  },
]

export const work = (id: ProjectId) => WORK.find((w) => w.id === id)!
