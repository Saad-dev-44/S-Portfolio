/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  CONTENT — the only file you need to touch to make this portfolio yours.
 *  Every word on the site that isn't a live system lives here.
 *  Search for "EDIT ME" to find the values you must set before deploying.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export const profile = {
  name: 'Saad Bhalil',
  first: 'Saad',
  initials: 'S.B.',
  role: 'Full-Stack Systems Architect · AI & Web3 Strategist · Growth Operator',
  roleShort: 'Systems Architect × Growth Operator',
  summary:
    'I engineer high-craft software systems, stress-test frontier AI, navigate high-conviction crypto markets, and build the commercial pipelines that turn technical leverage into revenue.',
  location: 'Casablanca, Morocco',
  locationCode: 'MA',
  coordinates: '33.5731° N · 7.5898° W',
  timezone: 'Africa/Casablanca',
  email: 'saadbhl.n1@gmail.com',
  /** International format, digits only. */
  whatsapp: '212712355597',
  /** EDIT ME — keep it true. */
  availability: 'Taking 2 new builds for Q1',
}

/** Direct channels only. No social profiles anywhere on the site, by design. */
export const contactInfo = {
  email: profile.email,
  phoneDisplay: '+212 712 355 597',
  phoneHref: 'tel:+212712355597',
  whatsappHref: `https://wa.me/${profile.whatsapp}`,
  /** EDIT ME — your Telegram handle, without the @. */
  telegram: 'your_handle',
  get telegramHref() {
    return `https://t.me/${contactInfo.telegram}`
  },
}

export const hero = {
  lines: ['I take systems', 'apart.'],
  punch: 'Then they sell.',
  stats: [
    { value: '10', label: 'Live systems, running in this tab' },
    { value: '04', label: 'Disciplines. One operator.' },
    { value: '00', label: 'Handoffs between them' },
    { value: '100%', label: 'Hand-built. Zero templates.' },
  ],
}

/**
 * Three interfaces, one record. Each identity rewrites the first screen —
 * never the facts underneath it.
 */
export const identityCopy = {
  human: {
    kicker: 'The Expert',
    lines: ['Systems that scale.', 'Revenue that'],
    punch: 'compounds.',
    sub: 'I architect software, AI and market systems for companies that cannot afford to get them wrong — then build the go-to-market that pays for them. **One accountable expert, from the first diagram to the signed contract.**',
    plaqueWord: 'the expert',
    plaqueAr: 'الخبير',
    plaqueNote: 'one who has done the thing, under pressure, more than once — and can show the work on the same page.',
  },
  psycho: {
    kicker: 'The Expert',
    lines: ['I take systems', 'apart.'],
    punch: 'Then they sell.',
    sub: '',
    plaqueWord: 'the expert',
    plaqueAr: 'الخبير',
    plaqueNote: 'everything on this page is watched, measured and kept. Including you.',
  },
  alien: {
    kicker: 'Signal · Origin unverified',
    lines: ['Signal acquired.', 'Origin:'],
    punch: 'not standard.',
    sub: 'One intelligence running four disciplines in parallel — architecture, frontier AI, on-chain markets and revenue. **No handoffs. No latency. No equivalent on this planet.**',
    plaqueWord: 'the expert',
    plaqueAr: 'الخبير',
    plaqueNote: 'classification pending. Capability exceeds the local index by a wide margin.',
  },
} as const

/**
 * The page re-composes itself for whoever is reading. Same proof — ordered by
 * what this reader values. `**bold**` is supported in `sub`.
 */
