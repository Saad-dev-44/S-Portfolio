import { identity } from '@/content/site'
import { Arrow } from '@/components/ui/Button'
import styles from './Footer.module.css'

export default function Footer() {
  const year = new Date().getFullYear()
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <p className={styles.word} aria-hidden="true">
          {identity.first}
          <span>{identity.last}</span>
        </p>
        <div className={styles.row}>
          <span className="mono">
            © {year} {identity.name}
          </span>
          <span className="mono">{identity.positioning.join(' · ')}</span>
          <a href="#top" className={styles.top} data-cursor="link">
            <span className="mono">Back to top</span>
            <Arrow direction="up" />
          </a>
        </div>
      </div>
    </footer>
  )
}
