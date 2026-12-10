'use client'
/**
 * "Run it on your numbers". Every lab ends in the same place: your company's
 * figures in, a result you can download as a PDF and forward, and one button
 * that sends the result with your enquiry. Nothing leaves the browser until
 * you press that button.
 */
import type { ReactNode } from 'react'

export interface Report {
  title: string
  subtitle: string
  /** Headline figures. */
  big: [string, string][]
  sections: { h: string; rows: [string, string][] }[]
  notes: string[]
}

export function Yours(p: {
  title: string
  intro: string
  inputs: ReactNode
  result: ReactNode
  report: () => Report
  onSend: (note: string) => void
  extra?: ReactNode
}) {
  return (
    <div className="yours">
      <p className="yours__intro">{p.intro}</p>
      <div className="yours__inputs">{p.inputs}</div>
      {p.extra}
      <div className="yours__result" aria-live="polite">
        {p.result}
      </div>
      <div className="yours__act">
        <button className="yours__pdf" onClick={() => printReport(p.report())}>
          Download as PDF
        </button>
        <button className="lab__cta" onClick={() => p.onSend(reportText(p.report()))}>
          Send this to Saad →
        </button>
      </div>
      <p className="yours__fine">
        Computed in your browser. Nothing is stored or sent until you press send, and then only the summary.
      </p>
    </div>
  )
}

/** A number input with a unit, in the units the reader uses. */
export function Field(p: {
  label: string
  value: number
  onChange: (v: number) => void
  pre?: string
  post?: string
  step?: number
  min?: number
  max?: number
  hint?: string
}) {
  return (
    <label className="yours-field">
      <span>
        {p.label}
        {p.hint && <small>{p.hint}</small>}
      </span>
      <i>
        {p.pre && <em>{p.pre}</em>}
        <input
          type="number"
          inputMode="decimal"
          value={Number.isFinite(p.value) ? p.value : ''}
          step={p.step ?? 'any'}
          min={p.min}
          max={p.max}
          onChange={(e) => {
            const v = e.target.valueAsNumber
            if (Number.isFinite(v)) p.onChange(p.min !== undefined ? Math.max(p.min, v) : v)
          }}
        />
        {p.post && <em>{p.post}</em>}
      </i>
    </label>
  )
}

/** One result line: label, value, and what it means. */
export function Line({ k, v, tone, note }: { k: string; v: ReactNode; tone?: 'good' | 'bad' | 'warn'; note?: string }) {
  return (
    <div className={`yours-line ${tone ? `is-${tone}` : ''}`}>
      <span>{k}</span>
      <b>{v}</b>
      {note && <small>{note}</small>}
    </div>
  )
}

export function reportText(r: Report) {
  return [
    `${r.title}: ${r.subtitle}`,
    ...r.big.map(([k, v]) => `- ${k}: ${v}`),
    ...r.sections.flatMap((s) => s.rows.slice(0, 4).map(([k, v]) => `- ${k}: ${v}`)),
  ].join('\n')
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** A clean one-page report, printed from a hidden frame. "Save as PDF" in the print dialog. */
export function printReport(r: Report) {
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(r.title)}</title><style>
  @page{size:A4;margin:18mm}
  *{box-sizing:border-box}body{font:11pt/1.45 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#0f1218;margin:0}
  header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0f1218;padding-bottom:10px;margin-bottom:18px}
  h1{font-size:22pt;letter-spacing:-.02em;margin:0;line-height:1}
  header p{margin:4px 0 0;color:#646b7a}
  .by{text-align:right;font-size:9pt;color:#646b7a}
  .big{display:grid;grid-template-columns:repeat(${Math.min(4, r.big.length)},1fr);gap:10px;margin:0 0 18px}
  .big div{border:1px solid #d7dbe3;border-radius:8px;padding:10px}
  .big span{display:block;font-size:8.5pt;color:#646b7a;text-transform:uppercase;letter-spacing:.06em}
  .big b{display:block;font-size:17pt;margin-top:4px;letter-spacing:-.01em}
  h2{font-size:10pt;text-transform:uppercase;letter-spacing:.08em;color:#2a55ff;margin:16px 0 6px}
  table{width:100%;border-collapse:collapse}td{padding:5px 0;border-bottom:1px solid #eceef2;vertical-align:top}
  td:last-child{text-align:right;font-variant-numeric:tabular-nums;font-weight:600}
  ul{padding-left:16px;color:#3b4150}li{margin:3px 0}
  footer{margin-top:22px;padding-top:10px;border-top:1px solid #d7dbe3;font-size:9pt;color:#646b7a}
  </style></head><body>
  <header><div><h1>${esc(r.title)}</h1><p>${esc(r.subtitle)}</p></div><div class="by">Saad Bhalil<br>${esc(date)}</div></header>
  <div class="big">${r.big.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>
  ${r.sections.map((s) => `<h2>${esc(s.h)}</h2><table>${s.rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>`).join('')}
  ${r.notes.length ? `<h2>How to read this</h2><ul>${r.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
  <footer>An estimate from the figures you entered, computed by the same engine the live demo runs. It is a starting point for a conversation, not an audit.</footer>
  </body></html>`
  const f = document.createElement('iframe')
  f.setAttribute('aria-hidden', 'true')
  Object.assign(f.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' })
  document.body.appendChild(f)
  const d = f.contentDocument
  if (!d) return
  d.open()
  d.write(html)
  d.close()
  window.setTimeout(() => {
    f.contentWindow?.focus()
    f.contentWindow?.print()
    window.setTimeout(() => f.remove(), 60_000)
  }, 250)
}
