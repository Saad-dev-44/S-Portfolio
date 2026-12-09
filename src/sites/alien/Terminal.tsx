'use client'
/** For visitors who would rather type. Everything the OS can do, it can do from here. */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { contactInfo, offers, profile } from '@/content/profile'
import { disciplines } from '@/content/site'
import { switchIdentity } from '@/lib/identity'
import { track } from '@/lib/leads'
import { loadSite } from '@/shell/sites'
import { META, TOOL_IDS, type ToolId } from '@/tools/meta'
import { APPS, open, os, transmit, type AppId } from './os'
import { BUILD_IDS, BUILDS, type BuildId } from '@/builds/meta'
import { fmtRate, proof } from '@/builds/proof'
import { flipScript } from './script'

type Line = { k: 'in' | 'out' | 'err' | 'sys'; t: string }

const COMMANDS: Record<string, string> = {
  help: 'this list',
  specimens: 'the four builds, and what they measured on this machine',
  whoami: 'the operator',
  apps: 'list the instruments',
  'open <app>': 'start an app or instrument, e.g. open capacity',
  channels: 'the four disciplines',
  prices: 'engagements and what they cost',
  contact: 'direct lines',
  'brief <message>': 'start a brief with your message in it',
  'translate on|off': 'read the OS in English, or in its own script',
  'human | psycho': 'leave for another build of this site',
  clear: 'wipe the screen',
}

const APP_IDS = Object.keys(APPS) as AppId[]
const NAMES = [...Object.keys(COMMANDS).map((c) => c.split(' ')[0]), 'run', 'ls', 'exit', 'sudo', 'date', 'echo']

const boot: Line[] = [
  { k: 'sys', t: `XENO/OS terminal · operator ${profile.name}` },
  { k: 'sys', t: 'type help, or try: open capacity · prices · brief "we need to scale"' },
]

