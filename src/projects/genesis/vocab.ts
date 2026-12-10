/** The model's alphabet: every character the corpus uses, sorted. */
import { CORPUS } from './corpus'

export const CHARS = [...new Set(CORPUS)].sort()
export const V = CHARS.length
export const enc = (s: string) => [...s].map((c) => CHARS.indexOf(c)).filter((i) => i >= 0)
export const dec = (xs: number[]) => xs.map((i) => CHARS[i]).join('')

/** How a character is drawn when it has no shape of its own. */
export const show = (c: string) => (c === ' ' ? '␣' : c === '\n' ? '↵' : c)

export type Kind = 'vowel' | 'consonant' | 'mark'
export const kind = (c: string): Kind => ('aeiou'.includes(c) ? 'vowel' : /[a-z]/.test(c) ? 'consonant' : 'mark')

/**
 * How far apart the three kinds of character sit in the model's memory,
 * relative to how spread out each kind is. Near 0 at birth; it grows as the
 * model discovers on its own that vowels behave alike.
 */
export function separation(pos: ArrayLike<number>) {
  const groups: Record<Kind, number[]> = { vowel: [], consonant: [], mark: [] }
  CHARS.forEach((c, i) => groups[kind(c)].push(i))
  const cent = (ids: number[]) => {
    const m = [0, 0, 0]
    for (const i of ids) for (let k = 0; k < 3; k++) m[k] += pos[i * 3 + k] / ids.length
    return m
  }
  const cs = (Object.keys(groups) as Kind[]).map((k) => cent(groups[k]))
  let within = 0
  let n = 0
  ;(Object.keys(groups) as Kind[]).forEach((k, g) => {
    for (const i of groups[k]) {
      within += Math.hypot(pos[i * 3] - cs[g][0], pos[i * 3 + 1] - cs[g][1], pos[i * 3 + 2] - cs[g][2])
      n++
    }
  })
  within /= n
  let between = 0
  for (let a = 0; a < 3; a++)
    for (let b = a + 1; b < 3; b++)
      between += Math.hypot(cs[a][0] - cs[b][0], cs[a][1] - cs[b][1], cs[a][2] - cs[b][2]) / 3
  return between / (within || 1)
}
