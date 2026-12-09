/**
 * The translator. Text in the DOM is always English: what changes is the face it
 * is drawn in. Switching sweeps a scan line down the screen and every block
 * changes script as the line passes it.
 */
import { os } from './os'

const SWEEP_MS = 900

export function flipScript(english: boolean): Promise<void> {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const blocks = Array.from(document.querySelectorAll<HTMLElement>('.as [data-xs]'))
  const root = document.querySelector<HTMLElement>('.as')
  if (reduce || !root) {
    os.set({ xl: english })
    return Promise.resolve()
  }
  root.classList.add('is-sweeping')
  const vh = innerHeight
  const timers = blocks.map((el) => {
    const y = Math.max(0, Math.min(vh, el.getBoundingClientRect().top))
    return window.setTimeout(
      () => {
        if (english) el.removeAttribute('data-raw')
        else el.setAttribute('data-raw', '')
        el.classList.remove('is-flip')
        void el.offsetWidth
        el.classList.add('is-flip')
      },
      (y / vh) * SWEEP_MS,
    )
  })
  return new Promise((done) => {
    window.setTimeout(() => {
      timers.forEach(clearTimeout)
      root.classList.remove('is-sweeping')
      blocks.forEach((el) => el.classList.remove('is-flip'))
      os.set({ xl: english })
      done()
    }, SWEEP_MS + 80)
  })
}
