import { useEffect, useMemo, useState } from 'react'
import { unlock } from '../lib/achievements'
import { contact, offers, profile } from '../content/profile'
import { SectionHead } from '../components/SectionHead'
import { X } from '../components/XRay'
import { leads, computeScore, stageOf, track } from '../lib/leads'
import { toast } from '../components/toast'
import { hankin, pathOf } from '../zellige/ornament'

/** The brief as a star: every answer sets one quarter of it. Four answers, one finished piece. */
function BriefStar({ step }: { step: number }) {
  const h = useMemo(() => hankin(8, 1, 67.5), [])
  const quads = useMemo(
    () =>
      [0, 1, 2, 3].map((q) => {
        const a = 2 * q
        const sector = [[0, 0] as [number, number], h.M[a], h.Q[(a + 1) % 8], h.M[(a + 1) % 8], h.Q[(a + 2) % 8], h.M[(a + 2) % 8]]
        return { star: pathOf(sector), kites: [pathOf(h.kites[(a + 1) % 8]), pathOf(h.kites[(a + 2) % 8])] }
      }),
    [h],
  )
  return (
    <svg className={`bstar ${step >= 4 ? 'is-done' : ''}`} viewBox="-1.25 -1.25 2.5 2.5" aria-hidden="true">
      <circle className="bstar__ring" r="1.2" />
      <path className="bstar__poly" d={pathOf(h.V)} />
      {quads.map((q, i) => (
        <g key={i} className={`bstar__q ${i < step ? 'is-set' : i === step ? 'is-on' : ''}`}>
          <path className="bstar__k bstar__k--0" d={q.kites[0]} />
          <path className="bstar__k bstar__k--1" d={q.kites[1]} />
          <path className="bstar__s" d={q.star} />
        </g>
      ))}
      <path className="bstar__line" d={pathOf(h.star)} />
    </svg>
  )
}

type Step = 0 | 1 | 2 | 3 | 4

const QUESTIONS = ['What are we building?', 'Roughly what budget?', 'When does it need to exist?', 'Where do I send the plan?']

