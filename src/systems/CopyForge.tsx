import { useEffect, useMemo, useState } from 'react'

const set = (s: string) => new Set(s.split(' '))

const POWER = set(
  'proven instantly instant free new now secret discover guaranteed results easy effortless finally exclusive save unlock steal boost double triple skyrocket fast faster quick simple breakthrough ultimate revealed truth mistake mistakes stop never avoid lose losing lost fail failing warning hidden nobody imagine because profit profits revenue money sales clients customers growth grow win beat crush own scale more leads booked closes close predictable automatically',
)
const VAGUE = set(
  'solutions solution innovative innovation cutting-edge leading world-class best-in-class synergy synergies leverage holistic seamless seamlessly robust next-generation next-gen game-changing revolutionary disruptive empower empowering utilize quality high-quality excellence passionate dedicated services products various things stuff stakeholders paradigm ecosystem digital provide provides providing offerings bespoke tailored premier',
)
const HEDGE = set('maybe might could perhaps possibly try trying just really very quite somewhat hopefully basically actually probably fairly')
const YOU = set("you your you're yours yourself you'll")
const WE = set("we our us we're ours i i'm my me")
const TIME = set('day days week weeks minute minutes hour hours month months today tonight overnight year years seconds')
const VERBS = set('get stop start discover learn build turn double book grow launch steal make find cut save sell win close fix ship')

