import { useEffect, useRef } from 'react'
import { useStore } from '../lib/store'
import { leads, computeScore, stageOf, insight, track, STAGES } from '../lib/leads'
import { useTween } from '../lib/hooks'
import { mmss, pct } from '../lib/format'

const PARTS = [
  { k: 'engagement', label: 'Engagement', max: 35, how: 'time on page + scroll depth' },
  { k: 'exploration', label: 'Exploration', max: 38, how: 'sections seen + systems touched' },
  { k: 'intent', label: 'Intent', max: 47, how: 'pricing, contact, form, email' },
  { k: 'affinity', label: 'Affinity', max: 23, how: 'terminal, x-ray, blueprint, return visits' },
] as const

const SYSTEM_NAMES: Record<string, string> = {
  funnel: 'Funnel Engine',
  loadlab: 'Load Lab',
  splitmind: 'Split Mind',
  copyforge: 'Copy Forge',
  leadradar: 'Lead Radar',
  thissite: 'This Site',
}

export default function LeadRadar() {
  const s = useStore(leads, (x) => x)
  const { total, parts } = computeScore(s)
  const st = stageOf(total)
  const ins = insight(s, total)
  const shown = useTween(total, 4)
  const feed = useRef<HTMLOListElement>(null)

  useEffect(() => {
    feed.current?.scrollTo({ top: feed.current.scrollHeight, behavior: 'smooth' })
  }, [s.events.length])

  // radar sweep geometry
  const R = 92
  const angle = (shown / 100) * 360

  return (
    <div className="radar">
      <div className="demo__toolbar">
        <span className="status status--accent">
          <span className="led led--accent led--pulse" /> TRACKING YOU · LOCALLY
        </span>
        <button className="btn btn--sm btn--ghost" onClick={() => track.reset()}>
          Wipe my data
        </button>
      </div>

      <div className="radar__grid">
        <div className="radar__left">
          <div className="radar__scope">
            <svg viewBox="-110 -110 220 220" aria-hidden="true">
              <defs>
                <radialGradient id="sweep" cx="0" cy="0" r="1">
                  <stop offset="0" stopColor="rgba(226,169,72,0.0)" />
                  <stop offset="1" stopColor="rgba(226,169,72,0.25)" />
                </radialGradient>
              </defs>
              {[0.25, 0.5, 0.75, 1].map((f) => (
                <circle key={f} r={R * f} className="radar__ring" />
              ))}
              <line x1={-R} x2={R} y1={0} y2={0} className="radar__ring" />
              <line y1={-R} y2={R} x1={0} x2={0} className="radar__ring" />
              <g className="radar__sweep">
                <path d={`M0,0 L0,${-R} A${R},${R} 0 0,1 ${R * Math.sin(Math.PI / 5)},${-R * Math.cos(Math.PI / 5)} Z`} fill="url(#sweep)" />
              </g>
              <path
                d={describeArc(R + 8, 0, Math.min(359.9, Math.max(0.01, angle)))}
                className="radar__score-arc"
              />
              {STAGES.slice(1).map((sg) => {
                const a = ((sg.min / 100) * 360 - 90) * (Math.PI / 180)
                return <line key={sg.name} x1={Math.cos(a) * (R + 3)} y1={Math.sin(a) * (R + 3)} x2={Math.cos(a) * (R + 13)} y2={Math.sin(a) * (R + 13)} className="radar__tick" />
              })}
              {s.demos.map((d, i) => {
                const a = (i / 6) * Math.PI * 2 + 0.6
                const rr = R * (0.35 + 0.1 * i)
                return <circle key={d} cx={Math.cos(a) * rr} cy={Math.sin(a) * rr} r="3" className="radar__blip" />
              })}
            </svg>
            <div className="radar__score">
              <b>{Math.round(shown)}</b>
              <span>{st.name}</span>
            </div>
          </div>
          <div className="radar__stages">
            {STAGES.map((sg) => (
              <span key={sg.name} className={st.name === sg.name ? 'is-on' : total >= sg.min ? 'is-past' : ''}>
                {sg.name}
              </span>
            ))}
          </div>
        </div>

        <div className="radar__right">
          <div className="radar__parts">
            {PARTS.map((p) => {
              const v = parts[p.k]
              return (
                <div key={p.k} className="meter">
                  <div className="meter__top">
                    <span>
                      {p.label} <i>{p.how}</i>
                    </span>
                    <span>+{v}</span>
                  </div>
                  <div className="meter__bar">
                    <span style={{ width: `${Math.min(100, (v / p.max) * 100)}%` }} className="is-accent" />
                  </div>
                </div>
              )
            })}
          </div>

          <div className="radar__facts">
            <div>
              <span>Time</span>
              <b>{mmss(s.elapsed)}</b>
            </div>
            <div>
              <span>Depth</span>
              <b>{pct(s.scrollMax, 0)}</b>
            </div>
            <div>
              <span>Systems</span>
              <b>{s.demos.length}/6</b>
            </div>
            <div>
              <span>Visit</span>
              <b>#{s.visits}</b>
            </div>
          </div>

          <div className="radar__insight">
            <div>
              <span className="panel__k">Inferred persona</span>
              <p>{ins.persona}</p>
            </div>
            <div>
              <span className="panel__k">Next best action (for my sales side)</span>
              <p className="radar__action">{ins.action}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel__k">
          Event stream · {s.events.length} events {s.demos.length > 0 && `· touched: ${s.demos.map((d) => SYSTEM_NAMES[d]).join(', ')}`}
        </div>
        <ol className="feed" ref={feed}>
          {s.events.map((e, i) => (
            <li key={i} className={`feed__${e.kind}`}>
              <span className="feed__t">{mmss(e.t)}</span>
              <span className="feed__l">{e.label}</span>
              <span className="feed__p">{e.pts > 0 ? `+${e.pts}` : e.kind === 'stage' ? '★' : '·'}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="demo__foot">
        <span>0 network requests · 0 cookies · 1 localStorage counter</span>
        <span>the same model, wired to a CRM, tells a sales team who to call today</span>
      </div>
    </div>
  )
}

function describeArc(r: number, start: number, end: number) {
  const toXY = (deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180
    return [Math.cos(a) * r, Math.sin(a) * r]
  }
  const [sx, sy] = toXY(start)
  const [ex, ey] = toXY(end)
  const large = end - start > 180 ? 1 : 0
  return `M${sx.toFixed(2)},${sy.toFixed(2)} A${r},${r} 0 ${large},1 ${ex.toFixed(2)},${ey.toFixed(2)}`
}
