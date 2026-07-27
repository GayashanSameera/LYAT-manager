/**
 * Equity front-office state: asset and target allocation, the pre-trade
 * compliance rulebook, settlement cycles, broker instructions and the day-end
 * run.
 *
 * Two rules from the BRD shape this slice:
 *   · the **rupee amount** is the saved figure, never the percentage (EFO-04);
 *   · compliance rules live here and are evaluated here, so no dealing screen
 *     can weaken one while placing an order (EFO-14).
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type {
  AssetAllocation,
  BrokerInstruction,
  CashSwitch,
  DayEndRun,
  MarketHoliday,
  PreTradeRule,
  RuleBreach,
  SettlementCycle,
  TargetAllocation,
} from '../domain/types'
import {
  seedAssetAllocations,
  seedBrokerInstructions,
  seedDayEndRuns,
  seedHolidays,
  seedPreTradeRules,
  seedSettlementCycles,
  seedTargetAllocations,
} from '../domain/seed'

const stamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ')

export interface EquityState {
  assetAllocations: AssetAllocation[]
  targets: TargetAllocation[]
  rules: PreTradeRule[]
  cycles: SettlementCycle[]
  holidays: MarketHoliday[]
  instructions: BrokerInstruction[]
  dayEnds: DayEndRun[]
  switches: CashSwitch[]
}

const initialState: EquityState = {
  assetAllocations: seedAssetAllocations,
  targets: seedTargetAllocations,
  rules: seedPreTradeRules,
  cycles: seedSettlementCycles,
  holidays: seedHolidays,
  instructions: seedBrokerInstructions,
  dayEnds: seedDayEndRuns,
  switches: [],
}

const slice = createSlice({
  name: 'equity',
  initialState,
  reducers: {
    /** Setting a split replaces the client's previous one; the rupees are saved. */
    assetAllocationSet(state, action: PayloadAction<AssetAllocation>) {
      state.assetAllocations = state.assetAllocations.filter(
        (a) => a.clientId !== action.payload.clientId,
      )
      state.assetAllocations.unshift(action.payload)
    },

    /** EFO-03: one client, or the same target written across many at once. */
    targetsSet(state, action: PayloadAction<TargetAllocation[]>) {
      action.payload.forEach((t) => {
        state.targets = state.targets.filter(
          (x) => !(x.clientId === t.clientId && x.instrument === t.instrument),
        )
        // EFO-18: a zero target means "no investment today" — keep it out of the book.
        if (t.targetLkr > 0) state.targets.unshift(t)
      })
    },
    targetCleared(state, action: PayloadAction<{ clientId: string; instrument: string }>) {
      state.targets = state.targets.filter(
        (t) =>
          !(t.clientId === action.payload.clientId && t.instrument === action.payload.instrument),
      )
    },

    ruleAdded(state, action: PayloadAction<PreTradeRule>) {
      state.rules.unshift(action.payload)
    },
    ruleAmended(
      state,
      action: PayloadAction<{ id: string; patch: Partial<PreTradeRule>; by: string; change: string }>,
    ) {
      const r = state.rules.find((x) => x.id === action.payload.id)
      if (!r) return
      Object.assign(r, action.payload.patch)
      r.history.push({ at: stamp(), by: action.payload.by, change: action.payload.change })
    },

    cycleSet(state, action: PayloadAction<SettlementCycle>) {
      state.cycles = state.cycles.filter(
        (c) =>
          !(
            c.counterparty === action.payload.counterparty &&
            c.assetClass === action.payload.assetClass &&
            c.clientId === action.payload.clientId
          ),
      )
      state.cycles.unshift(action.payload)
    },
    holidayAdded(state, action: PayloadAction<MarketHoliday>) {
      state.holidays.push(action.payload)
      state.holidays.sort((a, b) => a.date.localeCompare(b.date))
    },

    instructionGenerated(state, action: PayloadAction<BrokerInstruction>) {
      state.instructions.unshift(action.payload)
    },
    instructionPatched(
      state,
      action: PayloadAction<{ id: string; patch: Partial<BrokerInstruction> }>,
    ) {
      const i = state.instructions.find((x) => x.id === action.payload.id)
      if (i) Object.assign(i, action.payload.patch)
    },

    dayEndRun(state, action: PayloadAction<DayEndRun>) {
      state.dayEnds = state.dayEnds.filter((d) => d.date !== action.payload.date)
      state.dayEnds.unshift(action.payload)
    },
    cashSwitched(state, action: PayloadAction<CashSwitch>) {
      state.switches.unshift(action.payload)
    },
  },
})

