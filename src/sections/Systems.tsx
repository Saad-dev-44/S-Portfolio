import { lazy, Suspense, useRef, type ComponentType, type LazyExoticComponent } from 'react'
import { SectionHead } from '../components/SectionHead'
import { X } from '../components/XRay'
import { useInView } from '../lib/hooks'
import { track } from '../lib/leads'

const FunnelEngine = lazy(() => import('../systems/FunnelEngine'))
const LoadLab = lazy(() => import('../systems/LoadLab'))
const SplitMind = lazy(() => import('../systems/SplitMind'))
const CopyForge = lazy(() => import('../systems/CopyForge'))
const LeadRadar = lazy(() => import('../systems/LeadRadar'))
const ThisSite = lazy(() => import('../systems/ThisSite'))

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
      'Static bundle, React shell, six systems code-split and mounted on approach',
      'One event bus feeds Lead Radar, X-Ray and the terminal',
      'Build plugin measures the real bundle and injects the numbers at compile time',
    ],
    proves: ['I document trade-offs like a senior engineer', 'I measure what I claim'],
    Demo: ThisSite,
  },
]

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
          <div className="sys__code" data-rv>
            <span>{s.code}</span>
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
  return (
    <section id="work" className="section systems" data-section="work" data-label="02 — Proof of work">
      <div className="wrap">
        <SectionHead
          n="02"
          kicker="Proof of work"
          title={
            <>
              Degrees are claims.
              <br />
              <em>These are proofs.</em>
            </>
          }
          aside={
            <X
              title="Proof > testimonials"
              note="No fake logos, no borrowed quotes. A working system is social proof the visitor generates themselves — the strongest kind."
              place="bl"
            >
              <p>
                Six systems, running live in this tab — not screenshots, not videos. Each one is a real problem I solve for
                clients, rebuilt small enough to fit in a browser. <strong>Touch everything.</strong>
              </p>
            </X>
          }
        />

        <nav className="sysindex" aria-label="Systems index" data-rv>
          {SYSTEMS.map((s) => (
            <a key={s.code} href={`#${s.dom}`} className="sysindex__row" data-cursor="open">
              <span className="sysindex__code">{s.code}</span>
              <span className="sysindex__name">{s.name}</span>
              <span className="sysindex__tag">{s.tagline}</span>
              <span className="sysindex__domains">{s.domains.slice(0, 2).join(' · ')}</span>
              <span className="sysindex__go">↘</span>
            </a>
          ))}
        </nav>

        <div className="systems__list">
          {SYSTEMS.map((s, i) => (
            <SystemBlock key={s.code} s={s} i={i} />
          ))}
        </div>
      </div>
    </section>
  )
}
