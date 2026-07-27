/** Domain model for the ATrad prototype. Mirrors the entities in the implementation plan. */

export type Role =
  | 'Front Office'
  | 'Operations'
  | 'Portfolio Manager'
  | 'Compliance'
  | 'Back Office'
  | 'CEO / Director'
  | 'Admin'

export const ROLES: Role[] = [
  'Front Office',
  'Operations',
  'Portfolio Manager',
  'Compliance',
  'Back Office',
  'CEO / Director',
  'Admin',
]

export type EntityStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Changes Requested'
  | 'Active'
  | 'Suspended'
  | 'Closed'
  | 'Inactive'

/** Every capability in the system is one of these three. See the implementation plan. */
export type CapabilityKind = 'workflow' | 'screen' | 'backend'

// ---------------------------------------------------------------- approvals
export type ApprovalAction =
  | 'CREATE'
  | 'UPDATE'
  | 'ARCHIVE'
  | 'UPLOAD'
  | 'SUBMIT'
  | 'APPROVE'
  | 'REJECT'

export type ApprovalStatus =
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Changes Requested'
  | 'Auto-approved'

export type ApprovalEntity =
  | 'Strategy'
  | 'CustodianAccount'
  | 'Client'
  | 'Portfolio'
  | 'EquityOrder'
  | 'FixedIncomeDeal'
  | 'User'
  | 'EquityDeal'
  | 'CashTransaction'
  | 'PortfolioFee'
  | 'WhtRate'
  | 'SecurityValuation'
  | 'Nominee'
  | 'CounterpartyCheck'
  | 'ClientRegistration'

export interface ApprovalDecision {
  level: number
  approverRole: Role
  decidedBy?: string
  decision?: 'Approved' | 'Rejected'
  comment?: string
  decidedAt?: string
}

export interface ApprovalRequest {
  id: string
  entity: ApprovalEntity
  entityId: string
  entityLabel: string
  action: ApprovalAction
  /** The staged change. Never applied to the live record until approved. */
  payload: Record<string, unknown>
  before?: Record<string, unknown>
  requestedBy: string
  requestedByRole: Role
  /** Where the request came from — a screen or a workflow stage. */
  source: string
  sourceKind: CapabilityKind
  status: ApprovalStatus
  currentLevel: number
  decisions: ApprovalDecision[]
  correlationId?: string
  createdAt: string
  comments: { by: string; at: string; text: string }[]
}

/** Approval rules held as data so compliance can change them without a release. */
export interface ApprovalRule {
  id: string
  entity: ApprovalEntity
  action: ApprovalAction | '*'
  description: string
  /** Optional threshold in LKR — rule only fires above this value. */
  thresholdLkr?: number
  /** Optional field list — rule only fires when one of these fields changed. */
  triggerFields?: string[]
  approverRoles: Role[]
  effect: string
  active: boolean
}

// ---------------------------------------------------------------- clients
/** The fixed set of agreement types the BRD names — CO-04. */
export const DOCUMENT_TYPES = [
  'KYC Forms',
  'Fund Management Agreement',
  'Fee Annexure',
  'Power of Attorney',
  'Email Indemnity',
  'Fax Indemnity',
  'Authorized Signatory Letter',
  'Fund Transfer Account Authorization',
  'Other / Additional',
] as const
export type DocumentType = (typeof DOCUMENT_TYPES)[number]

/** CO-12: some documents are restricted to Compliance and Portfolio Management. */
export type DocAccess = 'Ops + Compliance + PM' | 'Compliance + PM only'

/** One superseded upload. CO-08 / SC-13: replacing a file archives, never deletes. */
export interface DocVersion {
  version: number
  fileName: string
  uploadedBy: string
  uploadedAt: string
  validFrom?: string
  validTo?: string
  archivedAt?: string
}

export interface ClientDoc {
  id: string
  name: string
  docType: DocumentType
  category: 'KYC' | 'Mandate' | 'Account' | 'Compliance'
  status: 'Received' | 'Missing' | 'Expired'
  /** Corporate-only or individual-only requirement — CO-02. */
  appliesTo?: 'Individual' | 'Corporate' | 'Joint' | 'All'
  access: DocAccess
  fileName?: string
  validFrom?: string
  validTo?: string
  uploadedBy?: string
  version: number
  history: DocVersion[]
}

/** CO-05: agreement templates change over time and can differ by client type. */
export interface DocTemplate {
  id: string
  docType: DocumentType
  name: string
  appliesTo: 'Individual' | 'Corporate' | 'Joint' | 'All'
  version: number
  effectiveFrom: string
  fileName: string
  requiresDualDirectorApproval: boolean
  updatedBy: string
  history: { version: number; effectiveFrom: string; fileName: string; retiredOn: string }[]
}

// ---------------------------------------------------------------- client parties
/** CO-41 / SC-15. */
export interface Nominee {
  id: string
  name: string
  contactNo: string
  nic: string
  address: string
  nominationPct: number
  poaAllowsNomination: boolean
  documents: string[]
}

