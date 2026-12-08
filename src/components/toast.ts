import { createStore } from '../lib/store'

export interface Toast {
  id: number
  text: string
  tone?: 'accent' | 'plain'
}

export const toasts = createStore<{ list: Toast[] }>({ list: [] })
let id = 0

export function toast(text: string, tone: Toast['tone'] = 'plain', ms = 2800) {
  const t = { id: ++id, text, tone }
  toasts.set((s) => ({ list: [...s.list, t].slice(-3) }))
  window.setTimeout(() => toasts.set((s) => ({ list: s.list.filter((x) => x.id !== t.id) })), ms)
}
