/**
 * Entity slices. Each one listens for `changeApplied` from the approval engine
 * so an approved payload lands on the live record without the screens knowing
 * whether a checker was involved.
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type {
  ActivityEntry,
  Client,
  Broker,
  ConfigListItem,
  ConfigListKey,
  Counterparty,
  Custodian,
  EmailGroup,
  EmailTemplate,
  SecurityMaster,
  CustodianAccount,
  FeeRule,
  FiDeal,
  MarketDataRow,
  OnboardingInstance,
  Portfolio,
  StageStatus,
  Strategy,
} from '../domain/types'
import {
  seedAccounts,
  seedActivity,
  seedClients,
  seedBrokers,
  seedConfigLists,
  seedCounterparties,
  seedCustodians,
  seedEmailGroups,
  seedEmailTemplates,
  seedSecurities,
  seedFees,
  seedAllFiDeals,
  seedMarketData,
  seedOnboarding,
  seedPortfolios,
  seedStrategies,
} from '../domain/seed'
import { changeApplied, changeRejected } from './approvalsSlice'
import { executionCaptured } from './tradingSlice'

const stamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ')

// ---------------------------------------------------------------- clients
const clientsSlice = createSlice({
  name: 'clients',
  initialState: seedClients,
  reducers: {
    clientAdded(state, action: PayloadAction<Client>) {
      state.unshift(action.payload)
    },
    clientPatched(state, action: PayloadAction<{ id: string; patch: Partial<Client> }>) {
      const c = state.find((x) => x.id === action.payload.id)
      if (c) Object.assign(c, action.payload.patch)
    },
    documentPatched(
      state,
      action: PayloadAction<{
        clientId: string
        docId: string
        patch: Partial<Client['documents'][0]>
      }>,
    ) {
      const doc = state
        .find((c) => c.id === action.payload.clientId)
        ?.documents.find((d) => d.id === action.payload.docId)
      if (doc) Object.assign(doc, action.payload.patch)
    },
  },
  extraReducers: (b) => {
    b.addCase(changeApplied, (state, action) => {
      if (action.payload.entity !== 'Client') return
      const c = state.find((x) => x.id === action.payload.entityId)
      if (c) {
        Object.assign(c, action.payload.payload)
        c.status = 'Active'
        c.onboardingStatus = 'Completed'
      }
    })
  },
})

// ---------------------------------------------------------------- onboarding workflow
const onboardingSlice = createSlice({
  name: 'onboarding',
  initialState: seedOnboarding,
  reducers: {
    instanceAdded(state, action: PayloadAction<OnboardingInstance>) {
      state.unshift(action.payload)
    },
    stageUpdated(
      state,
      action: PayloadAction<{
        id: string
        index: number
        status: StageStatus
        completion: number
        note?: string
      }>,
    ) {
      const inst = state.find((i) => i.id === action.payload.id)
      const stage = inst?.stages[action.payload.index]
      if (!inst || !stage) return
      stage.status = action.payload.status
      stage.completion = action.payload.completion
      stage.note = action.payload.note
      stage.updatedAt = stamp()
      if (action.payload.status === 'Complete') {
        const next = Math.min(action.payload.index + 1, inst.stages.length - 1)
        inst.currentStage = next
        const nextStage = inst.stages[next]
        if (nextStage.status === 'Not started') {
          nextStage.status = 'In Progress'
          nextStage.completion = 10
        }
      }
    },
    stageSelected(state, action: PayloadAction<{ id: string; index: number }>) {
      const inst = state.find((i) => i.id === action.payload.id)
      if (inst) inst.currentStage = action.payload.index
    },
    instanceStatusChanged(
      state,
      action: PayloadAction<{ id: string; status: OnboardingInstance['status'] }>,
    ) {
      const inst = state.find((i) => i.id === action.payload.id)
      if (inst) inst.status = action.payload.status
    },
    historyAdded(
      state,
      action: PayloadAction<{ id: string; by: string; text: string }>,
    ) {
      const inst = state.find((i) => i.id === action.payload.id)
      inst?.history.push({ at: stamp(), by: action.payload.by, text: action.payload.text })
    },
  },
  extraReducers: (b) => {
    b.addCase(changeApplied, (state, action) => {
      if (action.payload.entity !== 'Client') return
      const inst = state.find((i) => i.clientId === action.payload.entityId)
      if (!inst) return
      inst.status = 'Completed'
      const last = inst.stages[inst.stages.length - 1]
      last.status = 'Complete'
      last.completion = 100
      inst.history.push({
        at: stamp(),
        by: 'System',
        text: `Final approval ${action.payload.approvalId} granted — client activated`,
      })
    })
    b.addCase(changeRejected, (state, action) => {
      if (action.payload.entity !== 'Client') return
      const inst = state.find((i) => i.clientId === action.payload.entityId)
      if (!inst) return
      inst.status = 'In Progress'
      const last = inst.stages[inst.stages.length - 1]
      last.status = 'Rejected'
      last.completion = 40
      inst.history.push({
        at: stamp(),
        by: 'System',
        text: `Approval ${action.payload.approvalId} returned: ${action.payload.comment}`,
      })
    })
  },
})

// ---------------------------------------------------------------- strategies (screen)
const strategiesSlice = createSlice({
  name: 'strategies',
  initialState: seedStrategies,
  reducers: {
    strategyAdded(state, action: PayloadAction<Strategy>) {
      state.unshift(action.payload)
    },
    strategyPatched(state, action: PayloadAction<{ id: string; patch: Partial<Strategy> }>) {
      const s = state.find((x) => x.id === action.payload.id)
      if (s) Object.assign(s, action.payload.patch)
    },
    /** CO-32: archiving keeps the record and its history — it never deletes. */
    strategyArchived(state, action: PayloadAction<{ id: string; by: string }>) {
      const s = state.find((x) => x.id === action.payload.id)
      if (!s) return
      s.archived = true
      s.status = 'Closed'
      s.archivedAt = stamp().slice(0, 10)
      s.archivedBy = action.payload.by
      s.history.push({
        version: s.version,
        at: stamp(),
        by: action.payload.by,
        note: 'Strategy archived — retained for reuse checks and historic trades',
      })
    },
    strategyHistoryAdded(
      state,
      action: PayloadAction<{ id: string; by: string; note: string }>,
    ) {
      const s = state.find((x) => x.id === action.payload.id)
      if (!s) return
      s.version += 1
      s.history.push({ version: s.version, at: stamp(), by: action.payload.by, note: action.payload.note })
    },
  },
  extraReducers: (b) => {
    b.addCase(changeApplied, (state, action) => {
      if (action.payload.entity !== 'Strategy') return
      const s = state.find((x) => x.id === action.payload.entityId)
      if (!s) return
      Object.assign(s, action.payload.payload)
      s.status = 'Active'
      s.updatedAt = stamp().slice(0, 10)
    })
    b.addCase(changeRejected, (state, action) => {
      if (action.payload.entity !== 'Strategy') return
      const s = state.find((x) => x.id === action.payload.entityId)
      if (s) s.status = 'Changes Requested'
    })
  },
})

