import { thesis } from '@/content/site'
import SectionHead from '@/components/ui/SectionHead'
import styles from './Thesis.module.css'

export default function Thesis() {
  const words = thesis.statement.split(' ')
  return (
    <section id="thesis" className={styles.section} data-scene="thesis" aria-labelledby="thesis-title">
      <div className="container">
        <SectionHead index={thesis.index} label={thesis.label} aside="Architecture · Intelligence · Distribution" />

        <div className={styles.grid}>
          <div className={styles.side}>
            <p className="mono" data-reveal>
              ( The operating thesis )
            </p>
          </div>

          <div className={styles.main}>
            <h2 id="thesis-title" className={styles.statement} data-scrub>
              {words.map((w, i) => (
                <span key={i}>
                  <span className="sw">{w}</span>
                  {i < words.length - 1 ? ' ' : null}
                </span>
              ))}
            </h2>

            <div className={styles.body}>
              {thesis.body.map((p) => (
                <p key={p.slice(0, 16)} data-reveal>
                  {p}
                </p>
              ))}
            </div>

            <dl className={styles.ledger}>
              {thesis.ledger.map((item) => (
                <div key={item.k} className={styles.ledgerItem} data-reveal>
                  <dt className="mono">{item.k}</dt>
                  <dd>{item.v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  )
}
