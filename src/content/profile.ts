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
  role: 'Systems Architect · Blockchain, SaaS & Growth Engineering',
  roleShort: 'Systems Architect',
  summary:
    'I design, build and grow the systems companies run on: settlement rails on-chain, multi-tenant SaaS platforms, growth engines that know what works, and operating models that see the cliff before the company reaches it.',
  location: 'Casablanca, Morocco',
  locationCode: 'MA',
  coordinates: '33.5731° N · 7.5898° W',
  timezone: 'Africa/Casablanca',
  email: 'saadbhl.n1@gmail.com',
  /** International format, digits only. */
  whatsapp: '212712355597',
  /** EDIT ME — keep it true. Shown next to every call to action. The month follows nextOpening(). */
  get availability() {
    return `Two build slots open · next start ${nextOpening()}`
  },
}

/** Direct channels only. No social profiles anywhere on the site, by design. */
export const contactInfo = {
  email: profile.email,
  phoneDisplay: '+212 712 355 597',
  phoneHref: 'tel:+212712355597',
  whatsappHref: `https://wa.me/${profile.whatsapp}`,
  /** Telegram handle, without the @. */
  telegram: 'saadtheone',
  get telegramHref() {
    return `https://t.me/${contactInfo.telegram}`
  },
}

/**
 * EDIT ME — when the next build can start. By default: the first day of next
 * month. Replace with a fixed month if your calendar says otherwise.
 */
export function nextOpening(now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  return d.toLocaleString('en-US', { month: 'long' })
}

/**
 * The offers. No prices on the page, on purpose: every engagement is priced
 * against what the problem costs the client, and that number only exists after
 * a conversation. Each offer exists to start that conversation.
 *
 * `lever` names the persuasion principle each offer leans on. The Psychopath
 * shows them to the visitor while they work; the other two keep them quiet.
 */
export const offers = [
  {
    id: 'xray',
    name: 'The X-Ray',
    tag: 'Start here',
    promise: 'In 72 hours I find what is costing you the most: in your product, your stack or your funnel.',
    who: 'For companies that feel something is leaking and cannot yet point at it.',
    items: [
      'A recorded walkthrough of your system, screen by screen',
      'The three fixes worth the most, ranked in money',
      'A written plan your team can run without me',
    ],
    cta: 'Request an X-Ray',
    note: 'Four a month, reviewed in the order they arrive.',
    lever: { k: 'Foot in the door', v: 'A small, safe yes first. Every large project I have started began with one.' },
    featured: false,
  },
  {
    id: 'build',
    name: 'The Build',
    tag: 'Most chosen',
    promise: 'One owner from blank page to production: a settlement rail, a SaaS platform or a growth engine.',
    who: 'For founders and teams who need it built right the first time, and on a date.',
    items: [
      'Architecture and threat model before the first line of code',
      'Production build with tests, monitoring and documentation',
      'Launch, then thirty days of iteration on real numbers',
      'Fixed scope and fixed date, in writing',
    ],
    cta: 'Book a scoping call',
    note: 'Two builds a quarter.',
    lever: { k: 'Scarcity', v: 'Two a quarter is true. It also makes you want one of them.' },
    featured: true,
  },
  {
    id: 'partner',
    name: 'The Partner',
    tag: 'By invitation',
    promise: 'A technical co-pilot and a growth lead in one seat, embedded in your company.',
    who: 'Offered after an X-Ray or a Build, where I already know I can move the numbers.',
    items: [
      'Architecture ownership and code reviews',
      'Growth experiments every sprint',
      'A weekly numbers review with the founders',
      'Same-day answers',
    ],
    cta: 'Ask to be considered',
    note: 'Invitation only.',
    lever: { k: 'Exclusivity', v: 'What you have to qualify for feels worth more. You already know that, and it still works.' },
    featured: false,
  },
]

/** Under the offers. Only promise what you will honour. */
export const offersNote = {
  price:
    'There is no price list. Every engagement is priced against what the problem costs you, and it is always a fraction of that. You will have the number on the first call, before you commit to anything.',
  delay: 'Every week a leak stays open costs what it cost last week. The first call costs nothing.',
  /** EDIT ME — a real money-back promise: keep it only if you will honour it. */
  guarantee: 'If the X-Ray does not find three fixes worth more than it costs, you do not pay for it.',
  levers: [
    { k: 'Loss aversion', v: 'You feel a leak more than a gain. So I talk about leaks.' },
    { k: 'Price as a mystery', v: 'No number means no reason to say no yet. The call is where the number lives.' },
    { k: 'Risk reversal', v: 'The guarantee removes the last excuse to wait.' },
  ],
}

/** The short application every site collects in its own way. Qualifying questions, never a budget. */
export const contact = {
  needs: ['Blockchain / payments', 'A SaaS platform', 'Growth & marketing', 'Business systems', 'Fix what we have', 'Not sure yet'],
  stages: ['Idea', 'Building', 'Live', 'Scaling'],
  timelines: ['ASAP', 'This month', 'This quarter', 'Exploring'],
}

/** What happens after someone writes. EDIT ME — only promise what you will honour. */
export const afterSend = [
  { k: 'Same day', v: 'I read it myself and reply with a first idea and two or three questions.' },
  { k: 'A 30-minute call', v: 'Your system, your numbers, the leak. If I am not the right person, I say so on the call.' },
  { k: 'Within 48 hours', v: 'A written scope, a date and the number. Nothing is billed before you sign it.' },
]

/** The questions companies ask before they write. EDIT ME — every answer is a commitment. */
export const faq = [
  { q: 'Will you sign an NDA?', a: 'Yes, before the first call if you want one. Send yours, or ask for mine.' },
  { q: 'Who owns what you build?', a: 'You do, from the first commit: your repositories, your cloud accounts, your keys.' },
  {
    q: 'Can you work with our team?',
    a: 'Yes. I can own a system end to end, or build it alongside your engineers and hand it over with documentation and a walkthrough.',
  },
  {
    q: 'Where are you, and when are you online?',
    a: 'Casablanca, GMT+1. Full overlap with European hours, the Gulf’s afternoon and the US East Coast’s morning.',
  },
  { q: 'What if it is not a fit?', a: 'I tell you on the first call and, where I can, point you to who it fits.' },
]
