/**
 * Equity back office: TTR files, the exceptions they raise, custodian records,
 * corporate actions, the daily roll and the fee ledger that valuation is
 * computed from.
 *
 * Two rules from the BRD are enforced in the reducers rather than the screens:
 *   · a trade carrying status flag "2" is cancelled — it never updates a
 *     portfolio and never attracts a fee (EBO-07);
 *   · rolling happens immediately after corporate actions, without waiting for
 *     a PM approval (EBO-33).
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type {
  CorporateAction,
  CustodyRecord,
  FeeLedgerEntry,
  RollRun,
  TradeException,
  TtrFile,
  TtrTrade,
} from '../domain/types'
import {
  seedCorporateActions,
  seedCustodyRecords,
  seedExceptions,
  seedRollRuns,
  seedTtrFiles,
} from '../domain/seed'

const stamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ')

export interface BackOfficeState {
  ttrFiles: TtrFile[]
  exceptions: TradeException[]
  custody: CustodyRecord[]
  corporateActions: CorporateAction[]
  rolls: RollRun[]
  feeLedger: FeeLedgerEntry[]
}

const initialState: BackOfficeState = {
  ttrFiles: seedTtrFiles,
  exceptions: seedExceptions,
  custody: seedCustodyRecords,
  corporateActions: seedCorporateActions,
  rolls: seedRollRuns,
  feeLedger: [],
}

const slice = createSlice({
  name: 'backOffice',
  initialState,
  reducers: {
    ttrUploaded(state, action: PayloadAction<TtrFile>) {
      state.ttrFiles.unshift(action.payload)
    },
    ttrPatched(state, action: PayloadAction<{ id: string; patch: Partial<TtrFile> }>) {
      const f = state.ttrFiles.find((x) => x.id === action.payload.id)
      if (f) Object.assign(f, action.payload.patch)
    },

    exceptionsRaised(state, action: PayloadAction<TradeException[]>) {
      state.exceptions.unshift(...action.payload)
    },
    /** EBO-16: a PM may approve or reject in bulk, always with a reason. */
    exceptionsDecided(
      state,
      action: PayloadAction<{
        ids: string[]
        decision: 'Approved' | 'Rejected'
        by: string
        comment?: string
      }>,
    ) {
      state.exceptions
        .filter((e) => action.payload.ids.includes(e.id))
        .forEach((e) => {
          e.status = action.payload.decision
          e.decidedBy = action.payload.by
          e.decidedAt = stamp()
          e.comment = action.payload.comment
        })
    },

    custodyRecordAdded(state, action: PayloadAction<CustodyRecord>) {
      state.custody.unshift(action.payload)
    },

    corporateActionAdded(state, action: PayloadAction<CorporateAction>) {
      state.corporateActions.unshift(action.payload)
    },
    corporateActionApplied(state, action: PayloadAction<{ id: string; by: string }>) {
      const ca = state.corporateActions.find((x) => x.id === action.payload.id)
      if (!ca) return
      ca.status = 'Applied'
      ca.appliedAt = stamp()
      ca.appliedBy = action.payload.by
    },

    rollRecorded(state, action: PayloadAction<RollRun>) {
      state.rolls.unshift(action.payload)
    },
    feesPosted(state, action: PayloadAction<FeeLedgerEntry[]>) {
      state.feeLedger.unshift(...action.payload)
    },
  },
})

export const {
  ttrUploaded,
  ttrPatched,
  exceptionsRaised,
  exceptionsDecided,
  custodyRecordAdded,
  corporateActionAdded,
  corporateActionApplied,
  rollRecorded,
  feesPosted,
} = slice.actions

export default slice.reducer

// ---------------------------------------------------------------- reconciliation
export interface InstructionLike {
  id: string
  clientCode: string
  instrument: string
  side: 'Buy' | 'Sell'
  quantity: number
  price: number
  betterPrice: string
}

/**
 * EBO-11/12/13/21/22 — compare the broker's file against the instructions.
 *
 *  · exact quantity  → OK
 *  · executed less   → acceptable, but surfaced as a partial fill
 *  · executed more   → an exception that needs a PM decision
 *  · price must meet or beat the instruction; where one order was filled in
 *    several splits the **average** is tested and the whole group is flagged
 *  · a trade with no instruction is allowed to exist but is reported separately
 *  · status flag "2" is a cancellation and never touches the portfolio
 */
