import { useMemo, useRef, useState } from 'react'
import { Metric, Seg, Slider } from '../components/ui'
import { useCanvas, useInView, useLoop, useReducedMotion } from '../lib/hooks'
import { money, num, pct } from '../lib/format'

interface In {
  spend: number
  cpc: number
  lp: number
  call: number
  close: number
  value: number
  margin: number
  churn: number
}

type PresetKey = 'agency' | 'saas' | 'coach'
const PRESETS: Record<PresetKey, { label: string; v: In }> = {
  agency: { label: 'B2B agency', v: { spend: 6000, cpc: 6, lp: 0.04, call: 0.3, close: 0.2, value: 2500, margin: 0.55, churn: 0.08 } },
  saas: { label: 'Sales-led SaaS', v: { spend: 12000, cpc: 6.5, lp: 0.045, call: 0.3, close: 0.2, value: 900, margin: 0.8, churn: 0.05 } },
  coach: { label: 'High-ticket offer', v: { spend: 3000, cpc: 1.8, lp: 0.09, call: 0.25, close: 0.18, value: 3000, margin: 0.85, churn: 1 } },
}

function model(i: In) {
  const clicks = i.spend / i.cpc
  const leads = clicks * i.lp
  const calls = leads * i.call
  const customers = calls * i.close
  const cac = customers > 0 ? i.spend / customers : Infinity
  const gpPerCust = i.value * i.margin
  const ltv = gpPerCust / i.churn
  const ratio = ltv / cac
  const payback = cac / gpPerCust
  const series: { m: number; cum: number; rev: number }[] = []
  let active = 0
  let cum = 0
  let rev12 = 0
  for (let m = 1; m <= 12; m++) {
    active = active * (1 - i.churn) + customers
    const rev = active * i.value
    rev12 += rev
    cum += rev * i.margin - i.spend
    series.push({ m, cum, rev })
  }
  return { clicks, leads, calls, customers, cac, ltv, ratio, payback, series, profit12: cum, rev12 }
}

const LEVERS: { k: string; label: string; hint: string; f: (i: In) => In }[] = [
  { k: 'lp', label: 'Landing page +2 pts', hint: 'sharper headline & offer — see SYS-04', f: (i) => ({ ...i, lp: Math.min(0.6, i.lp + 0.02) }) },
  { k: 'call', label: 'Booking rate +5 pts', hint: 'speed-to-lead automation', f: (i) => ({ ...i, call: Math.min(0.95, i.call + 0.05) }) },
  { k: 'close', label: 'Close rate +5 pts', hint: 'tighter discovery & follow-up', f: (i) => ({ ...i, close: Math.min(0.95, i.close + 0.05) }) },
  { k: 'cpc', label: 'CPC −15%', hint: 'better creative, better quality score', f: (i) => ({ ...i, cpc: i.cpc * 0.85 }) },
  { k: 'value', label: 'Price +10%', hint: 'offer & packaging', f: (i) => ({ ...i, value: i.value * 1.1 }) },
  { k: 'churn', label: 'Churn −20%', hint: 'onboarding & retention', f: (i) => ({ ...i, churn: Math.max(0.01, i.churn * 0.8) }) },
]

type Particle = { x: number; rel: number; v: number; stage: number; state: 0 | 1 | 2; vy: number; y: number; life: number }