/** CO-22 / SC-10 — the primary holder's NIC is the account reference. */
export interface JointHolder {
  id: string
  isPrimary: boolean
  fullName: string
  nic: string
  dob?: string
  email?: string
  phone?: string
}

/** CO-23 / SC-09. */
export interface Director {
  id: string
  name: string
  nic: string
  designation: string
  appointedOn?: string
}

export interface BeneficialOwner {
  id: string
  name: string
  nic: string
  ownershipPct: number
  country: string
}

/** CO-19 — a renewed passport never overwrites the old one. */
export interface PassportRecord {
  number: string
  issuedOn?: string
  expiresOn?: string
  supersededOn?: string
}

/** CO-42 / SC-14 — three tabs of counterparty checks. */
export type CounterpartyCheckKind = 'Repo / T-Bill / T-Bond' | 'Unit Trust' | 'Savings Account'

export interface CounterpartyCheck {
  id: string
  kind: CounterpartyCheckKind
  counterparty: string
  identificationNo?: string
  accountNo: string
  bank?: string
  branch?: string
  currency?: string
  approvalLevel?: string
  status: 'Active' | 'Inactive'
}

/** CO-18: the onboarding lifecycle status the BRD names. */
export type ClientStatus = 'Prospect' | 'Pending' | 'Confirmed' | 'Exited'

/** The lines of business in ATrad Wealth scope. Unit Trust operation is LIV's — spec §0.2. */
export type Vertical = 'Institutional' | 'Multi-family office'

export const SOURCES_OF_WEALTH = [
  'Employment income',
  'Business income',
  'Investment income',
  'Inheritance',
  'Sale of property',
  'Retirement proceeds',
  'Other',
] as const

export interface Client {
  id: string
  clientCode: string
  /** CO-16: company registration no. for corporates, NIC/passport for individuals. */
  clientId: string
  clientIdType: 'Company Registration' | 'NIC' | 'Passport'
  legalName: string
  clientType: 'Corporate' | 'Individual' | 'Joint'
  vertical: Vertical
  registrationNo?: string
  taxId?: string
  email: string
  /** CO-21: several addresses of each kind are supported. */
  emails: string[]
  phone: string
  phones: string[]
  address: string
  correspondenceAddress?: string
  adviser: string
  riskProfile: 'Conservative' | 'Moderate' | 'Growth' | 'Aggressive'
  /** CO-01: what the first meeting captured. */
  investmentObjective?: string
  liquidityNeeds?: string
  mandateSummary: string
  status: EntityStatus
  /** CO-18 — distinct from the internal record status. */
  clientStatus: ClientStatus
  onboardingStatus: 'Not started' | 'In Progress' | 'Waiting for Approval' | 'Completed'

  // ---- individual identity (CO-21)
  prefix?: string
  firstName?: string
  middleName?: string
  lastName?: string
  otherNames?: string
  dob?: string
  placeOfBirth?: string
  occupation?: string
  employer?: string
  nic?: string
  passport?: PassportRecord
  /** CO-19 — superseded passports are retained. */
  passportHistory: PassportRecord[]
  citizenship?: string
  countryOfResidence?: string
  mothersMaidenName?: string
  tin?: string
  fatcaLiable: boolean
  kycSignedDate?: string
  sourceOfWealth: string[]
  pep: boolean

  // ---- parties
  jointHolders: JointHolder[]
  directors: Director[]
  beneficialOwners: BeneficialOwner[]
  nominees: Nominee[]
  counterpartyChecks: CounterpartyCheck[]

  // ---- dates (CO-14: these are two different things)
  createdAt: string
  /** The date operations began creating the client record. */
  creationDate?: string
  /** The date funds or assets actually arrived — the inception date. */
  investmentStartDate?: string

  documents: ClientDoc[]
  /** CO-06 / CO-24: every field change keeps its old value and the date it changed. */
  changeLog: { at: string; by: string; field: string; from: string; to: string }[]
}

// ---------------------------------------------------------------- onboarding workflow
export type StageStatus = 'Not started' | 'In Progress' | 'Complete' | 'Rejected' | 'Waiting'

export interface OnboardingStage {
  key: string
  title: string
  role: Role
  status: StageStatus
  completion: number
  kind: CapabilityKind
  note?: string
  updatedAt?: string
}

export interface OnboardingInstance {
  id: string
  clientId: string
  clientName: string
  currentStage: number
  status: 'In Progress' | 'Waiting for Approval' | 'Completed'
  stages: OnboardingStage[]
  startedAt: string
  history: { at: string; by: string; text: string }[]
}

// ---------------------------------------------------------------- strategy (screen)
export interface AllocationBand {
  assetClass: string
  min: number
  target: number
  max: number
}

export type StrategyType = 'Balanced' | 'Growth' | 'Income' | 'Capital preservation' | 'Liquidity'

