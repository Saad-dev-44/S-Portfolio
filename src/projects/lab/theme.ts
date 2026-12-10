/** The labs are the same work in three hands: steel for the human, blood for the psychopath, deep field for the alien. */
import type { IdentityId } from '@/lib/identity'
import type { Skin } from '@/twin/TwinScene'

export type LabTheme = 'steel' | 'blood' | 'xeno'

export const themeFor = (id: IdentityId): LabTheme => (id === 'human' ? 'steel' : id === 'psycho' ? 'blood' : 'xeno')
export const skinFor = (t: LabTheme): Skin => (t === 'steel' ? 'steel' : t === 'blood' ? 'blood' : 'holo')

export interface Palette {
  bg: string
  fog: string
  ink: string
  dim: string
  faint: string
  accent: string
  accent2: string
  good: string
  bad: string
  warn: string
  /** Light intensity multiplier for scenes. */
  light: number
  dark: boolean
}

export const PALETTES: Record<LabTheme, Palette> = {
  steel: {
    bg: '#eef0f3',
    fog: '#eef0f3',
    ink: '#0f1218',
    dim: '#7d8494',
    faint: '#d7dbe3',
    accent: '#2a55ff',
    accent2: '#6b46ff',
    good: '#10a36a',
    bad: '#e5484d',
    warn: '#e39a0b',
    light: 1,
    dark: false,
  },
  blood: {
    bg: '#050303',
    fog: '#050303',
    ink: '#f3eded',
    dim: '#7a6666',
    faint: '#2a1414',
    accent: '#ff1f1f',
    accent2: '#ff7a1a',
    good: '#f3eded',
    bad: '#ff1f1f',
    warn: '#ff7a1a',
    light: 0.9,
    dark: true,
  },
  xeno: {
    bg: '#05060d',
    fog: '#05060d',
    ink: '#e8ecff',
    dim: '#6f78a8',
    faint: '#1b2040',
    accent: '#8fd8ff',
    accent2: '#d4a6ff',
    good: '#9ff5d8',
    bad: '#ff6f91',
    warn: '#ffd48a',
    light: 0.9,
    dark: true,
  },
}
