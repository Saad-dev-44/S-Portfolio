'use client'
/**
 * The architect's plan of the palace, drawn to scale down the right edge:
 * the gate, every portal, every vitrine, the last room — and a red dot where
 * you are standing. Click a room to walk there.
 */
import { useEffect, useRef } from 'react'
import { useStore } from '../lib/store'
import { scrollToId } from '../lib/scroll'
import { world, worldUi } from './state'
import { setSound } from './sound'
import { Z_START } from './rail'

const H = 340
const W = 34

export function Plan() {
  const rail = useStore(worldUi, (s) => s.rail)
  const sound = useStore(worldUi, (s) => s.sound)
  const narrator = useStore(worldUi, (s) => s.narrator)
  const dot = useRef<SVGGElement>(null)
  const zEnd = rail ? rail.zRoom - 5.5 : -300
  const span = Z_START + 4 - zEnd
  const yOf = (z: number) => ((Z_START + 4 - z) / span) * H

  useEffect(() => {
    let raf = 0
    const tick = () => {
      const g = dot.current
      if (g) g.setAttribute('transform', `translate(0 ${(((Z_START + 4 - world.camZ) / span) * H).toFixed(1)})`)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [span])

  if (!rail) return null
  const portals: number[] = []
  for (let z = -6; z > rail.zRoom + 9; z -= 9) portals.push(z)

  return (
    <nav className="plan" aria-label="Plan of the palace">
      <div className="plan__k">Plan · {Math.round(span)} m</div>
      <div className="plan__body">
        <svg width={W} height={H + 2} viewBox={`-${W / 2} -1 ${W} ${H + 2}`} aria-hidden="true">
          {/* walls */}
          <line x1={-6} x2={-6} y1={0} y2={H} className="plan__wall" />
          <line x1={6} x2={6} y1={0} y2={H} className="plan__wall" />
          {/* the gate */}
          <line x1={-6} x2={6} y1={yOf(0)} y2={yOf(0)} className="plan__gate" />
          {portals.map((z) => (
            <g key={z} transform={`translate(0 ${yOf(z).toFixed(1)})`} className="plan__portal">
              <line x1={-6} x2={-2.3} y1={0} y2={0} />
              <line x1={2.3} x2={6} y1={0} y2={0} />
            </g>
          ))}
          {rail.systems.map((s, i) => (
            <circle key={s.id} cx={i % 2 ? 3.6 : -3.6} cy={yOf(s.z)} r={1.1} className="plan__vit" />
          ))}
          {/* the last room: table and the end wall */}
          <rect x={-1.6} y={yOf(rail.zRoom) - 0.8} width={3.2} height={1.6} className="plan__table" />
          <line x1={-6} x2={6} y1={yOf(rail.zRoom - 5)} y2={yOf(rail.zRoom - 5)} className="plan__gate" />
          <g ref={dot}>
            <circle r={2.4} className="plan__me" />
            <path d="M-3.5 -6 L0 -1.8 L3.5 -6" className="plan__cone" />
          </g>
        </svg>
        <ol className="plan__rooms">
          {rail.stations.map((s) => (
            <li key={s.id} style={{ top: `${yOf(s.z).toFixed(1)}px` }}>
              <button onClick={() => scrollToId(s.id)} data-cursor="walk">
                {s.label}
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div className="plan__tg">
        <button aria-pressed={sound} onClick={() => setSound(!sound)} data-cursor={sound ? 'silence' : 'listen'}>
          {sound ? '◉' : '○'} Sound
        </button>
        <button
          aria-pressed={narrator}
          onClick={() => worldUi.set({ narrator: !narrator })}
          data-cursor={narrator ? 'mute' : 'voice'}
        >
          {narrator ? '◉' : '○'} Voice
        </button>
      </div>
    </nav>
  )
}
