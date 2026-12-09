import { useSyncExternalStore } from 'react'

/** A 20-line global store. No Redux, no Zustand — useSyncExternalStore is enough. */
export interface Store<T> {
  get: () => T
  set: (patch: Partial<T> | ((s: T) => Partial<T>)) => void
  subscribe: (fn: () => void) => () => void
}

export function createStore<T extends object>(initial: T): Store<T> {
  let state = initial
  const subs = new Set<() => void>()
  return {
    get: () => state,
    set: (patch) => {
      const p = typeof patch === 'function' ? patch(state) : patch
      state = { ...state, ...p }
      subs.forEach((f) => f())
    },
    subscribe: (fn) => {
      subs.add(fn)
      return () => subs.delete(fn)
    },
  }
}

export function useStore<T extends object, S>(store: Store<T>, selector: (s: T) => S): S {
  return useSyncExternalStore(store.subscribe, () => selector(store.get()), () => selector(store.get()))
}

/* ── UI state ─────────────────────────────────────────────────────────────── */
export interface UIState {
  xray: boolean
  blueprint: boolean
  terminal: boolean
  section: string
  sectionLabel: string
}

export const ui = createStore<UIState>({
  xray: false,
  blueprint: false,
  terminal: false,
  section: 'hero',
  sectionLabel: 'Index',
})
