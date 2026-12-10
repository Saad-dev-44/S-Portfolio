/**
 * Your settlement bill: what card and cross-border fees cost a payment business
 * today, against settling the same volume in batches on a rollup-style rail.
 * Plain arithmetic, every assumption on screen and editable.
 */
import { GAS_BATCH, GAS_PER_TX } from './engine'

export interface LedgerInputs {
  /** Payments per month. */
  payments: number
  /** Average payment, USD. */
  ticket: number
  /** Card or acquirer fee, percent of value. */
  cardPct: number
  /** Card fixed fee per payment, USD. */
  cardFixed: number
  /** Share of volume that is cross-border, percent. */
  crossBorder: number
  /** FX / cross-border fee on that share, percent. */
  fxPct: number
  /** Days between the customer paying and the money landing. */
  settleDays: number
  /** On/off-ramp fee to and from bank money, percent of value. */
  rampPct: number
  /** Minutes between sealed batches. */
  batchMinutes: number
  gwei: number
  ethUsd: number
}

export const LEDGER_DEFAULTS: LedgerInputs = {
  payments: 250_000,
  ticket: 48,
  cardPct: 2.9,
  cardFixed: 0.3,
  crossBorder: 20,
  fxPct: 1.5,
  settleDays: 2,
  rampPct: 0.15,
  batchMinutes: 10,
  gwei: 12,
  ethUsd: 3000,
}

export function ledgerBill(i: LedgerInputs) {
  const volume = i.payments * i.ticket
  const cardMonth = i.payments * i.cardFixed + (volume * i.cardPct) / 100 + (volume * (i.crossBorder / 100) * i.fxPct) / 100
  const batches = (30 * 24 * 60) / Math.max(1, i.batchMinutes)
  const perBatch = Math.max(1, i.payments / batches)
  const gasUsd = (gas: number) => gas * i.gwei * 1e-9 * i.ethUsd
  const chainMonth = batches * gasUsd(GAS_BATCH) + i.payments * gasUsd(GAS_PER_TX)
  const rampMonth = (volume * i.rampPct) / 100
  const railMonth = chainMonth + rampMonth
  const saved = (cardMonth - railMonth) * 12
  return {
    volume,
    todayYear: cardMonth * 12,
    railYear: railMonth * 12,
    chainYear: chainMonth * 12,
    rampYear: rampMonth * 12,
    saved,
    cut: cardMonth > 0 ? 1 - railMonth / cardMonth : 0,
    perPaymentToday: cardMonth / Math.max(1, i.payments),
    perPaymentRail: railMonth / Math.max(1, i.payments),
    /** Cash that stops sitting with intermediaries, once. */
    freed: (volume / 30) * i.settleDays,
    perBatch,
    proofHashes: Math.ceil(Math.log2(Math.max(2, perBatch))),
  }
}
