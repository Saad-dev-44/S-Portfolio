/**
 * The rail: document scroll → a walk through the palace.
 *
 *   hero        z 16 → −10   the camera walks into the panel, which opens
 *   corridor    z −10 → …    every pixel of scroll is a fixed distance of hall
 *   contact     the walk ends in the last room, at the table
 *
 * Section positions are measured from the DOM (and re-measured when the page
 * re-lays itself out), so each room sits exactly where its section is read.
 */
export const Z_START = 16
export const Z_PASS = -10
export const K = 0.0105 // metres per scrolled pixel in the corridor
export const ROOM_DEPTH = 16

export type Station = { id: string; label: string; y: number; z: number }

export type Rail = {
  vh: number
  yPass: number
  yContact: number
  zContact: number
  zRoom: number
  stations: Station[]
  systems: { id: string; z: number; label: string }[]
  docH: number
}

const top = (el: Element) => el.getBoundingClientRect().top + scrollY

export function zAt(r: Rail, y: number): number {
  if (y <= r.yPass) {
    const t = r.yPass > 0 ? y / r.yPass : 1
    return Z_START + (Z_PASS - Z_START) * t
  }
  if (y <= r.yContact) return Z_PASS - (y - r.yPass) * K
  // the last room: slow down, stop short of the table
  const z = r.zContact - (y - r.yContact) * K * 0.55
  return Math.max(z, r.zRoom + 7.5)
}

/** 0 → 1 as the hero scrolls away: drives the panel opening. */
export function openAt(r: Rail, y: number): number {
  return r.yPass > 0 ? Math.max(0, Math.min(1, y / r.yPass)) : 0
}

export function measure(): Rail {
  const vh = innerHeight
  const q = (s: string) => document.querySelector(s)
  const thesis = q('#thesis')
  const contact = q('#contact')
  const yPass = thesis ? Math.max(vh * 0.6, top(thesis) - vh * 0.25) : vh
  const yContact = contact ? top(contact) - vh * 0.3 : document.documentElement.scrollHeight
  const partial: Rail = {
    vh,
    yPass,
    yContact,
    zContact: 0,
    zRoom: 0,
    stations: [],
    systems: [],
    docH: document.documentElement.scrollHeight,
  }
  partial.zContact = Z_PASS - (yContact - yPass) * K
  partial.zRoom = partial.zContact - ROOM_DEPTH
  const ids: [string, string][] = [
    ['hero', 'Gate'],
    ['thesis', 'The rule'],
    ['range', 'The range'],
    ['work', 'Workshop'],
    ['arsenal', 'Arsenal'],
    ['mastery', 'Mastery'],
    ['process', 'Method'],
    ['offers', 'Commissions'],
    ['contact', 'The table'],
  ]
  for (const [id, label] of ids) {
    const el = document.getElementById(id) ?? q(`[data-section="${id}"]`)
    if (!el) continue
    const y = id === 'hero' ? 0 : top(el)
    partial.stations.push({ id, label, y, z: zAt(partial, y + vh * 0.3) })
  }
  document.querySelectorAll<HTMLElement>('article.sys').forEach((el) => {
    partial.systems.push({ id: el.id, z: zAt(partial, top(el) + vh * 0.5) - 9, label: el.dataset.label ?? el.id })
  })
  return partial
}
