import { useEffect, useMemo, useRef } from 'react'
import { process } from '../content/profile'
import { SectionHead } from '../components/SectionHead'
import { X } from '../components/XRay'
import { hankin, pathOf } from '../zellige/ornament'

type Pt = [number, number]
const add = (a: Pt, b: Pt, k = 1): Pt => [a[0] + b[0] * k, a[1] + b[1] * k]
const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]]
const ln = (a: Pt, b: Pt) => `M${a[0].toFixed(3)} ${a[1].toFixed(3)}L${b[0].toFixed(3)} ${b[1].toFixed(3)}`

const CAPS = [
  'Fig. 3 — the polygon, measured',
  'Fig. 4 — rays at θ = 67.5°',
  'Fig. 5 — nine pieces, one rule',
  'Fig. 6 — glazed, set, lit',
]

/** The four stages of one Khatam star — the same four stages as a build. */
function StepFig({ step }: { step: number }) {
  const h = useMemo(() => hankin(8, 1, 67.5), [])
  const { V, M, Q, star, kites } = h
  const P = pathOf(V)

  if (step === 0) {
    // Measure: the polygon, its circle, its inradius and one edge, dimensioned.
    const a = V[4]
    const b = V[5]
    const e = sub(b, a)
    const len = Math.hypot(e[0], e[1])
    const nrm: Pt = [e[1] / len, -e[0] / len]
    const o = M[4][0] * nrm[0] + M[4][1] * nrm[1] > 0 ? 1 : -1
    const off: Pt = [nrm[0] * 0.2 * o, nrm[1] * 0.2 * o]
    const a2 = add(a, off)
    const b2 = add(b, off)
    const lab = add(add(M[4], off), off, 1.05)
    return (
      <>
        <circle className="pf__guide" r="1" pathLength={1} />
        <path className="pf__poly pf__draw" d={P} pathLength={1} />
        <path
          className="pf__thin"
          d={`${ln(add(a, off, 0.25), add(a, off, 1.2))}${ln(add(b, off, 0.25), add(b, off, 1.2))}`}
        />
        <path className="pf__dim pf__draw" d={ln(a2, b2)} pathLength={1} />
        <text className="pf__lab" x={lab[0]} y={lab[1]}>
          a
        </text>
        <path className="pf__acc pf__draw" d={ln([0, 0], M[1])} pathLength={1} />
        <text className="pf__lab pf__lab--acc" x={M[1][0] * 0.5 + 0.08} y={M[1][1] * 0.5 - 0.08}>
          r
        </text>
        <path className="pf__thin" d={`${ln([-0.07, 0], [0.07, 0])}${ln([0, -0.07], [0, 0.07])}`} />
      </>
    )
  }

  if (step === 1) {
    // Draw the rule: from every midpoint, two rays at θ.
    const rays = M.flatMap((m, k) => [Q[k], Q[(k + 1) % 8]].map((q) => ln(m, add(m, sub(q, m), 1.32)))).join('')
    const m0 = M[6]
    const eDir = sub(V[7], V[6])
    const ea = Math.atan2(eDir[1], eDir[0])
    const q = sub(Q[7], m0)
    const qa = Math.atan2(q[1], q[0])
    const rr = 0.26
    const arc = `M${(m0[0] + rr * Math.cos(ea)).toFixed(3)} ${(m0[1] + rr * Math.sin(ea)).toFixed(3)}A${rr} ${rr} 0 0 ${
      Math.sin(qa - ea) > 0 ? 1 : 0
    } ${(m0[0] + rr * Math.cos(qa)).toFixed(3)} ${(m0[1] + rr * Math.sin(qa)).toFixed(3)}`
    const th = (ea + qa) / 2
    return (
      <>
        <path className="pf__poly pf__poly--faint" d={P} />
        <path className="pf__ray pf__draw" d={rays} pathLength={1} />
        {M.map((m, k) => (
          <circle key={k} className="pf__mid" cx={m[0]} cy={m[1]} r="0.045" />
        ))}
        <path className="pf__arc" d={arc} />
        <text className="pf__lab pf__lab--acc" x={m0[0] + 0.42 * Math.cos(th)} y={m0[1] + 0.42 * Math.sin(th) + 0.06}>
          θ
        </text>
      </>
    )
  }

  if (step === 2) {
    // Cut & set: the pieces, lifted apart before they are laid.
    return (
      <>
        <path className="pf__poly pf__poly--faint" d={P} />
        <path className="pf__piece pf__piece--star" d={pathOf(star)} />
        {kites.map((k, i) => {
          const v = V[i]
          return (
            <path
              key={i}
              className="pf__piece pf__lift"
              style={{ ['--x' as string]: v[0] * 0.16, ['--y' as string]: v[1] * 0.16 }}
              d={pathOf(k)}
            />
          )
        })}
      </>
    )
  }

  // Make it sell: glazed, set, lit.
  return (
    <>
      <circle className="pf__glow" r="1.25" />
      {kites.map((k, i) => (
        <path key={i} className={`pf__glaze pf__glaze--${i % 2}`} d={pathOf(k)} />
      ))}
      <path className="pf__glaze pf__glaze--star" d={pathOf(star)} />
      <path className="pf__strap pf__strap--edge" d={`${pathOf(star)}${P}`} />
      <path className="pf__strap" d={`${pathOf(star)}${P}`} />
    </>
  )
}

export function Process() {
  const ref = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let raf = 0
    const update = () => {
      const r = el.getBoundingClientRect()
      const p = Math.max(0, Math.min(1, (innerHeight * 0.75 - r.top) / (r.height + innerHeight * 0.2)))
      el.style.setProperty('--prog', p.toFixed(3))
      el.querySelectorAll<HTMLElement>('.step').forEach((s, i, all) =>
        s.classList.toggle('is-on', p >= (i + 0.35) / all.length),
      )
    }
    const on = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(update)
    }
    update()
    addEventListener('scroll', on, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('scroll', on)
    }
  }, [])

  return (
    <section id="process" className="section process" data-section="process" data-label="05 — The process">
      <div className="wrap">
        <SectionHead
          n="05"
          ar="المنهج"
          fold={7}
          kicker="The process"
          title={
            <>
              Measure twice.
              <br />
              <em>Cut once.</em>
            </>
          }
          aside={
            <X
              title="Reduce perceived risk"
              note="A named, time-boxed process answers the silent question every buyer has: ‘what happens after I pay?’ Uncertainty kills more deals than price."
              place="bl"
            >
              <p>
                The four stages a master cuts a star in — and the four I build in. Each one ends with something you can
                hold: <strong>you see the drawing before a single piece is cut.</strong>
              </p>
            </X>
          }
        />
        <ol className="steps" ref={ref}>
          <span className="steps__line" aria-hidden="true">
            <span />
          </span>
          {process.map((s, i) => (
            <li key={s.n} className="step" data-rv style={{ ['--d' as string]: `${i * 80}ms` }}>
              <svg className={`step__fig pf pf--${i}`} viewBox="-1.4 -1.4 2.8 2.9" aria-hidden="true">
                <circle className="pf__disc" r="1.36" />
                <StepFig step={i} />
              </svg>
              <span className="step__cap">{CAPS[i]}</span>
              <span className="step__n">{s.n}</span>
              <h3>{s.title}</h3>
              <span className="step__time">{s.time}</span>
              <p>{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
