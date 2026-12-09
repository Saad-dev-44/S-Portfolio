'use client'
/**
 * The chart kit: hand-rendered SVG, sized by its container, themed by tokens.
 * Specs follow the house rules: 2px lines, ~10% area washes, hairline grid,
 * one y-axis, a legend for 2+ series, text in text inks (never series colour),
 * crosshair + tooltip on every plot, and a table view one click away.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

/* ── sizing ─────────────────────────────────────────────────────────────── */

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

/* ── scales ─────────────────────────────────────────────────────────────── */

export function niceTicks(lo: number, hi: number, count = 5): number[] {
  if (!isFinite(lo) || !isFinite(hi)) return [0]
  if (lo === hi) {
    hi = lo + 1
  }
  const span = hi - lo
  const step0 = span / Math.max(1, count)
  const mag = Math.pow(10, Math.floor(Math.log10(step0)))
  const norm = step0 / mag
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag
  const t0 = Math.ceil(lo / step - 1e-9) * step
  const out: number[] = []
  for (let t = t0; t <= hi + step * 1e-6; t += step) out.push(Math.abs(t) < step * 1e-9 ? 0 : t)
  return out
}

function extent(vals: number[], pad = 0.06, zero = false): [number, number] {
  let lo = Infinity
  let hi = -Infinity
  for (const v of vals) {
    if (!isFinite(v)) continue
    if (v < lo) lo = v
    if (v > hi) hi = v
  }
  if (!isFinite(lo)) return [0, 1]
  if (zero) {
    lo = Math.min(0, lo)
    hi = Math.max(0, hi)
  }
  const s = hi - lo || Math.abs(hi) || 1
  return [zero && lo === 0 ? 0 : lo - s * pad, zero && hi === 0 ? 0 : hi + s * pad]
}

/** compact axis numbers: 0 / 1,000 / 2,000 under 10k, then 10K / 20K */
export function axisNum(v: number, fmt?: (v: number) => string) {
  if (fmt) return fmt(v)
  const a = Math.abs(v)
  if (a >= 1e6) return `${+(v / 1e6).toFixed(1)}M`
  if (a >= 1e4) return `${+(v / 1e3).toFixed(0)}K`
  return v.toLocaleString('en-US', { maximumFractionDigits: a < 10 ? 2 : 0 })
}

/* ── frame: title, legend, chart/table toggle ───────────────────────────── */

export type SeriesKey = { name: string; slot: number; dashed?: boolean }

