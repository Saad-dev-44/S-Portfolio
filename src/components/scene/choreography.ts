import { experience, type SceneKey } from '@/lib/experience'

/**
 * One pose per section. The monolith damps toward the pose of whatever section
 * is under the viewport's centre line, blending into the next one as that
 * section approaches — a single continuous object travelling through the page.
 */
export type Pose = {
  x: number
  y: number
  z: number
  scale: number
  tiltX: number
  tiltZ: number
  /** Superellipsoid exponent: 2 = pebble, 8 = near-cube monolith. */
  k: number
  twist: number
  amp: number
  dim: number
  rings: number
  ringTilt: number
}

const POSES: Record<SceneKey, Pose> = {
  hero: { x: 1.55, y: 0.05, z: 0, scale: 1, tiltX: 0.08, tiltZ: -0.06, k: 6, twist: 0.35, amp: 0.035, dim: 1, rings: 1, ringTilt: 1.2 },
  thesis: { x: -2.45, y: 0.05, z: -0.4, scale: 0.78, tiltX: -0.12, tiltZ: 0.14, k: 2.6, twist: 0.9, amp: 0.1, dim: 0.85, rings: 0.55, ringTilt: 0.5 },
  capabilities: { x: 0.35, y: 0.15, z: -2.4, scale: 1.05, tiltX: 0.25, tiltZ: 0, k: 5.5, twist: 1.6, amp: 0.03, dim: 0.42, rings: 0.35, ringTilt: 1.55 },
  work: { x: 2.7, y: -0.35, z: -2.2, scale: 0.68, tiltX: 0, tiltZ: -0.2, k: 2.2, twist: 0.2, amp: 0.12, dim: 0.3, rings: 0.4, ringTilt: 0.9 },
  contact: { x: 1.8, y: 0.05, z: -0.3, scale: 0.86, tiltX: 0.1, tiltZ: 0.05, k: 4.5, twist: -0.5, amp: 0.05, dim: 1, rings: 1, ringTilt: 1.35 },
}

const KEYS = Object.keys(POSES.hero) as (keyof Pose)[]

const smooth = (a: number, b: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}

/** Writes the target pose for the current scroll position into `out`. */
export function samplePose(out: Pose, viewportH: number, aspect: number) {
  const anchors = experience.anchors
  const mid = experience.scroll.y + viewportH * 0.5

  let from: Pose = POSES.hero
  let to: Pose = POSES.hero
  let t = 0

  if (anchors.length > 0) {
    let i = 0
    for (let j = 0; j < anchors.length; j++) {
      const a = anchors[j]
      if (a && a.top <= mid) i = j
    }
    const cur = anchors[i]
    const next = anchors[i + 1]
    if (cur) {
      from = POSES[cur.key]
      to = from
      if (next) {
        to = POSES[next.key]
        const span = Math.max(1, next.top - cur.top)
        t = smooth(0.5, 1, (mid - cur.top) / span)
      }
    }
  }

  for (const key of KEYS) out[key] = from[key] + (to[key] - from[key]) * t
  const heroWeight = (from === POSES.hero ? 1 - t : 0) + (to === POSES.hero ? t : 0)

  // Narrow viewports: pull the object to centre, lift it, push it back.
  const narrow = Math.min(1, Math.max(0, (aspect - 0.6) / 1.0))
  out.x *= 0.15 + 0.85 * narrow
  if (aspect < 1) {
    // Portrait: the object becomes a backdrop above the copy, quieter once
    // the reader leaves the hero so text always wins.
    out.scale *= 0.78
    out.y += 0.75
    out.z -= 1.4
    out.dim *= 0.35 + 0.55 * heroWeight
  }
}

export const createPose = (): Pose => ({ ...POSES.hero })
