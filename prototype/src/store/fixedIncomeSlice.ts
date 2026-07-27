/**
 * The fixed income desk. The nine security types share a deal record but each
 * has mechanics the others do not: repo has collateral and a regulatory
 * haircut, T-Bills have ISINs and auction phases, deposits have a day-count
 * convention that varies by counterparty.
 *
 * The calculations live here rather than in the screens, because a settlement
 * value or a premature amount has to come out the same wherever it is asked for.
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type {
  FiConfirmation,
  FiDayCount,
  FiLetter,
  HaircutBand,
  IsinRecord,
  MaturityInstruction,
  PlacementRow,
  RepoCollateral,
  SavingsSecurity,
  SweepMovement,
  SweepRule,
} from '../domain/types'
import {
  seedCollateral,
  seedFiConfirmations,
  seedFiLetters,
  seedHaircuts,
  seedIsins,
  seedMaturityInstructions,
  seedPlacement,
  seedSavings,
  seedSweepRules,
} from '../domain/seed'

const stamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ')

export interface FixedIncomeState {
  isins: IsinRecord[]
  haircuts: HaircutBand[]
  collateral: RepoCollateral[]
  confirmations: FiConfirmation[]
  letters: FiLetter[]
  placement: PlacementRow[]
  savings: SavingsSecurity[]
  sweepRules: SweepRule[]
  sweeps: SweepMovement[]
  maturities: MaturityInstruction[]
  /** FI-REP-11: market value must cover (100 + X)% of the maturity value. */
  coverMarginPct: number
}

const initialState: FixedIncomeState = {
  isins: seedIsins,
  haircuts: seedHaircuts,
  collateral: seedCollateral,
  confirmations: seedFiConfirmations,
  letters: seedFiLetters,
  placement: seedPlacement,
  savings: seedSavings,
  sweepRules: seedSweepRules,
  sweeps: [],
  maturities: seedMaturityInstructions,
  coverMarginPct: 10,
}

const slice = createSlice({
  name: 'fixedIncome2',
  initialState,
  reducers: {
    isinAdded(state, action: PayloadAction<IsinRecord>) {
      state.isins.unshift(action.payload)
    },
    isinsRefreshed(state, action: PayloadAction<string>) {
      state.isins.forEach((i) => {
        i.updatedOn = action.payload
        if (i.status === 'Auction notice') i.status = 'Active'
      })
    },
    haircutChanged(state, action: PayloadAction<{ id: string; pct: number }>) {
      const h = state.haircuts.find((x) => x.id === action.payload.id)
      if (h) h.pct = action.payload.pct
    },
    coverMarginChanged(state, action: PayloadAction<number>) {
      state.coverMarginPct = action.payload
    },

    collateralAdded(state, action: PayloadAction<RepoCollateral>) {
      state.collateral.unshift(action.payload)
    },
    collateralRemoved(state, action: PayloadAction<string>) {
      state.collateral = state.collateral.filter((c) => c.id !== action.payload)
    },

    confirmationRecorded(state, action: PayloadAction<FiConfirmation>) {
      state.confirmations.unshift(action.payload)
    },
    confirmationAuthorised(state, action: PayloadAction<{ id: string; by: string }>) {
      const c = state.confirmations.find((x) => x.id === action.payload.id)
      if (!c) return
      c.status = 'Authorised with exception'
      c.authorisedBy = action.payload.by
    },

    letterGenerated(state, action: PayloadAction<FiLetter>) {
      state.letters.unshift(action.payload)
    },
    letterPatched(state, action: PayloadAction<{ id: string; patch: Partial<FiLetter> }>) {
      const l = state.letters.find((x) => x.id === action.payload.id)
      if (l) Object.assign(l, action.payload.patch)
    },

    placementRowsAdded(state, action: PayloadAction<PlacementRow[]>) {
      state.placement.unshift(...action.payload)
    },

    savingsAdded(state, action: PayloadAction<SavingsSecurity>) {
      state.savings.unshift(action.payload)
    },
    savingsRateChanged(state, action: PayloadAction<{ id: string; ratePct: number; from: string }>) {
      const s = state.savings.find((x) => x.id === action.payload.id)
      if (!s) return
      s.ratePct = action.payload.ratePct
      s.rateFrom = action.payload.from
    },
    sweepRuleSet(state, action: PayloadAction<SweepRule>) {
      state.sweepRules = state.sweepRules.filter((r) => r.clientId !== action.payload.clientId)
      state.sweepRules.unshift(action.payload)
    },
    swept(state, action: PayloadAction<SweepMovement & { savingsId: string }>) {
      const { savingsId, ...movement } = action.payload
      const s = state.savings.find((x) => x.id === savingsId)
      if (s) {
        s.balance += movement.direction === 'To savings' ? movement.amount : -movement.amount
      }
      state.sweeps.unshift({ ...movement, at: stamp() })
    },

    maturityInstructed(state, action: PayloadAction<MaturityInstruction>) {
      state.maturities.unshift(action.payload)
    },
  },
})