export const {
  assetAllocationSet,
  targetsSet,
  targetCleared,
  ruleAdded,
  ruleAmended,
  cycleSet,
  holidayAdded,
  instructionGenerated,
  instructionPatched,
  dayEndRun,
  cashSwitched,
} = slice.actions

export default slice.reducer

// ---------------------------------------------------------------- the rule engine
export interface DealCandidate {
  clientId: string
  instrument: string
  sector?: string
  rating?: string
  side: 'Buy' | 'Sell'
  quantity: number
  price: number
  /** Portfolio value the resulting weight is measured against. */
  portfolioValue: number
  /** Shares already held, so the resulting position can be computed. */
  heldQuantity: number
  /** Issued shares of the company, for the ownership test. */
  issuedShares?: number
}

/**
 * EFO-12/13: every rule that applies is evaluated. Enforced breaches block the
 * deal; advisory ones are returned so the screen can show them without stopping
 * anyone. No caller can skip this — the dealing screens have no other path.
 */
export function evaluateRules(rules: PreTradeRule[], deal: DealCandidate): RuleBreach[] {
  if (deal.side === 'Sell') return []
  const out: RuleBreach[] = []
  const applicable = rules.filter(
    (r) =>
      r.active &&
      (!r.clientId || r.clientId === deal.clientId) &&
      (!r.instrument || r.instrument === deal.instrument),
  )

  for (const r of applicable) {
    if (r.kind === 'Name exclusion' && r.instrument === deal.instrument) {
      out.push({
        ruleId: r.id,
        kind: r.kind,
        detail: `${deal.instrument} is excluded by name — ${r.note}`,
        enforced: r.enforced,
      })
    }

    if (r.kind === 'Sector exclusion' && r.sector && deal.sector === r.sector) {
      out.push({
        ruleId: r.id,
        kind: r.kind,
        detail: `${deal.sector} is an excluded sector for this client — ${r.note}`,
        enforced: r.enforced,
      })
    }

    if (r.kind === 'Maximum portfolio weight %' && r.limitPct && deal.portfolioValue > 0) {
      const after =
        (((deal.heldQuantity + deal.quantity) * deal.price) / deal.portfolioValue) * 100
      if (after > r.limitPct) {
        out.push({
          ruleId: r.id,
          kind: r.kind,
          detail: `${deal.instrument} would reach ${after.toFixed(1)}% of the portfolio, above the ${r.limitPct}% limit`,
          enforced: r.enforced,
        })
      }
    }

    if (r.kind === 'Maximum ownership %' && r.limitPct && deal.issuedShares) {
      const after = ((deal.heldQuantity + deal.quantity) / deal.issuedShares) * 100
      if (after > r.limitPct) {
        out.push({
          ruleId: r.id,
          kind: r.kind,
          detail: `Holding would reach ${after.toFixed(2)}% of ${deal.instrument}'s issued shares, above the ${r.limitPct}% limit`,
          enforced: r.enforced,
        })
      }
    }

    if (r.kind === 'Minimum credit rating' && r.minRating && deal.rating) {
      const order = ['AAA(lka)', 'AA+(lka)', 'AA(lka)', 'AA-(lka)', 'A+(lka)', 'A(lka)', 'A-(lka)', 'BBB+(lka)', 'BBB(lka)']
      const need = order.indexOf(r.minRating)
      const has = order.indexOf(deal.rating)
      if (need >= 0 && has >= 0 && has > need) {
        out.push({
          ruleId: r.id,
          kind: r.kind,
          detail: `${deal.instrument} is rated ${deal.rating}, below the ${r.minRating} floor`,
          enforced: r.enforced,
        })
      }
    }
  }
  return out
}

/** EFO-31: the cycle for a counterparty, with a client-specific override. */
export function cycleFor(
  cycles: SettlementCycle[],
  counterparty: string,
  clientId: string,
  assetClass: SettlementCycle['assetClass'] = 'Equity',
) {
  return (
    cycles.find((c) => c.counterparty === counterparty && c.clientId === clientId && c.assetClass === assetClass) ??
    cycles.find((c) => c.counterparty === counterparty && !c.clientId && c.assetClass === assetClass)
  )
}

/** Settlement date, skipping weekends and the holiday calendar. */
export function settlementDate(from: Date, cycle: string, holidays: MarketHoliday[]) {
  const days = Number(cycle.replace('T+', '')) || 0
  const d = new Date(from)
  let added = 0
  while (added < days) {
    d.setDate(d.getDate() + 1)
    const iso = d.toISOString().slice(0, 10)
    const weekend = d.getDay() === 0 || d.getDay() === 6
    if (!weekend && !holidays.some((h) => h.date === iso)) added += 1
  }
  return d.toISOString().slice(0, 10)
}
