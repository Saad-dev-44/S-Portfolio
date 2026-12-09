import type { CSSProperties, ReactNode } from 'react'

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format = (v) => String(v),
  log = false,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
  format?: (v: number) => string
  log?: boolean
}) {
  // log sliders map an internal 0..1000 track onto [min, max] exponentially
  const toPos = (v: number) => (log ? (Math.log(v / min) / Math.log(max / min)) * 1000 : v)
  const fromPos = (p: number) => {
    if (!log) return p
    const v = min * Math.pow(max / min, p / 1000)
    return Math.round(v / step) * step
  }
  const pos = toPos(value)
  const pct = log ? pos / 10 : ((value - min) / (max - min)) * 100
  return (
    <label className="sl">
      <span className="sl__top">
        <span className="sl__label">{label}</span>
        <span className="sl__val">{format(value)}</span>
      </span>
      <input
        type="range"
        min={log ? 0 : min}
        max={log ? 1000 : max}
        step={log ? 1 : step}
        value={pos}
        onChange={(e) => onChange(fromPos(Number(e.target.value)))}
        style={{ ['--p' as string]: `${pct}%` } as CSSProperties}
        data-cursor="drag"
      />
    </label>
  )
}

export function Seg<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label?: string
}) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={o.value === value}
          className={o.value === value ? 'is-on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button className={`tgl ${on ? 'is-on' : ''}`} role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span className="tgl__track">
        <span className="tgl__knob" />
      </span>
      <span>{label}</span>
    </button>
  )
}

export function Metric({
  label,
  value,
  sub,
  tone,
  big,
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  tone?: 'good' | 'bad' | 'warn' | 'accent'
  big?: boolean
}) {
  return (
    <div className={`metric ${tone ? `metric--${tone}` : ''} ${big ? 'metric--big' : ''}`}>
      <span className="metric__k">{label}</span>
      <span className="metric__v">{value}</span>
      {sub && <span className="metric__s">{sub}</span>}
    </div>
  )
}