export const personas = [
  {
    id: 'any',
    label: 'Everyone',
    short: 'everyone',
    sub: 'I engineer high-craft software, stress-test frontier AI until it breaks, size conviction in crypto markets, and build the pipelines that turn technical leverage into revenue. **Four disciplines. One operator. Zero handoffs.**',
    cta: 'See the work',
    order: [
      'zellige',
      'redteam',
      'datariver',
      'risk',
      'funnel',
      'loadlab',
      'splitmind',
      'copyforge',
      'leadradar',
      'thissite',
    ],
    featured: 'build',
  },
  {
    id: 'founder',
    label: 'Founder',
    short: 'founders',
    sub: 'You need software that **pays for itself,** not a codebase to babysit. I design it, build it and engineer the demand behind it — then stay until the numbers move.',
    cta: 'See what it does for revenue',
    order: [
      'funnel',
      'splitmind',
      'leadradar',
      'copyforge',
      'redteam',
      'datariver',
      'zellige',
      'risk',
      'loadlab',
      'thissite',
    ],
    featured: 'build',
  },
  {
    id: 'growth',
    label: 'Growth lead',
    short: 'growth leads',
    sub: 'Your funnel leaks somewhere between the ad and the close. I rebuild that path as **one system** — pages, tracking, experiments, follow-up — and prove every change with data.',
    cta: 'See the growth systems',
    order: [
      'splitmind',
      'datariver',
      'copyforge',
      'funnel',
      'leadradar',
      'risk',
      'redteam',
      'zellige',
      'loadlab',
      'thissite',
    ],
    featured: 'teardown',
  },
  {
    id: 'cto',
    label: 'CTO',
    short: 'technical leaders',
    sub: 'Architecture first, then services and data pipelines that stay **calm under load** — streaming, typed, measured, documented — with the business case attached. Inspect the engineering below.',
    cta: 'Inspect the engineering',
    order: [
      'datariver',
      'loadlab',
      'redteam',
      'zellige',
      'thissite',
      'risk',
      'splitmind',
      'funnel',
      'leadradar',
      'copyforge',
    ],
    featured: 'fractional',
  },
  {
    id: 'hiring',
    label: 'Hiring',
    short: 'hiring teams',
    sub: 'Architecture, AI evaluation, markets and growth — the range you would normally need **four senior hires** for. Ten systems on this page run live in your tab. Nothing is a screenshot.',
    cta: 'See the range',
    order: [
      'zellige',
      'redteam',
      'risk',
      'datariver',
      'loadlab',
      'funnel',
      'splitmind',
      'thissite',
      'copyforge',
      'leadradar',
    ],
    featured: 'fractional',
  },
] as const

export const thesis = {
  statement:
    'Most people operate in one silo. They *build,* or they *sell.* I dissect the *system,* interrogate the *intelligence* inside it, size the *risk* — then engineer the *demand* that pays for all of it. An *expert* never splits the craft. Neither do I.',
  pillars: [
    {
      id: '01',
      title: 'Engineering',
      tag: 'The polygon',
      body: 'Full-stack systems architecture. Scalable web apps, decoupled backends, interfaces machined to the pixel. The structure decides what is possible — I draw it before a line is written.',
      points: [
        'TypeScript · React · Next.js · Node',
        'Event streams, queues, data pipelines',
        'WebGL & performance engineering',
      ],
    },
    {
      id: '02',
      title: 'AI red teaming',
      tag: 'The rays',
      body: 'I probe every edge of a model until it confesses. Adversarial prompting, jailbreak and injection discovery, RLHF evaluation — and only the intelligence that survives goes to production.',
      points: ['Adversarial prompting & jailbreaks', 'RLHF data evaluation & rubrics', 'LLM workflows in production'],
    },
    {
      id: '03',
      title: 'Crypto & Web3',
      tag: 'The angle θ',
      body: 'One number decides the whole pattern. In markets that number is risk. EVM fluency, market microstructure, leverage sized from the invalidation — conviction, with the emotion removed.',
      points: [
        'EVM & smart-contract ecosystems',
        'Microstructure, derivatives, leverage',
        'Position sizing & hard risk caps',
      ],
    },
    {
      id: '04',
      title: 'Positioning & sales',
      tag: 'The star',
      body: 'The star is all the market ever sees. Positioning, offers, partnership pitches and high-ticket closing — complex technology translated into demand that signs.',
      points: ['Positioning & narrative', 'Offer, pricing & funnels', 'Partnerships & high-ticket closing'],
    },
  ],
}

/** Certificate of mastery — every line points at proof that runs on this page. */
export const mastery = {
  title: 'Certificate of Mastery',
  holder: 'Saad Bhalil',
  rank: 'The Expert — Systems, Intelligence, Markets & Growth',
  issuer: 'Issued by the work itself',
  standard: 'Verified live, on this page',
  disciplines: [
    { code: 'ARC', name: 'System architecture', proof: 'SYS-02 · Load Lab', href: '#sys-loadlab' },
    { code: 'GEO', name: 'Computational geometry & graphics', proof: 'SYS-00 · Zellige Engine', href: '#sys-zellige' },
    { code: 'REV', name: 'Revenue modelling', proof: 'SYS-01 · Funnel Engine', href: '#sys-funnel' },
    { code: 'EXP', name: 'Experimentation & statistics', proof: 'SYS-03 · Split Mind', href: '#sys-splitmind' },
    { code: 'CPY', name: 'Conversion copywriting', proof: 'SYS-04 · Copy Forge', href: '#sys-copyforge' },
    { code: 'INT', name: 'Sales intelligence', proof: 'SYS-05 · Lead Radar', href: '#sys-leadradar' },
    { code: 'PRF', name: 'Performance engineering', proof: 'SYS-06 · This Site', href: '#sys-thissite' },
    { code: 'DAT', name: 'Data engineering & streaming', proof: 'SYS-07 · Data River', href: '#sys-datariver' },
    { code: 'RED', name: 'AI red teaming & evaluation', proof: 'SYS-08 · Red Team', href: '#sys-redteam' },
    { code: 'RSK', name: 'Market risk & position sizing', proof: 'SYS-09 · Risk Engine', href: '#sys-risk' },
    { code: 'CLS', name: 'Closing', proof: 'The brief, below', href: '#contact' },
  ],
}

