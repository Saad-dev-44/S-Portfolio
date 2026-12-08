import { useEffect, useRef, useState } from 'react'
import { thesis } from '../content/profile'
import { SectionHead } from '../components/SectionHead'
import { X } from '../components/XRay'

/** Words light up as the paragraph passes the reading line. Direct DOM writes, no re-renders. */
function ScrollWords({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const tokens = text.split(' ').map((w) => ({ w: w.replace(/\*/g, ''), em: w.startsWith('*') }))

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const spans = Array.from(el.querySelectorAll<HTMLSpanElement>('.sw__w'))
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      spans.forEach((s) => s.classList.add('on'))
      return
    }
    let raf = 0
    const update = () => {
      const r = el.getBoundingClientRect()
      const start = innerHeight * 0.85
      const end = innerHeight * 0.35
      const p = Math.max(0, Math.min(1, (start - r.top) / (start - end + r.height * 0.6)))
      const lit = Math.round(p * spans.length)
      spans.forEach((s, i) => s.classList.toggle('on', i < lit))
    }
    const on = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(update)
    }
    update()
    addEventListener('scroll', on, { passive: true })
    addEventListener('resize', on)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('scroll', on)
      removeEventListener('resize', on)
    }
  }, [])

  return (
    <p className="sw" ref={ref}>
      {tokens.map((t, i) => (
        <span key={i} className={`sw__w ${t.em ? 'sw__w--em' : ''}`}>
          {t.w}{' '}
        </span>
      ))}
    </p>
  )
}

const CIRCLES = [
  { id: '01', cx: 200, cy: 150, label: 'ARCHITECT', lx: 200, ly: 24 },
  { id: '02', cx: 140, cy: 250, label: 'ENGINEER', lx: 22, ly: 362 },
  { id: '03', cx: 260, cy: 250, label: 'OPERATOR', lx: 378, ly: 362 },
]

function Venn({ active, setActive }: { active: string | null; setActive: (s: string | null) => void }) {
  return (
    <svg className="venn" viewBox="0 0 400 390" role="img" aria-label="Venn diagram: Architect, Engineer, Operator — Saad sits at the intersection">
      <defs>
        <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(255,90,31,.55)" strokeWidth="1.2" />
        </pattern>
        <clipPath id="c1">
          <circle cx="200" cy="150" r="112" />
        </clipPath>
        <clipPath id="c2">
          <circle cx="140" cy="250" r="112" />
        </clipPath>
      </defs>
      {/* construction lines */}
      <g className="venn__cons">
        <line x1="200" y1="10" x2="200" y2="380" />
        <line x1="10" y1="217" x2="390" y2="217" />
        <line x1="140" y1="250" x2="260" y2="250" />
        <line x1="200" y1="150" x2="140" y2="250" />
        <line x1="200" y1="150" x2="260" y2="250" />
      </g>
      <g clipPath="url(#c1)">
        <g clipPath="url(#c2)">
          <circle cx="260" cy="250" r="112" fill="url(#hatch)" className="venn__core" />
        </g>
      </g>
      {CIRCLES.map((c) => (
        <g
          key={c.id}
          className={`venn__c ${active === c.id ? 'is-on' : ''} ${active && active !== c.id ? 'is-dim' : ''}`}
          onPointerEnter={() => setActive(c.id)}
          onPointerLeave={() => setActive(null)}
        >
          <circle cx={c.cx} cy={c.cy} r="112" />
          <circle cx={c.cx} cy={c.cy} r="2.5" className="venn__center" />
          <text x={c.lx} y={c.ly} textAnchor={c.lx < 100 ? 'start' : c.lx > 300 ? 'end' : 'middle'}>
            {c.id} · {c.label}
          </text>
        </g>
      ))}
      <g className="venn__me">
        <circle cx="200" cy="217" r="17" />
        <text x="200" y="221" textAnchor="middle">
          S.B.
        </text>
      </g>
      <text x="292" y="132" className="venn__dim">
        r = 112
      </text>
      <line x1="200" y1="150" x2="290" y2="84" className="venn__dimline" />
    </svg>
  )
}

export function Thesis() {
  const [active, setActive] = useState<string | null>(null)
  return (
    <section id="thesis" className="section thesis" data-section="thesis" data-label="01 — The thesis">
      <div className="wrap">
        <SectionHead n="01" kicker="The thesis" title={<>Three jobs. <em>One brain.</em></>} />
        <X
          title="Enemy framing"
          note="Positioning by contrast: name two common failures the reader has already paid for, then stand in the gap between them. The reader picks the category — I fill it."
          place="tr"
        >
          <ScrollWords text={thesis.statement} />
        </X>

        <div className="thesis__grid">
          <div className="thesis__venn" data-rv>
            <Venn active={active} setActive={setActive} />
            <p className="thesis__caption">
              Fig. 02 — Most people are one circle. Some are two. <em>The hatched zone is the job.</em>
            </p>
          </div>
          <div className="thesis__pillars">
            {thesis.pillars.map((p, i) => (
              <article
                key={p.id}
                className={`pillar ${active === p.id ? 'is-on' : ''}`}
                onPointerEnter={() => setActive(p.id)}
                onPointerLeave={() => setActive(null)}
                data-rv
                style={{ ['--d' as string]: `${i * 90}ms` }}
              >
                <div className="pillar__n">{p.id}</div>
                <div className="pillar__body">
                  <div className="pillar__head">
                    <h3>{p.title}</h3>
                    <span className="pillar__tag">{p.tag}</span>
                  </div>
                  <p>{p.body}</p>
                  <ul>
                    {p.points.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
