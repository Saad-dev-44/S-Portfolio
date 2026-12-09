import { experience } from './experience'

const EVENT = 'sb:intro'

/** Mark the intro as finished and notify listeners (scene, hero, header). */
export function finishIntro() {
  if (experience.revealed) return
  experience.revealed = true
  window.dispatchEvent(new Event(EVENT))
}

/** Run `cb` once the intro has finished (immediately if it already has). */
export function onIntro(cb: () => void): () => void {
  if (experience.revealed) {
    cb()
    return () => undefined
  }
  const handler = () => cb()
  window.addEventListener(EVENT, handler, { once: true })
  return () => window.removeEventListener(EVENT, handler)
}
