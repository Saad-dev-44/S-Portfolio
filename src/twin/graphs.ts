/**
 * The architecture of each system, as data. The twin draws whichever graph is
 * active: layers stacked top to bottom (who calls whom), modules on each layer,
 * and the flows between them. The labs drive the flows from their engines, so
 * what moves in 3D is what the system is doing right now.
 */
export type NodeKind = 'client' | 'edge' | 'service' | 'data' | 'chain' | 'money' | 'external'

export interface TNode {
  id: string
  label: string
  /** Layer index, 0 = top. */
  layer: number
  /** Position on the layer plate. */
  x: number
  z: number
  kind: NodeKind
  /** What it does, in one line a buyer understands. */
  role: string
  /** What it is built with. */
  tech: string
}

export interface TEdge {
  a: string
  b: string
}

export interface Graph {
  id: GraphId
  title: string
  layers: string[]
  nodes: TNode[]
  edges: TEdge[]
}

export type GraphId = 'company' | 'ledger' | 'meter' | 'signal' | 'boardroom' | 'surge'

export const edgeKey = (a: string, b: string) => `${a}>${b}`

const n = (
  id: string,
  label: string,
  layer: number,
  x: number,
  z: number,
  kind: NodeKind,
  role: string,
  tech: string,
): TNode => ({ id, label, layer, x, z, kind, role, tech })

const e = (...pairs: string[]): TEdge[] =>
  pairs.map((p) => {
    const [a, b] = p.split('>')
    return { a: a!, b: b! }
  })

