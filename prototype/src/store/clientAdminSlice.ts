/**
 * The client-administration records the BRD keeps *outside* the client record:
 * per-portfolio tiered fees (CO-35..37), client-level withholding tax (CO-38)
 * and the per-portfolio security valuation method (CO-39).
 *
 * The rule that shapes all three: nothing is ever overwritten. Amending a fee or
 * a tax rate closes the old row with a To Date and writes a new one, so the
 * historical position is always reconstructable.
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { DocTemplate, PortfolioFee, SecurityValuation, WhtRate } from '../domain/types'
import { seedDocTemplates, seedPortfolioFees, seedValuations, seedWhtRates } from '../domain/seed'
import { changeApplied, changeRejected } from './approvalsSlice'

export interface ClientAdminState {
  fees: PortfolioFee[]
  wht: WhtRate[]
  valuations: SecurityValuation[]
  templates: DocTemplate[]
}

const initialState: ClientAdminState = {
  fees: seedPortfolioFees,
  wht: seedWhtRates,
  valuations: seedValuations,
  templates: seedDocTemplates,
}

const slice = createSlice({
  name: 'clientAdmin',
  initialState,
  reducers: {
    feeAdded(state, action: PayloadAction<PortfolioFee>) {
      state.fees.unshift(action.payload)
    },
    /** CO-36: supersede rather than edit — the old rate stays on file. */
    feeSuperseded(
      state,
      action: PayloadAction<{ oldId: string; replacement: PortfolioFee; asOf: string }>,
    ) {
      const old = state.fees.find((f) => f.id === action.payload.oldId)
      if (old) {
        old.toDate = action.payload.asOf
        old.status = 'Closed'
        old.supersededBy = action.payload.replacement.id
      }
      state.fees.unshift(action.payload.replacement)
    },
    feePatched(state, action: PayloadAction<{ id: string; patch: Partial<PortfolioFee> }>) {
      const f = state.fees.find((x) => x.id === action.payload.id)
      if (f) Object.assign(f, action.payload.patch)
    },

    whtAdded(state, action: PayloadAction<WhtRate>) {
      state.wht.unshift(action.payload)
    },
    whtSuperseded(
      state,
      action: PayloadAction<{ oldId: string; replacement: WhtRate; asOf: string }>,
    ) {
      const old = state.wht.find((w) => w.id === action.payload.oldId)
      if (old) {
        old.toDate = action.payload.asOf
        old.supersededBy = action.payload.replacement.id
      }
      state.wht.unshift(action.payload.replacement)
    },

    /** CO-05: a new template version retires the old one, which stays on file. */
    templateVersioned(
      state,
      action: PayloadAction<{ id: string; fileName: string; effectiveFrom: string; by: string }>,
    ) {
      const t = state.templates.find((x) => x.id === action.payload.id)
      if (!t) return
      t.history.push({
        version: t.version,
        effectiveFrom: t.effectiveFrom,
        fileName: t.fileName,
        retiredOn: action.payload.effectiveFrom,
      })
      t.version += 1
      t.fileName = action.payload.fileName
      t.effectiveFrom = action.payload.effectiveFrom
      t.updatedBy = action.payload.by
    },

    /** CO-39: one method per portfolio — setting it replaces the previous row. */
    valuationSet(state, action: PayloadAction<SecurityValuation>) {
      state.valuations = state.valuations.filter(
        (v) => v.portfolioId !== action.payload.portfolioId,
      )
      state.valuations.unshift(action.payload)
    },
  },

  extraReducers: (b) => {
    b.addCase(changeApplied, (state, action) => {
      if (action.payload.entity === 'PortfolioFee') {
        const f = state.fees.find((x) => x.id === action.payload.entityId)
        if (f) f.status = 'Active'
      }
      if (action.payload.entity === 'WhtRate') {
        // Nothing to flip — the rate is live once approved.
      }
    })
    b.addCase(changeRejected, (state, action) => {
      if (action.payload.entity === 'PortfolioFee') {
        const f = state.fees.find((x) => x.id === action.payload.entityId)
        if (f) f.status = 'Changes Requested'
      }
    })
  },
})

export const {
  templateVersioned,
  feeAdded,
  feeSuperseded,
  feePatched,
  whtAdded,
  whtSuperseded,
  valuationSet,
} = slice.actions

export default slice.reducer

/**
 * CO-35: the fee for a portfolio is the sum of each tier's rate applied to the
 * slice of value that falls inside that tier's band — not one flat rate.
 */
export function computeFee(fee: PortfolioFee | undefined, value: number, assetClass?: string) {
  if (!fee) return { gross: 0, vat: 0, sscl: 0, total: 0, lines: [] as { tier: string; base: number; amount: number }[] }
  const tiers = fee.tiers.filter((t) => !assetClass || t.assetClass === assetClass)
  const lines = tiers
    .map((t) => {
      const top = t.toAmount ?? Number.POSITIVE_INFINITY
      const base = Math.max(Math.min(value, top) - t.fromAmount, 0)
      return {
        tier: `${t.assetClass} · ${t.instrumentType} · ${t.ratePct}%`,
        base,
        amount: (base * t.ratePct) / 100,
      }
    })
    .filter((l) => l.base > 0)
  const gross = lines.reduce((s, l) => s + l.amount, 0)
  const vat = (gross * fee.vatPct) / 100
  const sscl = (gross * fee.ssclPct) / 100
  return { gross, vat, sscl, total: gross + vat + sscl, lines }
}