// ---------------------------------------------------------------- accounts (screen)
const accountsSlice = createSlice({
  name: 'accounts',
  initialState: seedAccounts,
  reducers: {
    accountAdded(state, action: PayloadAction<CustodianAccount>) {
      state.unshift(action.payload)
    },
    accountPatched(
      state,
      action: PayloadAction<{ id: string; patch: Partial<CustodianAccount> }>,
    ) {
      const a = state.find((x) => x.id === action.payload.id)
      if (a) Object.assign(a, action.payload.patch)
    },
    defaultAccountSet(state, action: PayloadAction<{ clientId: string; id: string }>) {
      state.forEach((a) => {
        if (a.clientId === action.payload.clientId && a.kind === 'Custodian') {
          a.isDefault = a.id === action.payload.id
        }
      })
    },
  },
  extraReducers: (b) => {
    b.addCase(changeApplied, (state, action) => {
      if (action.payload.entity !== 'CustodianAccount') return
      const a = state.find((x) => x.id === action.payload.entityId)
      if (!a) return
      Object.assign(a, action.payload.payload)
      a.status = 'Active'
      a.updatedAt = stamp().slice(0, 10)
    })
    b.addCase(changeRejected, (state, action) => {
      if (action.payload.entity !== 'CustodianAccount') return
      const a = state.find((x) => x.id === action.payload.entityId)
      if (a) a.status = 'Changes Requested'
    })
  },
})