function FlowCanvas({ inp, m }: { inp: In; m: ReturnType<typeof model> }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const size = useCanvas(ref)
  const visible = useInView(ref)
  const reduced = useReducedMotion()
  const ps = useRef<Particle[]>([])
  const acc = useRef(0)
  const won = useRef<{ x: number; y: number; t: number }[]>([])
  const data = useRef({ inp, m })
  data.current = { inp, m }

  useLoop((dt) => {
    const c = ref.current
    const ctx = c?.getContext('2d')
    const { w, h } = size.current
    if (!c || !ctx || !w) return
    const { inp, m } = data.current
    ctx.clearRect(0, 0, w, h)
    const gates = [0.1, 0.37, 0.64, 0.9].map((g) => g * w)
    const cy = h * 0.55
    const half = (x: number) => h * 0.36 - (h * 0.36 - h * 0.07) * Math.min(1, Math.max(0, x / w))

    // funnel body
    ctx.beginPath()
    for (let x = 0; x <= w; x += 8) ctx.lineTo(x, cy - half(x))
    for (let x = w; x >= 0; x -= 8) ctx.lineTo(x, cy + half(x))
    ctx.closePath()
    const g = ctx.createLinearGradient(0, 0, w, 0)
    g.addColorStop(0, 'rgba(237,237,234,0.035)')
    g.addColorStop(1, 'rgba(226,169,72,0.07)')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(237,237,234,0.16)'
    ctx.lineWidth = 1
    ctx.stroke()

    const counts = [m.clicks, m.leads, m.calls, m.customers]
    const names = ['VISITORS', 'LEADS', 'CALLS', 'CLIENTS']
    const rates = [inp.lp, inp.call, inp.close]
    ctx.font = '500 10px "Geist Mono Variable", ui-monospace, monospace'
    gates.forEach((gx, k) => {
      ctx.setLineDash([3, 4])
      ctx.strokeStyle = k === 3 ? 'rgba(226,169,72,0.6)' : 'rgba(237,237,234,0.22)'
      ctx.beginPath()
      ctx.moveTo(gx, cy - half(gx) - 6)
      ctx.lineTo(gx, cy + half(gx) + 6)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = k === 3 ? '#f0bd64' : 'rgba(237,237,234,0.55)'
      ctx.textAlign = 'center'
      ctx.fillText(names[k], gx, 16)
      ctx.font = '600 13px "Geist Mono Variable", ui-monospace, monospace'
      ctx.fillStyle = k === 3 ? '#f0bd64' : 'rgba(237,237,234,0.92)'
      ctx.fillText(num(counts[k], counts[k] < 10 ? 1 : 0), gx, 33)
      ctx.font = '500 10px "Geist Mono Variable", ui-monospace, monospace'
      if (k < 3) {
        const mx = (gx + gates[k + 1]) / 2
        ctx.fillStyle = 'rgba(237,237,234,0.4)'
        ctx.fillText(`→ ${pct(rates[k], 1)}`, mx, cy + half(mx) + 18)
      }
    })

    if (reduced) return
    // spawn
    const rate = Math.min(90, 18 + 16 * Math.log10(Math.max(10, m.clicks)))
    acc.current += dt * rate
    while (acc.current > 1) {
      acc.current -= 1
      ps.current.push({ x: -4, rel: (Math.random() * 2 - 1) * 0.92, v: 85 + Math.random() * 60, stage: 0, state: 0, vy: 0, y: 0, life: 1 })
    }
    const surv = rates.map((r) => Math.sqrt(r))
    for (let i = ps.current.length - 1; i >= 0; i--) {
      const p = ps.current[i]
      if (p.state === 2) {
        p.vy += 260 * dt
        p.y += p.vy * dt
        p.x += p.v * 0.25 * dt
        p.life -= dt * 1.1
        if (p.life <= 0 || p.y > h + 10) ps.current.splice(i, 1)
        else {
          ctx.fillStyle = `rgba(237,237,234,${0.22 * p.life})`
          ctx.fillRect(p.x, p.y, 1.6, 1.6)
        }
        continue
      }
      p.x += p.v * dt
      // gate checks
      if (p.stage < 3 && p.x >= gates[p.stage + 1]) {
        if (Math.random() < surv[p.stage]) p.stage++
        else {
          p.state = 2
          p.y = cy + p.rel * half(p.x)
          p.vy = -20 + Math.random() * 30
          continue
        }
        if (p.stage === 3) won.current.push({ x: p.x, y: cy + p.rel * half(p.x), t: 1 })
      }
      if (p.x > w + 5) {
        ps.current.splice(i, 1)
        continue
      }
      const y = cy + p.rel * half(p.x)
      if (p.stage === 3) {
        ctx.fillStyle = '#e2a948'
        ctx.beginPath()
        ctx.arc(p.x, y, 2.4, 0, Math.PI * 2)
        ctx.fill()
      } else {
        ctx.fillStyle = `rgba(237,237,234,${0.35 + p.stage * 0.2})`
        ctx.fillRect(p.x, y, 1.8, 1.8)
      }
    }
    ctx.textAlign = 'center'
    ctx.font = '600 11px "Geist Mono Variable", ui-monospace, monospace'
    for (let i = won.current.length - 1; i >= 0; i--) {
      const wv = won.current[i]
      wv.t -= dt * 0.9
      if (wv.t <= 0) {
        won.current.splice(i, 1)
        continue
      }
      ctx.fillStyle = `rgba(240,189,100,${wv.t})`
      ctx.fillText(`+${money(inp.value)}`, wv.x + 14, wv.y - (1 - wv.t) * 26 - 6)
    }
    if (ps.current.length > 600) ps.current.splice(0, ps.current.length - 600)
  }, visible)

  return <canvas ref={ref} className="funnel__canvas" aria-label="Animated funnel showing visitors dropping off at each stage" />
}

