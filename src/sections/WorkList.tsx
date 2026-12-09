'use client'

import { useEffect, useRef, useState } from 'react'
import type { Project } from '@/content/site'
import { getGsap } from '@/lib/motion'
import ProjectVisual from '@/components/ui/ProjectVisual'
import { Arrow } from '@/components/ui/Button'
import styles from './Work.module.css'

export default function WorkList({ projects }: { projects: Project[] }) {
  const [open, setOpen] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const preview = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLOListElement>(null)

  // Floating preview that trails the cursor across the list.
  useEffect(() => {
    const el = preview.current
    const area = list.current
    if (!el || !area) return
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const { gsap } = getGsap()
    const qx = gsap.quickTo(el, 'x', { duration: 0.7, ease: 'power3.out' })
    const qy = gsap.quickTo(el, 'y', { duration: 0.7, ease: 'power3.out' })
    const qr = gsap.quickTo(el, 'rotation', { duration: 0.9, ease: 'power3.out' })
    let lastX = 0
    const move = (e: PointerEvent) => {
      const r = area.getBoundingClientRect()
      qx(e.clientX - r.left)
      qy(e.clientY - r.top)
      qr(Math.max(-6, Math.min(6, (e.clientX - lastX) * 0.35)))
      lastX = e.clientX
    }
    area.addEventListener('pointermove', move)
    return () => area.removeEventListener('pointermove', move)
  }, [])

  const active = projects.find((p) => p.id === hover)

  return (
    <div className={styles.listWrap}>
      <ol ref={list} className={styles.list} onPointerLeave={() => setHover(null)}>
        {projects.map((p) => {
          const isOpen = open === p.id
          return (
            <li key={p.id} className={styles.item} data-open={isOpen} data-reveal>
              <button
                type="button"
                className={styles.row}
                aria-expanded={isOpen}
                aria-controls={`case-${p.id}`}
                onClick={() => {
                  setOpen(isOpen ? null : p.id)
                  setHover(isOpen ? p.id : null)
                }}
                onPointerEnter={() => setHover(isOpen ? null : p.id)}
                data-cursor-label={isOpen ? 'Close' : 'Open'}
              >
                <span className={styles.rowIdx}>{p.id}</span>
                <span className={styles.rowTitle}>
                  <span className={styles.rowName}>{p.title}</span>
                  <span className={styles.rowKicker}>{p.kicker}</span>
                </span>
                <span className={styles.rowTags}>
                  <span className={styles.pill}>{p.pillar}</span>
                  {p.role.map((r) => (
                    <span key={r} className={styles.tag}>
                      {r}
                    </span>
                  ))}
                </span>
                <span className={`mono ${styles.rowYear}`}>{p.year}</span>
                <span className={styles.rowIcon} aria-hidden="true">
                  <span />
                  <span />
                </span>
              </button>

              <div id={`case-${p.id}`} className={styles.case} role="region" aria-label={`${p.title} case study`}>
                <div className={styles.caseInner}>
                  <div className={styles.caseGrid}>
                    <div className={styles.caseVisual}>
                      <ProjectVisual kind={p.visual} />
                    </div>
                    <div className={styles.caseText}>
                      <p className={styles.caseSummary}>{p.summary}</p>
                      <dl className={styles.caseDl}>
                        <div>
                          <dt className="mono">Challenge</dt>
                          <dd>{p.challenge}</dd>
                        </div>
                        <div>
                          <dt className="mono">Approach</dt>
                          <dd>{p.approach}</dd>
                        </div>
                      </dl>
                    </div>
                  </div>
                  <div className={styles.caseFoot}>
                    <ul className={styles.metrics}>
                      {p.metrics.map((m) => (
                        <li key={m.label}>
                          <span className={styles.metricValue}>{m.value}</span>
                          <span className="mono">{m.label}</span>
                        </li>
                      ))}
                    </ul>
                    <ul className={styles.stack} aria-label="Stack">
                      {p.stack.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </li>
          )
        })}
      </ol>

      <div ref={preview} className={styles.preview} data-visible={!!active} aria-hidden="true">
        <div className={styles.previewInner}>
          {projects.map((p) => (
            <div key={p.id} className={styles.previewSlide} data-active={p.id === hover}>
              <ProjectVisual kind={p.visual} />
              <div className={styles.previewMeta}>
                <span className="mono">{p.metrics[0]?.label}</span>
                <span className={styles.previewValue}>{p.metrics[0]?.value}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <p className={styles.note} data-reveal>
        <span className="mono">Selected engagements available on request</span>
        <a href="#contact" className={styles.noteLink} data-cursor="link">
          Request a full briefing <Arrow direction="up-right" />
        </a>
      </p>
    </div>
  )
}