export const GRAPHS: Record<GraphId, Graph> = {
  company: {
    id: 'company',
    title: 'One company, one system',
    layers: ['Market', 'Product', 'Data', 'Ledger', 'Board'],
    nodes: [
      n('ads', 'Paid media', 0, -2.2, 0.1, 'external', 'Buys attention and reports what it bought', 'Google · Meta · TikTok APIs'),
      n('seo', 'Search & content', 0, 0, -0.35, 'external', 'Earns attention that compounds', 'Programmatic SEO · CMS'),
      n('crm', 'CRM & lifecycle', 0, 2.2, 0.1, 'service', 'Turns sign-ups into revenue, on schedule', 'HubSpot · Customer.io'),
      n('web', 'Web app', 1, -2.1, 0, 'client', 'The product people pay for', 'Next.js · edge rendering'),
      n('api', 'API gateway', 1, 0, 0.25, 'edge', 'Every request authenticated, metered, rate-limited', 'Node · Go · OpenAPI'),
      n('billing', 'Billing', 1, 2.1, -0.15, 'money', 'Usage in, invoices out, no leakage', 'Stripe · metering engine'),
      n('db', 'Postgres', 2, -2, 0.2, 'data', 'The source of truth', 'Postgres · read replicas · PITR'),
      n('log', 'Event log', 2, 0, -0.2, 'data', 'Every fact, in order, replayable', 'Kafka / Redpanda'),
      n('wh', 'Warehouse', 2, 2, 0.15, 'data', 'Where the business asks questions', 'BigQuery · dbt'),
      n('chain', 'Settlement contract', 3, -1.1, 0, 'chain', 'Final, auditable settlement of money', 'Solidity · L2 rollup'),
      n('treasury', 'Treasury', 3, 1.3, 0.1, 'chain', 'Stablecoin and fiat balances, reconciled', 'Multisig · custody API'),
      n('fin', 'Operating model', 4, -1, 0, 'money', 'Cash, runway and unit economics, live', 'Monte Carlo · driver model'),
      n('board', 'Board pack', 4, 1.3, 0.05, 'money', 'Decisions with the numbers attached', 'Automated reporting'),
    ],
    edges: e(
      'ads>web',
      'seo>web',
      'crm>web',
      'web>api',
      'api>billing',
      'api>db',
      'api>log',
      'billing>log',
      'log>wh',
      'billing>chain',
      'chain>treasury',
      'wh>fin',
      'treasury>fin',
      'fin>board',
      'wh>crm',
    ),
  },

  ledger: {
    id: 'ledger',
    title: 'Ledgerline · stablecoin settlement rail',
    layers: ['Clients', 'Edge', 'Sequencer', 'Proofs', 'Layer 1'],
    nodes: [
      n('wallet', 'Merchant wallets', 0, -1.4, 0, 'client', 'Each payment signed on the payer’s device', 'ECDSA P-256 · WebCrypto'),
      n('pos', 'Checkout SDK', 0, 1.4, 0, 'client', 'Drop-in payment button for any site', 'TypeScript SDK'),
      n('gw', 'API gateway', 1, -1.2, 0.1, 'edge', 'Authenticates, throttles, forwards', 'Edge functions'),
      n('sig', 'Signature check', 1, 1.2, -0.1, 'service', 'Rejects forged, replayed and overdrawn payments', 'Nonces · balance checks'),
      n('mem', 'Mempool', 2, -2, 0, 'service', 'Valid payments waiting for the next block', 'Priority queue'),
      n('seq', 'Sequencer', 2, 0, 0.2, 'service', 'Orders payments and seals them into blocks', 'Deterministic state machine'),
      n('state', 'State DB', 2, 2, 0, 'data', 'Every balance, hashed into a state root', 'Merkle state'),
      n('merkle', 'Merkle prover', 3, -1.2, 0, 'service', 'Proves any payment with a handful of hashes', 'SHA-256 Merkle trees'),
      n('watch', 'Watcher', 3, 1.3, 0.1, 'service', 'Re-executes every block and challenges lies', 'Fraud proofs'),
      n('bridge', 'Bridge contract', 4, -0.9, 0, 'chain', 'Holds the roots; final after the challenge window', 'Solidity'),
      n('l1', 'Ethereum L1', 4, 1.4, 0.05, 'external', 'Security you do not have to build', 'Mainnet'),
    ],
    edges: e(
      'wallet>gw',
      'pos>gw',
      'gw>sig',
      'sig>mem',
      'mem>seq',
      'seq>state',
      'seq>merkle',
      'state>watch',
      'merkle>bridge',
      'watch>bridge',
      'bridge>l1',
    ),
  },

  meter: {
    id: 'meter',
    title: 'Meterline · multi-tenant SaaS billing',
    layers: ['Tenants', 'Edge', 'Platform', 'Pipeline', 'Revenue'],
    nodes: [
      n('apps', 'Tenant apps', 0, -1.3, 0, 'client', 'Hundreds of companies on one platform', 'Multi-tenant'),
      n('sdk', 'SDK & webhooks', 0, 1.4, 0, 'client', 'How customers plug in', 'REST · webhooks'),
      n('gw', 'API gateway', 1, -1.3, 0.1, 'edge', 'One door for every tenant', 'Edge · auth'),
      n('rl', 'Rate limiter', 1, 1.3, -0.1, 'edge', 'One noisy tenant cannot slow the others', 'Token buckets per tenant'),
      n('svc', 'Core services', 2, -2, 0, 'service', 'The product itself', 'Go · Node · queues'),
      n('auth', 'RBAC & SSO', 2, 0, 0.25, 'service', 'Who can do what, per tenant', 'SAML · SCIM · OIDC'),
      n('col', 'Usage collector', 2, 2, 0, 'service', 'Counts every billable action', 'Batching · retries'),
      n('log', 'Event log', 3, -1.8, 0, 'data', 'Usage events, durable and ordered', 'Kafka'),
      n('dedupe', 'Idempotency', 3, 0, -0.2, 'data', 'A retried event is never billed twice', 'Keyed dedupe store'),
      n('rating', 'Rating engine', 3, 1.9, 0.1, 'service', 'Turns usage into money, tier by tier', 'Plans · overage · proration'),
      n('inv', 'Invoicing', 4, -1.3, 0, 'money', 'Line items a finance team can audit', 'Stripe Billing'),
      n('wh', 'Revenue warehouse', 4, 1.4, 0.05, 'data', 'MRR, NRR and cohorts without spreadsheets', 'BigQuery · dbt'),
    ],
    edges: e(
      'apps>gw',
      'sdk>gw',
      'gw>rl',
      'rl>svc',
      'svc>auth',
      'svc>col',
      'col>log',
      'log>dedupe',
      'dedupe>rating',
      'rating>inv',
      'rating>wh',
    ),
  },

  signal: {
    id: 'signal',
    title: 'Signal · attribution and budget allocation',
    layers: ['Channels', 'Collection', 'Identity', 'Models', 'Action'],
    nodes: [
      n('search', 'Search', 0, -2.6, 0, 'external', 'Captures demand that already exists', 'Google Ads'),
      n('social', 'Paid social', 0, -1.3, 0.2, 'external', 'Creates demand that did not', 'Meta · TikTok'),
      n('email', 'Email', 0, 0, -0.2, 'external', 'Owned audience, near-zero cost', 'Lifecycle'),
      n('affil', 'Affiliates', 0, 1.3, 0.2, 'external', 'Pay on results, if results are real', 'Partner network'),
      n('display', 'Display & video', 0, 2.6, 0, 'external', 'Reach, the hardest to credit', 'Programmatic'),
      n('tag', 'Server-side tagging', 1, -1.2, 0, 'edge', 'Measurement that survives ad blockers', 'sGTM · Conversions API'),
      n('cdp', 'Event pipeline', 1, 1.2, 0.1, 'data', 'Clean, consented events', 'Segment-style CDP'),
      n('idg', 'Identity graph', 2, -1, 0, 'data', 'Stitches touches into journeys', 'Deterministic + probabilistic'),
      n('crm', 'CRM revenue', 2, 1.4, 0.1, 'data', 'What the journeys were worth', 'CRM · offline conversions'),
      n('attr', 'Attribution', 3, -1.2, 0, 'service', 'Credit by causal removal, not last click', 'Markov removal effect'),
      n('curves', 'Response curves', 3, 1.3, 0, 'service', 'Where the next dollar works hardest', 'Saturation models'),
      n('opt', 'Budget optimiser', 4, -1, 0, 'service', 'Moves budget to the highest marginal return', 'Marginal-ROI allocation'),
      n('ads', 'Ads APIs', 4, 1.4, 0.05, 'external', 'Pushes the new budget back out', 'Platform APIs'),
    ],
    edges: e(
      'search>tag',
      'social>tag',
      'email>cdp',
      'affil>tag',
      'display>tag',
      'tag>cdp',
      'cdp>idg',
      'crm>idg',
      'idg>attr',
      'attr>curves',
      'curves>opt',
      'opt>ads',
    ),
  },

  boardroom: {
    id: 'boardroom',
    title: 'Boardroom · the company as a machine',
    layers: ['Demand', 'Pipeline', 'Customers', 'P&L', 'Cash'],
    nodes: [
      n('mkt', 'Marketing', 0, -1.3, 0, 'external', 'Spend in, leads out', 'Channel plan'),
      n('leads', 'Leads', 0, 1.3, 0, 'client', 'People who raised a hand', 'Inbound · outbound'),
      n('sdr', 'Qualification', 1, -2, 0, 'service', 'Separates buyers from browsers', 'SDR team'),
      n('ae', 'Sales', 1, 0, 0.2, 'service', 'Capacity grows with ramped reps', 'Account executives'),
      n('won', 'Closed won', 1, 2, 0, 'money', 'New annual contract value', 'Bookings'),
      n('cust', 'Customers', 2, -1.4, 0, 'client', 'The base that pays every month', 'Accounts'),
      n('cs', 'Success', 2, 0.4, 0.2, 'service', 'Keeps them, grows them', 'Expansion · renewals'),
      n('churn', 'Churn', 2, 2.2, 0, 'external', 'The leak every plan forgets', 'Logo + revenue churn'),
      n('rev', 'Revenue', 3, -1.2, 0, 'money', 'MRR, recognised', 'Gross margin'),
      n('opex', 'Payroll & opex', 3, 1.3, 0, 'money', 'What it costs to run', 'Headcount plan'),
      n('cash', 'Cash', 4, -1.3, 0, 'money', 'The only number that ends companies', 'Bank'),
      n('board', 'Runway & board', 4, 1.3, 0, 'money', 'P10 / P50 / P90, every month', 'Monte Carlo'),
    ],
    edges: e(
      'mkt>leads',
      'leads>sdr',
      'sdr>ae',
      'ae>won',
      'won>cust',
      'cust>cs',
      'cs>churn',
      'cust>rev',
      'rev>cash',
      'opex>cash',
      'cash>board',
    ),
  },

  surge: {
    id: 'surge',
    title: 'Surge · launch-day capacity',
    layers: ['Customers', 'Edge', 'Compute', 'Data', 'Revenue'],
    nodes: [
      n('campaign', 'Campaign', 0, -1.4, 0, 'external', 'The email, the ad, the TV spot that sends everyone at once', 'Your marketing calendar'),
      n('users', 'Shoppers', 0, 1.4, 0, 'client', 'Twelve times the usual crowd, in two minutes', 'Web · mobile'),
      n('cdn', 'CDN & WAF', 1, -1.3, 0.1, 'edge', 'Serves what does not change, stops what should not get in', 'Cloudflare · CloudFront'),
      n('lb', 'Load balancer', 1, 1.3, -0.1, 'edge', 'Spreads requests across healthy instances in three zones', 'L7 · health checks'),
      n('web', 'Web tier', 2, -2, 0, 'service', 'Renders pages; scales out, a few minutes late', 'Next.js · containers'),
      n('scaler', 'Autoscaler', 2, 0, 0.25, 'service', 'Adds instances when load rises, or before it does', 'Forecast + reactive'),
      n('api', 'API tier', 2, 2, 0, 'service', 'Carts, stock, prices; the expensive part', 'Node · Go'),
      n('cache', 'Cache', 3, -1.9, 0, 'data', 'Answers repeated reads without touching the database', 'Redis'),
      n('db', 'Primary database', 3, 0, -0.2, 'data', 'Does not autoscale. The usual place launches die.', 'Postgres'),
      n('rep', 'Read replicas', 3, 1.9, 0.1, 'data', 'Take the reads so the primary can take the orders', 'Streaming replication'),
      n('checkout', 'Checkout', 4, -1.2, 0, 'money', 'Where a timeout becomes lost revenue', 'Payments · orders'),
      n('slo', 'SLOs & alerts', 4, 1.3, 0.05, 'service', 'Tells you it is breaking before Twitter does', 'p99 · error budget'),
    ],
    edges: e(
      'campaign>users',
      'users>cdn',
      'cdn>lb',
      'lb>web',
      'web>api',
      'scaler>web',
      'scaler>api',
      'api>cache',
      'api>db',
      'db>rep',
      'api>checkout',
      'api>slo',
    ),
  },
}

export const GRAPH_IDS = Object.keys(GRAPHS) as GraphId[]
