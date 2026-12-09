export default function NotFound() {
  return (
    <main style={{ minHeight: '100svh', display: 'grid', placeItems: 'center', position: 'relative', zIndex: 2 }}>
      <div style={{ textAlign: 'center' }}>
        <p className="mono">Error 404</p>
        <h1 style={{ fontFamily: 'var(--f-display)', fontSize: 'var(--t-h2)', letterSpacing: '-0.03em', margin: '1rem 0 2rem' }}>
          Off the map.
        </h1>
        <a href="./" className="mono" style={{ color: 'var(--c-champagne)' }}>
          Return to index →
        </a>
      </div>
    </main>
  )
}
