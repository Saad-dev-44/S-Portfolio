import type { ReactNode } from 'react'
import { Emblem } from '../zellige/ornament'

export function SectionHead({
  n,
  kicker,
  ar,
  fold = 8,
  title,
  sub,
  aside,
}: {
  n: string
  kicker: string
  /** the section's name in Arabic, set in Kufi — the second voice of the page */
  ar?: string
  /** the emblem's symmetry: every section carries its own star */
  fold?: number
  title: ReactNode
  sub?: ReactNode
  aside?: ReactNode
}) {
  return (
    <header className="shead">
      <div className="shead__k" data-rv>
        <Emblem n={fold} size={26} className="shead__emb emb--spin" />
        <span className="shead__n">{n}</span>
        <span className="shead__rule" />
        <span>{kicker}</span>
        {ar && (
          <span className="shead__ar" lang="ar" dir="rtl">
            {ar}
          </span>
        )}
      </div>
      <div className={`shead__row ${aside ? 'shead__row--split' : ''}`}>
        <h2 className="shead__title" data-rv>
          {title}
        </h2>
        {aside && (
          <div className="shead__aside" data-rv style={{ ['--d' as string]: '120ms' }}>
            {aside}
          </div>
        )}
      </div>
      {sub && (
        <p className="shead__sub" data-rv style={{ ['--d' as string]: '160ms' }}>
          {sub}
        </p>
      )}
    </header>
  )
}
