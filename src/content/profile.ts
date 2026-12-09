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

/**
 * Three interfaces, one record. Each identity rewrites the first screen —
 * never the facts underneath it.
 */
/**
 * The page re-composes itself for whoever is reading. Same proof — ordered by
 * what this reader values. `**bold**` is supported in `sub`.
 */
/** Certificate of mastery — every line points at proof that runs on this page. */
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

/**
 * The range: what one person owns end to end. Business and sales sit on the
 * same footing as architecture and code — that is the whole point.
 */
