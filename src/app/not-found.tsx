import Link from 'next/link'

export default function NotFound() {
  return (
    <main style={{ minHeight: '100svh', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
      <div>
        <p style={{ fontFamily: 'var(--f-mono)', fontSize: 11, letterSpacing: '0.16em', opacity: 0.6 }}>
          ERROR 404 · NOTHING IS PINNED HERE
        </p>
        <h1
          style={{
            fontFamily: 'var(--f-serif)',
            fontWeight: 400,
            fontSize: 'clamp(3rem, 8vw, 6rem)',
            letterSpacing: '-0.03em',
            margin: '1rem 0 2rem',
          }}
        >
          You wandered off. <em>I noticed.</em>
        </h1>
        <Link href="/" style={{ fontFamily: 'var(--f-mono)', fontSize: 12, letterSpacing: '0.1em', color: 'inherit' }}>
          ← Back to the expert
        </Link>
      </div>
    </main>
  )
}