function clean(w: string) {
  return w.toLowerCase().replace(/[^a-z0-9'%$-]/g, '')
}

function syllables(word: string) {
  let w = word.toLowerCase().replace(/[^a-z]/g, '')
  if (!w) return 0
  if (w.length <= 3) return 1
  w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '')
  const m = w.match(/[aeiouy]{1,2}/g)
  return m ? m.length : 1
}

type Kind = 'power' | 'vague' | 'hedge' | 'num' | 'you' | 'we' | 'time' | ''

function classify(raw: string): Kind {
  const w = clean(raw)
  if (!w) return ''
  if (/\d/.test(w)) return 'num'
  if (VAGUE.has(w)) return 'vague'
  if (HEDGE.has(w)) return 'hedge'
  if (YOU.has(w)) return 'you'
  if (WE.has(w)) return 'we'
  if (TIME.has(w)) return 'time'
  if (POWER.has(w)) return 'power'
  return ''
}

export function analyze(text: string) {
  const words = text.split(/\s+/).map(clean).filter(Boolean)
  const wc = words.length
  const kinds = text.split(/\s+/).filter(Boolean).map(classify)
  const count = (k: Kind) => kinds.filter((x) => x === k).length
  const nums = count('num')
  const vague = text.split(/\s+/).filter((w) => classify(w) === 'vague').map(clean)
  const hedges = text.split(/\s+/).filter((w) => classify(w) === 'hedge').map(clean)
  const power = count('power')
  const you = count('you')
  const we = count('we')
  const time = count('time')
  const hasUnit = /[%$€£]|\d+x\b|\bx\d/i.test(text)
  const passive = (text.match(/\b(is|are|was|were|been|being|be)\s+\w+(ed|en)\b/gi) || []).length
  const syl = words.reduce((a, w) => a + syllables(w), 0)
  const ease = wc ? 206.835 - 1.015 * wc - 84.6 * (syl / wc) : 0

  const lenScore = wc === 0 ? 0 : wc < 6 ? 100 - (6 - wc) * 14 : wc > 14 ? Math.max(0, 100 - (wc - 14) * 8) : 100
  const clarity = Math.round(Math.max(0, Math.min(100, 0.55 * lenScore + 0.45 * Math.max(0, Math.min(100, ease + 10)))))
  const specificity = Math.round(
    Math.max(0, Math.min(100, 25 + (nums ? 30 + (nums - 1) * 10 : 0) + (hasUnit ? 14 : 0) + (time ? 18 : 0) - vague.length * 14)),
  )
  const emotion = Math.round(Math.max(0, Math.min(100, 18 + power * 17 + (/\?\s*$/.test(text) ? 8 : 0) + (/\bwithout\b|\beven if\b/i.test(text) ? 14 : 0))))
  const focus = Math.round(Math.max(0, Math.min(100, 45 + Math.min(45, you * 24) - Math.min(50, we * 18))))
  const friction = Math.min(25, hedges.length * 9 + passive * 8 + Math.max(0, (text.match(/!/g) || []).length - 1) * 5)

  const lower = text.trim().toLowerCase()
  const first = clean(lower.split(/\s+/)[0] || '')
  const hooks: string[] = []
  if (lower.startsWith('how ')) hooks.push('How-to')
  if (/^\d/.test(lower) || /^the \d/.test(lower)) hooks.push('Numbered')
  if (/\?\s*$/.test(lower)) hooks.push('Question')
  if (VERBS.has(first)) hooks.push('Command')
  if (/\bwithout\b|\beven if\b/.test(lower)) hooks.push('Objection-killer')
  if (nums && time) hooks.push('Outcome + deadline')
  const hookBonus = Math.min(10, hooks.length * 4)

  const total =
    wc === 0
      ? 0
      : Math.round(Math.max(0, Math.min(100, 0.24 * clarity + 0.28 * specificity + 0.2 * emotion + 0.18 * focus + hookBonus - friction)))

  const tips: { t: string; w: number }[] = []
  if (wc > 0) {
    if (!nums) tips.push({ w: 30, t: 'Add a number. “Book 30% more calls” beats “Book more calls” — specifics read as true.' })
    vague.slice(0, 2).forEach((v) =>
      tips.push({
        w: 28,
        t: v.startsWith('provid') || v.startsWith('offering')
          ? `Cut “${v}”. Say what the reader gets, not what you do.`
          : `Cut “${v}”. Nobody has ever bought “${v}” — name the result instead.`,
      }),
    )
    if (we > you) tips.push({ w: 26, t: 'Flip the camera: swap “we/our” for “you/your”. Readers only care about themselves.' })
    else if (!you) tips.push({ w: 16, t: 'Talk to one person. Add “you”.' })
    if (wc > 14) tips.push({ w: 22, t: `Too long (${wc} words). Past 14, headlines get skimmed — cut to the outcome.` })
    if (wc < 5) tips.push({ w: 22, t: 'Too short to promise anything. Add the outcome and a timeframe.' })
    if (!time) tips.push({ w: 14, t: 'Add a timeframe — “in 30 days” turns a wish into a plan.' })
    if (!/\bwithout\b|\beven if\b/i.test(text)) tips.push({ w: 12, t: 'Kill an objection: “…without hiring” or “…without more ad spend”.' })
    hedges.slice(0, 1).forEach((h) => tips.push({ w: 18, t: `Delete “${h}”. Hedging sounds like doubt.` }))
    if (passive) tips.push({ w: 15, t: 'Use active voice — who does what, to whom?' })
    if (emotion < 40) tips.push({ w: 13, t: 'No tension. Name a pain or a stake: lose, stop, mistake, finally.' })
  }
  tips.sort((a, b) => b.w - a.w)

  return { total, clarity, specificity, emotion, focus, friction, hooks, tips: tips.slice(0, 4).map((x) => x.t), wc }
}

const EXAMPLES = [
  { label: 'Typical agency', text: 'We provide innovative digital solutions for your business' },
  { label: 'Meh', text: 'Grow your business with our marketing services' },
  { label: 'Strong', text: 'Book 30% more sales calls in 60 days — without more ad spend' },
  { label: 'Sharp', text: 'Stop losing leads: the 3-step follow-up system that closes while you sleep' },
]

const FORMULAS = [
  '{Outcome} in {N} days — without {pain}',
  'How {audience} {outcome} without {sacrifice}',
  'Stop {costly mistake}. Start {result}.',
  'The {N}-step system that {outcome}',
]

function grade(n: number) {
  if (n >= 85) return { g: 'A', t: 'Ship it' }
  if (n >= 70) return { g: 'B', t: 'Strong' }
  if (n >= 55) return { g: 'C', t: 'Workable' }
  if (n >= 40) return { g: 'D', t: 'Forgettable' }
  return { g: 'F', t: 'Invisible' }
}

export default function CopyForge() {
  const [text, setText] = useState(EXAMPLES[0].text)
  const r = useMemo(() => analyze(text), [text])
  const [hist, setHist] = useState<{ text: string; score: number }[]>([])
  const gr = grade(r.total)

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (!text.trim()) return
      setHist((h) => (h.length && h[h.length - 1].text === text ? h : [...h, { text, score: r.total }].slice(-6)))
    }, 700)
    return () => clearTimeout(t)
  }, [text, r.total])

  const tokens = text.split(/(\s+)/)
  const C = 2 * Math.PI * 52

  return (
    <div className="copy">
      <div className="demo__toolbar">
        <div className="chips">
          {EXAMPLES.map((e) => (
            <button key={e.label} className={`chip ${text === e.text ? 'is-on' : ''}`} onClick={() => setText(e.text)}>
              {e.label}
            </button>
          ))}
        </div>
        <span className="demo__hint">type your own headline ↓</span>
      </div>

      <label className="copy__input">
        <span className="sr-only">Headline to analyze</span>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} spellCheck={false} placeholder="Type a headline…" />
      </label>

      <div className="copy__preview" aria-label="Annotated headline">
        {tokens.map((t, i) => {
          const k = /\s+/.test(t) ? '' : classify(t)
          return (
            <span key={i} className={k ? `hl hl--${k}` : undefined}>
              {t}
            </span>
          )
        })}
      </div>
      <div className="copy__legend">
        <span className="hl hl--power">power</span>
        <span className="hl hl--num">specific</span>
        <span className="hl hl--you">reader-focused</span>
        <span className="hl hl--vague">vague</span>
        <span className="hl hl--hedge">hedge</span>
        <span className="hl hl--we">self-focused</span>
      </div>

      <div className="copy__grid">
        <div className="copy__score">
          <div className="gauge">
            <svg viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="52" className="gauge__track" />
              <circle
                cx="60"
                cy="60"
                r="52"
                className={`gauge__arc gauge__arc--${gr.g}`}
                strokeDasharray={C}
                strokeDashoffset={C * (1 - r.total / 100)}
              />
            </svg>
            <div className="gauge__v">
              <b>{r.total}</b>
              <span>
                {gr.g} · {gr.t}
              </span>
            </div>
          </div>
          <div className="meters">
            {(
              [
                ['Clarity', r.clarity],
                ['Specificity', r.specificity],
                ['Emotional pull', r.emotion],
                ['Reader focus', r.focus],
              ] as const
            ).map(([k, v]) => (
              <div className="meter" key={k}>
                <div className="meter__top">
                  <span>{k}</span>
                  <span>{v}</span>
                </div>
                <div className="meter__bar">
                  <span style={{ width: `${v}%` }} className={v < 40 ? 'is-bad' : v < 70 ? 'is-mid' : 'is-good'} />
                </div>
              </div>
            ))}
            {r.friction > 0 && <div className="meter__friction">− {r.friction} friction (hedges, passive voice)</div>}
          </div>
        </div>

        <div className="copy__side">
          <div className="panel">
            <div className="panel__k">Rewrite orders · ranked by impact</div>
            {r.tips.length ? (
              <ol className="tips">
                {r.tips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ol>
            ) : (
              <p className="tips__none">Nothing to fix. That headline earns its pixels.</p>
            )}
          </div>
          <div className="panel panel--row">
            <div>
              <div className="panel__k">Hooks detected</div>
              <div className="chips chips--static">
                {r.hooks.length ? r.hooks.map((h) => <span key={h} className="chip is-on">{h}</span>) : <span className="muted">none yet</span>}
              </div>
            </div>
            <div>
              <div className="panel__k">Revision history</div>
              <div className="revs">
                {hist.map((h, i) => (
                  <span key={i} className={h.score >= 70 ? 'is-good' : h.score < 40 ? 'is-bad' : ''} title={h.text}>
                    {h.score}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="panel">
            <div className="panel__k">Formulas that convert · click to load</div>
            <div className="chips">
              {FORMULAS.map((f) => (
                <button key={f} className="chip chip--formula" onClick={() => setText(f)}>
                  {f}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="demo__foot">
        <span>lexicons: power · vague · hedge · audience · time — readability via flesch</span>
        <span>rules, not an LLM — expert judgment encoded as software</span>
      </div>
    </div>
  )
}
