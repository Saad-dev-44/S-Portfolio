/** The labs are the same work in three hands: paper for the human, clinic for the psychopath, deep field for the alien. */
import type { IdentityId } from '@/lib/identity'

export type LabTheme = 'paper' | 'clinic' | 'xeno'

export const themeFor = (id: IdentityId): LabTheme => (id === 'human' ? 'paper' : id === 'psycho' ? 'clinic' : 'xeno')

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
  paper: {
    bg: '#efe8da',
    fog: '#efe8da',
    ink: '#1f1b16',
    dim: '#8c8273',
    faint: '#d8cfbd',
    accent: '#d0432a',
    accent2: '#2f5d8a',
    good: '#2e7d58',
    bad: '#c9341d',
    warn: '#c98a1d',
    light: 1,
    dark: false,
  },
  clinic: {
    bg: '#f2f2f0',
    fog: '#f2f2f0',
    ink: '#0b0b0c',
    dim: '#8a8a8a',
    faint: '#dcdcd8',
    accent: '#e10600',
    accent2: '#0b0b0c',
    good: '#0b0b0c',
    bad: '#e10600',
    warn: '#e10600',
    light: 1.05,
    dark: false,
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
