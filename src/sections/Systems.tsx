import { lazy, Suspense, useMemo, useRef, type ComponentType, type LazyExoticComponent } from 'react'
import { Emblem } from '../zellige/ornament'
import { SectionHead } from '../components/SectionHead'
import { X } from '../components/XRay'
import { useInView } from '../lib/hooks'
import { track } from '../lib/leads'
import { usePersona } from '../lib/persona'

const ZelligeLab = lazy(() => import('../systems/ZelligeLab'))
const FunnelEngine = lazy(() => import('../systems/FunnelEngine'))
const LoadLab = lazy(() => import('../systems/LoadLab'))
const SplitMind = lazy(() => import('../systems/SplitMind'))
const CopyForge = lazy(() => import('../systems/CopyForge'))
const LeadRadar = lazy(() => import('../systems/LeadRadar'))
const ThisSite = lazy(() => import('../systems/ThisSite'))
const DataRiver = lazy(() => import('../systems/DataRiver'))

interface Sys {
  dom: string
  key: string
  code: string
  name: string
  tagline: string
  domains: string[]
  problem: string
  arch: string[]
  proves: string[]
  Demo: LazyExoticComponent<ComponentType>
}

const SYSTEMS: Sys[] = [
  {
    dom: 'sys-zellige',
    key: 'zellige',
    code: 'SYS-00',
    name: 'Zellige Engine',
    tagline: 'One geometric rule. Every pattern on the walls of Fès.',
    domains: ['Computational geometry', 'WebGL2', 'Shaders'],
    problem:
      'Complex systems are not built from complexity — they are built from one rule applied with discipline. Seven centuries of zellige prove it; this engine computes it live.',
    arch: [
      'Hankin’s polygons-in-contact on six regular tilings, regenerated on the CPU in milliseconds',
      'Every region emitted as a fan whose outer edge is a strapwork line — exact edge distance for free',
      'Raw WebGL2, one draw call: glaze tilt, bevels, grout, strapwork and a pierced-lantern light, all in the fragment shader',
    ],
    proves: ['I turn mathematics into something people stop scrolling for', 'I go to the metal when the product needs it'],
    Demo: ZelligeLab,
  },
  {
    dom: 'sys-funnel',
    key: 'funnel',
    code: 'SYS-01',
    name: 'Funnel Engine',
    tagline: 'A revenue funnel, modeled like a system.',
    domains: ['Growth', 'Unit economics', 'Canvas'],
    problem:
      'Founders guess where money leaks. Spend, conversion, close rate, churn — every lever moves profit differently, and the biggest one is rarely the one being worked on.',
    arch: [
      'Pure model: inputs → stage counts → cohort-based 12-month P&L',
      'Sensitivity engine re-runs the whole model once per lever and ranks the profit deltas',
      'Particle renderer on canvas; survival √-scaled so thin funnels stay visible',
    ],
    proves: ['I think in CAC, LTV and payback — not likes', 'I can turn a business into a model, and a model into an interface'],
    Demo: FunnelEngine,
  },
  {
    dom: 'sys-loadlab',
    key: 'loadlab',
    code: 'SYS-02',
    name: 'Load Lab',
    tagline: 'A distributed system you are allowed to break.',
    domains: ['Architecture', 'Queueing theory', 'Chaos'],
    problem:
      'Launch day is when architecture stops being theory. Traffic spikes, a node dies, the database becomes the bottleneck — and revenue goes with it.',
    arch: [
      'Discrete-time simulation: per-node queues, finite capacity, overflow drops',
      'Latency from M/M/1 queueing + backlog; p50/p99 derived from the wait distribution',
      'Health checks with realistic detection lag, auto-scaling with provisioning delay',
    ],
    proves: ['I design for failure before it happens', 'I connect infrastructure decisions to cost and uptime'],
    Demo: LoadLab,
  },
  {
    dom: 'sys-splitmind',
    key: 'splitmind',
    code: 'SYS-03',
    name: 'Split Mind',
    tagline: 'Bayesian A/B testing a CEO can actually read.',
    domains: ['Statistics', 'Experimentation', 'CRO'],
    problem:
      '“p = 0.06” means nothing to the person paying for the test. “B is 94% likely to win, and you risk 0.02% if you ship it” is a decision.',
    arch: [
      'Beta-Binomial posteriors, rendered from exact log-densities',
      'Monte-Carlo (Marsaglia–Tsang gamma sampling) for P(B>A), lift CI and expected loss',
      'Live traffic simulator with auto-stop on a decision rule, frequentist z-test side by side',
    ],
    proves: ['I run experiments with real statistics', 'I translate math into a business decision'],
    Demo: SplitMind,
  },
  {
    dom: 'sys-copyforge',
    key: 'copyforge',
    code: 'SYS-04',
    name: 'Copy Forge',
    tagline: 'A headline scoring engine, built from what converts.',
    domains: ['Copywriting', 'NLP-lite', 'Sales'],
    problem:
      'Most websites open with “We provide innovative solutions.” It says nothing, to nobody. Weak copy is the cheapest leak to fix and the most common one.',
    arch: [
      'Tokenizer + lexicons: power, vague, hedge, jargon, audience words',
      'Readability via syllable heuristics (Flesch), hook-pattern detection',
      'Rule engine emits ranked, specific rewrites — not generic tips',
    ],
    proves: ['I write copy that sells, and I can explain why it does', 'I can encode expert judgment into software'],
    Demo: CopyForge,
  },
  {
    dom: 'sys-leadradar',
    key: 'leadradar',
    code: 'SYS-05',
    name: 'Lead Radar',
    tagline: 'This page has been scoring you since you arrived.',
    domains: ['Sales ops', 'Behavioral analytics', 'Privacy'],
    problem:
      'Sales teams call the wrong leads at the wrong time. Behaviour already says who is ready — most companies just aren’t listening to it.',
    arch: [
      'Event bus: section views, demo interactions, intent & power-user signals',
      'Weighted scoring model with stages and a readable next-best-action rules engine',
      'Runs fully in your browser. Zero network calls. Wipe it with one click.',
    ],
    proves: ['I build the systems that tell sales who to call', 'I treat privacy as a feature, not a footnote'],
    Demo: LeadRadar,
  },
  {
    dom: 'sys-thissite',
    key: 'thissite',
    code: 'SYS-06',
    name: 'This Site',
    tagline: 'The architecture of the page you are reading.',
    domains: ['Architecture', 'Performance', 'ADRs'],
    problem:
      'A portfolio that claims “architect” should survive an architecture review. So here is mine — with live metrics and the decisions written down.',
    arch: [
      'Static bundle, React shell, eight systems code-split and mounted on approach',
      'One event bus feeds Lead Radar, X-Ray and the terminal',
      'Build plugin measures the real bundle and injects the numbers at compile time',
    ],
    proves: ['I document trade-offs like a senior engineer', 'I measure what I claim'],
    Demo: ThisSite,
  },
  {
    dom: 'sys-datariver',
    key: 'datariver',
    code: 'SYS-07',
    name: 'Data River',
    tagline: 'A streaming pipeline you are allowed to drown.',
    domains: ['Big data', 'Stream processing', 'Probabilistic sketches'],
    problem:
      'At scale, “just count it” stops working. Events arrive faster than one machine can read, a single viral key melts one partition, a crashed consumer double-counts revenue — and the board still wants a number in real time.',
    arch: [
      'Partitioned log + consumer group: range assignment, offset commits, stop-the-world rebalances, hot-key skew',
      'At-least-once vs exactly-once: replayed offsets double-count, transactional commits don’t (−15% throughput)',
      'Real sketches on every event in your tab: HyperLogLog (4 KB, ~1.6% error) and Count-Min (32 KB) checked live against the exact answer',
    ],
    proves: ['I design data platforms that stay correct under failure', 'I know when an approximate answer is the right answer'],
    Demo: DataRiver,
  },
]

