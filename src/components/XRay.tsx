import type { CSSProperties, ElementType, ReactNode } from 'react'

/**
 * X-RAY annotation. Wraps any element; when X-Ray mode is on (press X),
 * a callout reveals the persuasion / architecture decision behind it.
 */
export function X({
  title,
  note,
  place = 'tr',
  children,
  className = '',
  style,
  as: Tag = 'div',
}: {
  title: string
  note: string
  place?: 'tr' | 'tl' | 'br' | 'bl' | 'r' | 'in' | 'it'
  children: ReactNode
  className?: string
  style?: CSSProperties
  as?: ElementType
}) {
  return (
    <Tag className={`xr ${className}`} data-place={place} style={style}>
      {children}
      <aside className="xr-note" aria-hidden="true">
        <span className="xr-note__k">{title}</span>
        <span className="xr-note__b">{note}</span>
      </aside>
    </Tag>
  )
}
