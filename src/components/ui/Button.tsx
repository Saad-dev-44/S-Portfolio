import type { ReactNode } from 'react'
import Magnetic from './Magnetic'
import styles from './Button.module.css'

type Props = {
  href: string
  children: ReactNode
  variant?: 'solid' | 'ghost'
  external?: boolean
  label?: string
}

export default function Button({ href, children, variant = 'solid', external, label }: Props) {
  return (
    <Magnetic strength={0.28}>
      <a
        href={href}
        className={styles.button}
        data-variant={variant}
        data-cursor="link"
        aria-label={label}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        <span className={styles.fill} aria-hidden="true" />
        <span className={styles.text} data-text={typeof children === 'string' ? children : undefined}>
          <span>{children}</span>
        </span>
        <span className={styles.arrow} aria-hidden="true">
          <Arrow />
        </span>
      </a>
    </Magnetic>
  )
}

export function Arrow({ direction = 'right' }: { direction?: 'right' | 'up-right' | 'down' | 'up' }) {
  const rotate = { right: 0, 'up-right': -45, down: 90, up: -90 }[direction]
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" style={{ transform: `rotate(${rotate}deg)` }}>
      <path d="M1 8h13M9 3l5 5-5 5" stroke="currentColor" strokeWidth="1.1" />
    </svg>
  )
}
