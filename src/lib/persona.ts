import { createStore, useStore } from './store'
import { personas } from '../content/profile'
import { track } from './leads'

export type Persona = (typeof personas)[number]
export type PersonaId = Persona['id']

const KEY = 'sb.persona'

function initial(): PersonaId {
  try {
    const v = localStorage.getItem(KEY)
    if (v && personas.some((p) => p.id === v)) return v as PersonaId
  } catch {
    /* private mode */
  }
  return 'any'
}

export const personaStore = createStore<{ id: PersonaId; changedAt: number }>({ id: initial(), changedAt: 0 })

export function setPersona(id: PersonaId) {
  personaStore.set({ id, changedAt: Date.now() })
  try {
    if (id === 'any') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, id)
  } catch {
    /* private mode */
  }
  const p = personas.find((x) => x.id === id)!
  if (id !== 'any') track.persona(p.label)
}

export function usePersona(): Persona {
  const id = useStore(personaStore, (s) => s.id)
  return personas.find((p) => p.id === id) ?? personas[0]
}
