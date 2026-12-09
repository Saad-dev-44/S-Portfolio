/** The three sites, each its own chunk. Loaded components are kept in a store so a switch never suspends. */
import type { ComponentType } from 'react'
import { createStore } from '@/lib/store'
import type { IdentityId } from '@/lib/identity'

const LOADERS: Record<IdentityId, () => Promise<{ default: ComponentType }>> = {
  human: () => import('@/sites/human/HumanSite'),
  psycho: () => import('@/sites/psycho/PsychoSite'),
  alien: () => import('@/sites/alien/AlienSite'),
}

export const sites = createStore<Partial<Record<IdentityId, ComponentType>>>({})

export async function loadSite(id: IdentityId) {
  if (sites.get()[id]) return
  const m = await LOADERS[id]()
  sites.set({ [id]: m.default })
}

/** Warm the other two once the browser is idle, so the first switch is instant. */
export function preloadSites(except: IdentityId) {
  const go = () => (Object.keys(LOADERS) as IdentityId[]).filter((x) => x !== except).forEach((x) => void loadSite(x))
  const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number })
    .requestIdleCallback
  if (ric) ric(go, { timeout: 4000 })
  else window.setTimeout(go, 2500)
}