export const process = [
  {
    n: '01',
    title: 'Dissect',
    time: 'Days 1–3',
    body: 'I take the funnel and the stack apart together — where the money leaks, where the system will crack. You get a ranked autopsy, not opinions.',
  },
  {
    n: '02',
    title: 'Draw the rule',
    time: 'Days 3–7',
    body: 'A written blueprint: data model, components, integrations, tracking, the offer and the angle. Every decision recorded, every trade-off explicit.',
  },
  {
    n: '03',
    title: 'Cut & set',
    time: 'Weeks 2–5',
    body: 'Weekly demos of real, deployed software. Typed, measured, fast — with analytics wired in from the first commit.',
  },
  {
    n: '04',
    title: 'Make it sell',
    time: 'Ongoing',
    body: 'Launch, read the data, tune the funnel and the system. I stay until the numbers move — that is the job.',
  },
]

/** EDIT ME — your real offers and prices. These are sensible starting points. */
export const offers = [
  {
    id: 'teardown',
    name: 'Revenue Teardown',
    price: '$490',
    cadence: 'one-time',
    pitch: 'Find the leaks before you spend another dirham on ads.',
    items: [
      'Full funnel + tech stack audit',
      'Recorded walkthrough + written report',
      'Top 10 fixes ranked by revenue impact',
      'Delivered in 5 business days',
    ],
    cta: 'Start with a teardown',
    featured: false,
  },
  {
    id: 'build',
    name: 'Build & Launch',
    price: '$3,900',
    cadence: 'from / project',
    pitch: 'The product or funnel, architected, engineered and launched to sell.',
    items: [
      'Architecture blueprint + decision records',
      'Production build — web app, funnel or platform',
      'Conversion copy, tracking & analytics',
      'Launch support + 30 days of iteration',
    ],
    cta: 'Scope my build',
    featured: true,
  },
  {
    id: 'fractional',
    name: 'Fractional Architect',
    price: '$4,800',
    cadence: 'per month',
    pitch: 'A systems + growth partner embedded in your team.',
    items: [
      'Architecture ownership & code reviews',
      'Growth experiments every sprint',
      'Weekly numbers review with you',
      'Priority access — same-day replies',
    ],
    cta: 'Talk retainers',
    featured: false,
  },
]

/** EDIT ME — risk reversal shown under the offers. Only promise what you'll honour. */
export const offersNote = {
  guarantee:
    'Not sure yet? Start with the Teardown. If it doesn’t surface at least 3 fixable revenue leaks, you don’t pay.',
  fine: 'Prices in USD. MAD pricing for Moroccan businesses on request.',
}

export const contact = {
  needs: ['A new product', 'A funnel / landing page', 'Fix my architecture', 'A growth system', 'Not sure yet'],
  budgets: ['< $1k', '$1k – $5k', '$5k – $15k', '$15k+'],
  timelines: ['ASAP', 'This month', 'This quarter', 'Just exploring'],
}