// ---------------------------------------------------------------- portfolios
const portfoliosSlice = createSlice({
  name: 'portfolios',
  initialState: seedPortfolios,
  reducers: {
    portfolioAdded(state, action: PayloadAction<Portfolio>) {
      state.unshift(action.payload)
    },
    portfolioPatched(state, action: PayloadAction<{ id: string; patch: Partial<Portfolio> }>) {
      const p = state.find((x) => x.id === action.payload.id)
      if (p) Object.assign(p, action.payload.patch)
    },
  },
  extraReducers: (b) => {
    /**
     * A captured contract note is the only thing that moves a position — there
     * is no execution feed. Buy: quantity in, weighted-average cost, cash out.
     * Sell: quantity out, cash in, and the gain over cost booked as realised.
     */
    b.addCase(executionCaptured, (state, action) => {
      const p = state.find((x) => x.id === action.payload.portfolioId)
      if (!p) return
      const { instrument, side, execution } = action.payload
      const consideration = execution.quantity * execution.avgPrice
      const holding = p.holdings.find((h) => h.instrument === instrument)

      if (side === 'Buy') {
        if (holding) {
          const totalQty = holding.quantity + execution.quantity
          holding.avgPrice =
            (holding.quantity * holding.avgPrice + consideration) / (totalQty || 1)
          holding.quantity = totalQty
          holding.marketPrice = execution.avgPrice
        } else {
          p.holdings.push({
            instrument,
            assetClass: 'Listed equity',
            quantity: execution.quantity,
            avgPrice: execution.avgPrice,
            marketPrice: execution.avgPrice,
          })
        }
        p.cashBalance = Math.max(p.cashBalance - consideration, 0)
      } else if (holding) {
        const sold = Math.min(execution.quantity, holding.quantity)
        p.realisedPnl = (p.realisedPnl ?? 0) + (execution.avgPrice - holding.avgPrice) * sold
        holding.quantity -= sold
        holding.marketPrice = execution.avgPrice
        if (holding.quantity <= 0) {
          p.holdings = p.holdings.filter((h) => h.instrument !== instrument)
        }
        p.cashBalance += sold * execution.avgPrice
      }

      // Market value is holdings plus cash — keep it honest after every fill.
      p.marketValue =
        p.holdings.reduce(
          (s, h) =>
            s +
            (h.assetClass === 'Government securities'
              ? (h.quantity * h.marketPrice) / 100
              : h.quantity * h.marketPrice),
          0,
        ) + p.cashBalance
    })

    b.addCase(changeApplied, (state, action) => {
      // An approved client cash movement lands on the custody balance.
      if (action.payload.entity === 'CashTransaction') {
        const portfolioId = action.payload.payload.portfolioId as string
        const delta = Number(action.payload.payload.delta ?? 0)
        const p = state.find((x) => x.id === portfolioId)
        if (p) {
          p.cashBalance = Math.max(p.cashBalance + delta, 0)
          p.marketValue = Math.max(p.marketValue + delta, 0)
        }
        return
      }
      if (action.payload.entity !== 'Portfolio') return
      const p = state.find((x) => x.id === action.payload.entityId)
      if (!p) return
      Object.assign(p, action.payload.payload)
      p.status = 'Active'
      p.activationDate = stamp().slice(0, 10)
    })
    b.addCase(changeRejected, (state, action) => {
      if (action.payload.entity !== 'Portfolio') return
      const p = state.find((x) => x.id === action.payload.entityId)
      if (p) p.status = 'Changes Requested'
    })
  },
})

// ---------------------------------------------------------------- fixed income
const fixedIncomeSlice = createSlice({
  name: 'fixedIncome',
  initialState: seedAllFiDeals(),
  reducers: {
    dealAdded(state, action: PayloadAction<FiDeal>) {
      state.unshift(action.payload)
    },
    dealPatched(state, action: PayloadAction<{ id: string; patch: Partial<FiDeal> }>) {
      const d = state.find((x) => x.id === action.payload.id)
      if (d) Object.assign(d, action.payload.patch)
    },
    dealHistoryAdded(state, action: PayloadAction<{ id: string; text: string }>) {
      const d = state.find((x) => x.id === action.payload.id)
      d?.history.push({ at: stamp(), text: action.payload.text })
    },
  },
})

