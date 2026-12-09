'use client'
/**
 * The contact form, as he would build it: one lamp, one chair, one question at a time.
 * Nothing is sent until the visitor picks a channel at the end.
 */
import { useEffect, useRef, useState } from 'react'
import { contact, contactInfo } from '@/content/profile'
import { briefLinks, emptyBrief, type Brief } from '@/shell/brief'
import { track } from '@/lib/leads'

type Step =
  | { k: 'need' | 'budget' | 'timeline'; q: string; opts: string[]; aside: string }
  | { k: 'name' | 'company' | 'note'; q: string; ph: string; aside: string; optional?: boolean }

const STEPS: Step[] = [
  { k: 'need', q: 'Sit. What do you need?', opts: contact.needs, aside: 'Take your time. I already know the answer.' },
  {
    k: 'budget',
    q: 'How much are you prepared to spend?',
    opts: contact.budgets,
    aside: 'Be honest. Lies are expensive in here.',
  },
  {
    k: 'timeline',
    q: 'When does it need to be done?',
    opts: contact.timelines,
    aside: 'Everyone says ASAP. Few mean it.',
  },
  { k: 'name', q: 'Your name.', ph: 'First and last', aside: 'For the file.' },
  {
    k: 'company',
    q: 'Who do you work for?',
    ph: 'Company (optional)',
    aside: 'You may decline. I will find out anyway.',
    optional: true,
  },
  {
    k: 'note',
    q: 'Anything else I should know?',
    ph: 'The number you need to move. What has been tried. What went wrong.',
    aside: 'This is where people usually confess.',
    optional: true,
  },
]

export function Interrogation({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [i, setI] = useState(0)
  const [b, setB] = useState<Brief>(emptyBrief)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      d.showModal()
      track.flag('interrogation', 'Entered the interrogation room')
    }
    if (!open && d.open) d.close()
  }, [open])

  const done = i >= STEPS.length
  const q = done ? 'Confession recorded. Choose how it leaves the room.' : STEPS[i].q
  const answer = (k: keyof Brief, v: string) => {
    setB((s) => ({ ...s, [k]: v }))
    setI((x) => x + 1)
  }
  const links = briefLinks(b, 'the interrogation room')
  const step = STEPS[i]

  return (
    <dialog ref={ref} className="ps-int" onClose={onClose} aria-label="Interrogation: send a brief">
      <div className="ps-int__lamp" aria-hidden="true" />
      <button className="ps-int__x" onClick={onClose} aria-label="Leave the room">
        Leave
      </button>
      <div className="ps-int__in">
        <p className="ps-int__meta">
          Interview {String(i + 1).padStart(2, '0')} / {String(STEPS.length).padStart(2, '0')} · tape running
          <i className="ps-rec" aria-hidden="true" />
        </p>
        <h2 className="ps-int__q" aria-live="polite">
          {open && <Typed key={q} text={q} />}
          <span className="ps-caret" aria-hidden="true" />
        </h2>
        {!done && <p className="ps-int__aside">{step.aside}</p>}

        {!done && 'opts' in step && (
          <div className="ps-int__opts">
            {step.opts.map((o) => (
              <button key={o} onClick={() => answer(step.k, o)}>
                {o}
              </button>
            ))}
          </div>
        )}
        {!done && 'ph' in step && (
          <form
            className="ps-int__field"
            onSubmit={(e) => {
              e.preventDefault()
              const v = (new FormData(e.currentTarget).get('v') as string | null)?.trim() ?? ''
              if (!v && !step.optional) return
              answer(step.k, v)
            }}
          >
            {step.k === 'note' ? (
              <textarea name="v" rows={3} placeholder={step.ph} autoFocus />
            ) : (
              <input
                name="v"
                placeholder={step.ph}
                autoFocus
                autoComplete={step.k === 'name' ? 'name' : 'organization'}
              />
            )}
            <button type="submit">{step.optional ? 'Next (or say nothing)' : 'Next'}</button>
          </form>
        )}

        {done && (
          <>
            <pre className="ps-int__file">{links.text}</pre>
            <div className="ps-int__send">
              <a href={links.mail} onClick={() => track.flag('brief-mail', 'Sent a brief by email')}>
                Send by email
              </a>
              <a
                href={links.whatsapp}
                target="_blank"
                rel="noreferrer"
                onClick={() => track.flag('brief-wa', 'Sent a brief on WhatsApp')}
              >
                WhatsApp {contactInfo.phoneDisplay}
              </a>
              <a href={links.telegram} target="_blank" rel="noreferrer">
                Telegram @{contactInfo.telegram}
              </a>
            </div>
          </>
        )}

        {i > 0 && (
          <button className="ps-int__back" onClick={() => setI((x) => Math.max(0, x - 1))}>
            ← Take that back
          </button>
        )}
      </div>
    </dialog>
  )
}

/** The question, typed out a character every 34 ms. Keyed by the text, so a new question starts empty. */
function Typed({ text }: { text: string }) {
  const [n, setN] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? text.length : 0))
  useEffect(() => {
    if (n >= text.length) return
    const t = window.setTimeout(() => setN((x) => x + 1), 34)
    return () => clearTimeout(t)
  }, [n, text])
  return <>{text.slice(0, n)}</>
}