export const skills = {
  nodes: [
    // architecture
    {
      id: 'sysdesign',
      label: 'System design',
      group: 'arch',
      note: 'Data flow, boundaries, failure modes — drawn before written.',
    },
    {
      id: 'data',
      label: 'Data modeling',
      group: 'arch',
      note: 'Schemas that answer business questions, not just store rows.',
    },
    { id: 'scale', label: 'Scalability', group: 'arch', note: 'Caching, queues, horizontal scale — see SYS-02.' },
    { id: 'adr', label: 'Decision records', group: 'arch', note: 'Every trade-off written down. See SYS-06.' },
    { id: 'apis', label: 'API design', group: 'arch', note: 'Contracts first. Boring, predictable, versioned.' },
    // engineering
    { id: 'ts', label: 'TypeScript', group: 'eng', note: 'Daily driver. Types as documentation.' },
    { id: 'react', label: 'React', group: 'eng', note: 'This whole site. No UI kit.' },
    { id: 'node', label: 'Node.js', group: 'eng', note: 'APIs, workers, automations.' },
    { id: 'sql', label: 'PostgreSQL', group: 'eng', note: 'Relational by default, for good reasons.' },
    { id: 'perf', label: 'Performance', group: 'eng', note: 'Measured, not guessed. Lazy by default.' },
    { id: 'canvas', label: 'Canvas / motion', group: 'eng', note: 'Every animation here is hand-written.' },
    // growth
    { id: 'funnels', label: 'Funnels', group: 'growth', note: 'Modeled like systems — see SYS-01.' },
    { id: 'cro', label: 'CRO', group: 'growth', note: 'Small hinges, big doors.' },
    { id: 'ab', label: 'A/B testing', group: 'growth', note: 'Bayesian, so the answer makes sense to a CEO — SYS-03.' },
    { id: 'analytics', label: 'Analytics', group: 'growth', note: 'Tracking plans, events, dashboards — SYS-05.' },
    { id: 'ads', label: 'Paid acquisition', group: 'growth', note: 'CAC is an engineering problem in disguise.' },
    { id: 'seo', label: 'SEO', group: 'growth', note: 'Fast, structured, crawlable — architecture first.' },
    // sales
    { id: 'copy', label: 'Copywriting', group: 'sales', note: 'Words that move money — SYS-04.' },
    { id: 'offers', label: 'Offer design', group: 'sales', note: 'Packaging value so “yes” is easy.' },
    { id: 'crm', label: 'CRM & pipelines', group: 'sales', note: 'Lead scoring, follow-ups, automation.' },
    { id: 'closing', label: 'Discovery & closing', group: 'sales', note: 'Listen 70%, diagnose, prescribe.' },
    { id: 'pricing', label: 'Pricing', group: 'sales', note: 'Anchors, tiers, value metrics.' },
    // data — the layer in the middle that every other discipline reads from
    {
      id: 'kafka',
      label: 'Kafka · streaming',
      group: 'data',
      note: 'Partitioned logs, consumer groups, exactly-once. Drown one in SYS-07.',
    },
    {
      id: 'spark',
      label: 'Spark',
      group: 'data',
      note: 'Distributed batch over billions of rows — partition-aware, shuffle-aware.',
    },
    {
      id: 'warehouse',
      label: 'Warehousing',
      group: 'data',
      note: 'BigQuery, Snowflake, ClickHouse — columnar, partitioned, clustered for the queries that pay.',
    },
    { id: 'dbt', label: 'dbt · ELT', group: 'data', note: 'Transformations as code: tested, versioned, documented.' },
    {
      id: 'airflow',
      label: 'Orchestration',
      group: 'data',
      note: 'Airflow / Dagster DAGs with retries, backfills and SLAs.',
    },
    {
      id: 'lake',
      label: 'Lakehouse',
      group: 'data',
      note: 'Parquet + Iceberg on object storage: cheap, open, time-travel.',
    },
    {
      id: 'cdc',
      label: 'CDC',
      group: 'data',
      note: 'Change data capture from Postgres into the stream — no nightly dumps.',
    },
    {
      id: 'sketch',
      label: 'Sketches',
      group: 'data',
      note: 'HyperLogLog, Count-Min, t-digest: billions of events in kilobytes. Live in SYS-07.',
    },
    {
      id: 'ml',
      label: 'ML features',
      group: 'data',
      note: 'Feature pipelines that feed scoring and forecasting — see SYS-05.',
    },
  ],
  links: [
    ['sysdesign', 'data'],
    ['sysdesign', 'scale'],
    ['sysdesign', 'adr'],
    ['sysdesign', 'apis'],
    ['data', 'sql'],
    ['data', 'analytics'],
    ['scale', 'perf'],
    ['scale', 'node'],
    ['apis', 'node'],
    ['ts', 'react'],
    ['ts', 'node'],
    ['react', 'canvas'],
    ['react', 'perf'],
    ['node', 'sql'],
    ['perf', 'seo'],
    ['perf', 'cro'],
    ['funnels', 'cro'],
    ['funnels', 'ads'],
    ['funnels', 'analytics'],
    ['cro', 'ab'],
    ['ab', 'analytics'],
    ['analytics', 'crm'],
    ['ads', 'copy'],
    ['seo', 'copy'],
    ['copy', 'offers'],
    ['copy', 'cro'],
    ['offers', 'pricing'],
    ['offers', 'closing'],
    ['crm', 'closing'],
    ['crm', 'node'],
    ['pricing', 'funnels'],
    ['adr', 'ts'],
    ['canvas', 'funnels'],
    ['apis', 'crm'],
    ['sql', 'cdc'],
    ['cdc', 'kafka'],
    ['kafka', 'sketch'],
    ['kafka', 'lake'],
    ['scale', 'kafka'],
    ['node', 'kafka'],
    ['spark', 'lake'],
    ['lake', 'warehouse'],
    ['warehouse', 'dbt'],
    ['dbt', 'airflow'],
    ['airflow', 'spark'],
    ['data', 'warehouse'],
    ['warehouse', 'analytics'],
    ['sketch', 'analytics'],
    ['ml', 'crm'],
    ['ml', 'warehouse'],
    ['ml', 'ab'],
    ['dbt', 'funnels'],
  ] as [string, string][],
}

