/** What every site shares: the ways to reach me, and the hook that answers "Build this for me" in a lab. */
import { useEffect, type RefObject } from 'react'
import { contactInfo } from '@/content/profile'
import { labs } from '@/projects/registry'

export const CHANNELS = [
  { id: 'email', k: 'Email', v: contactInfo.email, href: `mailto:${contactInfo.email}` },
  { id: 'phone', k: 'Phone · WhatsApp', v: contactInfo.phoneDisplay, href: contactInfo.whatsappHref },
  { id: 'telegram', k: 'Telegram', v: `@${contactInfo.telegram}`, href: contactInfo.telegramHref },
] as const

/** When a lab's "Build this for me" is pressed, bring the contact section into view. */
export function useCommission(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    let seen = labs.get().commission
    return labs.subscribe(() => {
      const c = labs.get().commission
      if (c !== seen) {
        seen = c
        window.setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350)
      }
    })
  }, [ref])
}

export const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