// ---------------------------------------------------------------- master data
/**
 * Spec §5. The registers every other module reads its dropdowns from. Master
 * data must exist before any client or deal can be created — "this is the true
 * first build".
 */
interface MasterState {
  brokers: Broker[]
  custodians: Custodian[]
  securities: SecurityMaster[]
  counterparties: Counterparty[]
  fees: FeeRule[]
  marketData: MarketDataRow[]
  lists: Record<ConfigListKey, ConfigListItem[]>
  emailTemplates: EmailTemplate[]
  emailGroups: EmailGroup[]
}

const masterSlice = createSlice({
  name: 'master',
  initialState: {
    brokers: seedBrokers,
    custodians: seedCustodians,
    securities: seedSecurities,
    counterparties: seedCounterparties,
    fees: seedFees,
    marketData: seedMarketData,
    lists: seedConfigLists,
    emailTemplates: seedEmailTemplates,
    emailGroups: seedEmailGroups,
  } as MasterState,
  reducers: {
    // ---- §5.1 brokers
    brokerAdded(state, action: PayloadAction<Broker>) {
      state.brokers.unshift(action.payload)
    },
    brokerPatched(state, action: PayloadAction<{ id: string; patch: Partial<Broker> }>) {
      const b = state.brokers.find((x) => x.id === action.payload.id)
      if (b) Object.assign(b, action.payload.patch)
    },
    /**
     * §3.2 effective dating — a new rate never overwrites the old one. The
     * outgoing row is closed off the day before the new one starts.
     */
    brokerRateChanged(
      state,
      action: PayloadAction<{
        id: string
        charge: keyof Broker['charges']
        ratePct: number
        fromDate: string
      }>,
    ) {
      const b = state.brokers.find((x) => x.id === action.payload.id)
      if (!b) return
      const series = b.charges[action.payload.charge]
      const open = series.find((r) => !r.toDate)
      if (open) {
        const d = new Date(action.payload.fromDate)
        d.setDate(d.getDate() - 1)
        open.toDate = d.toISOString().slice(0, 10)
      }
      series.unshift({ ratePct: action.payload.ratePct, fromDate: action.payload.fromDate })
    },
    /** §5.1 — a broker with historical trades is deactivated, never deleted. */
    brokerDeactivated(state, action: PayloadAction<string>) {
      const b = state.brokers.find((x) => x.id === action.payload)
      if (b) b.status = 'Inactive'
    },

    // ---- §5.2 custodians
    custodianAdded(state, action: PayloadAction<Custodian>) {
      state.custodians.unshift(action.payload)
    },
    custodianPatched(state, action: PayloadAction<{ id: string; patch: Partial<Custodian> }>) {
      const c = state.custodians.find((x) => x.id === action.payload.id)
      if (c) Object.assign(c, action.payload.patch)
    },

    // ---- §5.3 securities
    securityAdded(state, action: PayloadAction<SecurityMaster>) {
      state.securities.unshift(action.payload)
    },
    securityPatched(state, action: PayloadAction<{ id: string; patch: Partial<SecurityMaster> }>) {
      const sec = state.securities.find((x) => x.id === action.payload.id)
      if (sec) Object.assign(sec, action.payload.patch)
    },
    /** §5.3 "Bulk Upload (File Upload — Securities)". */
    securitiesBulkAdded(state, action: PayloadAction<SecurityMaster[]>) {
      const known = new Set(state.securities.map((x) => x.ticker))
      action.payload.filter((x) => !known.has(x.ticker)).forEach((x) => state.securities.unshift(x))
    },

    // ---- §5.7 configurable dropdown registers
    configItemAdded(
      state,
      action: PayloadAction<{ list: ConfigListKey; item: ConfigListItem }>,
    ) {
      state.lists[action.payload.list].push(action.payload.item)
    },
    configItemToggled(state, action: PayloadAction<{ list: ConfigListKey; id: string }>) {
      const i = state.lists[action.payload.list].find((x) => x.id === action.payload.id)
      if (i) i.active = !i.active
    },

    // ---- §5.7 / §17 B6 email templates and groups
    emailTemplatePatched(
      state,
      action: PayloadAction<{ id: string; patch: Partial<EmailTemplate>; by: string }>,
    ) {
      const t = state.emailTemplates.find((x) => x.id === action.payload.id)
      if (!t) return
      Object.assign(t, action.payload.patch)
      t.updatedBy = action.payload.by
      t.updatedAt = stamp()
    },
    emailGroupPatched(state, action: PayloadAction<{ id: string; recipients: string[] }>) {
      const g = state.emailGroups.find((x) => x.id === action.payload.id)
      if (g) g.recipients = action.payload.recipients
    },

    // ---- §5.5 counterparties
    counterpartyAdded(state, action: PayloadAction<Counterparty>) {
      state.counterparties.unshift(action.payload)
    },
    counterpartyPatched(
      state,
      action: PayloadAction<{ id: string; patch: Partial<Counterparty> }>,
    ) {
      const c = state.counterparties.find((x) => x.id === action.payload.id)
      if (c) Object.assign(c, action.payload.patch)
    },
    feeAdded(state, action: PayloadAction<FeeRule>) {
      state.fees.unshift(action.payload)
    },
    feePatched(state, action: PayloadAction<{ id: string; patch: Partial<FeeRule> }>) {
      const f = state.fees.find((x) => x.id === action.payload.id)
      if (f) Object.assign(f, action.payload.patch)
    },
    priceUpdated(state, action: PayloadAction<{ instrument: string; price: number }>) {
      const m = state.marketData.find((x) => x.instrument === action.payload.instrument)
      if (m) {
        m.changePct = Number((((action.payload.price - m.price) / m.price) * 100).toFixed(2))
        m.price = action.payload.price
      }
    },
  },
})

