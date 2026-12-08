import { profile } from '../content/profile'
import { ui } from '../lib/store'

const NAV = [
  ['The rule', '#thesis'],
  ['The workshop', '#work'],
  ['Arsenal', '#arsenal'],
  ['Mastery', '#mastery'],
  ['Process', '#process'],
  ['Engagements', '#offers'],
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
            <span className="footer__k">Elsewhere</span>
            {profile.socials
              .filter((s) => s.href)
              .map((s) => (
                <a key={s.label} href={s.href} target="_blank" rel="noreferrer">
                  {s.label} ↗
                </a>
              ))}
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
          </div>
          <div className="footer__col">
            <span className="footer__k">Secrets</span>
            {SECRETS.map(([k, l]) => (
              <span key={k} className="footer__secret">
                <kbd>{k}</kbd> {l}
              </span>
            ))}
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
      <div className="wrap footer__bottom">
        <span>
          © {new Date().getFullYear()} {profile.name}. Hand-built, line by line — no template, no UI kit.
        </span>
        <span className="footer__build">
          build {__COMMIT__} · {profile.location}
        </span>
        <a href="#hero">Back to top ↑</a>
      </div>
    </footer>
  )
}
