import { useEffect, useRef } from 'react'
import { process } from '../content/profile'
import { SectionHead } from '../components/SectionHead'
import { X } from '../components/XRay'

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
      el.querySelectorAll<HTMLElement>('.step').forEach((s, i, all) => s.classList.toggle('is-on', p >= (i + 0.35) / all.length))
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
          kicker="The process"
          title={
            <>
              Blueprint first.
              <br />
              <em>Then concrete.</em>
            </>
          }
          aside={
            <X
              title="Reduce perceived risk"
              note="A named, time-boxed process answers the silent question every buyer has: ‘what happens after I pay?’ Uncertainty kills more deals than price."
              place="bl"
            >
              <p>Four phases, each with something you can hold. No black box, no ‘trust me’ — you see the architecture before a line is written.</p>
            </X>
          }
        />
        <ol className="steps" ref={ref}>
          <span className="steps__line" aria-hidden="true">
            <span />
          </span>
          {process.map((s, i) => (
            <li key={s.n} className="step" data-rv style={{ ['--d' as string]: `${i * 80}ms` }}>
              <span className="step__dot" aria-hidden="true" />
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
