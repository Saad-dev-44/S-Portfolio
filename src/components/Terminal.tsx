import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ACHIEVEMENTS, achievements } from '../lib/achievements'
import { ui, useStore } from '../lib/store'
import { leads, computeScore, stageOf, insight, track } from '../lib/leads'
import { profile, thesis } from '../content/profile'
import { toast } from './toast'
import { scrollToId } from '../lib/scroll'

type Line = { kind: 'in' | 'out' | 'err' | 'sys' | 'acc'; text: string }

const SECTIONS: Record<string, string> = {
  home: 'hero',
  thesis: 'thesis',
  rule: 'thesis',
  work: 'work',
  workshop: 'work',
  proof: 'work',
  arsenal: 'arsenal',
  skills: 'arsenal',
  mastery: 'mastery',
  certificate: 'mastery',
  process: 'process',
  offers: 'offers',
  pricing: 'offers',
  contact: 'contact',
}

const SYSTEMS: [string, string, string][] = [
  ['sys-00', 'sys-zellige', 'Zellige Engine — one geometric rule, live in WebGL2'],
  ['sys-01', 'sys-funnel', 'Funnel Engine — revenue model with live particle flow'],
  ['sys-02', 'sys-loadlab', 'Load Lab — distributed system you can break'],
  ['sys-03', 'sys-splitmind', 'Split Mind — Bayesian A/B testing engine'],
  ['sys-04', 'sys-copyforge', 'Copy Forge — headline scoring engine'],
  ['sys-05', 'sys-leadradar', 'Lead Radar — scoring you, right now'],
  ['sys-06', 'sys-thissite', 'This Site — the architecture of this page'],
  ['sys-07', 'sys-datariver', 'Data River — streaming pipeline, HyperLogLog & Count-Min live'],
  ['sys-08', 'sys-redteam', 'Red Team — attack a guarded model, measure what leaks'],
  ['sys-09', 'sys-risk', 'Risk Engine — size from the invalidation, then 320 futures'],
]

const COMMANDS = [
  'help',
  'whoami',
  'ls',
  'systems',
  'open',
  'run',
  'cd',
  'xray',
  'blueprint',
  'score',
  'hire',
  'contact',
  'stack',
  'manifesto',
  'cat',
  'clear',
  'exit',
  'sudo',
  'date',
  'echo',
  'ping',
  'history',
  'achievements',
]

const go = (id: string) => {
  ui.set({ terminal: false })
  window.setTimeout(() => scrollToId(id), 60)
}

