/**
 * The one object on the Human site's stage, and where scroll wants it.
 * motion.ts writes the pose (scrubbed by ScrollTrigger); Gyro.tsx eases toward it every frame.
 * Plain mutable state on purpose: it changes sixty times a second and React never needs to know.
 */
export const pose = {
  /** world units; the camera sees roughly ±2.8 across and ±1.75 down */
  x: 1.3,
  y: 0.05,
  s: 0.95,
  /** 0 assembled, 1 exploded */
  spread: 0,
  /** which discipline ring faces you; -1 for none */
  focus: -1,
  /** the canvas renders only while this is true */
  on: true,
}

let release: () => void = () => {}
/** Resolves when the intro has lifted (or at once, if there is no intro). */
export const ready = new Promise<void>((r) => (release = r))
export const lift = () => release()
