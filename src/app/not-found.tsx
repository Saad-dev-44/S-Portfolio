import Link from 'next/link'

export default function NotFound() {
  return (
    <main style={{ minHeight: '100svh', display: 'grid', placeItems: 'center', padding: '24px' }}>
      <div style={{ textAlign: 'center' }}>
        <p style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: '0.16em', color: 'var(--fg-3)' }}>
          ERROR 404 · THIS PIECE WAS NEVER CUT
        </p>
        <h1
          style={{
            fontFamily: 'var(--serif)',
            fontWeight: 400,
            fontSize: 'clamp(3rem, 8vw, 6rem)',
            letterSpacing: '-0.03em',
            margin: '1rem 0 2rem',
          }}
        >
          You wandered off. <em style={{ color: 'var(--accent)' }}>I noticed.</em>
        </h1>
        <Link href="/" style={{ fontFamily: 'var(--mono)', fontSize: 12, letterSpacing: '0.1em', color: 'var(--fg)' }}>
          ← Back to the workshop
        </Link>
      </div>
    </main>
  )
}