export function Contact() {
  const [step, setStep] = useState<Step>(0)
  const [need, setNeed] = useState('')
  const [budget, setBudget] = useState('')
  const [timeline, setTimeline] = useState('')
  const [offer, setOffer] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState('')
  const id = useMemo(() => Math.random().toString(16).slice(2, 6).toUpperCase(), [])

  useEffect(() => {
    const on = (e: Event) => {
      const o = offers.find((x) => x.id === (e as CustomEvent).detail)
      if (o) setOffer(o.name)
    }
    addEventListener('sb:offer', on)
    return () => removeEventListener('sb:offer', on)
  }, [])

  const pick = (setter: (v: string) => void, v: string, next: Step) => {
    setter(v)
    track.flag('formStart', 'Started the project brief')
    window.setTimeout(() => setStep(next), 180)
  }

  const s = leads.get()
  const score = computeScore(s).total
  const stage = stageOf(score).name
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

  const brief = [
    `PROJECT BRIEF · BRIEF-${id}`,
    '',
    `From: ${name || '—'} <${email || '—'}>`,
    `Building: ${need || '—'}`,
    offer ? `Interested in: ${offer}` : null,
    `Budget: ${budget || '—'}`,
    `Timeline: ${timeline || '—'}`,
    msg ? `\nNotes:\n${msg}` : null,
    '',
    `— sent from your portfolio · session lead score ${score} (${stage})`,
  ]
    .filter((l) => l !== null)
    .join('\n')

  const send = () => {
    track.flag('formSent', 'Sent a project brief')
    const subject = `BRIEF-${id} · ${need}${name ? ` · ${name}` : ''}`
    window.location.href = `mailto:${profile.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(brief)}`
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(brief)
      toast('Brief copied — paste it anywhere.', 'accent')
      track.flag('formSent', 'Copied the project brief')
    } catch {
      toast('Clipboard blocked — select the text instead.')
    }
  }
  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email)
      toast(`${profile.email} copied`, 'accent')
    } catch {
      /* ignore */
    }
    track.flag('copyEmail', 'Copied the email address')
  }

  return (
    <section id="contact" className="section contact" data-section="contact" data-label="07 — The close">
      <div className="wrap contact__wrap">
        <div className="contact__left">
          <SectionHead
            n="07"
            ar="الطلب"
            fold={8}
            kicker="The close"
            title={
              <>
                You’ve seen the work.
                <br />
                <em>Commission yours.</em>
              </>
            }
          />
          <p className="contact__lead" data-rv>
            Four questions, thirty seconds. Each answer sets one piece of your brief; you get back a scoped plan — the architecture,
            the revenue angle, a timeline and a fixed price. I read every brief myself.
          </p>
          <div className="contact__direct" data-rv>
            <button className="contact__email" onClick={copyEmail} data-cursor="copy">
              <span className="contact__email-k">or write directly</span>
              <span className="contact__email-v">{profile.email}</span>
            </button>
            <div className="contact__socials">
              {profile.socials
                .filter((x) => x.href)
                .map((x) => (
                  <a key={x.label} href={x.href} target="_blank" rel="noreferrer" data-cursor="open">
                    {x.label} ↗
                  </a>
                ))}
              {profile.whatsapp && (
                <a href={`https://wa.me/${profile.whatsapp}`} target="_blank" rel="noreferrer" data-cursor="open">
                  WhatsApp ↗
                </a>
              )}
            </div>
          </div>
        </div>

        <X
          title="Qualification as UX"
          note="A form that feels like a conversation. One question per screen lowers effort; chips beat empty fields; budget comes second, after commitment. And the brief it produces saves both of us a discovery call."
          place="tl"
          className="contact__right"
        >
          <div className="brief" data-rv>
            <div className="brief__top">
              <span className="brief__id">BRIEF-{id}</span>
              <div className="brief__steps" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className={i < step ? 'is-done' : i === step ? 'is-on' : ''} />
                ))}
              </div>
              <span className="brief__count">{step < 4 ? `piece ${step + 1} / 4` : 'sealed'}</span>
              <BriefStar step={step} />
            </div>

            {step < 4 && (
              <div className="brief__q" key={step}>
                <h3>{QUESTIONS[step]}</h3>
                {step === 0 && (
                  <div className="chips chips--lg">
                    {contact.needs.map((n) => (
                      <button key={n} className={`chip ${need === n ? 'is-on' : ''}`} onClick={() => pick(setNeed, n, 1)}>
                        {n}
                      </button>
                    ))}
                  </div>
                )}
                {step === 1 && (
                  <div className="chips chips--lg">
                    {contact.budgets.map((n) => (
                      <button key={n} className={`chip ${budget === n ? 'is-on' : ''}`} onClick={() => pick(setBudget, n, 2)}>
                        {n}
                      </button>
                    ))}
                  </div>
                )}
                {step === 2 && (
                  <div className="chips chips--lg">
                    {contact.timelines.map((n) => (
                      <button key={n} className={`chip ${timeline === n ? 'is-on' : ''}`} onClick={() => pick(setTimeline, n, 3)}>
                        {n}
                      </button>
                    ))}
                  </div>
                )}
                {step === 3 && (
                  <form
                    className="brief__form"
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (validEmail) {
                        setStep(4)
                        unlock('commission')
                      }
                    }}
                  >
                    <label className="field">
                      <span>Your name</span>
                      <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Jane from Acme" />
                    </label>
                    <label className="field">
                      <span>Email</span>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email"
                        placeholder="jane@acme.com"
                        required
                      />
                    </label>
                    <label className="field">
                      <span>Anything I should know? (optional)</span>
                      <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={3} placeholder="Link, context, the problem in one line…" />
                    </label>
                    <button className="btn btn--primary" type="submit" disabled={!validEmail}>
                      Generate my brief →
                    </button>
                  </form>
                )}
                {step > 0 && (
                  <button className="brief__back" onClick={() => setStep((s) => (s - 1) as Step)}>
                    ← back
                  </button>
                )}
              </div>
            )}

            {step === 4 && (
              <div className="brief__done">
                <p className="brief__sealed">
                  <b>Every piece is set.</b> Your brief is cut and sealed — send it, and the plan comes back from me, not a bot.
                </p>
                <pre className="brief__pre">{brief}</pre>
                <div className="btnrow">
                  <button className="btn btn--primary" onClick={send} data-cursor="send">
                    Send it via email →
                  </button>
                  <button className="btn btn--ghost" onClick={copy}>
                    Copy brief
                  </button>
                  <button className="brief__back" onClick={() => setStep(3)}>
                    ← edit
                  </button>
                </div>
              </div>
            )}

            {step < 4 && (need || budget || timeline) && (
              <div className="brief__summary">
                {[need, offer, budget, timeline].filter(Boolean).map((x) => (
                  <span key={x}>{x}</span>
                ))}
              </div>
            )}
          </div>
        </X>
      </div>
    </section>
  )
}
