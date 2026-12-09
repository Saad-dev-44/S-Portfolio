import { createStore } from './store'

/**
 * LEAD RADAR ENGINE
 * Scores the current visitor from on-page behaviour — exactly the kind of
 * intent model I'd wire into a client's CRM. Runs 100% in the browser.
 * Nothing is sent anywhere. The only persisted value is a visit counter.
 */

export type LeadKind = 'nav' | 'demo' | 'intent' | 'power' | 'milestone' | 'stage'

export interface LeadEvent {
  t: number
  label: string
  pts: number
  kind: LeadKind
}

export interface LeadState {
  start: number
  elapsed: number
  scrollMax: number
  visits: number
  sections: string[]
  demos: string[]
  flags: Record<string, boolean>
  events: LeadEvent[]
  busCount: number
  /** What the visitor told us they are (persona switch in the hero). */
  declared?: string
}

export const STAGES = [
  { min: 0, name: 'Cold', note: 'Browsing' },
  { min: 25, name: 'Warm', note: 'Evaluating' },
  { min: 50, name: 'Hot', note: 'Considering' },
  { min: 75, name: 'Sales-ready', note: 'Ready to talk' },
] as const

export const DEMO_DOMAIN: Record<string, 'arch' | 'growth' | 'sales'> = {
  capacity: 'arch',
  stream: 'arch',
  evals: 'arch',
  router: 'arch',
  risk: 'growth',
  amm: 'growth',
  unit: 'growth',
  experiment: 'growth',
  pipeline: 'sales',
  offer: 'sales',
  'build-helm': 'arch',
  'build-oracle': 'arch',
  'build-relay': 'arch',
  'build-closer': 'sales',
}

const FLAG_POINTS: Record<string, number> = {
  offers: 8,
  contact: 6,
  formStart: 10,
  formSent: 15,
  copyEmail: 8,
  terminal: 4,
  xray: 4,
  blueprint: 3,
  persona: 6,
  interrogation: 8,
}

function readVisits(): number {
  try {
    const k = 'sb.visits'
    let v = Number(localStorage.getItem(k) || '0')
    if (!sessionStorage.getItem('sb.session')) {
      v += 1
      localStorage.setItem(k, String(v))
      sessionStorage.setItem('sb.session', '1')
    }
    return Math.max(1, v)
  } catch {
    return 1
  }
}

export const leads = createStore<LeadState>({
  start: performance.now(),
  elapsed: 0,
  scrollMax: 0,
  visits: 1,
  sections: [],
  demos: [],
  flags: {},
  events: [],
  busCount: 0,
})

export function computeScore(s: LeadState) {
  const time = Math.min(20, Math.floor(s.elapsed / 15))
  const depth = Math.round(Math.min(1, s.scrollMax) * 15)
  const sections = Math.min(14, s.sections.length * 2)
  const demos = Math.min(24, s.demos.length * 6)
  let intent = 0
  let affinity = Math.min(12, (s.visits - 1) * 6)
  for (const [k, on] of Object.entries(s.flags)) {
    if (!on) continue
    const p = FLAG_POINTS[k] ?? 0
    if (k === 'terminal' || k === 'xray' || k === 'blueprint') affinity += p
    else intent += p
  }
  const parts = {
    engagement: time + depth,
    exploration: sections + demos,
    intent,
    affinity,
  }
  const total = Math.min(100, parts.engagement + parts.exploration + parts.intent + parts.affinity)
  return { total, parts }
}

export function stageOf(score: number) {
  let st: (typeof STAGES)[number] = STAGES[0]
  for (const s of STAGES) if (score >= s.min) st = s
  return st
}

/** Persona + next-best-action rules. A tiny rules engine, readable by a sales team. */
export function insight(s: LeadState, score: number) {
  let arch = 0
  let growth = 0
  for (const d of s.demos) {
    if (DEMO_DOMAIN[d] === 'arch') arch++
    else growth++
  }
  let persona = 'Unknown — not enough signal yet'
  if (s.declared) persona = `${s.declared} — self-declared`
  else if (arch + growth > 0) {
    if (arch > growth) persona = 'Technical founder / CTO'
    else if (growth > arch) persona = 'Founder / growth lead'
    else persona = 'Operator who wants both'
  }
  let action = 'Nurture. Let them explore — pushing now would cost trust.'
  if (s.flags.formSent) action = 'Brief received. Reply within 24h with a scoped plan.'
  else if (score >= 75) action = 'Direct ask. They’ve seen enough proof — book the call.'
  else if (s.flags.offers && !s.flags.contact) action = 'Soft CTA. Offer the low-risk teardown as an entry point.'
  else if (arch > growth) action = 'Lead with architecture: ADRs, load tests, failure plans.'
  else if (growth > arch) action = 'Lead with revenue: funnel math, CAC, payback period.'
  else if (score >= 25) action = 'Show depth. Route them to a live system next.'
  return { persona, action, arch, growth }
}

