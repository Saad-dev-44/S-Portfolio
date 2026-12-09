import { useEffect } from 'react'
import { useStore } from '../lib/store'
import { ACHIEVEMENTS, achievements, dismiss } from '../lib/achievements'
import { Emblem } from '../zellige/ornament'

/** Game-style unlock card: one medal at a time, queued. */
export function Medals() {
  const cur = useStore(achievements, (s) => s.queue[0])
  const got = useStore(achievements, (s) => s.got.length)
  useEffect(() => {
    if (!cur) return
    const t = window.setTimeout(dismiss, 4300)
    return () => clearTimeout(t)
  }, [cur])
  if (!cur) return null
  const a = ACHIEVEMENTS.find((x) => x.id === cur)!
  return (
    <div className="medal dark" key={cur} role="status" aria-live="polite" onClick={dismiss}>
      <div className="medal__badge">
        <Emblem n={a.fold} size={46} variant="tile" />
      </div>
      <div className="medal__text">
        <span className="medal__k">
          Achievement unlocked · {got}/{ACHIEVEMENTS.length}
        </span>
        <b>{a.title}</b>
        <span>{a.desc}</span>
      </div>
      <span className="medal__shine" aria-hidden="true" />
    </div>
  )
}
