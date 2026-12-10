/**
 * Your billing leak: a usage-priced SaaS loses money in two directions, billing
 * retried events twice (refunds, disputes, churn) and failing to bill what was
 * used (overages, plan changes). An estimate from six numbers, and an exact
 * audit of a sample of your own usage events.
 */

export interface MeterInputs {
  /** Monthly recurring revenue, USD. */
  mrr: number
  /** Share of revenue that is usage-priced, percent. */
  usageShare: number
  /** Share of usage events the network or the clients retry, percent. */
  retry: number
  /** Share of events that reach billing without an idempotency key, percent. */
  noKey: number
  /** Share of usage revenue that is overage, percent. */
  overage: number
  /** Share of overage that actually gets invoiced, percent. */
  overageBilled: number
  /** Customers changing plan in a month, percent. */
  planChanges: number
  /** Are plan changes prorated by the hour or day? */
  prorated: boolean
}

export const METER_DEFAULTS: MeterInputs = {
  mrr: 400_000,
  usageShare: 45,
  retry: 3,
  noKey: 60,
  overage: 25,
  overageBilled: 85,
  planChanges: 4,
  prorated: false,
}

/** Average price gap between the old and the new plan when someone switches. */
const PLAN_GAP = 0.4

export function meterLeak(i: MeterInputs) {
  const usage = i.mrr * (i.usageShare / 100)
  const over = usage * (i.retry / 100) * (i.noKey / 100) * 12
  const unbilledOverage = usage * (i.overage / 100) * (1 - i.overageBilled / 100) * 12
  const planLeak = i.prorated ? 0 : i.mrr * (i.planChanges / 100) * 0.5 * PLAN_GAP * 12
  const under = unbilledOverage + planLeak
  return {
    overbilled: over,
    underbilled: under,
    unbilledOverage,
    planLeak,
    total: over + under,
    share: (over + under) / Math.max(1, i.mrr * 12),
  }
}

export interface AuditRow {
  id: string
  tenant: string
  units: number
}

/** Parse "event_id, tenant, units" lines; a header line is skipped. */
export function parseEvents(text: string): AuditRow[] {
  const rows: AuditRow[] = []
  for (const line of text.split(/\r?\n/)) {
    const c = line.split(/[,;\t]/).map((x) => x.trim())
    if (c.length < 3 || !c[0]) continue
    const units = Number(c[2])
    if (!Number.isFinite(units)) continue
    rows.push({ id: c[0], tenant: c[1] || '—', units })
  }
  return rows
}

export function audit(rows: AuditRow[]) {
  const seen = new Set<string>()
  const byTenant = new Map<string, { dupes: number; units: number }>()
  let dupes = 0
  let dupUnits = 0
  let units = 0
  for (const r of rows) {
    units += r.units
    const key = `${r.tenant}|${r.id}`
    if (seen.has(key)) {
      dupes++
      dupUnits += r.units
      const t = byTenant.get(r.tenant) ?? { dupes: 0, units: 0 }
      t.dupes++
      t.units += r.units
      byTenant.set(r.tenant, t)
    } else seen.add(key)
  }
  const tenants = [...byTenant.entries()].sort((a, b) => b[1].units - a[1].units).slice(0, 5)
  return { events: rows.length, units, dupes, dupUnits, share: units ? dupUnits / units : 0, tenants }
}

/** A sample in the expected format, with a realistic sprinkle of retried events. */
export function sampleEvents(n = 400) {
  const tenants = ['acme', 'globex', 'initech', 'umbrella', 'hooli', 'stark']
  let s = 7
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const lines = ['event_id,tenant,units']
  const recent: string[] = []
  for (let i = 0; i < n; i++) {
    if (recent.length && r() < 0.04) {
      lines.push(recent[Math.floor(r() * recent.length)]!)
      continue
    }
    const line = `evt_${(100000 + i).toString(36)},${tenants[Math.floor(r() * r() * tenants.length)]},${1 + Math.floor(r() * 40)}`
    lines.push(line)
    recent.push(line)
    if (recent.length > 20) recent.shift()
  }
  return lines.join('\n')
}