function ProfitChart({ series }: { series: { m: number; cum: number }[] }) {
  const W = 400
  const H = 150
  const P = 24
  const vals = series.map((s) => s.cum)
  const min = Math.min(0, ...vals)
  const max = Math.max(0, ...vals)
  const span = max - min || 1
  const x = (m: number) => P + ((m - 1) / 11) * (W - P * 2)
  const y = (v: number) => 10 + (1 - (v - min) / span) * (H - 34)
  const path = series.map((s, i) => `${i ? 'L' : 'M'}${x(s.m).toFixed(1)},${y(s.cum).toFixed(1)}`).join(' ')
  const area = `${path} L${x(12)},${y(0)} L${x(1)},${y(0)} Z`
  const be = series.find((s) => s.cum >= 0)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Cumulative profit over 12 months">
      <line x1={P} x2={W - P} y1={y(0)} y2={y(0)} className="chart__zero" />
      <path d={area} className={vals[11] >= 0 ? 'chart__area' : 'chart__area chart__area--bad'} />
      <path d={path} className={vals[11] >= 0 ? 'chart__line' : 'chart__line chart__line--bad'} />
      {series.map((s) => (
        <circle key={s.m} cx={x(s.m)} cy={y(s.cum)} r="2" className="chart__pt" />
      ))}
      {be && (
        <g>
          <line x1={x(be.m)} x2={x(be.m)} y1={8} y2={H - 22} className="chart__marker" />
          <text x={x(be.m) + 4} y={16} className="chart__label">
            break-even · m{be.m}
          </text>
        </g>
      )}
      {[1, 3, 6, 9, 12].map((m) => (
        <text key={m} x={x(m)} y={H - 6} className="chart__tick" textAnchor="middle">
          m{m}
        </text>
      ))}
    </svg>
  )
}