/**
 * The range: what one person owns end to end. Business and sales sit on the
 * same footing as architecture and code — that is the whole point.
 */
export const range = {
  chain: [
    { k: 'Diagnose', note: 'find the real constraint' },
    { k: 'Architect', note: 'design what survives growth' },
    { k: 'Build', note: 'ship it, measured' },
    { k: 'Price', note: 'make the economics work' },
    { k: 'Sell', note: 'put it in front of buyers' },
    { k: 'Scale', note: 'compound what works' },
  ],
  stops: [
    { who: 'A consultant', at: 2 },
    { who: 'An agency', at: 3 },
    { who: 'A sales hire', at: 5, from: 4 },
  ],
  columns: [
    {
      id: 'arch',
      name: 'Architecture',
      level: 'Principal',
      owns: [
        'Domain models, bounded contexts and the boring decisions that keep a system cheap',
        'Event-driven and streaming pipelines, multi-tenant SaaS, auth and billing',
        'Cost, failure and threat models written before the first line of code',
        'Architecture decision records a new team can inherit on day one',
      ],
      hold: 'A system diagram, an ADR log and a cost model — before you sign the build.',
      proof: [
        { label: 'This Site', href: '#sys-thissite' },
        { label: 'Data River', href: '#sys-datariver' },
        { label: 'Load Lab', href: '#sys-loadlab' },
      ],
    },
    {
      id: 'eng',
      name: 'Engineering',
      level: 'Staff',
      owns: [
        'TypeScript end to end — Next.js, React, Node — and Python for data and ML',
        'Real-time graphics at 60 fps: WebGL2, three.js, custom shaders (you are inside one)',
        'LLM products: retrieval, evaluation harnesses, red teaming, guardrails',
        'CI/CD, observability and load tests that run before the launch, not after',
      ],
      hold: 'Production code, tests and dashboards — owned, documented, handed over clean.',
      proof: [
        { label: 'Zellige Engine', href: '#sys-zellige' },
        { label: 'Red Team', href: '#sys-redteam' },
        { label: 'Split Mind', href: '#sys-splitmind' },
      ],
    },
    {
      id: 'biz',
      name: 'Business',
      level: 'Operator',
      owns: [
        'Unit economics, pricing models and the margin each feature has to earn',
        'Market sizing, positioning and the one sentence the category remembers',
        'Risk sizing for capital decisions — drawdowns, leverage, Kelly, liquidation maths',
        'Build-versus-buy, vendor strategy and the roadmap a CFO will approve',
      ],
      hold: 'A pricing model and a P&L view of the product, in the same deck as the architecture.',
      proof: [
        { label: 'Risk Engine', href: '#sys-risk' },
        { label: 'Funnel Engine', href: '#sys-funnel' },
      ],
    },
    {
      id: 'sales',
      name: 'Sales',
      level: 'Closer',
      owns: [
        'Discovery that finds the real budget, the real buyer and the real deadline',
        'Offers and proposals that close — scoped, priced, de-risked',
        'Funnels, outbound sequences and CRM pipelines that report to the cent',
        'Copy that converts, tested against a control — never guessed',
      ],
      hold: 'A working pipeline: offer, page, sequence and scoring — live, not on slides.',
      proof: [
        { label: 'Copy Forge', href: '#sys-copyforge' },
        { label: 'Lead Radar', href: '#sys-leadradar' },
      ],
    },
  ],
}
