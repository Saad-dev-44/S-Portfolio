/**
 * A tiny mutable store shared between the DOM (Lenis, pointer listeners) and
 * the WebGL scene. It is read every frame inside useFrame, so it is a plain
 * object rather than React state: no re-renders, no allocations.
 */
export const experience = {
  /** Normalised pointer, -1..1 on both axes (y up). */
  pointer: { x: 0, y: 0 },
  /** Document scroll progress 0..1 and velocity (px/frame from Lenis). */
  scroll: { progress: 0, velocity: 0, y: 0 },
  /** Per-section anchor positions (document-relative, in px), by scene key. */
  anchors: [] as { key: SceneKey; top: number }[],
  /** Set when the preloader has finished, so the scene can make its entrance. */
  revealed: false,
}

export type SceneKey = 'hero' | 'thesis' | 'capabilities' | 'work' | 'contact'

/** Re-measure the sections the scene choreographs against. */
export function measureAnchors() {
  if (typeof document === 'undefined') return
  const nodes = document.querySelectorAll<HTMLElement>('[data-scene]')
  experience.anchors = Array.from(nodes).map((el) => ({
    key: el.dataset.scene as SceneKey,
    top: el.getBoundingClientRect().top + window.scrollY,
  }))
}
