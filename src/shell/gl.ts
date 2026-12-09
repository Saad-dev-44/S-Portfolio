/** Can this device run the 3D layers, and how hard should they work? Decided once per visit. */
let gl: boolean | null = null

export function canGL(): boolean {
  if (gl !== null) return gl
  if (typeof window === 'undefined') return false
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return (gl = false)
  try {
    gl = !!document.createElement('canvas').getContext('webgl2')
  } catch {
    gl = false
  }
  return gl
}

export type Tier = 'high' | 'low'
export function tier(): Tier {
  const n = navigator as Navigator & { deviceMemory?: number }
  const coarse = matchMedia('(pointer: coarse)').matches
  const weak = (n.hardwareConcurrency ?? 8) <= 4 || (n.deviceMemory ?? 8) <= 4
  return coarse || innerWidth < 900 || weak ? 'low' : 'high'
}

export const reducedMotion = () =>
  typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
