'use client'

import { useEffect, useState } from 'react'
import { identity } from '@/content/site'

const fmt = () =>
  new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: identity.timezone,
    hour12: false,
  }).format(new Date())

/** Casablanca local time. Renders a stable placeholder on the server. */
export default function LocalTime({ suffix = true }: { suffix?: boolean }) {
  const [time, setTime] = useState<string | null>(null)
  useEffect(() => {
    const update = () => setTime(fmt())
    const first = requestAnimationFrame(update)
    const id = window.setInterval(update, 15_000)
    return () => {
      cancelAnimationFrame(first)
      window.clearInterval(id)
    }
  }, [])
  return (
    <span suppressHydrationWarning>
      {time ?? '--:--'}
      {suffix ? ' GMT+1' : ''}
    </span>
  )
}