function run(raw: string): Line[] {
  const cmd = raw.trim()
  if (!cmd) return []
  const [head, ...rest] = cmd.split(/\s+/)
  const arg = rest.join(' ').replace(/^["']|["']$/g, '')
  const c = head.toLowerCase()
  const out = (t: string): Line => ({ k: 'out', t })
  switch (c) {
    case 'help':
      return Object.entries(COMMANDS).map(([k, v]) => out(`${k.padEnd(18)} ${v}`))
    case 'whoami':
      return [out(profile.name), out(profile.role), out(`${profile.location} · ${profile.availability}`)]
    case 'ls':
    case 'apps':
      return TOOL_IDS.map((t) => out(`${t.padEnd(11)} ${META[t].name.padEnd(28)} ${META[t].pillar}`))
    case 'specimens':
    case 'builds':
    case 'proof': {
      const p = proof.get()
      return [
        ...BUILD_IDS.map((b) => out(`${b.padEnd(11)} ${BUILDS[b].name.padEnd(10)} ${BUILDS[b].line}`)),
        out(''),
        out(
          p.orders
            ? `measured here: ${fmtRate(p.orders)} orders/s · ${fmtRate(p.events)} events/s · recall@1 ${Math.round(p.recall * 100)}%`
            : 'measurements still running. try again in a few seconds',
        ),
        out('open helm · open oracle · open relay · open closer'),
      ]
    }
    case 'open':
    case 'run': {
      const id = arg.toLowerCase()
      if ((TOOL_IDS as string[]).includes(id)) {
        open(`tool:${id as ToolId}`)
        return [out(`started ${META[id as ToolId].name}`)]
      }
      if ((BUILD_IDS as string[]).includes(id)) {
        open(`build:${id as BuildId}`)
        return [out(`specimen ${BUILDS[id as BuildId].name} is awake`)]
      }
      if ((APP_IDS as string[]).includes(id)) {
        open(id as AppId)
        return [out(`started ${APPS[id as AppId].title}`)]
      }
      return [{ k: 'err', t: `no app called "${arg}". try: apps` }]
    }
    case 'channels':
      return disciplines.map((d) => out(`ch ${d.n}  ${d.name.padEnd(22)} ${d.level.padEnd(10)} ${d.promise}`))
    case 'price':
    case 'prices':
      track.flag('offers', 'Looked at pricing')
      return offers.map((o) => out(`${o.name.padEnd(22)} ${o.price.padStart(7)}  ${o.cadence}`))
    case 'contact':
      return [
        out(`email     ${contactInfo.email}`),
        out(`phone     ${contactInfo.phoneDisplay} (WhatsApp too)`),
        out(`telegram  @${contactInfo.telegram}`),
      ]
    case 'brief':
    case 'transmit':
      transmit(arg ? { note: arg } : null)
      return [out('transmit window open. your message is already in it.')]
    case 'translate':
      if (arg !== 'on' && arg !== 'off') return [{ k: 'err', t: 'translate on, or translate off' }]
      void flipScript(arg === 'on')
      return [out(arg === 'on' ? 'translator engaged' : 'translator off. hover anything to decode it.')]
    case 'human':
    case 'psycho':
    case 'exit':
      void switchIdentity(c === 'psycho' ? 'psycho' : 'human', undefined, () =>
        loadSite(c === 'psycho' ? 'psycho' : 'human'),
      )
      return [out('leaving the ship…')]
    case 'sudo':
      if (/hire\s+saad/i.test(arg)) {
        transmit({ note: 'We want to hire you.' })
        return [out('permission granted. opening a channel.')]
      }
      return [{ k: 'err', t: 'nice try.' }]
    case 'date':
      return [out(new Date().toString())]
    case 'echo':
      return [out(arg)]
    default:
      return [{ k: 'err', t: `${head}: not a command here. type help` }]
  }
}

export function Terminal() {
  const [lines, setLines] = useState<Line[]>(boot)
  const [v, setV] = useState('')
  const hist = useRef<string[]>([])
  const at = useRef(-1)
  const end = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [lines])

  const submit = () => {
    const cmd = v
    setV('')
    at.current = -1
    if (cmd.trim()) hist.current.unshift(cmd)
    track.flag('terminal', 'Used the terminal')
    if (cmd.trim().toLowerCase() === 'clear') return setLines([])
    const result = run(cmd) // side effects (opening windows) happen here, never inside a state updater
    setLines((l) => [...l, { k: 'in' as const, t: cmd }, ...result].slice(-200))
    os.set((s) => ({ pulse: s.pulse + 1 }))
  }

  const key = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') submit()
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      const h = hist.current
      at.current = Math.max(-1, Math.min(h.length - 1, at.current + (e.key === 'ArrowUp' ? 1 : -1)))
      setV(at.current < 0 ? '' : h[at.current])
    } else if (e.key === 'Tab') {
      e.preventDefault()
      const parts = v.split(' ')
      const pool = parts.length > 1 ? [...TOOL_IDS, ...APP_IDS] : NAMES
      const last = parts[parts.length - 1].toLowerCase()
      const hits = pool.filter((p) => p.startsWith(last))
      if (hits.length === 1) setV([...parts.slice(0, -1), hits[0]].join(' ') + (parts.length > 1 ? '' : ' '))
      else if (hits.length > 1) setLines((l): Line[] => [...l, { k: 'sys', t: hits.join('   ') }])
    }
  }

  return (
    <div className="as-term" onClick={() => input.current?.focus()}>
      <div className="as-term__out" role="log" aria-live="polite">
        {lines.map((l, i) => (
          <p key={i} className={`is-${l.k}`}>
            {l.k === 'in' && <span aria-hidden="true">› </span>}
            {l.t}
          </p>
        ))}
        <div ref={end} />
      </div>
      <label className="as-term__in">
        <span aria-hidden="true">›</span>
        <span className="sr-only">Command</span>
        <input
          ref={input}
          data-autofocus
          value={v}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={key}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          enterKeyHint="send"
        />
      </label>
    </div>
  )
}