export interface Strategy {
  id: string
  code: string
  /** CO-30: NIC / primary-holder NIC / company registration, by client type. */
  strategyIdRef?: string
  strategyType?: StrategyType
  fromDate?: string
  name: string
  clientId?: string
  mandate: string
  objective: string
  riskProfile: 'Conservative' | 'Moderate' | 'Growth' | 'Aggressive'
  benchmark: string
  currency: string
  universe: string[]
  bands: AllocationBand[]
  restrictions: string
  liquidityConstraint: string
  managementFeePct: number
  whtPct: number
  owner: string
  status: EntityStatus
  version: number
  updatedAt: string
  /** CO-32: archived strategies stay visible in history, never deleted. */
  archived?: boolean
  archivedAt?: string
  archivedBy?: string
  /** Prior versions, so a reusable strategy can be found before making a new one. */
  history: { version: number; at: string; by: string; note: string }[]
}

// ---------------------------------------------------------------- custodian (screen)
export type AccountKind = 'Custodian' | 'CDS' | 'GSEC/CBSL' | 'Settlement' | 'Bank'

export interface CustodianAccount {
  id: string
  clientId: string
  kind: AccountKind
  bank: string
  branch: string
  accountNo: string
  accountName: string
  currency: string
  isDefault: boolean
  status: EntityStatus
  documents: string[]
  updatedAt: string
  /** CO-25 */
  cashTransferDate?: string
  /** CO-26 — CDS accounts */
  entityCode?: string
  clientNic?: string
  /** CO-28 — GSEC/CBSL accounts */
  securitySpecification?: 'Repo' | 'T-Bond' | 'T-Bill'
  openingConfirmation?: string
  deactivationConfirmation?: string
  /** CO-11 — an account Lynear pays money back to. */
  isFundTransferAccount?: boolean
}

// ---------------------------------------------------------------- portfolio
export interface Portfolio {
  id: string
  code: string
  name: string
  clientId: string
  strategyId: string
  currency: string
  accountType: string
  custodianAccountId?: string
  cdsAccountId?: string
  openingCash: number
  marketValue: number
  cashBalance: number
  valuationFrequency: 'Daily' | 'Weekly' | 'Monthly'
  /** CO-33 */
  portfolioType?: 'Fixed Income' | 'Equity' | 'Cash Management' | 'Balanced'
  fromDate?: string
  /** CO-34 — the PM tagged to this portfolio (Investment Advisor Code). */
  portfolioManagerId?: string
  reportingGroup: string
  status: EntityStatus
  activationDate?: string
  holdings: Holding[]
  /** Booked when a sell executes — cost basis leaves, the gain stays here. */
  realisedPnl?: number
}

export interface Holding {
  instrument: string
  assetClass: string
  quantity: number
  avgPrice: number
  marketPrice: number
}

// ---------------------------------------------------------------- fees, WHT, valuation
/** CO-35: fees are tiered by amount band, per instrument type, per asset class. */
export type FeeAssetClass = 'Equity' | 'Fixed Income' | 'Unit Trust'

export interface FeeTier {
  id: string
  assetClass: FeeAssetClass
  instrumentType: string
  /** Band the rate applies to — e.g. first 20M, then next 20M. */
  fromAmount: number
  toAmount?: number
  ratePct: number
}

/** One fee agreement for one portfolio, effective for a period. CO-35..37. */
export interface PortfolioFee {
  id: string
  clientId: string
  portfolioId: string
  /** CO-36: defaults to the portfolio start date but may be amended. */
  fromDate: string
  toDate?: string
  minPortfolio: number
  maxPortfolio?: number
  tiers: FeeTier[]
  vatPct: number
  ssclPct: number
  status: EntityStatus
  /** CO-36: superseded fees are retained, never overwritten. */
  supersededBy?: string
  createdBy: string
  createdAt: string
}

/** CO-38: withholding tax is held at CLIENT level, with history. */
export interface WhtRate {
  id: string
  clientId: string
  taxType: string
  ratePct: number
  fromDate: string
  toDate?: string
  /** Foreign clients are currently exempt on equity dividends. */
  exempt: boolean
  note?: string
  supersededBy?: string
  createdBy: string
  createdAt: string
}

export const VALUATION_METHODS = [
  'Mark to Market (M2M)',
  'Amortised cost',
  'Interest accrued',
  'Last traded price',
] as const
export type ValuationMethod = (typeof VALUATION_METHODS)[number]

/** CO-39: one method per portfolio, applied to every security in it. */
export interface SecurityValuation {
  id: string
  portfolioId: string
  method: ValuationMethod
  fromDate: string
  createdBy: string
}

// ---------------------------------------------------------------- equity
// ---------------------------------------------------------------- equity deal entry
/**
 * A deal is for ONE portfolio. A client does not necessarily want every stock in
 * the strategy, so the unit of work is client → portfolio → stock → quantity,
 * staged in a deal bucket and submitted together.
 *
 * Statuses follow the released system: Initial (in the bucket) → Pending (with a
 * checker) → Approved → Instruction_Sent (broker told) → Executed (fill captured).
 */
export type EquityDealStatus =
  | 'Initial'
  | 'Pending'
  | 'Approved'
  | 'Instruction_Sent'
  | 'Executed'
  | 'Rejected'

export type BetterPrice = 'Equal' | 'Better or equal' | 'Any price'

/**
 * There is no market connection, so the fill is typed in from the broker's
 * contract note. This is the capture point that replaces an execution feed.
 */