export function reconcile(
  file: TtrFile,
  instructions: InstructionLike[],
): { exceptions: TradeException[]; matched: number } {
  const out: TradeException[] = []
  let matched = 0

  // Group the file by client + stock + side so split executions are one order.
  const groups = new Map<string, TtrTrade[]>()
  file.trades.forEach((t) => {
    const key = `${t.clientCode}||${t.instrument}||${t.side}`
    groups.set(key, [...(groups.get(key) ?? []), t])
  })

  groups.forEach((trades, key) => {
    const [clientCode, instrument, side] = key.split('||')

    const live = trades.filter((t) => t.statusFlag === '1')
    trades
      .filter((t) => t.statusFlag === '2')
      .forEach((t) =>
        out.push({
          id: `EX-${Math.random().toString(36).slice(2, 8)}`,
          fileId: file.id,
          ttrRef: t.ref,
          kind: 'Cancelled trade',
          instrument,
          clientCode,
          narrative:
            'Trade carries status flag 2 — cancelled by the broker. The portfolio is not updated and no fees apply.',
          executed: `${t.quantity.toLocaleString()} @ ${t.price} (cancelled)`,
          status: 'Open',
        }),
      )
    if (live.length === 0) return

    const executedQty = live.reduce((s, t) => s + t.quantity, 0)
    const avgPrice =
      live.reduce((s, t) => s + t.quantity * t.price, 0) / (executedQty || 1)
    const missingSettlement = live.filter((t) => !t.settlementDate)

    const instruction = instructions.find(
      (i) =>
        i.clientCode === clientCode &&
        i.instrument === instrument &&
        i.side.toUpperCase() === side,
    )

    if (!instruction) {
      out.push({
        id: `EX-${Math.random().toString(36).slice(2, 8)}`,
        fileId: file.id,
        ttrRef: live[0].ref,
        kind: 'Trade without instruction',
        instrument,
        clientCode,
        narrative: `${executedQty.toLocaleString()} ${instrument} executed with no matching instruction — reported by counterparty, excluded from deal reconciliation`,
        executed: `${executedQty.toLocaleString()} @ ${avgPrice.toFixed(2)}`,
        status: 'Open',
      })
      return
    }

    if (missingSettlement.length) {
      out.push({
        id: `EX-${Math.random().toString(36).slice(2, 8)}`,
        fileId: file.id,
        dealId: instruction.id,
        ttrRef: missingSettlement[0].ref,
        kind: 'Format / missing field',
        instrument,
        clientCode,
        narrative:
          'Settlement date missing from the file — the traded date is used as a fallback for the upload template',
        status: 'Open',
      })
    }

    // Quantity
    if (executedQty > instruction.quantity) {
      out.push({
        id: `EX-${Math.random().toString(36).slice(2, 8)}`,
        fileId: file.id,
        dealId: instruction.id,
        ttrRef: live[0].ref,
        kind: 'Quantity — traded more than instructed',
        instrument,
        clientCode,
        narrative: `Traded ${(executedQty - instruction.quantity).toLocaleString()} more than instructed`,
        instructed: instruction.quantity.toLocaleString(),
        executed: executedQty.toLocaleString(),
        status: 'Open',
      })
    } else if (executedQty === 0) {
      out.push({
        id: `EX-${Math.random().toString(36).slice(2, 8)}`,
        fileId: file.id,
        dealId: instruction.id,
        kind: 'Quantity — did not execute',
        instrument,
        clientCode,
        narrative: 'The broker did not execute the trade',
        instructed: instruction.quantity.toLocaleString(),
        executed: '0',
        status: 'Open',
      })
    } else if (executedQty < instruction.quantity) {
      out.push({
        id: `EX-${Math.random().toString(36).slice(2, 8)}`,
        fileId: file.id,
        dealId: instruction.id,
        ttrRef: live[0].ref,
        kind: 'Quantity — partial fill',
        instrument,
        clientCode,
        narrative: `Executed ${executedQty.toLocaleString()} of ${instruction.quantity.toLocaleString()} — acceptable, allocated pro-rata`,
        instructed: instruction.quantity.toLocaleString(),
        executed: executedQty.toLocaleString(),
        status: 'Open',
      })
      matched += 1
    } else {
      matched += 1
    }

    // Price — "average price or better". Buying above, or selling below, breaches.
    const violated =
      side === 'BUY' ? avgPrice > instruction.price : avgPrice < instruction.price
    if (violated) {
      out.push({
        id: `EX-${Math.random().toString(36).slice(2, 8)}`,
        fileId: file.id,
        dealId: instruction.id,
        ttrRef: live[0].ref,
        kind: 'Price violation',
        instrument,
        clientCode,
        narrative:
          live.length > 1
            ? `Average of ${live.length} split executions is ${avgPrice.toFixed(2)} against an instruction of ${instruction.price.toFixed(2)} ${instruction.betterPrice.toLowerCase()} — the whole split group is flagged`
            : `Executed at ${avgPrice.toFixed(2)} against an instruction of ${instruction.price.toFixed(2)} ${instruction.betterPrice.toLowerCase()}`,
        instructed: `${instruction.price.toFixed(2)} ${instruction.betterPrice.toLowerCase()}`,
        executed: avgPrice.toFixed(2),
        splitGroup: live.length > 1 ? `SPL-${instruction.id}` : undefined,
        status: 'Open',
      })
    }
  })

  return { exceptions: out, matched }
}

