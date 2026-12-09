import { capabilities } from '@/content/site'
import SectionHead from '@/components/ui/SectionHead'
import Split from '@/components/ui/Split'
import Glyph from '@/components/ui/Glyph'
import Spotlight from '@/components/ui/Spotlight'
import styles from './Capabilities.module.css'

export default function Capabilities() {
  return (
    <section
      id="capabilities"
      className={styles.section}
      data-scene="capabilities"
      aria-labelledby="capabilities-title"
    >
      <div className="container">
        <SectionHead index={capabilities.index} label={capabilities.label} aside="04 pillars" />

        <header className={styles.header}>
          <Split as="h2" id="capabilities-title" className={styles.title} text={capabilities.title} />
          <p className={styles.intro} data-reveal>
            {capabilities.intro}
          </p>
        </header>

        <Spotlight className={styles.bento}>
          {capabilities.pillars.map((p, i) => (
            <article key={p.id} className={styles.card} data-spot data-reveal data-size={i === 0 || i === 3 ? 'wide' : 'narrow'}>
              <div className={styles.cardTop}>
                <span className={styles.index}>{p.id}</span>
                <span className="mono">{p.short}</span>
              </div>

              <div className={styles.glyph}>
                <Glyph kind={p.glyph} />
              </div>

              <div className={styles.cardBody}>
                <h3 className={styles.cardTitle}>{p.title}</h3>
                <p className={styles.cardText}>{p.body}</p>
              </div>

              <ul className={styles.list}>
                {p.competencies.map((c, ci) => (
                  <li key={c} style={{ transitionDelay: `${ci * 40}ms` }}>
                    <span className={styles.listIdx}>{`${p.id}.${ci + 1}`}</span>
                    {c}
                  </li>
                ))}
              </ul>

              <p className={styles.signal}>
                <span aria-hidden="true">→</span> {p.signal}
              </p>
            </article>
          ))}
        </Spotlight>
      </div>
    </section>
  )
}