export interface DealExecution {
  quantity: number
  avgPrice: number
  broker: string
  contractNote: string
  tradeDate: string
  capturedBy: string
  capturedAt: string
}

export interface EquityDeal {
  id: string
  securityId: string
  clientId: string
  portfolioId: string
  broker: string
  cdsAccountId?: string
  instrument: string
  side: 'Buy' | 'Sell'
  quantity: number
  /** The price the PM wants confirmed — not necessarily the fill. */
  price: number
  lastClosingPrice: number
  betterPrice: BetterPrice
  settlementBasis: 'T+1' | 'T+2' | 'T+3'
  pmNote?: string
  status: EquityDealStatus
  approvalId?: string
  execution?: DealExecution
  createdBy: string
  createdAt: string
  history: { at: string; text: string }[]
}

// ---------------------------------------------------------------- cash movement
export type CashTxnType = 'Deposit' | 'Withdrawal' | 'Other Credit' | 'Other Debit'

/**
 * Money in and out of the custody account. No bank integration either, so the
 * bank's own reference is captured by hand and is what operations reconcile against.
 */
export interface CashTransaction {
  id: string
  clientId: string
  portfolioId: string
  accountId?: string
  type: CashTxnType
  amount: number
  valueDate: string
  bankReference: string
  remark?: string
  status: 'Pending Approval' | 'Approved' | 'Rejected'
  approvalId?: string
  by: string
  createdAt: string
}

// ---------------------------------------------------------------- fixed income
export type FiInstrument =
  | 'T-Bill'
  | 'T-Bond'
  | 'Repo'
  | 'Fixed Deposit'
  | 'Commercial Paper'
  | 'Debenture'
  | 'Securitization'

export interface FiDeal {
  id: string
  instrument: FiInstrument
  clientId?: string
  portfolioId: string
  counterparty: string
  custodian: string
  faceValue: number
  rate: number
  tradeDate: string
  maturityDate: string
  settlementDate?: string
  stage: number
  status:
    | 'Draft'
    | 'Awaiting Confirmation'
    | 'Settled'
    | 'Pre-matured'
    | 'Rolled'
    | 'Matured'
    | 'Not executed'
  history: { at: string; text: string }[]

  // ---- instrument specifics
  /** FI-TB-01: primary market means an auction, with a first and second phase. */
  market?: 'Primary' | 'Secondary'
  phase?: '1st phase' | '2nd phase'
  isin?: string
  /** FI-TB-05: settlement value derives from face value and purchase yield. */
  settlementValue?: number
  pricePer100?: number
  securityId?: string
  /** FI-REP-06 / FI-FD-05: only a PM may release the instruction. */
  authorisedBy?: string
  fd?: FdDetails
  debenture?: DebentureDetails
  /** Repo and T-Bond deals settle against collateral. */
  collateralIds?: string[]
}

// ---------------------------------------------------------------- master data
/**
 * Spec §5. Master data must exist before any client or deal can be created —
 * "this is the true first build". Every rate here is effective-dated (§3.2)
 * because the BRD requires outdated values to be retained as history, never
 * overwritten.
 */

/** One rate with a validity window. §3.2 — nothing is ever overwritten in place. */
export interface EffectiveRate {
  ratePct: number
  fromDate: string
  toDate?: string
}

/** §5.1 — the charges the broker levies, each independently effective-dated. */
export interface BrokerCharges {
  brokerage: EffectiveRate[]
  govtCess: EffectiveRate[]
  cseFee: EffectiveRate[]
  secCess: EffectiveRate[]
  cdsFee: EffectiveRate[]
  btt: EffectiveRate[]
}

/**
 * §5.1 Broker Management. Drives equity order routing, TTR file attribution and
 * the automated brokerage verification the BRD asks for: "the new system should
 * have the capability to automatically calculate brokerage charges and other fees."
 */
export interface Broker {
  id: string
  /** Unique; participates in the TTR naming convention `TTR YYYY-MM-DD-Broker-UI/HY-2`. */
  code: string
  name: string
  /** Order emails go here — one email per stock per broker. */
  emails: string[]
  contactPerson?: string
  telephone?: string
  charges: BrokerCharges
  /** Both formats must be supported concurrently. */
  ttrFormat: 'Old (JKCS)' | 'New'
  settlementCycle: 'T+1' | 'T+3'
  status: 'Active' | 'Inactive'
}

/** §5.2 Custodian Management. A single CDS account can have only one custodian. */
export interface Custodian {
  id: string
  code: string
  name: string
  /** Feeds the Branch dropdown on the Custodian Account screen. */
  branches: string[]
  settlementCycle: 'T+1' | 'T+3'
  /** "None" means operations check the custodian's portal by hand. */
  reportFormat: 'TTR' | 'Excel' | 'None (manual portal check)'
  status: 'Active' | 'Inactive'
}

/** §5.3 Security Management — the equity/stock register. */
export interface SecurityMaster {
  id: string
  /** e.g. `JKH.N0000`. Unique. */
  ticker: string
  name: string
  /** Drives sector-exclusion pre-trade compliance. */
  sector: string
  issuer: string
  status: 'Active' | 'Inactive'
}