// ---------------------------------------------------------------- activity log
const activitySlice = createSlice({
  name: 'activity',
  initialState: seedActivity,
  reducers: {
    activityLogged: {
      reducer(state, action: PayloadAction<ActivityEntry>) {
        state.unshift(action.payload)
      },
      prepare(entry: Omit<ActivityEntry, 'id' | 'at'>) {
        return {
          payload: {
            ...entry,
            id: `A-${Math.random().toString(36).slice(2, 9)}`,
            at: stamp(),
          } as ActivityEntry,
        }
      },
    },
  },
  extraReducers: (b) => {
    b.addCase(changeApplied, (state, action) => {
      state.unshift({
        id: `A-${Math.random().toString(36).slice(2, 9)}`,
        at: stamp(),
        actor: 'System',
        role: 'Admin',
        kind: 'backend',
        source: `Approval ${action.payload.approvalId}`,
        text: `${action.payload.entity} ${action.payload.entityId} — payload applied${
          action.payload.autoApproved ? ' (auto-approved, no rule matched)' : ''
        }`,
      })
    })
  },
})

export const { clientAdded, clientPatched, documentPatched } = clientsSlice.actions
export const {
  instanceAdded,
  stageUpdated,
  stageSelected,
  instanceStatusChanged,
  historyAdded,
} = onboardingSlice.actions
export const { strategyAdded, strategyPatched, strategyArchived, strategyHistoryAdded } =
  strategiesSlice.actions
export const { accountAdded, accountPatched, defaultAccountSet } = accountsSlice.actions
export const { portfolioAdded, portfolioPatched } = portfoliosSlice.actions
export const { dealAdded, dealPatched, dealHistoryAdded } = fixedIncomeSlice.actions
export const {
  brokerAdded,
  brokerPatched,
  brokerRateChanged,
  brokerDeactivated,
  custodianAdded,
  custodianPatched,
  securityAdded,
  securityPatched,
  securitiesBulkAdded,
  configItemAdded,
  configItemToggled,
  emailTemplatePatched,
  emailGroupPatched,
  counterpartyAdded,
  counterpartyPatched,
  feeAdded,
  feePatched,
  priceUpdated,
} = masterSlice.actions
export const { activityLogged } = activitySlice.actions

export const entityReducers = {
  clients: clientsSlice.reducer,
  onboarding: onboardingSlice.reducer,
  strategies: strategiesSlice.reducer,
  accounts: accountsSlice.reducer,
  portfolios: portfoliosSlice.reducer,
  fixedIncome: fixedIncomeSlice.reducer,
  master: masterSlice.reducer,
  activity: activitySlice.reducer,
}
