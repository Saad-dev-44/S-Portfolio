'use client'
/** The panel's controls when it stands in the palace: the same verbs as Fig. 1. */
import { useStore } from '../lib/store'
import { num } from '../lib/format'
import { relay, setMode, worldUi } from './state'

export function HeroControls() {
  const mode = useStore(worldUi, (s) => s.mode)
  const pieces = useStore(worldUi, (s) => s.pieces)
  const cut = useStore(worldUi, (s) => s.cut)
  const facets = useStore(worldUi, (s) => s.facets)
  return (
    <div className="asm__bar wctl">
      <div className="asm__seg" role="group" aria-label="View">
        <button
          className={mode === 'assembled' ? 'is-on' : ''}
          aria-pressed={mode === 'assembled'}
          onClick={() => setMode('assembled')}
          data-cursor="assemble"
        >
          Assembled
        </button>
        <button
          className={mode === 'exploded' ? 'is-on' : ''}
          aria-pressed={mode === 'exploded'}
          onClick={() => setMode('exploded')}
          data-cursor="explode"
        >
          Exploded <kbd>E</kbd>
        </button>
      </div>
      <button className="asm__relay" onClick={relay} data-cursor="re-lay">
        ↻ Re-lay
      </button>
      <span className="asm__count">
        {pieces ? (
          <>
            <b>{num(pieces)}</b> pieces · {num(cut)} cut to the arch · {num(facets)} facets
          </>
        ) : (
          'computing pieces…'
        )}
      </span>
    </div>
  )
}
