import styles from './SectionHead.module.css'

type Props = { index: string; label: string; aside?: string }

/** The editorial running head every section opens with. */
export default function SectionHead({ index, label, aside }: Props) {
  return (
    <div className={styles.head}>
      <span className={styles.rule} data-rule aria-hidden="true" />
      <div className={styles.row}>
        <span className="mono">
          <span className={styles.idx}>{index}</span> — {label}
        </span>
        {aside ? <span className="mono">{aside}</span> : null}
      </div>
    </div>
  )
}