export type CounterpartyType =
  | 'Bank'
  | 'Primary Dealer'
  | 'Unit Trust House'
  | 'Trustee'
  | 'Issuer'
  | 'Broker'
  | 'Custodian'

export const COUNTERPARTY_INSTRUMENTS = [
  'Repo',
  'T-Bill',
  'T-Bond',
  'Fixed Deposit',
  'RID',
  'Unit Trust',
  'Securitization',
  'Commercial Paper',
  'Debenture',
  'Savings',
] as const

/** §5.5 — threshold amount → rate, effective-dated. Savings rates change monthly. */
export interface SavingsRateSlab {
  id: string
  thresholdAmount: number
  ratePct: number
  fromDate: string
  toDate?: string
}

/**
 * §5.5 Counterparty Management. "Creating/Adding a new counterparty to the system
 * will be handled by the administrator. The created counterparty will be listed
 * here for the front office user to select."
 */
export interface Counterparty {
  id: string
  name: string
  code: string
  /** A counterparty can be several things at once. */
  types: CounterpartyType[]
  applicableInstruments: string[]
  contact: string
  /**
   * §10.4 repo margin. Market value of collateral must exceed (100 + X)% of the
   * maturity value. Per counterparty — only Compliance or a PM may set it.
   */
  repoMarginXPct?: number
  /** Varies by counterparty; drives FD maturity and interest maths (§10.7). */
  interestBasis?: 'Actual/Actual' | 'Actual/365' | 'Actual/360' | '30/360 (per year)'
  /** §10.7 — three distinct maturity-date methods exist across counterparties. */
  maturityMethod?: 'Day count from start' | 'Interest by years' | 'Interest by days'
  savingsSlabs: SavingsRateSlab[]
  status: EntityStatus
}

/** §5.7 — a configurable dropdown list. Held as data so Admin can change it. */
export interface ConfigListItem {
  id: string
  value: string
  /** Corporate source-of-wealth options differ from individual/joint (§7.12). */
  appliesTo?: 'All' | 'Individual' | 'Joint' | 'Corporate'
  active: boolean
}

export type ConfigListKey =
  | 'instrumentTypes'
  | 'taxTypes'
  | 'sourceOfWealthIndividual'
  | 'sourceOfWealthCorporate'
  | 'portfolioTypes'
  | 'sectors'

/**
 * §5.7 / §17 B6. Every outbound letter and email. Lynear supplies the bodies —
 * the register exists so the placeholders and routing are testable now.
 */
export type EmailTemplateKey =
  | 'Equity order'
  | 'Order amendment'
  | 'Order cancellation'
  | 'T-Bill auction order'
  | 'T-Bill secondary market order'
  | 'Repo letter'
  | 'Instruction letter'
  | 'Premature letter'
  | 'Maturity letter'
  | 'User change notification'

export interface EmailTemplate {
  id: string
  key: EmailTemplateKey
  subject: string
  body: string
  /** Tokens the generator substitutes, e.g. `<Order ID>`. */
  placeholders: string[]
  /** False until Lynear supplies the approved wording — spec §17 B6. */
  suppliedByLynear: boolean
  updatedBy: string
  updatedAt: string
}

/** §3.7 — who gets copied on user-detail changes. Configurable from admin. */
export interface EmailGroup {
  id: string
  name: string
  purpose: string
  recipients: string[]
}

export interface FeeRule {
  id: string
  name: string
  basis: 'AUM' | 'Transaction' | 'Performance'
  ratePct: number
  tier: string
  whtPct: number
  effectiveFrom: string
}

export interface MarketDataRow {
  instrument: string
  name: string
  sector: string
  price: number
  changePct: number
  freeFloatPct: number
  rating: string
  /** EFO-30 — from the CSE, refreshed quarterly by operations. */
  marketCap?: number
  turnover?: number
  issuedShares?: number
  freeFloatUpdatedOn?: string
  source?: 'CSE' | 'Bloomberg' | 'Manual'
}

// ---------------------------------------------------------------- user management
/** Three states, not a boolean — Blocked is what the lockout policy produces. UM-14. */
export type UserStatus = 'Active' | 'Inactive' | 'Blocked'

export interface AppUser {
  id: string
  /** Login name. Never editable after creation — UM-10. */
  username: string
  firstName: string
  lastName: string
  email: string
  mobile: string
  /** A user may hold several roles at once and gains the union of them — UM-04. */
  roles: Role[]
  /** Investment Advisor Codes; several per user — UM-06. */
  advisorCodes: string[]
  status: UserStatus
  mfaEnrolled: boolean
  /** Forced change on first login — UM-16. */
  mustChangePassword: boolean
  failedAttempts: number
  passwordSetAt: string
  passwordExpiresAt: string
  lastLoginAt?: string
  createdBy: string
  createdAt: string
  /** True while an edit is parked in the approval queue. */
  pendingChange?: boolean
}

export type RoleCategory =
  | 'Platform'
  | 'Front Office Users'
  | 'Back Office Users'
  | 'Operations Users'
  | 'Compliance Users'
  | 'Oversight'

/** Permission keys are grouped by module purely for display. */
export interface PermissionDef {
  key: string
  module: string
  label: string
}