let lastStage = 'Cold'
const milestones = new Set<string>()

function push(label: string, pts: number, kind: LeadKind) {
  const s = leads.get()
  const t = (performance.now() - s.start) / 1000
  leads.set({ events: [...s.events, { t, label, pts, kind }].slice(-60), busCount: s.busCount + 1 })
  checkStage()
}

function checkStage() {
  const s = leads.get()
  const { total } = computeScore(s)
  const st = stageOf(total)
  if (st.name !== lastStage) {
    const up = STAGES.findIndex((x) => x.name === st.name) > STAGES.findIndex((x) => x.name === lastStage)
    lastStage = st.name
    if (up) {
      const t = (performance.now() - s.start) / 1000
      leads.set({
        events: [...s.events, { t, label: `Stage → ${st.name}`, pts: 0, kind: 'stage' as LeadKind }].slice(-60),
      })
      window.dispatchEvent(new CustomEvent('sb:stage', { detail: st.name }))
    }
  }
}

export const track = {
  section(id: string, label: string) {
    const s = leads.get()
    leads.set({ busCount: s.busCount + 1 })
    if (s.sections.includes(id)) return
    leads.set({ sections: [...s.sections, id] })
    push(`Viewed ${label}`, 2, 'nav')
    if (id === 'offers') track.flag('offers', 'Looked at pricing')
    if (id === 'contact') track.flag('contact', 'Reached the contact section')
  },
  demo(id: string, label: string) {
    const s = leads.get()
    leads.set({ busCount: s.busCount + 1 })
    if (s.demos.includes(id)) return
    leads.set({ demos: [...s.demos, id] })
    push(`Interacted with ${label}`, 6, 'demo')
  },
  persona(label: string) {
    leads.set({ declared: label })
    track.flag('persona', `Identified as: ${label}`)
  },
  flag(name: string, label: string) {
    const s = leads.get()
    leads.set({ busCount: s.busCount + 1 })
    if (s.flags[name]) return
    leads.set({ flags: { ...s.flags, [name]: true } })
    const pts = FLAG_POINTS[name] ?? 0
    const kind: LeadKind = name === 'terminal' || name === 'xray' || name === 'blueprint' ? 'power' : 'intent'
    push(label, pts, kind)
  },
  reset() {
    try {
      localStorage.removeItem('sb.visits')
    } catch {
      /* private mode */
    }
    milestones.clear()
    lastStage = 'Cold'
    leads.set({
      start: performance.now(),
      elapsed: 0,
      scrollMax: 0,
      visits: 1,
      sections: [],
      demos: [],
      flags: {},
      events: [{ t: 0, label: 'Session data wiped by visitor', pts: 0, kind: 'milestone' }],
    })
  },
}

/** Boot the engine: timers, scroll depth, visit counter. Call once. */
export function startLeadEngine() {
  const visits = readVisits()
  leads.set({ visits })
  if (visits > 1) push(`Returning visitor (visit #${visits})`, Math.min(12, (visits - 1) * 6), 'milestone')
  else push('Session started', 0, 'milestone')

  const timeMarks = [30, 60, 120, 300]
  const tick = window.setInterval(() => {
    if (document.hidden) return
    const s = leads.get()
    const elapsed = (performance.now() - s.start) / 1000
    leads.set({ elapsed })
    for (const m of timeMarks) {
      const key = `time-${m}`
      if (elapsed >= m && !milestones.has(key)) {
        milestones.add(key)
        push(m < 60 ? `${m}s on page` : `${m / 60} min on page`, 0, 'milestone')
      }
    }
    checkStage()
  }, 1000)

  let ticking = false
  const onScroll = () => {
    if (ticking) return
    ticking = true
    requestAnimationFrame(() => {
      ticking = false
      const h = document.documentElement.scrollHeight - window.innerHeight
      const p = h > 0 ? window.scrollY / h : 0
      const s = leads.get()
      if (p > s.scrollMax) {
        leads.set({ scrollMax: p })
        for (const m of [25, 50, 75, 100]) {
          const key = `scroll-${m}`
          if (p * 100 >= m - 0.5 && !milestones.has(key)) {
            milestones.add(key)
            push(`Scrolled ${m}%`, 0, 'milestone')
          }
        }
      }
    })
  }
  window.addEventListener('scroll', onScroll, { passive: true })
  return () => {
    window.clearInterval(tick)
    window.removeEventListener('scroll', onScroll)
  }
}
