import { createElement, type ElementType, type ReactNode } from 'react'

type Props = {
  text: string | string[]
  as?: ElementType
  className?: string
  /** Animate on scroll (default) or as part of the intro sequence. */
  mode?: 'scroll' | 'intro'
  id?: string
}

/**
 * Server-safe text splitter. Renders each word inside a clipping mask so the
 * RevealController can raise the words line by line. Passing an array renders
 * each item as its own line. The full text stays in the DOM for crawlers and
 * screen readers; the masks are purely presentational.
 */
export default function Split({ text, as = 'span', className, mode = 'scroll', id }: Props) {
  const lines = Array.isArray(text) ? text : [text]
  const children: ReactNode[] = lines.map((line, li) => (
    <span key={li} style={{ display: lines.length > 1 ? 'block' : 'inline' }}>
      {line.split(' ').map((word, wi, arr) => (
        <span key={wi}>
          <span className="w">
            <span className="w-i">{word}</span>
          </span>
          {wi < arr.length - 1 ? ' ' : null}
        </span>
      ))}
    </span>
  ))
  return createElement(as, { className, id, 'data-split': mode }, children)
}
