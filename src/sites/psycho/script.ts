/**
 * The interrogation: five questions, asked one at a time. The answers pick the
 * case that goes on the table, the offer, and the brief. The way they are
 * answered (how fast, what was almost said) goes in the file.
 */
import { WORK, type ProjectId } from '@/content/work'

export interface Option {
  label: string
  value: string
}
export interface Question {
  id: 'run' | 'bleed' | 'cost' | 'body' | 'time'
  ask: string
  sub: string
  options: Option[]
}

/** What each kind of company says when it is honest about the leak. */
export const SYMPTOMS: Record<ProjectId, string[]> = {
  ledger: [
    'Card and cross-border fees eat the margin',
    'Money takes days to land, and nobody can prove where it is',
    'Reconciliation is a team of people with spreadsheets',
  ],
  meter: [
    'Customers dispute the invoices',
    'We bill by usage and I am not sure the number is right',
    'One big customer slows down everyone else',
  ],
  signal: [
    'We spend on ads and cannot tell what works',
    'Every channel takes credit for the same sale',
    'Growth stalled. The budget did not.',
  ],
  boardroom: [
    'The forecast is one line, and it is always wrong',
    'We are about to hire or raise and nobody can say if it is safe',
    'The board asks questions the numbers cannot answer',
  ],
  surge: [
    'It goes down exactly when it matters most',
    'The cloud bill grows faster than the traffic',
    'Every launch is a night nobody sleeps',
  ],
}

const RUN: Record<ProjectId, string> = {
  ledger: 'A business that moves money',
  meter: 'Software that customers pay for by use',
  signal: 'A brand that buys its customers',
  boardroom: 'A company with a board and a runway',
  surge: 'A site that cannot go down on its biggest day',
}

export const COSTS = ['Under $10k a month', '$10k to $100k', '$100k to $1M', 'More than that', 'I do not know']

export const BODY: Option[] = [
  { label: 'On a whiteboard', value: 'Idea' },
  { label: 'Half built', value: 'Building' },
  { label: 'Live, with customers on it', value: 'Live' },
  { label: 'Live, and growing faster than it holds', value: 'Scaling' },
]

export const TIME: Option[] = [
  { label: 'Not another week', value: 'ASAP' },
  { label: 'A month. At most.', value: 'This month' },
  { label: 'A quarter, if I must', value: 'This quarter' },
  { label: 'I am only looking', value: 'Exploring' },
]

export function questions(p: ProjectId | null): Question[] {
  return [
    {
      id: 'run',
      ask: 'What do you run?',
      sub: 'Watch the table while you choose. That is your company, taken apart.',
      options: WORK.map((w) => ({ label: RUN[w.id], value: w.id })),
    },
    {
      id: 'bleed',
      ask: 'Where does it bleed?',
      sub: 'Pick the one you would not say in front of your team.',
      options: (p ? SYMPTOMS[p] : []).map((s) => ({ label: s, value: s })),
    },
    {
      id: 'cost',
      ask: 'What does it cost you a month? Honestly.',
      sub: 'Nobody sees this but me.',
      options: COSTS.map((c) => ({ label: c, value: c })),
    },
    { id: 'body', ask: 'Where is the body?', sub: 'How far along the thing is.', options: BODY },
    {
      id: 'time',
      ask: 'How long can you let it bleed?',
      sub: 'I have already written down your answer. Take your time.',
      options: TIME,
    },
  ]
}

/** What the interrogator says about how the answer was given. */
export function remark(q: Question['id'], value: string, ms: number, almost: string | null) {
  const s = ms / 1000
  if (almost) return `You almost said "${almost}". Noted.`
  if (q === 'cost' && value === 'I do not know') return 'The worst answer. And the most common. That is where we start.'
  if (s < 1.2) return `${s.toFixed(1)} seconds. You knew before I finished asking.`
  if (s > 9) return `${s.toFixed(1)} seconds. Long enough to rehearse.`
  if (q === 'cost' && (value === '$100k to $1M' || value === 'More than that')) return 'Say that number out loud once. Then keep reading.'
  if (q === 'body' && value === 'Scaling') return 'Growing faster than it holds. That is when things break in public.'
  const t = `${s.toFixed(1)} seconds.`
  if (q === 'run') return `${t} So that is what goes on the table.`
  if (q === 'bleed') return `${t} You have said that sentence before. Not out loud.`
  if (q === 'cost') return `${t} Hold on to that number.`
  if (q === 'body') return `${t} Noted where the body is.`
  return `${t} Recorded.`
}

/** The prescription follows the answers, not the other way round. */
export function prescribe(cost: string, body: string, time: string): 'xray' | 'build' | 'partner' {
  if (cost === 'I do not know' || cost === 'Under $10k a month' || time === 'Exploring' || body === 'Idea') return 'xray'
  if (cost === 'More than that' && (body === 'Scaling' || body === 'Live')) return 'partner'
  return 'build'
}

/** A head start for the sealed guess, in ms of hover, from what they already said. */
export function prior(cost: string, body: string): number[] {
  const p = [0, 120, 160, 40]
  if (cost === '$100k to $1M' || cost === 'More than that') p[0]! += 260
  if (cost === 'I do not know') p[3]! += 200
  if (body === 'Scaling') p[0]! += 120
  if (body === 'Idea') p[3]! += 160
  return p
}