/** Every system is a piece with its own symmetry. */
const FOLD: Record<string, number> = { zellige: 8, funnel: 6, loadlab: 10, splitmind: 5, copyforge: 7, leadradar: 9, thissite: 4, datariver: 12 }

function Booting({ code }: { code: string }) {
  return (
    <div className="sysframe__boot">
      <span className="led led--accent led--pulse" /> booting {code.toLowerCase()}…
    </div>
  )
}

function SystemBlock({ s, i }: { s: Sys; i: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const near = useInView(ref, '600px 0px', true)
  const Demo = s.Demo
  return (
    <article id={s.dom} className="sys" data-section={s.dom} data-label={`${s.code} — ${s.name}`}>
      <div className="sys__spec">
        <div className="sys__sticky">
          <Emblem n={FOLD[s.key] ?? 8} size={300} className="sys__mark" />
          <div className="sys__code" data-rv>
            <span className="sys__codek">
              <Emblem n={FOLD[s.key] ?? 8} size={30} variant="tile" />
              {s.code}
            </span>
            <span className="sys__count">
              {String(i + 1).padStart(2, '0')} / {String(SYSTEMS.length).padStart(2, '0')}
            </span>
          </div>
          <h3 className="sys__name" data-rv>
            {s.name}
          </h3>
          <p className="sys__tagline" data-rv>
            {s.tagline}
          </p>
          <div className="sys__tags" data-rv>
            {s.domains.map((d) => (
              <span key={d} className="tag">
                {d}
              </span>
            ))}
          </div>
          <dl className="sys__dl" data-rv>
            <dt>The problem</dt>
            <dd>{s.problem}</dd>
            <dt>Architecture</dt>
            <dd>
              <ul>
                {s.arch.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </dd>
            <dt>What this proves</dt>
            <dd>
              <ul className="sys__proves">
                {s.proves.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </dd>
          </dl>
        </div>
      </div>
      <div
        className="sys__demo"
        ref={ref}
        data-rv
        onPointerDownCapture={() => track.demo(s.key, s.name)}
        onKeyDownCapture={() => track.demo(s.key, s.name)}
      >
        <div className="sysframe">
          <div className="sysframe__bar">
            <span className="sysframe__id">
              <Emblem n={FOLD[s.key] ?? 8} size={14} />
              {s.code} <i>/</i> {s.name.toUpperCase()}
            </span>
            <span className="sysframe__live">
              <span className="led led--ok led--pulse" /> LIVE
            </span>
          </div>
          <div className="sysframe__body">
            {near ? (
              <Suspense fallback={<Booting code={s.code} />}>
                <Demo />
              </Suspense>
            ) : (
              <Booting code={s.code} />
            )}
          </div>
        </div>
      </div>
    </article>
  )
}

export function Systems() {
  const persona = usePersona()
  const list = useMemo(
    () => [...SYSTEMS].sort((a, b) => persona.order.indexOf(a.key as never) - persona.order.indexOf(b.key as never)),
    [persona],
  )
  return (
    <section id="work" className="section systems dark" data-section="work" data-label="02 — The workshop">
      <div className="wrap">
        <SectionHead
          n="02"
          ar="الورشة"
          fold={12}
          kicker="The workshop"
          title={
            <>
              Eight systems.
              <br />
              <em>All of them live.</em>
            </>
          }
          aside={
            <X
              title="Proof > testimonials"
              note="No fake logos, no borrowed quotes. A working system is social proof the visitor generates themselves — the strongest kind."
              place="bl"
            >
              <p>
                Running in this tab — not screenshots, not videos. Each one is a real problem I solve for clients, rebuilt
                small enough to fit in a browser{persona.id !== 'any' ? `, ordered for ${persona.short}` : ''}.{' '}
                <strong>Touch everything.</strong>
              </p>
            </X>
          }
        />

        <nav className="sysindex" aria-label="Systems index" data-rv>
          {list.map((s) => (
            <a key={s.code} href={`#${s.dom}`} className="sysindex__row" data-cursor="open">
              <span className="sysindex__code">
                <Emblem n={FOLD[s.key] ?? 8} size={26} className="sysindex__emb" />
                {s.code}
              </span>
              <span className="sysindex__name">{s.name}</span>
              <span className="sysindex__tag">{s.tagline}</span>
              <span className="sysindex__domains">{s.domains.slice(0, 2).join(' · ')}</span>
              <span className="sysindex__go">↘</span>
            </a>
          ))}
        </nav>

        <div className="systems__list">
          {list.map((s, i) => (
            <SystemBlock key={s.code} s={s} i={i} />
          ))}
        </div>
      </div>
    </section>
  )
}
