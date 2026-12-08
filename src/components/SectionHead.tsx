import type { ReactNode } from 'react'

export function SectionHead({
  n,
  kicker,
  title,
  sub,
  aside,
}: {
  n: string
  kicker: string
  title: ReactNode
  sub?: ReactNode
  aside?: ReactNode
}) {
  return (
    <header className="shead">
      <div className="shead__k" data-rv>
        <span className="shead__n">§{n}</span>
        <span className="shead__rule" />
        <span>{kicker}</span>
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
