import { work } from '@/content/site'
import SectionHead from '@/components/ui/SectionHead'
import Split from '@/components/ui/Split'
import WorkList from './WorkList'
import styles from './Work.module.css'

export default function Work() {
  return (
    <section id="work" className={styles.section} data-scene="work" aria-labelledby="work-title">
      <div className="container">
        <SectionHead index={work.index} label={work.label} aside={`${String(work.projects.length).padStart(2, '0')} case studies`} />
        <header className={styles.header}>
          <Split as="h2" id="work-title" className={styles.title} text={work.title} />
          <p className={styles.intro} data-reveal>
            {work.intro}
          </p>
        </header>
        <WorkList projects={work.projects} />
      </div>
    </section>
  )
}
