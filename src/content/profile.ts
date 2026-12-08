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
  role: 'Systems Architect × Growth Operator',
  location: 'Morocco',
  locationCode: 'MA',
  timezone: 'Africa/Casablanca',
  /** EDIT ME — the address the contact form sends briefs to. */
  email: 'hello@saadbhalil.com',
  /** EDIT ME — optional. International format, digits only (e.g. 2126XXXXXXXX). Empty = hidden. */
  whatsapp: '',
  availability: 'Taking 2 new builds for Q1',
  socials: [
    { label: 'GitHub', href: 'https://github.com/Saad-dev-44' },
    /** EDIT ME — add LinkedIn / X / Malt etc. Empty hrefs are not rendered. */
    { label: 'LinkedIn', href: '' },
    { label: 'X / Twitter', href: '' },
  ],
}

export const hero = {
  kicker: 'Portfolio — v2026.12',
  lines: ['I architect', 'software that'],
  punch: 'sells.',
  sub:
    'Self-taught systems engineer with a growth operator’s brain. I don’t have a degree — so this page is the diploma: six live systems you can poke, stress and break.',
  stats: [
    { value: '06', label: 'Live systems on this page' },
    { value: '00', label: 'Degrees. Zero. Proof instead.' },
    { value: '00', label: 'Templates or UI kits used' },
    { value: '100%', label: 'Hand-built, line by line' },
  ],
  marquee: [
    'System design',
    'Funnel engineering',
    'TypeScript',
    'Conversion copywriting',
    'Distributed systems',
    'Paid acquisition',
    'Unit economics',
    'React / Node',
    'CRM automation',
    'A/B testing',
    'Offer design',
    'Postgres',
    'Sales calls',
    'Performance',
  ],
}

export const thesis = {
  statement:
    'Most developers build things nobody finds. Most marketers sell things nobody built well. I live in the *gap* — I design the *architecture,* write the *code,* and engineer the *demand* that makes it pay.',
  pillars: [
    {
      id: '01',
      title: 'Architect',
      tag: 'Think in systems',
      body: 'Before code, a model. Data flows, failure modes, bottlenecks, costs. I draw the building before I pour concrete.',
      points: ['System & data design', 'Scalability & failure planning', 'Architecture decision records'],
    },
    {
      id: '02',
      title: 'Engineer',
      tag: 'Ship the real thing',
      body: 'Typed, tested, fast. Interfaces that feel expensive and backends that stay boring under load.',
      points: ['TypeScript · React · Node', 'APIs, queues, databases', 'Performance as a feature'],
    },
    {
      id: '03',
      title: 'Operator',
      tag: 'Make it pay',
      body: 'Offers, funnels, copy, ads, follow-ups, sales calls. Software is only finished when it makes money.',
      points: ['Funnels & CRO', 'Copywriting & offers', 'Pipelines & closing'],
    },
  ],
}

/** The "degree" — owned with a straight face. Edit freely, keep it honest. */
export const transcript = {
  institution: 'The University of Shipping Things',
  student: 'Saad Bhalil',
  program: 'Self-Directed Doctorate in Building & Selling',
  tuition: '$0 + an unreasonable number of late nights',
  status: 'Enrolled indefinitely — never graduating',
  courses: [
    { code: 'DOC-101', name: 'Reading the Documentation Nobody Reads', instructor: 'MDN, at 3 a.m.', grade: 'A' },
    { code: 'ARC-210', name: 'Systems That Survive Monday Morning', instructor: 'Production', grade: 'A−' },
    { code: 'DBG-240', name: 'Debugging Under Pressure', instructor: 'Stack traces & stubbornness', grade: 'A' },
    { code: 'CPY-150', name: 'Writing Words That Make Money', instructor: 'Every landing page I took apart', grade: 'A' },
    { code: 'ECO-120', name: 'Unit Economics for Builders', instructor: 'Spreadsheets at midnight', grade: 'A' },
    { code: 'SLS-220', name: 'Objection Handling', instructor: 'Rejection, repeatedly', grade: 'A+' },
    { code: 'OPS-400', name: 'Shipping (Advanced)', instructor: 'Deadlines', grade: 'A+' },
    { code: 'FAIL-999', name: 'Failure — retaken until passed', instructor: 'Life', grade: 'PASS' },
  ],
}

export const process = [
  {
    n: '01',
    title: 'Diagnose',
    time: 'Days 1–3',
    body: 'I audit the funnel and the stack together. Where does money leak? Where will the system crack? You get a ranked list, not a vibe.',
  },
  {
    n: '02',
    title: 'Architect',
    time: 'Days 3–7',
    body: 'A written blueprint: data model, components, integrations, tracking plan, the offer and the copy angle. Decisions recorded, trade-offs explicit.',
  },
  {
    n: '03',
    title: 'Build',
    time: 'Weeks 2–5',
    body: 'Weekly demos of real, deployed software. Typed, measured, fast. Analytics wired in from commit one — not bolted on later.',
  },
  {
    n: '04',
    title: 'Sell & Scale',
    time: 'Ongoing',
    body: 'Launch, read the data, iterate the funnel, tune the system. I stay until the numbers move — that’s the job.',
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
  guarantee: 'Not sure yet? Start with the Teardown. If it doesn’t surface at least 3 fixable revenue leaks, you don’t pay.',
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
    { id: 'sysdesign', label: 'System design', group: 'arch', note: 'Data flow, boundaries, failure modes — drawn before written.' },
    { id: 'data', label: 'Data modeling', group: 'arch', note: 'Schemas that answer business questions, not just store rows.' },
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
  ],
  links: [
    ['sysdesign', 'data'], ['sysdesign', 'scale'], ['sysdesign', 'adr'], ['sysdesign', 'apis'],
    ['data', 'sql'], ['data', 'analytics'], ['scale', 'perf'], ['scale', 'node'], ['apis', 'node'],
    ['ts', 'react'], ['ts', 'node'], ['react', 'canvas'], ['react', 'perf'], ['node', 'sql'],
    ['perf', 'seo'], ['perf', 'cro'], ['funnels', 'cro'], ['funnels', 'ads'], ['funnels', 'analytics'],
    ['cro', 'ab'], ['ab', 'analytics'], ['analytics', 'crm'], ['ads', 'copy'], ['seo', 'copy'],
    ['copy', 'offers'], ['copy', 'cro'], ['offers', 'pricing'], ['offers', 'closing'], ['crm', 'closing'],
    ['crm', 'node'], ['pricing', 'funnels'], ['adr', 'ts'], ['canvas', 'funnels'], ['apis', 'crm'],
  ] as [string, string][],
}
