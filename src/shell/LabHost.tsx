'use client'
/** Any site can open any lab. The lab takes the hand of whoever is showing. */
import { createElement, useEffect, useState, type ComponentType } from 'react'
import { useStore } from '@/lib/store'
import { identity } from '@/lib/identity'
import { closeLab, labs, LOADERS, type LabProps } from '@/projects/registry'
import { themeFor } from '@/projects/lab/theme'
import type { ProjectId } from '@/content/work'

const loaded: Partial<Record<ProjectId, ComponentType<LabProps>>> = {}

export function LabHost() {
  const open = useStore(labs, (s) => s.open)
  const id = useStore(identity, (s) => s.id)
  const [, force] = useState(0)

  useEffect(() => {
    if (!open || loaded[open]) return
    let alive = true
    void LOADERS[open]().then((m) => {
      loaded[open] = m.default
      if (alive) force((n) => n + 1)
    })
    return () => {
      alive = false
    }
  }, [open])

  if (!open) return null
  const C = loaded[open]
  if (!C) return <div className="lab-loading" aria-busy="true" />
  return createElement(C, {
    key: open,
    theme: themeFor(id),
    onClose: closeLab,
    onCommission: (note?: string) => {
      closeLab()
      labs.set((s) => ({ commission: s.commission + 1, note: typeof note === 'string' ? note : '' }))
    },
  })
}
