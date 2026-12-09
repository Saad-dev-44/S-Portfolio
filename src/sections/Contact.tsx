import { contact, contactSection, identity, telegramHref } from '@/content/site'
import SectionHead from '@/components/ui/SectionHead'
import Split from '@/components/ui/Split'
import CopyButton from '@/components/ui/CopyButton'
import LocalTime from '@/components/ui/LocalTime'
import { Arrow } from '@/components/ui/Button'
import styles from './Contact.module.css'

const ext = { target: '_blank', rel: 'noopener noreferrer' } as const

export default function Contact() {
  return (
    <section id="contact" className={styles.section} data-scene="contact" aria-labelledby="contact-title">
      <div className="container">
        <SectionHead index={contactSection.index} label={contactSection.label} aside={identity.availability} />

        <div className={styles.top}>
          <Split as="h2" id="contact-title" className={styles.title} text={contactSection.title} />
          <p className={styles.body} data-reveal>
            {contactSection.body}
          </p>
        </div>

        <ul className={styles.channels}>
          <li className={styles.channel} data-reveal>
            <span className="mono">Email</span>
            <a href={`mailto:${contact.email}`} className={styles.value} data-cursor-label="Write">
              {contact.email}
            </a>
            <span className={styles.actions}>
              <CopyButton value={contact.email} />
              <a href={`mailto:${contact.email}`} className={styles.action} data-cursor="link">
                Write <Arrow direction="up-right" />
              </a>
            </span>
          </li>

          <li className={styles.channel} data-reveal>
            <span className="mono">Phone · WhatsApp</span>
            <a href={contact.phoneHref} className={styles.value} data-cursor-label="Call">
              {contact.phoneDisplay}
            </a>
            <span className={styles.actions}>
              <a href={contact.phoneHref} className={styles.action} data-cursor="link">
                Call <Arrow direction="up-right" />
              </a>
              <a href={contact.whatsappHref} className={styles.action} data-cursor="link" {...ext}>
                WhatsApp <Arrow direction="up-right" />
              </a>
            </span>
          </li>

          <li className={styles.channel} data-reveal>
            <span className="mono">Telegram</span>
            <a href={telegramHref} className={styles.value} data-cursor-label="Open" {...ext}>
              @{contact.telegramHandle}
            </a>
            <span className={styles.actions}>
              <a href={telegramHref} className={styles.action} data-cursor="link" {...ext}>
                Message <Arrow direction="up-right" />
              </a>
            </span>
          </li>
        </ul>

        <div className={styles.meta} data-reveal>
          <p>
            <span className="mono">Based in</span>
            <span>{identity.location}</span>
          </p>
          <p>
            <span className="mono">Local time</span>
            <span>
              <LocalTime />
            </span>
          </p>
          <p>
            <span className="mono">Response</span>
            <span>Within one business day</span>
          </p>
          <p>
            <span className="mono">Engagements</span>
            <span>Remote · worldwide</span>
          </p>
        </div>
      </div>
    </section>
  )
}
