/**
 * Equity deal entry and client cash movement.
 *
 * There is no market feed and no bank feed, so both ends are capture points: a
 * broker fill is typed in from the contract note, and a bank movement is typed
 * in with the bank's own reference. Those captures are what actually move
 * holdings and cash — nothing else in the prototype does.
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { CashTransaction, DealExecution, EquityDeal } from '../domain/types'
import { seedCashTransactions, seedEquityDeals } from '../domain/seed'
import { changeApplied, changeRejected } from './approvalsSlice'

const stamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ')

export interface TradingState {
  deals: EquityDeal[]
  cash: CashTransaction[]
}

const initialState: TradingState = {
  deals: seedEquityDeals,
  cash: seedCashTransactions,
}

const slice = createSlice({
  name: 'trading',
  initialState,
  reducers: {
    /** Add To Deal Bucket — staged, not submitted. */
    dealStaged(state, action: PayloadAction<EquityDeal>) {
      state.deals.unshift(action.payload)
    },
    dealRemoved(state, action: PayloadAction<string>) {
      state.deals = state.deals.filter((d) => d.id !== action.payload)
    },
    dealPatched(
      state,
      action: PayloadAction<{ id: string; patch: Partial<EquityDeal>; note?: string }>,
    ) {
      const d = state.deals.find((x) => x.id === action.payload.id)
      if (!d) return
      Object.assign(d, action.payload.patch)
      if (action.payload.note) d.history.push({ at: stamp(), text: action.payload.note })
    },
    /**
     * The broker's contract note, typed in by the back office. Carries the
     * portfolio context so the portfolio reducer can move the position without
     * having to look the deal up.
     */
    executionCaptured(
      state,
      action: PayloadAction<{
        id: string
        portfolioId: string
        instrument: string
        side: 'Buy' | 'Sell'
        execution: DealExecution
      }>,
    ) {
      const d = state.deals.find((x) => x.id === action.payload.id)
      if (!d) return
      d.execution = action.payload.execution
      d.status = 'Executed'
      d.history.push({
        at: stamp(),
        text: `Contract note ${action.payload.execution.contractNote} captured — ${action.payload.execution.quantity.toLocaleString()} @ ${action.payload.execution.avgPrice}`,
      })
    },

    cashRecorded(state, action: PayloadAction<CashTransaction>) {
      state.cash.unshift(action.payload)
    },
    cashPatched(
      state,
      action: PayloadAction<{ id: string; patch: Partial<CashTransaction> }>,
    ) {
      const c = state.cash.find((x) => x.id === action.payload.id)
      if (c) Object.assign(c, action.payload.patch)
    },
  },

  extraReducers: (b) => {
    b.addCase(changeApplied, (state, action) => {
      if (action.payload.entity === 'EquityDeal') {
        const d = state.deals.find((x) => x.id === action.payload.entityId)
        if (!d) return
        d.status = 'Approved'
        d.approvalId = action.payload.approvalId
        d.history.push({
          at: stamp(),
          text: `${action.payload.approvalId} approved${
            action.payload.autoApproved ? ' automatically — no rule matched' : ''
          } — ready for the broker instruction`,
        })
      }
      if (action.payload.entity === 'CashTransaction') {
        const c = state.cash.find((x) => x.id === action.payload.entityId)
        if (c) c.status = 'Approved'
      }
    })

    b.addCase(changeRejected, (state, action) => {
      if (action.payload.entity === 'EquityDeal') {
        const d = state.deals.find((x) => x.id === action.payload.entityId)
        if (!d) return
        d.status = 'Rejected'
        d.history.push({
          at: stamp(),
          text: `${action.payload.approvalId} returned: ${action.payload.comment}`,
        })
      }
      if (action.payload.entity === 'CashTransaction') {
        const c = state.cash.find((x) => x.id === action.payload.entityId)
        if (c) c.status = 'Rejected'
      }
    })
  },
})

export const {
  dealStaged,
  dealRemoved,
  dealPatched,
  executionCaptured,
  cashRecorded,
  cashPatched,
} = slice.actions

export default slice.reducer