/**
 * EBO-10/15 — brokerage is recalculated rather than trusted. CSE brokerage is
 * 0.64% of turnover with the other levies rolled in at 0.16%.
 */
export function verifyCosts(trade: TtrTrade) {
  const turnover = trade.quantity * trade.price
  const expectedBrokerage = turnover * 0.0064
  const expectedOther = turnover * 0.0016
  const brokerageDiff = trade.brokerage - expectedBrokerage
  const otherDiff = trade.otherFees - expectedOther
  return {
    turnover,
    expectedBrokerage,
    expectedOther,
    brokerageDiff,
    otherDiff,
    // Anything more than a rupee out is worth a look.
    ok: Math.abs(brokerageDiff) < 1 && Math.abs(otherDiff) < 1,
  }
}

/**
 * §9.6 — once a file reconciles cleanly, the executed trades have to become
 * bookable deals; nothing reaches the roll until they do.
 *
 * Two cases come out of a clean file:
 *   · the trade matches a PM instruction — the existing deal takes the fill
 *     (quantity, average price, contract note) and becomes Executed;
 *   · the trade has no instruction behind it. §9.8 is explicit that this
 *     happens: "trades executed without instructions are possible; they are
 *     not in deal entry". Those are booked as new deals and marked so they can
 *     be pulled into the separate counterparty report.
 *
 * Cancelled trades (flag "2") are never converted — they are retained for
 * tracking but must not update a portfolio or attract a fee (§9.7).
 */
export interface ConvertibleTrade {
  key: string
  clientCode: string
  instrument: string
  side: 'BUY' | 'SELL'
  quantity: number
  avgPrice: number
  contractNotes: string[]
  tradeDate: string
  settlementDate?: string
  /** The deal this fill belongs to, when the PM instructed it. */
  dealId?: string
  /** True when nothing in deal entry explains this trade — §9.8. */
  unsolicited: boolean
}

export function convertibleTrades(
  file: TtrFile,
  instructions: InstructionLike[],
  openExceptions: TradeException[],
): ConvertibleTrade[] {
  // A group with an unresolved exception is not safe to book.
  const blocked = new Set(
    openExceptions
      .filter((e) => e.fileId === file.id)
      .map((e) => `${e.clientCode}||${e.instrument}`),
  )

  const groups = new Map<string, TtrTrade[]>()
  file.trades
    .filter((t) => t.statusFlag === '1')
    .forEach((t) => {
      const key = `${t.clientCode}||${t.instrument}||${t.side}`
      groups.set(key, [...(groups.get(key) ?? []), t])
    })

  const out: ConvertibleTrade[] = []
  groups.forEach((trades, key) => {
    const [clientCode, instrument, side] = key.split('||')
    if (blocked.has(`${clientCode}||${instrument}`)) return

    const quantity = trades.reduce((s, t) => s + t.quantity, 0)
    if (quantity === 0) return
    // §9.8 — same broker, same stock: average the price, consolidate the quantity.
    const avgPrice = trades.reduce((s, t) => s + t.quantity * t.price, 0) / quantity

    const instruction = instructions.find(
      (i) =>
        i.clientCode === clientCode &&
        i.instrument === instrument &&
        i.side.toUpperCase() === side,
    )

    out.push({
      key,
      clientCode,
      instrument,
      side: side as 'BUY' | 'SELL',
      quantity,
      avgPrice: Number(avgPrice.toFixed(4)),
      contractNotes: trades.map((t) => t.contractNote).filter(Boolean),
      tradeDate: trades[0].tradeDate,
      settlementDate: trades.find((t) => t.settlementDate)?.settlementDate,
      dealId: instruction?.id,
      unsolicited: !instruction,
    })
  })
  return out
}
