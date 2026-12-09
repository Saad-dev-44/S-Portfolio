import { contactInfo, profile } from '../content/profile'
import { ui, useStore } from '../lib/store'
import { ACHIEVEMENTS, achievements } from '../lib/achievements'

const NAV = [
  ['The rule', '#thesis'],
  ['The workshop', '#work'],
  ['Arsenal', '#arsenal'],
  ['Mastery', '#mastery'],
  ['Process', '#process'],
  ['Commissions', '#offers'],
  ['Contact', '#contact'],
]

const SECRETS: [string, string][] = [
  ['⌘K  /', 'Terminal'],
  ['X', 'X-Ray mode'],
  ['B', 'Blueprint mode'],
  ['↑↑↓↓←→←→BA', 'Psychopath mode'],
  ['hire()', 'in the console'],
]

export function Footer() {
  const got = useStore(achievements, (s) => s.got.length)
  return (
    <footer className="footer dark">
      <div className="wrap">
        <div className="footer__grid">
          <div className="footer__col">
            <span className="footer__k">Navigate</span>
            {NAV.map(([l, h]) => (
              <a key={h} href={h}>
                {l}
              </a>
            ))}
          </div>
          <div className="footer__col">
            <span className="footer__k">Direct lines</span>
            <a href={`mailto:${contactInfo.email}`}>{contactInfo.email}</a>
            <a href={contactInfo.phoneHref}>{contactInfo.phoneDisplay}</a>
            <a href={contactInfo.whatsappHref} target="_blank" rel="noreferrer">
              WhatsApp ↗
            </a>
            <a href={contactInfo.telegramHref} target="_blank" rel="noreferrer">
              Telegram ↗
            </a>
          </div>
          <div className="footer__col">
            <span className="footer__k">Secrets</span>
            {SECRETS.map(([k, l]) => (
              <span key={k} className="footer__secret">
                <kbd>{k}</kbd> {l}
              </span>
            ))}
            <span className="footer__secret footer__ach">
              <kbd>★ {got}/{ACHIEVEMENTS.length}</kbd> achievements found
            </span>
          </div>
          <div className="footer__col footer__col--cta">
            <span className="footer__k">Status</span>
            <p>
              <span className="led led--ok led--pulse" /> {profile.availability}
            </p>
            <button className="btn btn--ghost btn--sm" onClick={() => ui.set({ terminal: true })}>
              Open the terminal <kbd>⌘K</kbd>
            </button>
          </div>
        </div>
      </div>
      <div className="footer__mark" aria-hidden="true">
        <span>Saad</span>
        <span>Bhalil</span>
      </div>
      <p className="wrap footer__itqan">
        <span className="footer__ar" lang="ar" dir="rtl">
          صُنع بإتقان
        </span>
        <span>
          Made with <i>itqān</i> — the old duty of the craft: whatever you make, make it perfectly.
        </span>
      </p>
      <div className="wrap footer__bottom">
        <span>
          © {new Date().getFullYear()} {profile.name}. Hand-built, line by line — no template, no UI kit.
        </span>
        <span className="footer__build">
          build {process.env.NEXT_PUBLIC_COMMIT} · {profile.location}
        </span>
        <a href="#hero">Back to top ↑</a>
      </div>
    </footer>
  )
}
