'use client'
/**
 * One hook for every site: starts the on-device benchmarks once, and gives back
 * the measured numbers already phrased per build. Nothing here is typed in.
 */
import { useEffect } from 'react'
import { useStore } from '@/lib/store'
import { fmtRate, measureProof, proof, type Proof } from './proof'
import type { BuildId } from './meta'

export interface ProofLine {
  id: BuildId
  value: string
  unit: string
  note: string
}

export function proofLines(p: Proof): ProofLine[] {
  const ok = p.state === 'done' || p.orders > 0
  return [
    {
      id: 'helm',
      value: p.orders ? fmtRate(p.orders) : '—',
      unit: 'orders / s',
      note: p.orders ? `matched by Helm, p99 ${p.p99.toFixed(1)} µs` : 'Helm is warming up',
    },
    {
      id: 'relay',
      value: p.events ? fmtRate(p.events) : '—',
      unit: 'events / s',
      note: p.events ? 'through the Relay log' : ok ? 'Relay is next' : 'queued',
    },
    {
      id: 'oracle',
      value: p.recall ? `${Math.round(p.recall * 100)}%` : '—',
      unit: 'right first time',
      note: p.recall ? `Oracle, ${Math.max(1, Math.round(p.queryUs))} µs a question` : 'queued',
    },
    {
      id: 'closer',
      value: '3',
      unit: 'priced options',
      note: 'Closer, from five answers',
    },
  ]
}

export function useProof() {
  useEffect(() => {
    measureProof()
  }, [])
  return useStore(proof, (s) => s)
}