function run(raw: string, history: string[]): Line[] | 'clear' {
  const input = raw.trim()
  if (!input) return []
  const [cmd, ...args] = input.split(/\s+/)
  const arg = args.join(' ').toLowerCase()
  const out = (...t: string[]): Line[] => t.map((text) => ({ kind: 'out', text }))
  const acc = (text: string): Line => ({ kind: 'acc', text })

  switch (cmd.toLowerCase()) {
    case 'help':
      return [
        acc('available commands'),
        ...out(
          '  whoami              who is the expert',
          '  ls                  list sections',
          '  systems             list the ten live systems',
          '  open <name|sys-0N>  jump anywhere  (e.g. open sys-02, open offers)',
          '  xray                toggle X-Ray: see the persuasion architecture',
          '  blueprint           toggle Blueprint mode (try: sudo psychopath)',
          '  score               your live lead score, explained',
          '  achievements        the medals you have unlocked',
          '  stack               what I build with',
          '  manifesto           the thesis, in plain text',
          '  hire                skip to the good part',
          '  clear · exit · history · date · ping',
        ),
      ]
    case 'whoami':
      return [
        acc(profile.name),
        ...out(
          `${profile.role} · ${profile.location}`,
          'Architect, engineer and closer in one person. Builds the system, then the demand that makes it pay.',
          `Status: ${profile.availability}`,
        ),
      ]
    case 'ls':
      return out(
        'hero/  rule/  workshop/  arsenal/  mastery/  process/  offers/  contact/',
        'certificate.pdf  → try `cat certificate.pdf`',
        'systems/  → try `systems`',
      )
    case 'systems':
      return [
        acc('ten live systems — all running in this tab'),
        ...SYSTEMS.map(([k, , d]) => ({ kind: 'out' as const, text: `  ${k}   ${d}` })),
      ]
    case 'open':
    case 'run':
    case 'cd': {
      if (!arg) return [{ kind: 'err', text: `usage: ${cmd} <section|sys-0N>` }]
      const q = arg.toLowerCase().replace(/[\s_-]/g, '')
      const sys = SYSTEMS.find(
        ([k, id, d]) =>
          k === arg ||
          id === arg ||
          q === k.replace('-', '') ||
          q === id.replace('sys-', '') ||
          (q.length > 1 && d.split(' — ')[0].toLowerCase().replace(/\s/g, '').startsWith(q)),
      )
      if (sys) {
        go(sys[1])
        return out(`→ opening ${sys[2].split(' — ')[0]}`)
      }
      const sec = SECTIONS[arg.replace(/\/$/, '')]
      if (sec) {
        go(sec)
        return out(`→ cd ${arg}`)
      }
      return [{ kind: 'err', text: `no such section: ${arg}` }]
    }
    case 'xray': {
      const on = arg === 'on' ? true : arg === 'off' ? false : !ui.get().xray
      ui.set({ xray: on, terminal: false })
      if (on) track.flag('xray', 'Turned on X-Ray mode')
      return out(`x-ray ${on ? 'enabled' : 'disabled'}`)
    }
    case 'blueprint': {
      const on = !ui.get().blueprint
      ui.set({ blueprint: on, terminal: false })
      if (on) track.flag('blueprint', 'Entered Blueprint mode')
      return out(`blueprint ${on ? 'enabled' : 'disabled'}`)
    }
    case 'score': {
      const s = leads.get()
      const { total, parts } = computeScore(s)
      const st = stageOf(total)
      const ins = insight(s, total)
      return [
        acc(`lead score: ${total}/100 — ${st.name} (${st.note})`),
        ...out(
          `  engagement   ${parts.engagement}`,
          `  exploration  ${parts.exploration}`,
          `  intent       ${parts.intent}`,
          `  affinity     ${parts.affinity}`,
          `  persona      ${ins.persona}`,
          `  next action  ${ins.action}`,
          'computed locally. nothing leaves your browser.',
        ),
      ]
    }
    case 'stack':
      return out(
        'architecture  system design · data modeling · APIs · ADRs · caching & queues',
        'engineering   TypeScript · React · Node · PostgreSQL · Canvas · performance',
        'growth        funnels · CRO · Bayesian A/B · analytics · paid acquisition · SEO',
        'data          Kafka · Spark · BigQuery/Snowflake/ClickHouse · dbt · Airflow · Iceberg · CDC · sketches',
        'sales         copywriting · offer design · pricing · CRM pipelines · closing',
      )
    case 'achievements':
    case 'medals': {
      const got = achievements.get().got
      return [
        acc(`achievements: ${got.length}/${ACHIEVEMENTS.length}`),
        ...out(
          ...ACHIEVEMENTS.map((a) =>
            got.includes(a.id) ? `  ✦ ${a.title.padEnd(18)} ${a.desc}` : `  · ${'???'.padEnd(18)} keep exploring`,
          ),
        ),
      ]
    }
    case 'manifesto':
      return out(thesis.statement.replace(/\*/g, ''))
    case 'cat':
      if (arg.includes('cert') || arg.includes('degree') || arg.includes('diploma')) {
        go('mastery')
        return out('→ opening the certificate. every line links to a running system.')
      }
      if (arg.includes('manifesto')) return out(thesis.statement.replace(/\*/g, ''))
      return [{ kind: 'err', text: `cat: ${arg || '?'}: No such file` }]
    case 'hire':
    case 'contact':
      go('contact')
      track.flag('formStart', 'Asked to hire via terminal')
      return out('→ excellent decision. routing you to the brief.')
    case 'sudo':
      if (arg.includes('psycho') || arg.includes('blueprint')) {
        ui.set({ blueprint: true, terminal: false })
        track.flag('blueprint', 'Entered Blueprint mode')
        toast('PSYCHOPATH MODE — every element, measured.', 'accent')
        return out('[sudo] access granted.')
      }
      if (arg.includes('hire')) {
        go('contact')
        return out('[sudo] privilege escalated. you are now a client. probably.')
      }
      if (arg.startsWith('rm')) return [{ kind: 'err', text: 'nice try. this portfolio is immutable infrastructure.' }]
      return [{ kind: 'err', text: 'saad is not in the sudoers file. this incident will be reported (to nobody).' }]
    case 'rm':
      return [{ kind: 'err', text: 'permission denied: this portfolio is immutable infrastructure.' }]
    case 'date':
      return out(new Date().toString())
    case 'echo':
      return out(args.join(' '))
    case 'ping':
      return out('pong — 0ms. we are both inside your browser.')
    case 'history':
      return out(...history.map((h, i) => `  ${String(i + 1).padStart(3)}  ${h}`))
    case 'clear':
      return 'clear'
    case 'exit':
    case 'quit':
      ui.set({ terminal: false })
      return []
    default:
      return [{ kind: 'err', text: `command not found: ${cmd}. try \`help\`` }]
  }
}

