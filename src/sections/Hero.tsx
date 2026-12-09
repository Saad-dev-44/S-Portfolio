import { hero, identity, capabilities } from '@/content/site'
import Split from '@/components/ui/Split'
import Button from '@/components/ui/Button'
import styles from './Hero.module.css'

export default function Hero() {
  return (
    <section id="top" className={styles.hero} data-scene="hero" aria-labelledby="hero-title">
      <div className={`container ${styles.grid}`}>
        <div className={styles.metaRow}>
          <span className="mono" data-intro-reveal>
            ( Portfolio — MMXXVI )
          </span>
          <span className="mono" data-intro-reveal>
            {identity.location}
          </span>
          <span className={`mono ${styles.coords}`} data-intro-reveal>
            {identity.coordinates}
          </span>
        </div>

        <div className={styles.body}>
          <p className={styles.eyebrow} data-intro-reveal>
            <span className={styles.eyebrowRule} />
            <span className="mono">{hero.eyebrow}</span>
          </p>

          <ul className={styles.roles} aria-label="Positioning">
            {identity.positioning.map((role, i) => (
              <li key={role} data-intro-reveal>
                <span className={styles.roleIdx}>{String(i + 1).padStart(2, '0')}</span>
                {role}
              </li>
            ))}
          </ul>

          <p className={styles.lead} data-intro-reveal>
            {hero.lead}
          </p>

          <div className={styles.ctas} data-intro-reveal>
            <Button href="#work">{hero.ctaPrimary}</Button>
            <Button href="#contact" variant="ghost">
              {hero.ctaSecondary}
            </Button>
          </div>
        </div>

        <h1 id="hero-title" className={styles.title}>
          <Split as="span" mode="intro" text={[identity.first, identity.last]} className={styles.titleText} />
          <span className="visually-hidden"> — {identity.positioning.join(', ')}</span>
        </h1>

        <div className={styles.footRow}>
          <a href="#thesis" className={styles.scroll} data-intro-reveal data-cursor="link">
            <span className={styles.scrollTrack}>
              <span className={styles.scrollBead} />
            </span>
            <span className="mono">Scroll to enter</span>
          </a>
          <ol className={styles.pillars} data-intro-reveal>
            {capabilities.pillars.map((p) => (
              <li key={p.id}>
                <span>{p.id}</span>
                {p.short}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