export default function FunnelEngine() {
  const [preset, setPreset] = useState<PresetKey>('agency')
  const [inp, setInp] = useState<In>(PRESETS.agency.v)
  const m = useMemo(() => model(inp), [inp])
  const set = (k: keyof In) => (v: number) => setInp((s) => ({ ...s, [k]: v }))

  const levers = useMemo(
    () =>
      LEVERS.map((l) => ({ ...l, delta: model(l.f(inp)).profit12 - m.profit12 }))
        .filter((l) => !(l.k === 'churn' && inp.churn >= 1))
        .sort((a, b) => b.delta - a.delta),
    [inp, m.profit12],
  )
  const maxDelta = Math.max(1, ...levers.map((l) => l.delta))

  const verdict =
    m.ratio < 1
      ? { t: 'Burning cash', tone: 'bad' as const, d: 'Each customer costs more than they’ll ever return.' }
      : m.ratio < 3
        ? { t: 'Fragile', tone: 'warn' as const, d: 'Profitable on paper — one bad month away from trouble.' }
        : m.ratio < 6
          ? { t: 'Healthy', tone: 'good' as const, d: 'Solid unit economics. Room to scale carefully.' }
          : { t: 'Under-investing', tone: 'accent' as const, d: 'Economics this good say: spend more, faster.' }

  return (
    <div className="funnel">
      <div className="demo__toolbar">
        <Seg
          label="Business model preset"
          value={preset}
          options={(Object.keys(PRESETS) as PresetKey[]).map((k) => ({ value: k, label: PRESETS[k].label }))}
          onChange={(k) => {
            setPreset(k)
            setInp(PRESETS[k].v)
          }}
        />
        <span className="demo__hint">drag anything — the model recomputes every frame</span>
      </div>

      <FlowCanvas inp={inp} m={m} />

      <div className="funnel__grid">
        <div className="funnel__controls">
          <Slider label="Monthly ad spend" value={inp.spend} min={500} max={50000} step={100} onChange={set('spend')} format={(v) => money(v, false)} log />
          <Slider label="Cost per click" value={inp.cpc} min={0.2} max={15} step={0.1} onChange={set('cpc')} format={(v) => `$${v.toFixed(2)}`} />
          <Slider label="Landing page CVR" value={inp.lp} min={0.005} max={0.4} step={0.005} onChange={set('lp')} format={(v) => pct(v)} />
          <Slider label="Lead → call booked" value={inp.call} min={0.05} max={0.9} step={0.01} onChange={set('call')} format={(v) => pct(v, 0)} />
          <Slider label="Close rate" value={inp.close} min={0.05} max={0.8} step={0.01} onChange={set('close')} format={(v) => pct(v, 0)} />
          <Slider label="Deal value / month" value={inp.value} min={50} max={10000} step={50} onChange={set('value')} format={(v) => money(v, false)} log />
          <Slider label="Gross margin" value={inp.margin} min={0.1} max={0.95} step={0.01} onChange={set('margin')} format={(v) => pct(v, 0)} />
          <Slider
            label="Monthly churn"
            value={inp.churn}
            min={0.01}
            max={1}
            step={0.01}
            onChange={set('churn')}
            format={(v) => (v >= 1 ? 'one-time' : pct(v, 0))}
          />
        </div>

        <div className="funnel__out">
          <div className="metrics">
            <Metric label="Clients / mo" value={num(m.customers, 1)} />
            <Metric label="CAC" value={money(m.cac)} sub="cost to acquire one" />
            <Metric label="LTV" value={money(m.ltv)} sub="gross profit / client" />
            <Metric label="Payback" value={isFinite(m.payback) ? `${m.payback.toFixed(1)} mo` : '—'} />
            <Metric
              label="LTV : CAC"
              value={isFinite(m.ratio) ? `${m.ratio.toFixed(1)}×` : '—'}
              tone={verdict.tone}
              sub={verdict.t}
            />
            <Metric label="12-mo profit" value={money(m.profit12)} tone={m.profit12 >= 0 ? 'good' : 'bad'} sub={`on ${money(m.rev12)} revenue`} />
          </div>
          <p className={`verdict verdict--${verdict.tone}`}>
            <b>{verdict.t}.</b> {verdict.d}
          </p>
        </div>
      </div>

      <div className="funnel__grid funnel__grid--b">
        <div className="panel">
          <div className="panel__k">Cumulative profit · 12-month cohort model</div>
          <ProfitChart series={m.series} />
        </div>
        <div className="panel">
          <div className="panel__k">Bottleneck finder · 12-mo profit impact</div>
          <ol className="levers">
            {levers.map((l, i) => (
              <li key={l.k} className={i === 0 ? 'is-top' : ''}>
                <div className="levers__row">
                  <span className="levers__name">
                    {i === 0 && <em>Fix first → </em>}
                    {l.label}
                  </span>
                  <span className="levers__d">+{money(l.delta)}</span>
                </div>
                <div className="levers__bar">
                  <span style={{ width: `${Math.max(2, (l.delta / maxDelta) * 100)}%` }} />
                </div>
                <span className="levers__hint">{l.hint}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="demo__foot">
        <span>model: cohort-based · {inp.churn >= 1 ? 'one-time purchase' : `${pct(inp.churn, 0)} monthly churn`}</span>
        <span>particle survival √-scaled for visibility · numbers are exact</span>
      </div>
    </div>
  )
}