const WELCOME: Line[] = [
  { kind: 'sys', text: `saad.sys — interactive shell · ${new Date().toDateString()}` },
  { kind: 'sys', text: 'type `help` to see what this can do. esc to close.' },
]

export function Terminal() {
  const open = useStore(ui, (s) => s.terminal)
  const [lines, setLines] = useState<Line[]>(WELCOME)
  const [value, setValue] = useState('')
  const [hist, setHist] = useState<string[]>([])
  const [hIdx, setHIdx] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) {
      track.flag('terminal', 'Opened the terminal')
      window.setTimeout(() => inputRef.current?.focus(), 30)
    }
  }, [open])

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight })
  }, [lines])

  const submit = () => {
    const res = run(value, hist)
    if (value.trim()) setHist((h) => [...h, value.trim()].slice(-50))
    setHIdx(-1)
    if (res === 'clear') setLines([])
    else setLines((l) => [...l, { kind: 'in', text: value }, ...res])
    setValue('')
  }

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') submit()
    else if (e.key === 'ArrowUp') {
      e.preventDefault()
      const i = hIdx < 0 ? hist.length - 1 : Math.max(0, hIdx - 1)
      if (hist[i] !== undefined) {
        setHIdx(i)
        setValue(hist[i])
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      const i = hIdx < 0 ? -1 : hIdx + 1
      if (i >= hist.length || i < 0) {
        setHIdx(-1)
        setValue('')
      } else {
        setHIdx(i)
        setValue(hist[i])
      }
    } else if (e.key === 'Tab') {
      e.preventDefault()
      const m = COMMANDS.filter((c) => c.startsWith(value.trim()))
      if (m.length === 1) setValue(m[0] + ' ')
      else if (m.length > 1) setLines((l) => [...l, { kind: 'sys', text: m.join('  ') }])
    } else if (e.key === 'Escape') {
      ui.set({ terminal: false })
    }
  }

  if (!open) return null
  return (
    <div className="term-scrim" onPointerDown={(e) => e.target === e.currentTarget && ui.set({ terminal: false })}>
      <div className="term dark" role="dialog" aria-modal="true" aria-label="Interactive terminal">
        <div className="term__bar">
          <span className="term__dots">
            <i />
            <i />
            <i />
          </span>
          <span className="term__title">saad@portfolio: ~</span>
          <button className="term__x" onClick={() => ui.set({ terminal: false })} aria-label="Close terminal">
            esc
          </button>
        </div>
        <div className="term__body" ref={bodyRef} onClick={() => inputRef.current?.focus()}>
          {lines.map((l, i) => (
            <div key={i} className={`term__line term__line--${l.kind}`}>
              {l.kind === 'in' && <span className="term__ps">❯ </span>}
              {l.text}
            </div>
          ))}
          <div className="term__input">
            <span className="term__ps">❯</span>
            <input
              ref={inputRef}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={onKey}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              aria-label="Terminal command"
            />
          </div>
        </div>
        <div className="term__hint">
          <span>try</span>
          {['systems', 'score', 'sudo psychopath', 'hire'].map((c) => (
            <button
              key={c}
              onClick={() => {
                const res = run(c, hist)
                setHist((h) => [...h, c])
                if (res !== 'clear') setLines((l) => [...l, { kind: 'in', text: c }, ...res])
              }}
            >
              {c}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
