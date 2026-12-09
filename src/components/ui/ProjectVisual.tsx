import type { Project } from '@/content/site'
import styles from './ProjectVisual.module.css'

/**
 * Generated previews — deterministic SVG compositions per project type, so
 * the work list has imagery without shipping a single raster asset.
 * Swap for real screenshots any time: drop an <img> in their place.
 */
export default function ProjectVisual({ kind }: { kind: Project['visual'] }) {
  return (
    <div className={styles.frame}>
      <svg viewBox="0 0 400 260" className={styles.svg} aria-hidden="true">
        <defs>
          <pattern id={`grid-${kind}`} width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M20 0H0V20" fill="none" stroke="rgba(255,255,255,0.045)" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="400" height="260" fill={`url(#grid-${kind})`} />
        {kind === 'stream' && <Stream />}
        {kind === 'eval' && <Eval />}
        {kind === 'orderbook' && <OrderBook />}
        {kind === 'funnel' && <Funnel />}
      </svg>
    </div>
  )
}

const rand = (seed: number) => {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

function Stream() {
  const r = rand(7)
  const lanes = 6
  return (
    <g>
      {Array.from({ length: lanes }, (_, i) => {
        const y = 50 + i * 30
        const hot = i === 2
        return (
          <g key={i}>
            <text x="24" y={y + 3} className={styles.label}>{`P${i}`}</text>
            <line x1="52" x2="300" y1={y} y2={y} stroke="rgba(255,255,255,0.12)" strokeWidth="0.6" />
            <line
              x1="52"
              x2="300"
              y1={y}
              y2={y}
              stroke={hot ? '#d8c3a0' : 'rgba(244,244,246,0.75)'}
              strokeWidth={hot ? 1.6 : 1}
              strokeDasharray={`${2 + Math.floor(r() * 6)} ${6 + Math.floor(r() * 14)}`}
              className={styles.flow}
              style={{ animationDuration: `${hot ? 1.4 : 2.4 + r() * 2}s` }}
            />
            <rect x="314" y={y - 7} width="64" height="14" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="0.6" />
            <rect x="314" y={y - 7} width={hot ? 64 : 14 + r() * 36} height="14" fill={hot ? 'rgba(216,195,160,0.35)' : 'rgba(244,244,246,0.1)'} />
          </g>
        )
      })}
    </g>
  )
}

function Eval() {
  const r = rand(23)
  const cols = 14
  const rows = 8
  return (
    <g>
      {Array.from({ length: rows }, (_, y) =>
        Array.from({ length: cols }, (_, x) => {
          const v = r()
          const fail = v > 0.86
          return (
            <rect
              key={`${x}-${y}`}
              x={40 + x * 23}
              y={36 + y * 23}
              width="19"
              height="19"
              fill={fail ? 'rgba(216,195,160,0.85)' : `rgba(244,244,246,${0.03 + v * 0.22})`}
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="0.5"
            />
          )
        }),
      )}
      <text x="40" y="24" className={styles.label}>ATTACK CLASS × MODEL REVISION</text>
    </g>
  )
}

function OrderBook() {
  const bids: string[] = []
  const asks: string[] = []
  let yb = 210
  let ya = 210
  for (let i = 0; i <= 12; i++) {
    const xb = 200 - i * 14
    const xa = 200 + i * 14
    bids.push(`${xb},${yb}`)
    asks.push(`${xa},${ya}`)
    yb -= 6 + ((i * 7) % 11)
    ya -= 5 + ((i * 5) % 13)
    bids.push(`${xb - 14},${yb + 6 + ((i * 7) % 11)}`)
    asks.push(`${xa + 14},${ya + 5 + ((i * 5) % 13)}`)
  }
  return (
    <g>
      <polyline points={['200,210', ...bids, '32,210'].join(' ')} fill="rgba(244,244,246,0.08)" stroke="rgba(244,244,246,0.7)" strokeWidth="0.9" />
      <polyline points={['200,210', ...asks, '368,210'].join(' ')} fill="rgba(216,195,160,0.12)" stroke="#d8c3a0" strokeWidth="0.9" />
      <line x1="200" x2="200" y1="40" y2="214" stroke="rgba(255,255,255,0.25)" strokeDasharray="2 3" strokeWidth="0.6" />
      <line x1="32" x2="368" y1="214" y2="214" stroke="rgba(255,255,255,0.2)" strokeWidth="0.6" />
      <text x="206" y="50" className={styles.label}>MID</text>
      <text x="32" y="236" className={styles.label}>BID DEPTH</text>
      <text x="318" y="236" className={styles.label}>ASK DEPTH</text>
    </g>
  )
}

function Funnel() {
  const stages = [1, 0.62, 0.34, 0.17, 0.08]
  const names = ['VISIT', 'LEAD', 'QUALIFIED', 'PROPOSAL', 'CLOSED']
  return (
    <g>
      {stages.map((w, i) => {
        const width = 300 * w
        return (
          <g key={i}>
            <rect
              x={200 - width / 2}
              y={40 + i * 38}
              width={width}
              height="24"
              fill={i === stages.length - 1 ? 'rgba(216,195,160,0.8)' : `rgba(244,244,246,${0.06 + i * 0.04})`}
              stroke="rgba(255,255,255,0.15)"
              strokeWidth="0.5"
            />
            <text x="24" y={56 + i * 38} className={styles.label}>
              {names[i]}
            </text>
            <text x="352" y={56 + i * 38} className={styles.label}>
              {`${Math.round(w * 100)}%`}
            </text>
          </g>
        )
      })}
    </g>
  )
}