export interface RoleDefinition {
  key: Role
  /** Role grouping / categorisation — UM-02. */
  category: RoleCategory
  description: string
  /** Only ATrad may create roles or move permissions — UM-01. */
  managedBy: 'ATrad Admin' | 'Lynear Admin'
  permissions: string[]
  system: boolean
}

/** Groups a client list under one or more staff so cover is possible — UM-05..08. */
export interface AdvisorCode {
  id: string
  code: string
  name: string
  description: string
  userIds: string[]
  clientIds: string[]
  status: 'Active' | 'Inactive'
  createdBy: string
  createdAt: string
}

/** Held as data so the screen can show it; only ATrad support may change it — UM-23. */
export interface SecurityPolicy {
  minLength: number
  requireUpper: boolean
  requireLower: boolean
  requireNumber: boolean
  requireSpecial: boolean
  lockoutAttempts: number
  /** 'indefinite' — an admin reset is the only way back in. UM-18. */
  lockoutRelease: 'indefinite' | 'timed'
  passwordExpiryDays: number
  mfaMandatory: boolean
  /** Days of silence before the system flags an account for review — UM-15. */
  inactivityFlagDays: number
  /** Everyone copied when a user record changes — UM-11. */
  notificationGroup: string[]
}

export type UserAuditAction =
  | 'User created'
  | 'User updated'
  | 'User deactivated'
  | 'User activated'
  | 'User blocked'
  | 'Password reset'
  | 'Role permissions changed'
  | 'Advisor code created'
  | 'Login failed'
  | 'Login succeeded'
  | 'MFA enrolled'

/** UM-25: id, user, action, timestamp, description — filterable by user and date. */
export interface UserAuditEntry {
  id: string
  at: string
  username: string
  action: UserAuditAction
  description: string
  by: string
}

// ---------------------------------------------------------------- activity
export interface ActivityEntry {
  id: string
  at: string
  actor: string
  role: Role
  kind: CapabilityKind
  source: string
  text: string
  entityId?: string
}

// ================================================================ EQUITY FRONT OFFICE

/**
 * EFO-02 / EFO-04. The PM splits a client's money between equity and fixed
 * income. The **rupee value is what is saved** — the percentage is a calculator
 * convenience and is deliberately not persisted, because after any price move
 * the percentage would no longer describe the amount that was agreed.
 */
export interface AssetAllocation {
  id: string
  clientId: string
  /** The value the split was calculated from, at the moment it was agreed. */
  basisValue: number
  equityLkr: number
  fixedIncomeLkr: number
  unitTrustLkr: number
  cashLkr: number
  setBy: string
  setAt: string
}

/**
 * EFO-01 / EFO-03 / EFO-05. Target holding for one stock in one client's equity
 * book, again stored in rupees. A target of zero (or no row at all) means the
 * client is not invested in that stock today — EFO-18 — and is not an error.
 */
export interface TargetAllocation {
  id: string
  clientId: string
  instrument: string
  targetLkr: number
  setBy: string
  setAt: string
}

/** EFO-03: a target can be applied to one client, everyone, or a named group. */
export type AllocationScope = 'Single client' | 'All clients' | 'Client group'

// ---------------------------------------------------------------- pre-trade compliance
/**
 * EFO-12..17 / EFO-29. Restrictions live here, not inside a strategy's free
 * text, and are maintained on their own screen so a PM cannot weaken a rule
 * while placing an order. Every change is versioned.
 */
export type ComplianceRuleKind =
  | 'Name exclusion'
  | 'Sector exclusion'
  | 'Maximum ownership %'
  | 'Maximum portfolio weight %'
  | 'Minimum credit rating'

export interface PreTradeRule {
  id: string
  kind: ComplianceRuleKind
  /** Blank = applies to every client. */
  clientId?: string
  /** EFO-16: a validation is tied to the ticker it applies to. */
  instrument?: string
  sector?: string
  limitPct?: number
  minRating?: string
  /** EFO-13: advisory notes are shown but never block. */
  enforced: boolean
  note: string
  active: boolean
  createdBy: string
  createdAt: string
  history: { at: string; by: string; change: string }[]
}

/** The outcome of running the rules over a proposed deal. */
export interface RuleBreach {
  ruleId: string
  kind: ComplianceRuleKind
  detail: string
  enforced: boolean
}

// ---------------------------------------------------------------- settlement & day end
/** EFO-31: cycles differ by counterparty and can differ by client. */
export interface SettlementCycle {
  id: string
  counterparty: string
  clientId?: string
  assetClass: 'Equity' | 'Government securities'
  cycle: 'T+0' | 'T+1' | 'T+2' | 'T+3'
  updatedBy: string
  updatedAt: string
}

/** Trade-day calendar, so T+3 skips weekends and holidays. */
export interface MarketHoliday {
  date: string
  name: string
}

/**
 * EFO-32: at day end the net settlement is worked out and tomorrow's opening
 * cash is calculated, replacing the manual adjustment Lynear does by hand.
 */
