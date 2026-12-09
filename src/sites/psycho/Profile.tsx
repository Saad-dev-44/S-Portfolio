'use client'
/**
 * SUBJECT #2: YOU. Everything this card says is read from your own browser and
 * stays there. It is the point he is making: attention is data, and he pays it.
 */
import { useState } from 'react'
import { useStore } from '@/lib/store'
import { leads } from '@/lib/leads'

type Read = { k: string; v: string }

function readDevice(): Read[] {
  const n = navigator as Navigator & { connection?: { effectiveType?: string }; deviceMemory?: number }
  const ua = navigator.userAgent
  const os = /Mac OS X/.test(ua)
    ? 'macOS'
    : /Windows/.test(ua)
      ? 'Windows'
      : /Android/.test(ua)
        ? 'Android'
        : /iPhone|iPad/.test(ua)
          ? 'iOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'unknown'
  const br = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'a browser'
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  const h = new Date().getHours()
  const when =
    h < 5
      ? 'in the middle of the night'
      : h < 9
        ? 'early, before work'
        : h < 18
          ? 'during working hours'
          : h < 22
            ? 'in the evening'
            : 'late at night'
  const ref = document.referrer ? new URL(document.referrer).hostname : 'typed it in, or a link with no trail'
  return [
    { k: 'Machine', v: `${os}, ${br}, ${matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'}` },
    { k: 'Screen', v: `${screen.width}×${screen.height} at ${devicePixelRatio}×` },
    { k: 'Where', v: tz.replace(/_/g, ' ') },
    { k: 'When', v: when },
    { k: 'Speaks', v: navigator.language },
    { k: 'Came from', v: ref },
    { k: 'Network', v: n.connection?.effectiveType ? `${n.connection.effectiveType} connection` : 'not saying' },
    { k: 'Prefers', v: matchMedia('(prefers-color-scheme: dark)').matches ? 'the dark' : 'the light' },
  ]
}

const mmss = (s: number) => `${Math.floor(s / 60)}m ${String(Math.floor(s % 60)).padStart(2, '0')}s`

export function Profile() {
  const [dev] = useState<Read[]>(readDevice)
  const elapsed = useStore(leads, (s) => s.elapsed)
  const visits = useStore(leads, (s) => s.visits)
  const demos = useStore(leads, (s) => s.demos)
  const flags = useStore(leads, (s) => s.flags)
  const verdict =
    flags['interrogation'] || flags['brief-mail'] || flags['brief-wa']
      ? 'Cooperative. Will likely sign.'
      : demos.length >= 3
        ? 'Thorough. Checks the work before trusting it. Good.'
        : demos.length
          ? 'Curious. Opened an exhibit. Wants proof.'
          : elapsed > 60
            ? 'Watching, not touching. Cautious.'
            : 'Just arrived. Still deciding whether to stay.'

  return (
    <div className="ps-you">
      <h3 className="ps-type">Subject #2 — you</h3>
      <dl>
        {dev.map((d) => (
          <div key={d.k}>
            <dt>{d.k}</dt>
            <dd>{d.v}</dd>
          </div>
        ))}
        <div>
          <dt>Here for</dt>
          <dd>{mmss(elapsed)}</dd>
        </div>
        <div>
          <dt>Visit</dt>
          <dd>{visits > 1 ? `#${visits}. You came back.` : 'first'}</dd>
        </div>
        <div>
          <dt>Exhibits opened</dt>
          <dd>{demos.length ? demos.length : 'none yet'}</dd>
        </div>
      </dl>
      <p className="ps-hand ps-you__verdict">{verdict}</p>
      <p className="ps-you__fine">Read from your own browser. Nothing on this card leaves it.</p>
    </div>
  )
}
