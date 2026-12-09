'use client'

import { useEffect, useState } from 'react'
import styles from './CopyButton.module.css'

/** One-click copy with a quiet confirmation. */
export default function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const t = window.setTimeout(() => setCopied(false), 1800)
    return () => window.clearTimeout(t)
  }, [copied])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = value
      ta.setAttribute('readonly', '')
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
  }

  return (
    <button type="button" className={styles.button} onClick={copy} data-copied={copied} data-cursor="link">
      <span className={styles.labels}>
        <span>{label}</span>
        <span>Copied</span>
      </span>
      <span className="visually-hidden" aria-live="polite">
        {copied ? `${value} copied to clipboard` : ''}
      </span>
    </button>
  )
}