export interface DayEndRun {
  id: string
  date: string
  lines: {
    portfolioId: string
    openingCash: number
    buys: number
    sells: number
    netSettlement: number
    closingCash: number
  }[]
  status: 'Draft' | 'Posted'
  runBy: string
  runAt: string
}

/** EFO-33: moving idle cash between the fixed income and equity books. */
export interface CashSwitch {
  id: string
  clientId: string
  fromPortfolioId: string
  toPortfolioId: string
  amount: number
  reason: string
  by: string
  at: string
}

/**
 * EFO-07 / EFO-21 / EFO-26. One email per broker per stock, generated from the
 * deals themselves so the content cannot drift from what was approved.
 */
export interface BrokerInstruction {
  id: string
  broker: string
  instrument: string
  side: 'Buy' | 'Sell'
  dealIds: string[]
  lines: {
    cdsAccountNo: string
    cdsAccountName: string
    quantity: number
    price: number
  }[]
  totalQuantity: number
  price: number
  generatedBy: string
  generatedAt: string
  /** Set when the broker comes back with a different price. */
  amendedPrice?: number
  amendedAt?: string
  status: 'Generated' | 'Sent' | 'Amended' | 'Cancelled'
}

// ================================================================ EQUITY BACK OFFICE

/**
 * EBO-01..09. A TTR is the broker's trade file and is the **only** authoritative
 * record for reconciliation — trade confirmations are not separately verified.
 * Two streams exist: one for clients with special handling, one for everyone
 * else, mapped to a portfolio through the CDS account number.
 */
export type TtrStream = 'Regular' | 'Special'

export interface TtrTrade {
  ref: string
  cdsAccountNo: string
  clientCode: string
  instrument: string
  side: 'BUY' | 'SELL'
  quantity: number
  price: number
  tradeDate: string
  /** EBO-08: read from the file; old formats may not carry it. */
  settlementDate?: string
  /** EBO-07: "1" is a live trade, "2" is cancelled and never updates a portfolio. */
  statusFlag: '1' | '2'
  brokerage: number
  otherFees: number
  contractNote: string
}

export interface TtrFile {
  id: string
  /** EBO-04: TTR YYYY-MM-DD-Broker-UI/HY-2 */
  fileName: string
  broker: string
  stream: TtrStream
  format: 'New TTR' | 'Legacy TTR (JKCS)'
  uploadedBy: string
  uploadedAt: string
  trades: TtrTrade[]
  status: 'Parsed' | 'Reconciled' | 'Pending custodian'
}

/** EBO-11, 21, 22 — what the comparison found. */
export type ExceptionKind =
  | 'Quantity — traded more than instructed'
  | 'Quantity — did not execute'
  | 'Quantity — partial fill'
  | 'Price violation'
  | 'Trade without instruction'
  | 'Cancelled trade'
  | 'Format / missing field'
  | 'Brokerage mismatch'

export interface TradeException {
  id: string
  fileId: string
  dealId?: string
  ttrRef?: string
  kind: ExceptionKind
  instrument: string
  clientCode: string
  /** The human-readable narrative the BRD asks for. */
  narrative: string
  instructed?: string
  executed?: string
  /** EBO-21: split executions of one order are flagged as a group. */
  splitGroup?: string
  status: 'Open' | 'Approved' | 'Rejected'
  decidedBy?: string
  decidedAt?: string
  comment?: string
}

/** EBO-14, 23, 24 — the custodian's own record of what settled. */
export interface CustodyRecord {
  id: string
  custodyBank: string
  cdsAccountNo: string
  clientCode: string
  instrument: string
  side: 'BUY' | 'SELL'
  quantity: number
  avgPrice: number
  tradeDate: string
  settlementDate: string
  source: 'TTR-style file' | 'Excel' | 'Portal (manual)'
}

/** EBO-34..37. Entered only when they happen, never daily. */
export type CorporateActionType =
  | 'Cash Dividend'
  | 'Scrip Dividend'
  | 'Rights Issue'
  | 'Share Split'

export interface CorporateAction {
  id: string
  instrument: string
  type: CorporateActionType
  exDate: string
  payDate?: string
  /** Cash dividend: rupees per share. Scrip / rights / split: a ratio. */
  amountPerShare?: number
  ratioFrom?: number
  ratioTo?: number
  rightsPrice?: number
  /** Withholding applied to a cash dividend before the client receives it. */
  taxPct?: number
  status: 'Announced' | 'Applied'
  appliedAt?: string
  appliedBy?: string
  note?: string
}

/**
 * EBO-38..41. Rolling combines yesterday's balance, today's transactions and any
 * corporate action, then recalculates cost, average price and the closing
 * balance. Three actions exist, and the scope is either one portfolio or the
 * whole book.
 */
export type RollAction =
  | 'Roll portfolios and mark to market'
  | 'Update portfolio value and fees'
  | 'Update fees only'

export interface RollLine {
  portfolioId: string
  openingValue: number
  transactions: number
  corporateActions: number
  closingValue: number
  totalCost: number
  avgCostChange: string
  feeAccrued: number
}

export interface RollRun {
  id: string
  date: string
  action: RollAction
  /** Blank scope means every client. */
  portfolioId?: string
  lines: RollLine[]
  runBy: string
  runAt: string
}

