/** Each lab is its own chunk, loaded the first time someone opens it. #lab-genesis is a shareable link. */
import type { ComponentType } from 'react'
import type { ProjectId } from '@/content/work'
import type { LabTheme } from './lab/theme'
import { createStore } from '@/lib/store'

export interface LabProps {
  theme: LabTheme
  onClose: () => void
  onCommission: () => void
}

export const LOADERS: Record<ProjectId, () => Promise<{ default: ComponentType<LabProps> }>> = {
  simulacra: () => import('./simulacra/SimulacraLab'),
  genesis: () => import('./genesis/GenesisLab'),
  faultlines: () => import('./simulacra/SimulacraLab'),
  crowd: () => import('./simulacra/SimulacraLab'),
}

export const IDS = Object.keys(LOADERS) as ProjectId[]
export const isProject = (x: string): x is ProjectId => (IDS as string[]).includes(x)

const fromHash = (): ProjectId | null => {
  if (typeof location === 'undefined') return null
  const h = location.hash.replace(/^#lab-/, '')
  return isProject(h) ? h : null
}

/** Which lab is open, shared by every site. */
export const labs = createStore<{ open: ProjectId | null; commission: number }>({ open: fromHash(), commission: 0 })

export function openLab(id: ProjectId) {
  const url = new URL(location.href)
  url.hash = `lab-${id}`
  history.replaceState(null, '', url)
  labs.set({ open: id })
}

export function closeLab() {
  const url = new URL(location.href)
  url.hash = ''
  history.replaceState(null, '', url)
  labs.set({ open: null })
}

if (typeof window !== 'undefined') addEventListener('hashchange', () => labs.set({ open: fromHash() }))