export function ChartFrame({
  title,
  sub,
  legend,
  table,
  children,
  action,
}: {
  title: string
  sub?: string
  legend?: SeriesKey[]
  table?: { head: string[]; rows: (string | number)[][] }
  children: ReactNode
  action?: ReactNode
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart')
  return (
    <figure className="kc">
      <figcaption className="kc__h">
        <div className="kc__t">
          <b>{title}</b>
          {sub && <span>{sub}</span>}
        </div>
        <div className="kc__a">
          {action}
          {table && (
            <div className="kc__seg" role="group" aria-label="View">
              <button className={view === 'chart' ? 'is-on' : ''} onClick={() => setView('chart')}>
                Chart
              </button>
              <button className={view === 'table' ? 'is-on' : ''} onClick={() => setView('table')}>
                Table
              </button>
            </div>
          )}
        </div>
      </figcaption>
      {legend && legend.length > 1 && view === 'chart' && (
        <div className="kc__legend">
          {legend.map((l) => (
            <span key={l.name}>
              <i className={`kc__key s${l.slot} ${l.dashed ? 'is-dashed' : ''}`} />
              {l.name}
            </span>
          ))}
        </div>
      )}
      {view === 'chart' || !table ? (
        children
      ) : (
        <div className="kc__table">
          <table>
            <thead>
              <tr>
                {table.head.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  )
}

/* ── line / area ────────────────────────────────────────────────────────── */

export type LineSeries = {
  name: string
  slot: number
  y: number[]
  area?: boolean
  dashed?: boolean
  /** de-emphasised context line (thin, no tooltip row) */
  ghost?: boolean
}

export type Band = { slot: number; lo: number[]; hi: number[]; opacity?: number }

export function LineChart({
  x,
  series,
  bands = [],
  height = 240,
  xFmt = (v) => String(v),
  yFmt,
  refX,
  refY,
  zero = false,
  yMin,
  yMax,
}: {
  x: number[]
  series: LineSeries[]
  bands?: Band[]
  height?: number
  xFmt?: (v: number) => string
  yFmt?: (v: number) => string
  refX?: { at: number; label: string }[]
  refY?: { at: number; label: string }[]
  zero?: boolean
  yMin?: number
  yMax?: number
}) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const M = { l: 52, r: 14, t: 10, b: 26 }
  const w = Math.max(10, W - M.l - M.r)
  const h = height - M.t - M.b
  const [y0, y1] = useMemo(() => {
    const vals = [
      ...series.flatMap((s) => s.y),
      ...bands.flatMap((b) => [...b.lo, ...b.hi]),
      ...(refY ?? []).map((r) => r.at),
    ]
    const e = extent(vals, 0.06, zero)
    return [yMin ?? e[0], yMax ?? e[1]]
  }, [series, bands, refY, zero, yMin, yMax])
  const xs = (i: number) => (x.length > 1 ? (i / (x.length - 1)) * w : w / 2)
  const xv = (v: number) => (x.length > 1 ? ((v - x[0]) / (x[x.length - 1] - x[0])) * w : w / 2)
  const ys = (v: number) => h - ((v - y0) / (y1 - y0 || 1)) * h
  const ticks = niceTicks(y0, y1, Math.max(3, Math.round(h / 52)))
  const xticks = useMemo(() => {
    const n = Math.max(2, Math.min(8, Math.floor(w / 90)))
    const step = Math.max(1, Math.round((x.length - 1) / n))
    const out: number[] = []
    for (let i = 0; i < x.length; i += step) out.push(i)
    return out
  }, [x, w])
  const path = (y: number[]) => y.map((v, i) => `${i ? 'L' : 'M'}${xs(i).toFixed(1)},${ys(v).toFixed(1)}`).join('')
  const areaPath = (lo: number[], hi: number[]) =>
    `${path(hi)}L${lo
      .map((v, i) => [i, v] as const)
      .reverse()
      .map(([i, v]) => `${xs(i).toFixed(1)},${ys(v).toFixed(1)}`)
      .join('L')}Z`
  const base = Math.min(h, Math.max(0, ys(Math.max(y0, Math.min(y1, 0)))))

  const onMove = (e: React.PointerEvent) => {
    const r = (e.currentTarget as SVGElement).getBoundingClientRect()
    const px = e.clientX - r.left - M.l
    const i = Math.round((px / w) * (x.length - 1))
    setHover(Math.max(0, Math.min(x.length - 1, i)))
  }
  const live = series.filter((s) => !s.ghost)

  return (
    <div className="kc__plot" ref={ref} style={{ height }}>
      {W > 0 && (
        <svg
          width={W}
          height={height}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          role="img"
          aria-label={series.map((s) => s.name).join(', ')}
        >
          <g transform={`translate(${M.l},${M.t})`}>
            {ticks.map((t) => (
              <g key={t} transform={`translate(0,${ys(t).toFixed(1)})`}>
                <line x2={w} className={t === 0 ? 'kc__base' : 'kc__grid'} />
                <text x={-8} dy="0.32em" className="kc__tick" textAnchor="end">
                  {axisNum(t, yFmt)}
                </text>
              </g>
            ))}
            {xticks.map((i) => (
              <text key={i} x={xs(i)} y={h + 18} className="kc__tick" textAnchor="middle">
                {xFmt(x[i])}
              </text>
            ))}
            {bands.map((b, i) => (
              <path key={i} d={areaPath(b.lo, b.hi)} className={`kc__band s${b.slot}`} style={{ opacity: b.opacity }} />
            ))}
            {series
              .filter((s) => s.area)
              .map((s) => (
                <path
                  key={s.name + 'a'}
                  d={`${path(s.y)}L${xs(s.y.length - 1)},${base}L${xs(0)},${base}Z`}
                  className={`kc__area s${s.slot}`}
                />
              ))}
            {series.map((s) => (
              <path
                key={s.name}
                d={path(s.y)}
                className={`kc__line s${s.slot} ${s.dashed ? 'is-dashed' : ''} ${s.ghost ? 'is-ghost' : ''}`}
              />
            ))}
            {refY?.map((r) => (
              <g key={r.label} transform={`translate(0,${ys(r.at).toFixed(1)})`}>
                <line x2={w} className="kc__ref" />
                <text x={w} dy="-0.45em" textAnchor="end" className="kc__reflabel">
                  {r.label}
                </text>
              </g>
            ))}
            {refX?.map((r) => (
              <g key={r.label} transform={`translate(${xv(r.at).toFixed(1)},0)`}>
                <line y2={h} className="kc__ref" />
                <text y={10} dx="0.5em" className="kc__reflabel">
                  {r.label}
                </text>
              </g>
            ))}
            {/* end dots on the live series */}
            {live.map((s) => (
              <circle
                key={s.name + 'e'}
                cx={xs(s.y.length - 1)}
                cy={ys(s.y[s.y.length - 1])}
                r={4}
                className={`kc__dot s${s.slot}`}
              />
            ))}
            {hover !== null && (
              <g>
                <line x1={xs(hover)} x2={xs(hover)} y2={h} className="kc__cross" />
                {live.map((s) => (
                  <circle key={s.name} cx={xs(hover)} cy={ys(s.y[hover])} r={4.5} className={`kc__dot s${s.slot}`} />
                ))}
              </g>
            )}
            <rect width={w} height={h} fill="transparent" />
          </g>
        </svg>
      )}
      {hover !== null && W > 0 && (
        <div
          className="kc__tip"
          style={{
            left: Math.min(W - 180, Math.max(0, M.l + xs(hover) + 12)),
            top: M.t + 4,
          }}
        >
          <b>{xFmt(x[hover])}</b>
          {live.map((s) => (
            <span key={s.name}>
              <i className={`kc__key s${s.slot}`} />
              {s.name}
              <em>{yFmt ? yFmt(s.y[hover]) : axisNum(s.y[hover])}</em>
            </span>
          ))}
          {bands.length > 0 && (
            <span className="kc__tip-band">
              range {yFmt ? yFmt(bands[0].lo[hover]) : axisNum(bands[0].lo[hover])} –{' '}
              {yFmt ? yFmt(bands[0].hi[hover]) : axisNum(bands[0].hi[hover])}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

/* ── horizontal bars (rankings, breakdowns, diverging sensitivities) ────── */

export type BarItem = { label: string; value: number; slot?: number; note?: string; muted?: boolean }

export function BarList({
  items,
  fmt = (v) => axisNum(v),
  height,
}: {
  items: BarItem[]
  fmt?: (v: number) => string
  height?: number
}) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const row = 30
  const H = height ?? items.length * row + 8
  const labelW = Math.min(170, Math.max(96, W * 0.32))
  const valW = 64
  const w = Math.max(10, W - labelW - valW - 8)
  const lo = Math.min(0, ...items.map((i) => i.value))
  const hi = Math.max(0, ...items.map((i) => i.value))
  const sx = (v: number) => ((v - lo) / (hi - lo || 1)) * w
  const zero = sx(0)
  const thick = Math.min(18, row - 12)
  return (
    <div className="kc__plot" ref={ref} style={{ height: H }}>
      {W > 0 && (
        <svg width={W} height={H} role="img" aria-label="bar chart">
          {items.map((it, i) => {
            const y = 4 + i * row
            const x0 = labelW + Math.min(zero, sx(it.value))
            const bw = Math.max(1.5, Math.abs(sx(it.value) - zero))
            const neg = it.value < 0
            const r = Math.min(4, bw / 2)
            // square at the baseline, 4px round at the data end
            const d = neg
              ? `M${x0 + bw},${y + (row - thick) / 2}h${-(bw - r)}a${r},${r} 0 0 0 ${-r},${r}v${thick - 2 * r}a${r},${r} 0 0 0 ${r},${r}h${bw - r}z`
              : `M${x0},${y + (row - thick) / 2}h${bw - r}a${r},${r} 0 0 1 ${r},${r}v${thick - 2 * r}a${r},${r} 0 0 1 ${-r},${r}h${-(bw - r)}z`
            return (
              <g
                key={it.label}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                className={hover === i ? 'is-hover' : ''}
              >
                <rect x={0} y={y} width={W} height={row} fill="transparent" />
                <text x={labelW - 10} y={y + row / 2} dy="0.32em" textAnchor="end" className="kc__lab">
                  {it.label}
                </text>
                <path d={d} className={`kc__bar ${it.muted ? 'is-muted' : `s${it.slot ?? 1}`}`} />
                <text x={neg ? labelW + zero + 6 : x0 + bw + 6} y={y + row / 2} dy="0.32em" className="kc__val">
                  {fmt(it.value)}
                </text>
              </g>
            )
          })}
          {lo < 0 && <line x1={labelW + zero} x2={labelW + zero} y1={0} y2={H} className="kc__base" />}
        </svg>
      )}
      {hover !== null && items[hover]?.note && (
        <div className="kc__tip" style={{ left: labelW, top: 4 + hover * row + row }}>
          <b>{items[hover].label}</b>
          <span>{items[hover].note}</span>
        </div>
      )}
    </div>
  )
}

/* ── columns: histograms and distributions ──────────────────────────────── */

export type Column = { label: string; value: number; slot?: number; muted?: boolean; tip?: string }

export function Columns({
  cols,
  height = 200,
  fmt = (v) => axisNum(v),
  refX,
}: {
  cols: Column[]
  height?: number
  fmt?: (v: number) => string
  /** a vertical reference at a fractional column index */
  refX?: { at: number; label: string }
}) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const M = { l: 44, r: 8, t: 14, b: 26 }
  const w = Math.max(10, W - M.l - M.r)
  const h = height - M.t - M.b
  const hi = Math.max(1e-9, ...cols.map((c) => c.value))
  const ticks = niceTicks(0, hi, 4)
  if (ticks.length > 1 && ticks[ticks.length - 1] < hi) ticks.push(ticks[ticks.length - 1] + (ticks[1] - ticks[0]))
  const top = ticks[ticks.length - 1] || hi
  const band = w / Math.max(1, cols.length)
  const bw = Math.min(24, Math.max(2, band - 2))
  const ys = (v: number) => h - (v / top) * h
  const labEvery = Math.max(1, Math.ceil(cols.length / Math.max(2, Math.floor(w / 60))))
  return (
    <div className="kc__plot" ref={ref} style={{ height }}>
      {W > 0 && (
        <svg width={W} height={height} role="img" aria-label="column chart">
          <g transform={`translate(${M.l},${M.t})`}>
            {ticks.map((t) => (
              <g key={t} transform={`translate(0,${ys(t).toFixed(1)})`}>
                <line x2={w} className={t === 0 ? 'kc__base' : 'kc__grid'} />
                <text x={-8} dy="0.32em" className="kc__tick" textAnchor="end">
                  {fmt(t)}
                </text>
              </g>
            ))}
            {cols.map((c, i) => {
              const x = i * band + (band - bw) / 2
              const y = ys(c.value)
              const ch = h - y
              const r = Math.min(4, bw / 2, ch)
              const d =
                ch <= 0.5
                  ? ''
                  : `M${x},${h}v${-(ch - r)}a${r},${r} 0 0 1 ${r},${-r}h${bw - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${ch - r}z`
              return (
                <g key={i} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
                  <rect x={i * band} y={0} width={band} height={h} fill="transparent" />
                  {d && <path d={d} className={`kc__bar ${c.muted ? 'is-muted' : `s${c.slot ?? 1}`}`} />}
                  {i % labEvery === 0 && (
                    <text x={x + bw / 2} y={h + 18} textAnchor="middle" className="kc__tick">
                      {c.label}
                    </text>
                  )}
                </g>
              )
            })}
            {refX && (
              <g transform={`translate(${(refX.at * band).toFixed(1)},0)`}>
                <line y2={h} className="kc__ref" />
                <text y={-3} textAnchor="middle" className="kc__reflabel">
                  {refX.label}
                </text>
              </g>
            )}
          </g>
        </svg>
      )}
      {hover !== null && (
        <div className="kc__tip" style={{ left: Math.min(W - 170, M.l + hover * band + band), top: M.t }}>
          <b>{cols[hover].label}</b>
          <span>{cols[hover].tip ?? fmt(cols[hover].value)}</span>
        </div>
      )}
    </div>
  )
}

/* ── heat grid (matrix of rates) ────────────────────────────────────────── */

export function Heat({
  rows,
  cols,
  value,
  fmt = (v) => `${Math.round(v * 100)}%`,
  onPick,
  picked,
}: {
  rows: string[]
  cols: string[]
  value: (r: number, c: number) => number
  fmt?: (v: number) => string
  onPick?: (r: number, c: number) => void
  picked?: [number, number] | null
}) {
  return (
    <div className="kh" style={{ gridTemplateColumns: `minmax(120px, 1.4fr) repeat(${cols.length}, minmax(0, 1fr))` }}>
      <span />
      {cols.map((c) => (
        <span key={c} className="kh__c">
          {c}
        </span>
      ))}
      {rows.map((r, i) => (
        <div key={r} className="kh__row">
          <span className="kh__r">{r}</span>
          {cols.map((c, j) => {
            const v = value(i, j)
            const on = picked && picked[0] === i && picked[1] === j
            return (
              <button
                key={c}
                className={`kh__cell ${on ? 'is-on' : ''}`}
                style={{ ['--v' as string]: Math.max(0, Math.min(1, v)) }}
                onClick={() => onPick?.(i, j)}
                title={`${r} × ${c}: ${fmt(v)}`}
              >
                {fmt(v)}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}

/* ── scatter: trade-off maps (cost × quality, cost × risk) ──────────────── */

export type Point = {
  label: string
  x: number
  y: number
  slot?: number
  muted?: boolean
  mark?: boolean
  tip?: string
}

export function Scatter({
  points,
  height = 260,
  xFmt = (v) => axisNum(v),
  yFmt = (v) => axisNum(v),
  xLabel,
  yLabel,
  refY,
  onPick,
}: {
  points: Point[]
  height?: number
  xFmt?: (v: number) => string
  yFmt?: (v: number) => string
  xLabel: string
  yLabel: string
  refY?: { at: number; label: string }
  onPick?: (i: number) => void
}) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const M = { l: 52, r: 18, t: 22, b: 40 }
  const w = Math.max(10, W - M.l - M.r)
  const h = height - M.t - M.b
  const [x0, x1] = extent(
    points.map((p) => p.x),
    0.1,
    true,
  )
  const [y0, y1] = extent([...points.map((p) => p.y), ...(refY ? [refY.at] : [])], 0.12)
  const xs = (v: number) => ((v - x0) / (x1 - x0 || 1)) * w
  const ys = (v: number) => h - ((v - y0) / (y1 - y0 || 1)) * h
  const xt = niceTicks(x0, x1, Math.max(2, Math.floor(w / 90)))
  const yt = niceTicks(y0, y1, Math.max(3, Math.round(h / 52)))
  // label placement: right of the dot (left near the edge), pushed down when it would overlap an earlier label
  const placed: { x: number; y: number; w: number }[] = []
  const labelDy = points.map((pt) => {
    if (!pt.mark) return 0
    const lw = pt.label.length * 6.6 + 12
    const right = xs(pt.x) <= w - 120
    const lx = right ? xs(pt.x) + 11 : xs(pt.x) - 11 - lw
    let dy = 0
    while (placed.some((q) => Math.abs(q.y - (ys(pt.y) + dy)) < 14 && lx < q.x + q.w && q.x < lx + lw) && dy < 60)
      dy += 14
    placed.push({ x: lx, y: ys(pt.y) + dy, w: lw })
    return dy
  })
  return (
    <div className="kc__plot" ref={ref} style={{ height }}>
      {W > 0 && (
        <svg width={W} height={height} role="img" aria-label={`${yLabel} by ${xLabel}`}>
          <g transform={`translate(${M.l},${M.t})`}>
            {yt.map((t) => (
              <g key={t} transform={`translate(0,${ys(t).toFixed(1)})`}>
                <line x2={w} className="kc__grid" />
                <text x={-8} dy="0.32em" className="kc__tick" textAnchor="end">
                  {yFmt(t)}
                </text>
              </g>
            ))}
            {xt.map((t) => (
              <text key={t} x={xs(t)} y={h + 18} className="kc__tick" textAnchor="middle">
                {xFmt(t)}
              </text>
            ))}
            <line y1={h} y2={h} x2={w} className="kc__base" />
            <text x={w} y={h + 34} textAnchor="end" className="kc__axl">
              {xLabel} →
            </text>
            <text x={0} y={-10} className="kc__axl">
              ↑ {yLabel}
            </text>
            {refY && (
              <g transform={`translate(0,${ys(refY.at).toFixed(1)})`}>
                <line x2={w} className="kc__ref" />
                <text x={w} dy="-0.45em" textAnchor="end" className="kc__reflabel">
                  {refY.label}
                </text>
              </g>
            )}
            {points.map((p, i) => (
              <g
                key={p.label}
                transform={`translate(${xs(p.x).toFixed(1)},${ys(p.y).toFixed(1)})`}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                onClick={() => onPick?.(i)}
                className={`kc__pt ${hover === i ? 'is-hover' : ''} ${onPick ? 'is-pick' : ''}`}
              >
                <circle r={14} fill="transparent" />
                <circle r={p.mark ? 7 : 5} className={`kc__dot ${p.muted ? 'is-muted' : `s${p.slot ?? 1}`}`} />
                {p.mark && (
                  <text
                    x={xs(p.x) > w - 120 ? -11 : 11}
                    y={labelDy[i]}
                    dy="0.32em"
                    textAnchor={xs(p.x) > w - 120 ? 'end' : 'start'}
                    className="kc__lab"
                  >
                    {p.label}
                  </text>
                )}
              </g>
            ))}
          </g>
        </svg>
      )}
      {hover !== null && W > 0 && (
        <div
          className="kc__tip"
          style={{
            left: Math.min(W - 200, M.l + xs(points[hover].x) + 14),
            top: Math.max(0, M.t + ys(points[hover].y) - 30),
          }}
        >
          <b>{points[hover].label}</b>
          <span>
            {xLabel} <em>{xFmt(points[hover].x)}</em>
          </span>
          <span>
            {yLabel} <em>{yFmt(points[hover].y)}</em>
          </span>
          {points[hover].tip && <span>{points[hover].tip}</span>}
        </div>
      )}
    </div>
  )
}