/** EBO-41: the fee table valuation is computed from, per client per day. */
export interface FeeLedgerEntry {
  id: string
  date: string
  clientId: string
  portfolioId: string
  portfolioValue: number
  feeAccrued: number
  vat: number
  sscl: number
}

// ================================================================ FIXED INCOME

/** The CBSL security list, refreshed weekly — FI-TB-03/08. */
export interface IsinRecord {
  isin: string
  type: 'T-Bill' | 'T-Bond'
  issueDate: string
  maturityDate: string
  couponPct?: number
  /** Auction notices appear before issue; matured ISINs stay for reporting. */
  status: 'Auction notice' | 'Active' | 'Matured'
  updatedOn: string
}

/** FI-REP-17 — regulatory minimum haircuts by remaining term. */
export interface HaircutBand {
  id: string
  maxYears: number
  pct: number
}

/** FI-REP-11/12/14 — what secures a repo. */
export interface RepoCollateral {
  id: string
  dealId: string
  isin: string
  faceValue: number
  price: number
  marketValue: number
  custodian: string
  haircutPct: number
  /** Market value must be at least (100 + X)% of the maturity value. */
  coverPct: number
  compliant: boolean
  note?: string
}

export type FiDayCount = 'Actual/365' | 'Actual/360' | '30/360 (per year)'

/** FI-FD-01/02/04/11 — the fixed-deposit specifics. */
export interface FdDetails {
  kind: 'Interest at maturity' | 'Regular interest (RID)'
  payoutFrequency?: 'Monthly' | 'Quarterly' | 'Semi-annual' | 'Annual'
  dayCount: FiDayCount
  fdNumber?: string
  seniorCitizen: boolean
  seniorRatePct?: number
}

/** FI-DEB-01/04/05 — a debenture only exists once it is allotted. */
export interface DebentureDetails {
  issuer: string
  appliedFaceValue: number
  receivedFaceValue?: number
  allotmentDate?: string
  couponPct?: number
  zeroCoupon: boolean
  interestPayable: boolean
  status: 'Applied' | 'Receivable' | 'Allotted' | 'Refunded'
  refundAmount?: number
}

/** FI-SAV — the sweeping account mechanic. */
export interface SavingsSecurity {
  id: string
  securityId: string
  clientId: string
  portfolioId: string
  counterparty: string
  accountNo: string
  accountName: string
  accountType: 'Savings' | 'Sweeping'
  issuerDate: string
  balance: number
  ratePct: number
  rateFrom: string
}

export interface SweepRule {
  id: string
  clientId: string
  custodyAccountId: string
  savingsSecurityId: string
  /** The float left in the zero-interest custody account. */
  minimumBalance: number
  active: boolean
}

export interface SweepMovement {
  id: string
  at: string
  clientId: string
  direction: 'To savings' | 'To custody'
  amount: number
  reason: string
}

/** FI-REP-15/16, FI-TB-13, FI-FD-08 — matching the counterparty's confirmation. */
export interface FiConfirmation {
  id: string
  dealId: string
  receivedOn: string
  source: 'Uploaded' | 'Manual entry'
  fields: { name: string; ours: string; theirs: string; matched: boolean }[]
  missingFields: string[]
  status: 'Matched' | 'Discrepancy' | 'Authorised with exception'
  authorisedBy?: string
}

/** Every document the desk produces — FI-REP-10, FI-TB-11/16, FI-FD-07/10. */
export type FiLetterType =
  | 'Deal instruction'
  | 'Confirmation letter'
  | 'Maturity letter'
  | 'Premature withdrawal letter'
  | 'RVP instruction'
  | 'DVP instruction'
  | 'Placement sheet'
  | 'DFT sheet'

export interface FiLetter {
  id: string
  type: FiLetterType
  dealIds: string[]
  counterparty: string
  generatedBy: string
  generatedAt: string
  /** Some letters need a wet signature before they can go out. */
  requiresPhysicalSignature: boolean
  status: 'Generated' | 'Signed' | 'Sent'
}

/** FI-REP-13, FI-TB-16, FI-FD-12 — the cash-flow schedule the desk works from. */
export interface PlacementRow {
  id: string
  date: string
  dealId: string
  securityType: string
  counterparty: string
  clientCode: string
  direction: 'Investment' | 'Maturity' | 'Coupon'
  amount: number
  /** Investments also appear on the DFT sheet. */
  onDft: boolean
}

/** FI-REP-05/08, FI-FD-03/06 — what happens when a deal reaches maturity. */
export interface MaturityInstruction {
  id: string
  dealId: string
  action: 'Rollover' | 'Redeem' | 'Pre-mature' | 'Not required'
  additionAmount?: number
  redemptionAmount?: number
  newAmount?: number
  newTenureDays?: number
  newRatePct?: number
  interestFrequency?: string
  /** FD rollovers can split into two deposits — behaviour flagged in the BRD. */
  splitInto?: number
  prematureDate?: string
  prematureAmount?: number
  penaltyPct?: number
  status: 'Instructed' | 'Pending' | 'Completed'
  by: string
  at: string
}
