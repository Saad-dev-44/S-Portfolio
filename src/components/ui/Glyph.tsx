import type { Pillar } from '@/content/site'

/**
 * Hairline glyphs — one per pillar, drawn in SVG so they stay razor-sharp at
 * any density. Strokes animate on card hover via CSS (see Capabilities).
 */
export default function Glyph({ kind }: { kind: Pillar['glyph'] }) {
  const common = {
    viewBox: '0 0 120 120',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 0.8,
    'aria-hidden': true,
  } as const

  switch (kind) {
    case 'grid':
      // Stacked architectural planes — layers of a system.
      return (
        <svg {...common}>
          {[0, 1, 2].map((i) => (
            <path key={i} data-g d={`M60 ${28 + i * 18} L100 ${48 + i * 18} L60 ${68 + i * 18} L20 ${48 + i * 18} Z`} />
          ))}
          <path data-g d="M60 28 V104 M20 48 V84 M100 48 V84" strokeOpacity="0.4" />
          <circle cx="60" cy="28" r="2" fill="currentColor" data-accent />
        </svg>
      )
    case 'lattice': {
      // A small neural lattice — nodes and weighted edges.
      const layers = [
        [30, 60, 90],
        [20, 47, 73, 100],
        [40, 80],
      ]
      const xs = [22, 60, 98]
      const edges: string[] = []
      layers.forEach((layer, li) => {
        const next = layers[li + 1]
        if (!next) return
        for (const a of layer) for (const b of next) edges.push(`M${xs[li]} ${a} L${xs[li + 1]} ${b}`)
      })
      return (
        <svg {...common}>
          <path data-g d={edges.join(' ')} strokeOpacity="0.45" />
          {layers.flatMap((layer, li) =>
            layer.map((y) => <circle key={`${li}-${y}`} cx={xs[li]} cy={y} r="3" fill="var(--c-obsidian)" />),
          )}
          <circle cx="98" cy="40" r="3" fill="currentColor" data-accent />
        </svg>
      )
    }
    case 'chart': {
      // Candles over a price path — microstructure, sized risk.
      const candles = [
        [18, 70, 52, 82],
        [30, 62, 48, 74],
        [42, 66, 40, 72],
        [54, 50, 34, 60],
        [66, 56, 44, 66],
        [78, 40, 26, 50],
        [90, 32, 18, 44],
        [102, 26, 14, 36],
      ]
      return (
        <svg {...common}>
          <path data-g d="M10 96 H110" strokeOpacity="0.35" />
          {candles.map(([x, open, high, low]) => (
            <g key={x}>
              <path data-g d={`M${x} ${high} V${low}`} />
              <rect x={(x ?? 0) - 3} y={(open ?? 0) - 6} width="6" height="12" fill="var(--c-obsidian)" />
            </g>
          ))}
          <path data-g d="M10 30 H110" strokeDasharray="2 3" strokeOpacity="0.5" />
          <circle cx="102" cy="26" r="2" fill="currentColor" data-accent />
        </svg>
      )
    }
    case 'vector':
    default:
      // Many signals converging into one point — distribution into demand.
      return (
        <svg {...common}>
          {[16, 32, 48, 64, 80, 96].map((y) => (
            <path key={y} data-g d={`M12 ${y} C 56 ${y}, 64 60, 104 60`} strokeOpacity={0.35 + Math.abs(56 - y) / 140} />
          ))}
          <circle cx="104" cy="60" r="3" fill="currentColor" data-accent />
        </svg>
      )
  }
}