export const {
  isinAdded,
  isinsRefreshed,
  haircutChanged,
  coverMarginChanged,
  collateralAdded,
  collateralRemoved,
  confirmationRecorded,
  confirmationAuthorised,
  letterGenerated,
  letterPatched,
  placementRowsAdded,
  savingsAdded,
  savingsRateChanged,
  sweepRuleSet,
  swept,
  maturityInstructed,
} = slice.actions

export default slice.reducer

// ---------------------------------------------------------------- calculations

/** Days between two dates on the convention the counterparty uses — FI-FD-11. */
export function dayCount(from: string, to: string, basis: FiDayCount) {
  const a = new Date(from)
  const b = new Date(to)
  if (basis === '30/360 (per year)') {
    const months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth())
    return months * 30 + (b.getDate() - a.getDate())
  }
  return Math.round((b.getTime() - a.getTime()) / 86_400_000)
}

export function basisDenominator(basis: FiDayCount) {
  return basis === 'Actual/360' ? 360 : basis === '30/360 (per year)' ? 360 : 365
}

/** Simple interest on the counterparty's convention. */
export function interestFor(
  amount: number,
  ratePct: number,
  from: string,
  to: string,
  basis: FiDayCount = 'Actual/365',
) {
  return (amount * ratePct * dayCount(from, to, basis)) / (100 * basisDenominator(basis))
}

/**
 * FI-TB-05: a discount bill's settlement value is the face value discounted at
 * the purchase yield for the days to maturity.
 */
export function settlementValueFor(faceValue: number, yieldPct: number, days: number) {
  const value = faceValue / (1 + (yieldPct / 100) * (days / 365))
  return { settlementValue: Math.round(value), pricePer100: (value / faceValue) * 100 }
}

/** FI-REP-17: the haircut band for a security's remaining term. */
export function haircutFor(bands: HaircutBand[], maturityDate: string) {
  const years = (new Date(maturityDate).getTime() - Date.now()) / (365 * 86_400_000)
  return [...bands].sort((a, b) => a.maxYears - b.maxYears).find((b) => years <= b.maxYears)?.pct ?? 12
}

/**
 * FI-REP-11: collateral is sufficient when its market value covers the maturity
 * value plus the configured margin, after the regulatory haircut.
 */
export function collateralCover(
  marketValue: number,
  maturityValue: number,
  haircutPct: number,
  marginPct: number,
) {
  const afterHaircut = marketValue * (1 - haircutPct / 100)
  const coverPct = maturityValue ? (afterHaircut / maturityValue) * 100 : 0
  return { afterHaircut, coverPct, compliant: coverPct >= 100 + marginPct }
}

/** FI-REP-08 / FI-FD-06: breaking a deal early pays interest to that date, less a penalty. */
export function prematureAmount(
  principal: number,
  ratePct: number,
  from: string,
  breakOn: string,
  penaltyPct: number,
  basis: FiDayCount = 'Actual/365',
) {
  const gross = interestFor(principal, ratePct, from, breakOn, basis)
  const penalty = (gross * penaltyPct) / 100
  return { days: dayCount(from, breakOn, basis), gross, penalty, total: principal + gross - penalty }
}
