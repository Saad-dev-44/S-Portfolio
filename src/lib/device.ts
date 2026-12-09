export type Tier = 'high' | 'mobile' | 'fallback'

type NavigatorExtras = Navigator & {
  deviceMemory?: number
  connection?: { saveData?: boolean }
}

function hasWebGL2(): boolean {
  try {
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2')
    const ok = !!gl
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return ok
  } catch {
    return false
  }
}

/**
 * Decide how much 3D this device should get. Called once, client-side only.
 *  - fallback: no WebGL2, reduced motion, data saver or very low-end hardware
 *  - mobile:   touch-first or small screens → lighter geometry, capped DPR
 *  - high:     everything
 */
export function detectTier(): Tier {
  const nav = navigator as NavigatorExtras
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'fallback'
  if (nav.connection?.saveData) return 'fallback'
  if ((nav.hardwareConcurrency ?? 8) <= 2) return 'fallback'
  if ((nav.deviceMemory ?? 8) <= 2) return 'fallback'
  if (!hasWebGL2()) return 'fallback'
  const coarse = window.matchMedia('(pointer: coarse)').matches
  if (coarse || window.innerWidth < 820) return 'mobile'
  return 'high'
}
