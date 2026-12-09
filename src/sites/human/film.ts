/**
 * The episode's clock. Scroll is the playhead: each scene is a section of the
 * page, and its local progress (0 to 1) drives the camera, the world and the
 * overlays. Mutable on purpose: it changes every frame and React never needs to know.
 */
export type SceneId = 'cold' | 'op' | 'tower' | 'observatory' | 'eyecatch' | 'exchange' | 'bridge' | 'finale' | 'ed'

export const SCENES: { id: SceneId; label: string; part: string; vh: number }[] = [
  { id: 'cold', label: 'Cold open', part: 'Prologue', vh: 200 },
  { id: 'op', label: 'Title', part: 'Opening', vh: 230 },
  { id: 'tower', label: 'The Tower', part: 'Part A', vh: 320 },
  { id: 'observatory', label: 'The Observatory', part: 'Part A', vh: 320 },
  { id: 'eyecatch', label: 'Eyecatch', part: 'Break', vh: 130 },
  { id: 'exchange', label: 'The Exchange', part: 'Part B', vh: 320 },
  { id: 'bridge', label: 'The Bridge', part: 'Part B', vh: 320 },
  { id: 'finale', label: 'One head', part: 'Climax', vh: 260 },
  { id: 'ed', label: 'Credits', part: 'Ending', vh: 0 },
]

export const film = {
  /** index into SCENES */
  scene: 0,
  /** progress inside the current scene, 0..1 */
  u: 0,
  /** progress through the whole page, 0..1 */
  p: 0,
  /** scroll velocity, px per frame, smoothed */
  vel: 0,
  /** set when the scene changed by a jump rather than a glide: the camera cuts */
  cut: 0,
  /** every scene's own progress, so landmarks keep their state after you pass them */
  at: Object.fromEntries(SCENES.map((s) => [s.id, 0])) as Record<SceneId, number>,
  low: false,
  /** the canvas pauses while a sheet covers it */
  paused: false,
}

export const sceneIndex = (id: SceneId) => SCENES.findIndex((s) => s.id === id)

/** a broadcast-style clock for the HUD: the episode is twenty-two minutes long */
export function timecode(p: number) {
  const s = Math.round(p * 22 * 60)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

export const ease = {
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  out: (t: number) => 1 - (1 - t) ** 3,
  in: (t: number) => t * t * t,
}
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
/** progress of x through [a, b], clamped */
export const span = (x: number, a: number, b: number) => clamp01((x - a) / (b - a))
