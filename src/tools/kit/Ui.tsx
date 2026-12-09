'use client'
/**
 * The product kit every tool is built from: a frame with a toolbar, an input
 * rail, KPI tiles, verdicts, tabs and export. Skinned per identity by tokens.
 */
import { useState, type ReactNode } from 'react'

export type ToolMeta = {
  id: string
  code: string
  name: string
  pillar: 'Architecture' | 'AI' | 'Markets' | 'Growth' | 'Sales'
  /** the question a buyer asks that this tool answers */
  ask: string
  line: string
}

export function ToolFrame({
  meta,
  presets,
  onPreset,
  onReset,
  exportData,
  inputs,
  children,
  hash,
}: {
  meta: ToolMeta
  /** share link fragment; tools use tool-<id>, the flagship builds build-<id> */
  hash?: string
  presets?: string[]
  onPreset?: (i: number) => void
  onReset?: () => void
  exportData?: () => { name: string; text: string; type?: string }
  inputs: ReactNode
  children: ReactNode
}) {
  const [copied, setCopied] = useState(false)
  const doExport = () => {
    if (!exportData) return
    const f = exportData()
    const blob = new Blob([f.text], { type: f.type ?? 'text/plain' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = f.name
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}${location.pathname}#${hash ?? `tool-${meta.id}`}`)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      /* clipboard refused */
    }
  }
  return (
    <div className={`kt kt--${meta.id}`}>
      <header className="kt__bar">
        <div className="kt__id">
          <span className="kt__code">{meta.code}</span>
          <b>{meta.name}</b>
          <span className="kt__pillar">{meta.pillar}</span>
        </div>
        <div className="kt__actions">
          {presets && onPreset && (
            <label className="kt__preset">
              <span>Scenario</span>
              <select defaultValue="" onChange={(e) => e.target.value !== '' && onPreset(+e.target.value)}>
                <option value="" disabled>
                  Load…
                </option>
                {presets.map((p, i) => (
                  <option key={p} value={i}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
          )}
          {onReset && (
            <button className="kt__btn" onClick={onReset}>
              Reset
            </button>
          )}
          {exportData && (
            <button className="kt__btn" onClick={doExport}>
              Export
            </button>
          )}
          <button className="kt__btn" onClick={share}>
            {copied ? 'Link copied' : 'Share'}
          </button>
        </div>
      </header>
      <div className="kt__body">
        <aside className="kt__inputs">{inputs}</aside>
        <div className="kt__main">{children}</div>
      </div>
    </div>
  )
}

export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="kg">
      <legend>{title}</legend>
      {children}
    </fieldset>
  )
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  fmt = (v) => String(v),
  onChange,
  hint,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  fmt?: (v: number) => string
  onChange: (v: number) => void
  hint?: string
}) {
  const t = (value - min) / (max - min || 1)
  return (
    <label className="ks">
      <span className="ks__h">
        <span>{label}</span>
        <output>{fmt(value)}</output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
        style={{ ['--t' as string]: t }}
      />
      {hint && <small>{hint}</small>}
    </label>
  )
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label?: string
  value: T
  options: { id: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="kseg">
      {label && <span className="kseg__l">{label}</span>}
      <div className="kseg__o" role="group" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.id}
            className={o.id === value ? 'is-on' : ''}
            aria-pressed={o.id === value}
            onClick={() => onChange(o.id)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Switch({
  label,
  note,
  on,
  onChange,
}: {
  label: string
  note?: string
  on: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <button className={`ksw ${on ? 'is-on' : ''}`} role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <i aria-hidden="true" />
      <span>
        {label}
        {note && <small>{note}</small>}
      </span>
    </button>
  )
}

export type Tone = 'good' | 'warn' | 'bad' | 'neutral'

export function Kpi({
  label,
  value,
  sub,
  tone = 'neutral',
  big,
}: {
  label: string
  value: string
  sub?: string
  tone?: Tone
  big?: boolean
}) {
  return (
    <div className={`kk kk--${tone} ${big ? 'kk--big' : ''}`}>
      <span className="kk__l">{label}</span>
      <b className="kk__v">{value}</b>
      {sub && <span className="kk__s">{sub}</span>}
    </div>
  )
}

export function Kpis({ children }: { children: ReactNode }) {
  return <div className="kks">{children}</div>
}

const ICON: Record<Tone, string> = { good: '✓', warn: '!', bad: '✕', neutral: '•' }

export function Verdict({ tone, title, children }: { tone: Tone; title: string; children: ReactNode }) {
  return (
    <div className={`kv kv--${tone}`} role="status">
      <span className="kv__i" aria-hidden="true">
        {ICON[tone]}
      </span>
      <div>
        <b>{title}</b>
        <p>{children}</p>
      </div>
    </div>
  )
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="ktabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={t.id === value}
          className={t.id === value ? 'is-on' : ''}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function Grid2({ children }: { children: ReactNode }) {
  return <div className="kgrid2">{children}</div>
}

/** CSV from rows; the first row is the header. */
export function csv(rows: (string | number)[][]) {
  return rows
    .map((r) => r.map((c) => (typeof c === 'string' && /[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(','))
    .join('\n')
}
