/**
 * Prefilled prototype data. Deliberately mirrors the worked examples in the
 * implementation plan (Perera Holdings / PER0007 / Balanced Growth LKR / APR-8817 / JKH).
 */
import type {
  AdvisorCode,
  FiConfirmation,
  FiLetter,
  HaircutBand,
  IsinRecord,
  MaturityInstruction,
  PlacementRow,
  RepoCollateral,
  SavingsSecurity,
  SweepRule,
  CorporateAction,
  CustodyRecord,
  RollRun,
  TradeException,
  TtrFile,
  AssetAllocation,
  BrokerInstruction,
  DayEndRun,
  MarketHoliday,
  PreTradeRule,
  SettlementCycle,
  TargetAllocation,
  AppUser,
  ApprovalRequest,
  ApprovalRule,
  CashTransaction,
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
  DocAccess,
  DocTemplate,
  DocumentType,
  EquityDeal,
  FeeRule,
  FiDeal,
  MarketDataRow,
  OnboardingInstance,
  PermissionDef,
  Portfolio,
  PortfolioFee,
  RoleDefinition,
  SecurityPolicy,
  SecurityValuation,
  Strategy,
  ActivityEntry,
  UserAuditEntry,
  WhtRate,
} from './types'

export const TODAY = '2026-07-26'
const t = (time: string) => `${TODAY} ${time}`

// ---------------------------------------------------------------- clients
const doc = (
  id: string,
  name: string,
  docType: string,
  category: string,
  status: string,
  extra: Record<string, unknown> = {},
) =>
  ({
    id,
    name,
    docType,
    category,
    status,
    access: 'Ops + Compliance + PM',
    version: status === 'Received' ? 1 : 0,
    history: [],
    ...extra,
  }) as Client['documents'][0]

export const seedClients: Client[] = [
  {
    id: 'CL-0007',
    clientCode: 'PER0007',
    clientId: 'PV 118824',
    clientIdType: 'Company Registration',
    legalName: 'Perera Holdings (Pvt) Ltd',
    clientType: 'Corporate',
    vertical: 'Institutional',
    registrationNo: 'PV 118824',
    taxId: '134556789-7000',
    email: 'treasury@pereraholdings.lk',
    emails: ['treasury@pereraholdings.lk', 'cfo@pereraholdings.lk'],
    phone: '+94 11 234 5678',
    phones: ['+94 11 234 5678', '+94 77 700 1188'],
    address: 'No. 42, Sir Baron Jayatilaka Mawatha, Colombo 01',
    correspondenceAddress: 'P.O. Box 118, Colombo 01',
    adviser: 'R. Perera (PM)',
    riskProfile: 'Moderate',
    investmentObjective: 'Capital growth with income on treasury surplus',
    liquidityNeeds: 'Up to 10% callable within 7 days',
    mandateSummary: 'LKR 50M balanced mandate — capital growth with income',
    status: 'Active',
    clientStatus: 'Confirmed',
    onboardingStatus: 'Completed',
    passportHistory: [],
    fatcaLiable: false,
    tin: '134556789-7000',
    kycSignedDate: '2026-07-21',
    sourceOfWealth: [],
    pep: false,
    jointHolders: [],
    directors: [
      { id: 'DIR-1', name: 'Rohan Perera', nic: '196512300789V', designation: 'Chairman', appointedOn: '2010-03-01' },
      { id: 'DIR-2', name: 'Malini Perera', nic: '197004512345V', designation: 'Managing Director', appointedOn: '2010-03-01' },
      { id: 'DIR-3', name: 'Suresh Fernando', nic: '198211903456V', designation: 'Finance Director', appointedOn: '2018-07-15' },
    ],
    beneficialOwners: [
      { id: 'UBO-1', name: 'Rohan Perera', nic: '196512300789V', ownershipPct: 62, country: 'Sri Lanka' },
      { id: 'UBO-2', name: 'Malini Perera', nic: '197004512345V', ownershipPct: 38, country: 'Sri Lanka' },
    ],
    nominees: [],
    counterpartyChecks: [
      { id: 'CPC-1', kind: 'Repo / T-Bill / T-Bond', counterparty: 'NSB Fund Management', accountNo: 'GS-0072-114', status: 'Active' },
      { id: 'CPC-2', kind: 'Savings Account', counterparty: 'Bank of Ceylon', accountNo: '0072-4451-9911', bank: 'Bank of Ceylon', branch: 'Corporate — Colombo 01', currency: 'LKR', approvalLevel: 'Head of Operations', status: 'Active' },
    ],
    createdAt: '2026-07-20',
    creationDate: '2026-07-22',
    investmentStartDate: '2026-07-24',
    changeLog: [
      { at: '2026-07-22 11:30', by: 'A. Jayasuriya', field: 'clientStatus', from: 'Prospect', to: 'Pending' },
      { at: '2026-07-24 16:40', by: 'System', field: 'clientStatus', from: 'Pending', to: 'Confirmed' },
    ],
    documents: [
      doc('D1', 'Business Registration Certificate', 'KYC Forms', 'KYC', 'Received', { appliesTo: 'Corporate', validFrom: '2026-07-20', validTo: '2027-07-20', uploadedBy: 'N. Silva', fileName: 'BR-PV118824.pdf' }),
      doc('D2', 'Form 20 — Directors', 'KYC Forms', 'KYC', 'Received', { appliesTo: 'Corporate', validFrom: '2026-07-20', uploadedBy: 'N. Silva', fileName: 'Form20.pdf' }),
      doc('D3', 'Director NICs (3)', 'KYC Forms', 'KYC', 'Received', { appliesTo: 'Corporate', validFrom: '2026-07-20', uploadedBy: 'N. Silva', fileName: 'director-nics.pdf' }),
      doc('D4', 'Fund Management Agreement', 'Fund Management Agreement', 'Mandate', 'Received', { validFrom: '2026-07-21', uploadedBy: 'N. Silva', fileName: 'FMA-PER0007-v2.pdf', access: 'Compliance + PM only', version: 2, history: [{ version: 1, fileName: 'FMA-PER0007-v1.pdf', uploadedBy: 'N. Silva', uploadedAt: '2026-07-20 15:10', archivedAt: '2026-07-21 09:30' }] }),
      doc('D5', 'Fee Annexure', 'Fee Annexure', 'Mandate', 'Received', { validFrom: '2026-07-21', uploadedBy: 'N. Silva', access: 'Compliance + PM only', fileName: 'fee-annexure.pdf' }),
      doc('D6', 'Power of Attorney', 'Power of Attorney', 'Compliance', 'Received', { validFrom: '2026-07-22', uploadedBy: 'A. Fonseka', access: 'Compliance + PM only', fileName: 'poa-registered.pdf' }),
      doc('D7', 'Email Indemnity', 'Email Indemnity', 'Compliance', 'Received', { validFrom: '2026-07-21', uploadedBy: 'N. Silva' }),
      doc('D8', 'Authorized Signatory Letter', 'Authorized Signatory Letter', 'Compliance', 'Received', { appliesTo: 'Corporate', validFrom: '2026-07-21', uploadedBy: 'N. Silva' }),
      doc('D9', 'Proof of address (utility bill)', 'KYC Forms', 'KYC', 'Received', { validFrom: '2026-07-22', uploadedBy: 'N. Silva' }),
      doc('D10', 'Custody mandate letter — BOC', 'Fund Transfer Account Authorization', 'Account', 'Received', { validFrom: '2026-07-23', uploadedBy: 'A. Jayasuriya' }),
    ],
  },
  {
    id: 'CL-0011',
    clientCode: 'FER0011',
    clientId: '198567890123V',
    clientIdType: 'NIC',
    legalName: 'Fernando Family Trust',
    clientType: 'Joint',
    vertical: 'Multi-family office',
    taxId: '221009834-2000',
    email: 'k.fernando@outlook.com',
    emails: ['k.fernando@outlook.com'],
    phone: '+94 77 812 4400',
    phones: ['+94 77 812 4400', '+94 11 269 5510'],
    address: 'No. 9, Barnes Place, Colombo 07',
    adviser: 'K. Fernando (FO)',
    riskProfile: 'Growth',
    investmentObjective: 'Long-term capital appreciation for the next generation',
    liquidityNeeds: 'Minimal — 5 year horizon',
    mandateSummary: 'LKR 18M growth mandate — equity tilted',
    status: 'Active',
    clientStatus: 'Confirmed',
    onboardingStatus: 'Completed',
    prefix: 'Mr',
    firstName: 'Kasun',
    lastName: 'Fernando',
    dob: '1985-04-12',
    placeOfBirth: 'Colombo',
    occupation: 'Company Director',
    employer: 'Fernando Trading (Pvt) Ltd',
    nic: '198567890123V',
    passport: { number: 'N7712345', issuedOn: '2022-02-01', expiresOn: '2032-01-31' },
    passportHistory: [{ number: 'N4451200', issuedOn: '2012-01-20', expiresOn: '2022-01-19', supersededOn: '2022-02-01' }],
    citizenship: 'Sri Lankan',
    countryOfResidence: 'Sri Lanka',
    mothersMaidenName: 'Wijeratne',
    tin: '221009834-2000',
    fatcaLiable: false,
    kycSignedDate: '2026-06-15',
    sourceOfWealth: ['Business income', 'Inheritance'],
    pep: false,
    jointHolders: [
      { id: 'JH-1', isPrimary: true, fullName: 'Kasun Fernando', nic: '198567890123V', dob: '1985-04-12', email: 'k.fernando@outlook.com', phone: '+94 77 812 4400' },
      { id: 'JH-2', isPrimary: false, fullName: 'Dilini Fernando', nic: '198822104567V', dob: '1988-11-02', email: 'd.fernando@outlook.com' },
      { id: 'JH-3', isPrimary: false, fullName: 'Nimal Fernando', nic: '195503300112V', dob: '1955-03-30' },
    ],
    directors: [],
    beneficialOwners: [],
    nominees: [
      { id: 'NOM-1', name: 'Dilini Fernando', contactNo: '+94 77 445 2210', nic: '198822104567V', address: 'No. 9, Barnes Place, Colombo 07', nominationPct: 60, poaAllowsNomination: true, documents: ['nominee-nic.pdf'] },
      { id: 'NOM-2', name: 'Rehan Fernando', contactNo: '+94 76 220 1180', nic: '201099110234V', address: 'No. 9, Barnes Place, Colombo 07', nominationPct: 40, poaAllowsNomination: true, documents: [] },
    ],
    counterpartyChecks: [
      { id: 'CPC-3', kind: 'Unit Trust', counterparty: 'Lynear Wealth UT', identificationNo: 'UT-IDN-4471', accountNo: 'UT-55980', status: 'Active' },
    ],
    createdAt: '2026-06-14',
    creationDate: '2026-06-15',
    investmentStartDate: '2026-06-18',
    changeLog: [],
    documents: [
      doc('D1', 'Trust deed', 'KYC Forms', 'KYC', 'Received', { validFrom: '2026-06-14' }),
      doc('D2', 'Trustee NICs (2)', 'KYC Forms', 'KYC', 'Received', { validFrom: '2026-06-14' }),
      doc('D3', 'Fund Management Agreement', 'Fund Management Agreement', 'Mandate', 'Received', { validFrom: '2026-06-15', access: 'Compliance + PM only' }),
      doc('D4', 'Fee Annexure', 'Fee Annexure', 'Mandate', 'Received', { validFrom: '2026-06-15', access: 'Compliance + PM only' }),
      doc('D5', 'Proof of address', 'KYC Forms', 'KYC', 'Received', { validFrom: '2026-06-15' }),
      doc('D6', 'Email Indemnity', 'Email Indemnity', 'Compliance', 'Received', { validFrom: '2026-06-15' }),
    ],
  },
  {
    id: 'CL-0019',
    clientCode: 'SIL0019',
    clientId: 'PQ 22417',
    clientIdType: 'Company Registration',
    legalName: 'Silva Ceramics PLC',
    clientType: 'Corporate',
    vertical: 'Institutional',
    registrationNo: 'PQ 22417',
    taxId: '990112376-5000',
    email: 'finance@silvaceramics.lk',
    emails: ['finance@silvaceramics.lk'],
    phone: '+94 11 445 9010',
    phones: ['+94 11 445 9010'],
    address: 'Industrial Zone, Ekala, Ja-Ela',
    adviser: 'R. Perera (PM)',
    riskProfile: 'Conservative',
    investmentObjective: 'Capital preservation of working capital surplus',
    liquidityNeeds: '30% callable within 30 days',
    mandateSummary: 'LKR 120M treasury mandate — capital preservation',
    status: 'Draft',
    clientStatus: 'Prospect',
    onboardingStatus: 'In Progress',
    passportHistory: [],
    fatcaLiable: false,
    sourceOfWealth: [],
    pep: false,
    jointHolders: [],
    directors: [
      { id: 'DIR-4', name: 'Anura Silva', nic: '196011200334V', designation: 'Chairman' },
    ],
    beneficialOwners: [
      { id: 'UBO-3', name: 'Silva Family Holdings', nic: 'PV 90112', ownershipPct: 75, country: 'Sri Lanka' },
    ],
    nominees: [],
    counterpartyChecks: [],
    createdAt: '2026-07-24',
    creationDate: '2026-07-24',
    changeLog: [],
    documents: [
      doc('D1', 'Business Registration Certificate', 'KYC Forms', 'KYC', 'Received', { appliesTo: 'Corporate', validFrom: '2026-07-24' }),
      doc('D2', 'Form 20 — Directors', 'KYC Forms', 'KYC', 'Received', { appliesTo: 'Corporate', validFrom: '2026-07-24' }),
      doc('D3', 'Director NICs (5)', 'KYC Forms', 'KYC', 'Received', { appliesTo: 'Corporate', validFrom: '2026-07-25' }),
      doc('D4', 'Fund Management Agreement', 'Fund Management Agreement', 'Mandate', 'Missing', { access: 'Compliance + PM only' }),
      doc('D5', 'Proof of address (utility bill)', 'KYC Forms', 'KYC', 'Expired', { validTo: '2026-05-31' }),
      doc('D6', 'Board resolution', 'Other / Additional', 'Compliance', 'Missing'),
      doc('D7', 'Authorized Signatory Letter', 'Authorized Signatory Letter', 'Compliance', 'Missing', { appliesTo: 'Corporate' }),
    ],
  },
]


// ---------------------------------------------------------------- document templates
export const seedDocTemplates: DocTemplate[] = [
  { id: 'TPL-1', docType: 'Fund Management Agreement', name: 'FMA — corporate', appliesTo: 'Corporate', version: 4, effectiveFrom: '2026-04-01', fileName: 'FMA-corporate-v4.docx', requiresDualDirectorApproval: true, updatedBy: 'A. Fonseka', history: [{ version: 3, effectiveFrom: '2025-04-01', fileName: 'FMA-corporate-v3.docx', retiredOn: '2026-03-31' }] },
  { id: 'TPL-2', docType: 'Fund Management Agreement', name: 'FMA — individual / joint', appliesTo: 'Individual', version: 3, effectiveFrom: '2026-04-01', fileName: 'FMA-individual-v3.docx', requiresDualDirectorApproval: true, updatedBy: 'A. Fonseka', history: [] },
  { id: 'TPL-3', docType: 'Fee Annexure', name: 'Fee annexure', appliesTo: 'All', version: 2, effectiveFrom: '2026-04-01', fileName: 'fee-annexure-v2.docx', requiresDualDirectorApproval: true, updatedBy: 'A. Fonseka', history: [] },
  { id: 'TPL-4', docType: 'Power of Attorney', name: 'Power of attorney', appliesTo: 'All', version: 2, effectiveFrom: '2025-10-01', fileName: 'poa-v2.docx', requiresDualDirectorApproval: false, updatedBy: 'A. Fonseka', history: [] },
  { id: 'TPL-5', docType: 'Email Indemnity', name: 'Email indemnity', appliesTo: 'All', version: 1, effectiveFrom: '2025-01-01', fileName: 'email-indemnity-v1.docx', requiresDualDirectorApproval: false, updatedBy: 'N. Silva', history: [] },
  { id: 'TPL-6', docType: 'Fax Indemnity', name: 'Fax indemnity', appliesTo: 'All', version: 1, effectiveFrom: '2025-01-01', fileName: 'fax-indemnity-v1.docx', requiresDualDirectorApproval: false, updatedBy: 'N. Silva', history: [] },
  { id: 'TPL-7', docType: 'Authorized Signatory Letter', name: 'Authorized signatory letter', appliesTo: 'Corporate', version: 2, effectiveFrom: '2026-01-01', fileName: 'signatory-letter-v2.docx', requiresDualDirectorApproval: false, updatedBy: 'N. Silva', history: [] },
  { id: 'TPL-8', docType: 'Fund Transfer Account Authorization', name: 'Fund transfer authorisation', appliesTo: 'All', version: 1, effectiveFrom: '2025-01-01', fileName: 'fund-transfer-auth-v1.docx', requiresDualDirectorApproval: false, updatedBy: 'A. Jayasuriya', history: [] },
  { id: 'TPL-9', docType: 'KYC Forms', name: 'KYC form pack', appliesTo: 'All', version: 5, effectiveFrom: '2026-07-01', fileName: 'kyc-pack-v5.pdf', requiresDualDirectorApproval: false, updatedBy: 'A. Fonseka', history: [{ version: 4, effectiveFrom: '2025-07-01', fileName: 'kyc-pack-v4.pdf', retiredOn: '2026-06-30' }] },
]

// ---------------------------------------------------------------- required documents
/**
 * CO-02 / CO-04: the required document set depends on the client type. This is
 * the checklist a new client starts with — everything Missing until uploaded.
 */
export function requiredDocuments(clientType: Client['clientType']): Client['documents'] {
  const base: [string, DocumentType, Client['documents'][0]['category'], DocAccess][] = [
    ['KYC Forms — signed', 'KYC Forms', 'KYC', 'Ops + Compliance + PM'],
    ['Proof of address', 'KYC Forms', 'KYC', 'Ops + Compliance + PM'],
    ['Fund Management Agreement', 'Fund Management Agreement', 'Mandate', 'Compliance + PM only'],
    ['Fee Annexure', 'Fee Annexure', 'Mandate', 'Compliance + PM only'],
    ['Power of Attorney', 'Power of Attorney', 'Compliance', 'Compliance + PM only'],
    ['Email Indemnity', 'Email Indemnity', 'Compliance', 'Ops + Compliance + PM'],
    ['Fax Indemnity', 'Fax Indemnity', 'Compliance', 'Ops + Compliance + PM'],
    ['Fund Transfer Account Authorization', 'Fund Transfer Account Authorization', 'Account', 'Ops + Compliance + PM'],
  ]
  const byType: [string, DocumentType, Client['documents'][0]['category'], DocAccess][] =
    clientType === 'Corporate'
      ? [
          ['Certificate of Incorporation', 'KYC Forms', 'KYC', 'Ops + Compliance + PM'],
          ['Company Registration / Annual Return', 'KYC Forms', 'KYC', 'Ops + Compliance + PM'],
          ['Form 20 — Directors', 'KYC Forms', 'KYC', 'Ops + Compliance + PM'],
          ['Authorized Signatory Letter', 'Authorized Signatory Letter', 'Compliance', 'Ops + Compliance + PM'],
        ]
      : clientType === 'Joint'
        ? [
            ['NIC copies — all holders', 'KYC Forms', 'KYC', 'Ops + Compliance + PM'],
            ['Joint mandate instruction', 'Other / Additional', 'Compliance', 'Compliance + PM only'],
          ]
        : [['NIC / Passport copy', 'KYC Forms', 'KYC', 'Ops + Compliance + PM']]

  return [...byType, ...base].map(([name, docType, category, access], i) => ({
    id: `D${i + 1}`,
    name,
    docType,
    category,
    status: 'Missing' as const,
    appliesTo: clientType,
    access,
    version: 0,
    history: [],
  }))
}

// ---------------------------------------------------------------- fees (CO-35..37)
export const seedPortfolioFees: PortfolioFee[] = [
  {
    id: 'PFEE-001',
    clientId: 'CL-0007',
    portfolioId: 'PF-001',
    fromDate: '2026-07-24',
    minPortfolio: 0,
    maxPortfolio: 500_000_000,
    vatPct: 18,
    ssclPct: 2.5,
    status: 'Active',
    createdBy: 'A. Jayasuriya',
    createdAt: '2026-07-24 15:10',
    tiers: [
      { id: 'T1', assetClass: 'Equity', instrumentType: 'Listed equity', fromAmount: 0, toAmount: 20_000_000, ratePct: 1.75 },
      { id: 'T2', assetClass: 'Equity', instrumentType: 'Listed equity', fromAmount: 20_000_000, toAmount: 40_000_000, ratePct: 1.5 },
      { id: 'T3', assetClass: 'Equity', instrumentType: 'Listed equity', fromAmount: 40_000_000, ratePct: 1.25 },
      { id: 'T4', assetClass: 'Fixed Income', instrumentType: 'T-Bill / T-Bond', fromAmount: 0, toAmount: 50_000_000, ratePct: 0.75 },
      { id: 'T5', assetClass: 'Fixed Income', instrumentType: 'T-Bill / T-Bond', fromAmount: 50_000_000, ratePct: 0.5 },
      { id: 'T6', assetClass: 'Fixed Income', instrumentType: 'Fixed Deposit', fromAmount: 0, ratePct: 0.6 },
    ],
  },
  {
    id: 'PFEE-002',
    clientId: 'CL-0011',
    portfolioId: 'PF-003',
    fromDate: '2026-06-18',
    minPortfolio: 0,
    vatPct: 18,
    ssclPct: 2.5,
    status: 'Active',
    createdBy: 'A. Jayasuriya',
    createdAt: '2026-06-18 09:40',
    tiers: [
      { id: 'T7', assetClass: 'Equity', instrumentType: 'Listed equity', fromAmount: 0, ratePct: 1.75 },
    ],
  },
]

// ---------------------------------------------------------------- WHT (CO-38, client level)
export const seedWhtRates: WhtRate[] = [
  { id: 'WHT-001', clientId: 'CL-0007', taxType: 'WHT — Interest income', ratePct: 5, fromDate: '2026-04-01', exempt: false, createdBy: 'A. Jayasuriya', createdAt: '2026-07-24 15:20' },
  { id: 'WHT-002', clientId: 'CL-0007', taxType: 'WHT — Dividend', ratePct: 15, fromDate: '2026-04-01', exempt: false, createdBy: 'A. Jayasuriya', createdAt: '2026-07-24 15:22' },
  { id: 'WHT-003', clientId: 'CL-0007', taxType: 'WHT — Interest income', ratePct: 0.05, fromDate: '2025-04-01', toDate: '2026-03-31', exempt: false, supersededBy: 'WHT-001', createdBy: 'A. Jayasuriya', createdAt: '2025-04-01 10:00' },
  { id: 'WHT-004', clientId: 'CL-0011', taxType: 'WHT — Interest income', ratePct: 5, fromDate: '2026-04-01', exempt: false, createdBy: 'A. Jayasuriya', createdAt: '2026-06-18 09:45' },
  { id: 'WHT-005', clientId: 'CL-0011', taxType: 'WHT — Dividend (foreign holder)', ratePct: 0, fromDate: '2026-04-01', exempt: true, note: 'Foreign clients are exempt from WHT on equity dividends', createdBy: 'A. Jayasuriya', createdAt: '2026-06-18 09:47' },
]

// ---------------------------------------------------------------- valuation (CO-39)
export const seedValuations: SecurityValuation[] = [
  { id: 'SV-001', portfolioId: 'PF-001', method: 'Mark to Market (M2M)', fromDate: '2026-07-24', createdBy: 'A. Jayasuriya' },
  { id: 'SV-002', portfolioId: 'PF-002', method: 'Amortised cost', fromDate: '2026-07-25', createdBy: 'A. Jayasuriya' },
  { id: 'SV-003', portfolioId: 'PF-003', method: 'Mark to Market (M2M)', fromDate: '2026-06-18', createdBy: 'A. Jayasuriya' },
]

// ---------------------------------------------------------------- onboarding workflow
/**
 * CO-43 — the mandatory order the BRD sets out:
 * Client Code → Client ID → Client Information → Custodian Account → Strategy →
 * Portfolio → Security Valuation → Fee → WHT. CDS and GSEC accounts are optional
 * and may be opened at any point, so they are not stages.
 */
/**
 * Spec §7.2 gives the mandatory system sequence explicitly, and §7.1 marks the
 * director/CEO sign-off as MANUAL — "in person or email", one of the pre-system
 * steps, not a gate the platform owns. There is likewise no terminal CEO
 * approval: §4.2 routes each object to its own configured approver (portfolio to
 * the assigned PM, strategy archive to a PM, and so on), which the approval
 * engine already does. Only the steps the system actually performs live here.
 */
const stageDefs: { key: string; title: string; role: OnboardingInstance['stages'][0]['role']; kind: 'workflow' | 'screen' }[] = [
  // §7.1 — the parts of the pre-agreement process the BRD marks SYSTEMISED
  { key: 'documents', title: 'Agreements & Documents', role: 'Compliance', kind: 'workflow' },
  { key: 'compliance', title: 'Checklist Review', role: 'Compliance', kind: 'workflow' },
  // §7.2 — the mandatory sequence, in the order the side panel must present it
  { key: 'intake', title: '1. Client Creation', role: 'Compliance', kind: 'screen' },
  { key: 'registration', title: '2. Client Registration', role: 'Compliance', kind: 'screen' },
  { key: 'accounts', title: '3. Custodian Account', role: 'Back Office', kind: 'screen' },
  { key: 'strategy', title: '4. Strategy Creation', role: 'Back Office', kind: 'screen' },
  { key: 'portfolio', title: '5. Portfolio Creation', role: 'Back Office', kind: 'workflow' },
  { key: 'valuation', title: '6. Security Valuation', role: 'Operations', kind: 'screen' },
  { key: 'fees', title: '7. Adding Fee', role: 'Operations', kind: 'screen' },
  { key: 'wht', title: '8. Adding WHT', role: 'Operations', kind: 'screen' },
]

const mkStages = (completeThrough: number, current?: number) =>
  stageDefs.map((s, i) => ({
    ...s,
    status:
      i < completeThrough
        ? ('Complete' as const)
        : i === (current ?? completeThrough)
          ? ('In Progress' as const)
          : ('Not started' as const),
    completion: i < completeThrough ? 100 : i === (current ?? completeThrough) ? 60 : 0,
  }))

export const seedOnboarding: OnboardingInstance[] = [
  {
    id: 'ONB-2041',
    clientId: 'CL-0007',
    clientName: 'Perera Holdings (Pvt) Ltd',
    currentStage: 9,
    status: 'Completed',
    startedAt: '2026-07-20 09:00',
    stages: stageDefs.map((s) => ({ ...s, status: 'Complete' as const, completion: 100 })),
    history: [
      { at: '2026-07-20 09:00', by: 'N. Silva', text: 'Intake started — corporate client, BR PV 118824' },
      { at: '2026-07-20 14:00', by: 'N. Silva', text: 'BR certificate, Form 20, director NICs and signed FMA uploaded' },
      { at: '2026-07-21 10:12', by: 'A. Jayasuriya', text: 'Compliance rejected proof of address — expired' },
      { at: '2026-07-22 09:40', by: 'N. Silva', text: 'Fresh utility bill uploaded' },
      { at: '2026-07-22 11:05', by: 'A. Jayasuriya', text: 'Compliance Review cleared' },
      { at: '2026-07-22 11:30', by: 'System', text: 'Client Code PER0007 generated' },
      { at: '2026-07-23 09:15', by: 'A. Jayasuriya', text: 'BOC custody and CDS accounts created' },
      { at: '2026-07-23 15:00', by: 'R. Perera', text: 'Strategy "Balanced Growth LKR" linked' },
      { at: '2026-07-24 10:20', by: 'R. Perera', text: 'Portfolio PER0007-P1 created' },
      { at: '2026-07-24 16:40', by: 'A. Jayasuriya', text: 'Fee and WHT rates applied — sequence complete, client Active' },
    ],
  },
  {
    id: 'ONB-2044',
    clientId: 'CL-0019',
    clientName: 'Silva Ceramics PLC',
    currentStage: 4,
    status: 'In Progress',
    startedAt: '2026-07-24 11:20',
    stages: mkStages(4, 4),
    history: [
      { at: '2026-07-24 11:20', by: 'N. Silva', text: 'Intake started — corporate client, BR PQ 22417' },
      { at: '2026-07-25 09:05', by: 'N. Silva', text: 'BR certificate, Form 20 and director NICs uploaded' },
      { at: '2026-07-26 08:30', by: 'A. Jayasuriya', text: 'Compliance Review opened — FMA missing, address proof expired' },
    ],
  },
]

// ---------------------------------------------------------------- strategies
export const seedStrategies: Strategy[] = [
  {
    id: 'STR-001',
    code: 'BAL-GR-LKR',
    name: 'Balanced Growth LKR',
    clientId: 'CL-0007',
    mandate: 'Balanced multi-asset mandate for corporate treasury surplus',
    objective: 'Capital growth with income',
    riskProfile: 'Moderate',
    benchmark: 'ASPI / 12M T-Bill blended 60:40',
    currency: 'LKR',
    universe: ['Listed equity', 'T-Bill', 'T-Bond', 'Fixed deposit'],
    bands: [
      { assetClass: 'Listed equity', min: 40, target: 55, max: 65 },
      { assetClass: 'Government securities', min: 20, target: 30, max: 45 },
      { assetClass: 'Fixed deposits', min: 0, target: 10, max: 25 },
      { assetClass: 'Cash', min: 5, target: 5, max: 15 },
    ],
    restrictions: 'Max 5% single stock. No related-party securities. No unrated corporate debt.',
    liquidityConstraint: 'Minimum 5% cash at all times',
    managementFeePct: 1.5,
    whtPct: 5,
    owner: 'R. Perera (PM)',
    status: 'Active',
    version: 3,
    updatedAt: '2026-07-23',
    strategyIdRef: 'PV 118824',
    strategyType: 'Balanced',
    fromDate: '2026-07-23',
    history: [
      { version: 1, at: '2026-07-23 15:12', by: 'R. Perera', note: 'Created — bands 55/30/10/5' },
      { version: 2, at: '2026-07-23 16:40', by: 'R. Perera', note: 'Equity band ceiling raised to 65%' },
      { version: 3, at: '2026-07-23 17:05', by: 'A. Fonseka', note: 'Restrictions tightened: no unrated corporate debt' },
    ],
  },
  {
    id: 'STR-002',
    code: 'EQ-GROWTH',
    name: 'Equity Growth',
    clientId: 'CL-0011',
    mandate: 'Long-only listed equity mandate',
    objective: 'Long-term capital appreciation',
    riskProfile: 'Growth',
    benchmark: 'S&P SL20',
    currency: 'LKR',
    universe: ['Listed equity', 'Cash'],
    bands: [
      { assetClass: 'Listed equity', min: 80, target: 92, max: 98 },
      { assetClass: 'Cash', min: 2, target: 8, max: 20 },
    ],
    restrictions: 'Max 8% single stock. Banking sector cap 30%.',
    liquidityConstraint: 'Minimum 2% cash',
    managementFeePct: 1.75,
    whtPct: 5,
    owner: 'K. Fernando (FO)',
    status: 'Active',
    version: 2,
    updatedAt: '2026-06-28',
    strategyIdRef: '198567890123V',
    strategyType: 'Growth',
    fromDate: '2026-06-18',
    history: [
      { version: 1, at: '2026-06-18 10:00', by: 'K. Fernando', note: 'Created — long-only listed equity' },
      { version: 2, at: '2026-06-28 11:20', by: 'K. Fernando', note: 'Banking sector cap added at 30%' },
    ],
  },
  {
    id: 'STR-003',
    code: 'TRS-PRES',
    name: 'Treasury Preservation',
    clientId: 'CL-0019',
    mandate: 'Short-duration government securities only',
    objective: 'Capital preservation with liquidity',
    riskProfile: 'Conservative',
    benchmark: '3M T-Bill',
    currency: 'LKR',
    universe: ['T-Bill', 'T-Bond', 'Repo'],
    bands: [
      { assetClass: 'Government securities', min: 70, target: 85, max: 95 },
      { assetClass: 'Repo', min: 0, target: 10, max: 25 },
      { assetClass: 'Cash', min: 5, target: 5, max: 20 },
    ],
    restrictions: 'Government securities only. Max duration 12 months.',
    liquidityConstraint: 'Minimum 5% cash',
    managementFeePct: 0.75,
    whtPct: 5,
    owner: 'R. Perera (PM)',
    status: 'Pending Approval',
    version: 1,
    updatedAt: TODAY,
    strategyIdRef: 'PQ 22417',
    strategyType: 'Capital preservation',
    fromDate: TODAY,
    history: [{ version: 1, at: `${TODAY} 10:02`, by: 'R. Perera', note: 'Created — awaiting compliance' }],
  },
]

// ---------------------------------------------------------------- accounts
export const seedAccounts: CustodianAccount[] = [
  { id: 'ACC-101', clientId: 'CL-0007', kind: 'Custodian', bank: 'Bank of Ceylon', branch: 'Corporate — Colombo 01', accountNo: '0072-4451-8890', accountName: 'Perera Holdings (Pvt) Ltd', currency: 'LKR', isDefault: true, status: 'Active', documents: ['Custody mandate letter'], updatedAt: '2026-07-23' },
  { id: 'ACC-102', clientId: 'CL-0007', kind: 'CDS', bank: 'CDS — Colombo Stock Exchange', branch: '—', accountNo: 'CDS-118824-01', accountName: 'Perera Holdings (Pvt) Ltd', currency: 'LKR', isDefault: true, status: 'Active', documents: ['CDS application form'], updatedAt: '2026-07-23' },
  { id: 'ACC-103', clientId: 'CL-0007', kind: 'GSEC/CBSL', bank: 'Central Bank of Sri Lanka', branch: 'LankaSecure', accountNo: 'GS-0072-114', accountName: 'Perera Holdings (Pvt) Ltd', currency: 'LKR', isDefault: true, status: 'Active', documents: [], updatedAt: '2026-07-23' },
  { id: 'ACC-104', clientId: 'CL-0007', kind: 'Custodian', bank: 'Sampath Bank', branch: 'Corporate — Colombo 03', accountNo: '1188-0043-2217', accountName: 'Perera Holdings (Pvt) Ltd', currency: 'LKR', isDefault: false, status: 'Active', documents: [], updatedAt: '2026-07-24' },
  { id: 'ACC-105', clientId: 'CL-0007', kind: 'Custodian', bank: 'HNB Custody', branch: 'Foreign Currency Unit', accountNo: '5540-9982-1004', accountName: 'Perera Holdings (Pvt) Ltd', currency: 'USD', isDefault: false, status: 'Pending Approval', documents: ['Mandate letter'], updatedAt: TODAY },
  { id: 'ACC-106', clientId: 'CL-0007', kind: 'Custodian', bank: 'Seylan Bank', branch: 'Colombo 02', accountNo: '2231-7788-0091', accountName: 'Perera Holdings (Pvt) Ltd', currency: 'LKR', isDefault: false, status: 'Inactive', documents: [], updatedAt: '2026-05-11' },
  { id: 'ACC-201', clientId: 'CL-0011', kind: 'Custodian', bank: 'Commercial Bank', branch: 'Cinnamon Gardens', accountNo: '8890-1123-4456', accountName: 'Fernando Family Trust', currency: 'LKR', isDefault: true, status: 'Active', documents: [], updatedAt: '2026-06-16' },
  { id: 'ACC-202', clientId: 'CL-0011', kind: 'CDS', bank: 'CDS — Colombo Stock Exchange', branch: '—', accountNo: 'CDS-441120-02', accountName: 'Fernando Family Trust', currency: 'LKR', isDefault: true, status: 'Active', documents: [], updatedAt: '2026-06-16' },
  { id: 'ACC-301', clientId: 'CL-0019', kind: 'Custodian', bank: 'Bank of Ceylon', branch: 'Ja-Ela', accountNo: '0091-7742-3310', accountName: 'Silva Ceramics PLC', currency: 'LKR', isDefault: true, status: 'Draft', documents: [], updatedAt: '2026-07-25' },
]

// ---------------------------------------------------------------- portfolios
export const seedPortfolios: Portfolio[] = [
  {
    id: 'PF-001',
    code: 'PER0007-P1',
    name: 'Perera Holdings — Balanced',
    clientId: 'CL-0007',
    strategyId: 'STR-001',
    currency: 'LKR',
    accountType: 'Discretionary',
    custodianAccountId: 'ACC-101',
    cdsAccountId: 'ACC-102',
    openingCash: 50_000_000,
    marketValue: 52_480_000,
    cashBalance: 3_680_000,
    valuationFrequency: 'Daily',
    reportingGroup: 'Corporate — Colombo',
    status: 'Active',
    activationDate: '2026-07-24',
    holdings: [
      { instrument: 'JKH.N0000', assetClass: 'Listed equity', quantity: 42_000, avgPrice: 188.5, marketPrice: 195.25 },
      { instrument: 'COMB.N0000', assetClass: 'Listed equity', quantity: 28_000, avgPrice: 102.0, marketPrice: 104.75 },
      { instrument: 'HNB.N0000', assetClass: 'Listed equity', quantity: 15_000, avgPrice: 152.0, marketPrice: 149.5 },
      // Government securities are held at face value and quoted per 100 — see holdingValue().
      { instrument: 'T-Bill 91D 2026-10-24', assetClass: 'Government securities', quantity: 36_000_000, avgPrice: 97.8, marketPrice: 98.4 },
    ],
  },
  {
    id: 'PF-002',
    code: 'PER0007-P2',
    name: 'Perera Holdings — Liquidity',
    clientId: 'CL-0007',
    strategyId: 'STR-001',
    currency: 'LKR',
    accountType: 'Advisory',
    custodianAccountId: 'ACC-104',
    openingCash: 12_000_000,
    marketValue: 12_180_000,
    cashBalance: 2_590_000,
    valuationFrequency: 'Monthly',
    reportingGroup: 'Corporate — Colombo',
    status: 'Active',
    activationDate: '2026-07-25',
    holdings: [
      { instrument: 'T-Bill 182D 2027-01-15', assetClass: 'Government securities', quantity: 10_000_000, avgPrice: 95.2, marketPrice: 95.9 },
    ],
  },
  {
    id: 'PF-003',
    code: 'FER0011-P1',
    name: 'Fernando Trust — Equity',
    clientId: 'CL-0011',
    strategyId: 'STR-002',
    currency: 'LKR',
    accountType: 'Discretionary',
    custodianAccountId: 'ACC-201',
    cdsAccountId: 'ACC-202',
    openingCash: 18_000_000,
    marketValue: 19_640_000,
    cashBalance: 640_700,
    valuationFrequency: 'Daily',
    reportingGroup: 'Private — Colombo 07',
    status: 'Active',
    activationDate: '2026-06-18',
    holdings: [
      { instrument: 'JKH.N0000', assetClass: 'Listed equity', quantity: 92_000, avgPrice: 181.0, marketPrice: 195.25 },
      { instrument: 'DIST.N0000', assetClass: 'Listed equity', quantity: 43_000, avgPrice: 22.4, marketPrice: 24.1 },
    ],
  },
  {
    id: 'PF-004',
    code: 'SIL0019-P1',
    name: 'Silva Ceramics — Treasury',
    clientId: 'CL-0019',
    strategyId: 'STR-003',
    currency: 'LKR',
    accountType: 'Discretionary',
    openingCash: 120_000_000,
    marketValue: 0,
    cashBalance: 0,
    valuationFrequency: 'Daily',
    reportingGroup: 'Corporate — Gampaha',
    status: 'Draft',
    holdings: [],
  },
]

// ---------------------------------------------------------------- approval rules
export const seedRules: ApprovalRule[] = [
  { id: 'R-1', entity: 'Strategy', action: 'CREATE', description: 'Every new strategy needs compliance sign-off', approverRoles: ['Compliance'], effect: 'Strategy stays Pending Approval; cannot be attached to a portfolio', active: true },
  { id: 'R-2', entity: 'Strategy', action: 'UPDATE', description: 'Material mandate changes need compliance sign-off', triggerFields: ['bands', 'restrictions', 'universe', 'riskProfile'], approverRoles: ['Compliance'], effect: 'Change staged until approved; historic trades unaffected', active: true },
  { id: 'R-3', entity: 'CustodianAccount', action: '*', description: 'Account number, bank or status changes', triggerFields: ['accountNo', 'bank', 'status'], approverRoles: ['Operations'], effect: 'Old account keeps settling until approved', active: true },
  { id: 'R-4', entity: 'EquityOrder', action: 'SUBMIT', description: 'Orders above the threshold need PM then Compliance', thresholdLkr: 25_000_000, approverRoles: ['Portfolio Manager', 'Compliance'], effect: 'Broker email is not generated until both approve', active: true },
  { id: 'R-6', entity: 'Portfolio', action: 'SUBMIT', description: 'Portfolio creation is approved by the tagged Portfolio Manager, then Compliance', approverRoles: ['Portfolio Manager', 'Compliance'], effect: 'Portfolio cannot receive trades until both approve', active: true },
  { id: 'R-7', entity: 'Client', action: 'SUBMIT', description: 'Final onboarding approval', approverRoles: ['CEO / Director'], effect: 'Client activated and onboarding workflow completed', active: true },
  { id: 'R-8', entity: 'FixedIncomeDeal', action: 'SUBMIT', description: 'Deals above the threshold need PM sign-off', thresholdLkr: 50_000_000, approverRoles: ['Portfolio Manager'], effect: 'Deal cannot settle until approved', active: true },
  { id: 'R-15', entity: 'PortfolioFee', action: '*', description: 'Fee schedules are checked before they can bill', approverRoles: ['Compliance'], effect: 'Fee stays Pending Approval and does not accrue', active: true },
  { id: 'R-16', entity: 'WhtRate', action: '*', description: 'Withholding tax rates need a second pair of eyes', approverRoles: ['Compliance'], effect: 'Rate is recorded but not applied until approved', active: true },
  { id: 'R-17', entity: 'SecurityValuation', action: '*', description: 'Valuation method changes revalue the whole portfolio', approverRoles: ['Operations'], effect: 'Existing method keeps valuing until approved', active: true },
  { id: 'R-18', entity: 'Nominee', action: '*', description: 'Nominee records are a compliance matter', approverRoles: ['Compliance'], effect: 'Nominee is not effective until approved', active: true },
  { id: 'R-19', entity: 'CounterpartyCheck', action: '*', description: 'Counterparty account checks', approverRoles: ['Operations'], effect: 'Counterparty cannot be dealt with until approved', active: true },
  { id: 'R-20', entity: 'ClientRegistration', action: '*', description: 'Client information changes — maker may never be the checker', triggerFields: ['legalName', 'clientId', 'nic', 'passport', 'address', 'directors', 'beneficialOwners', 'jointHolders', 'clientStatus'], approverRoles: ['Compliance'], effect: 'Live client record keeps the previous values until approved', active: true },
  { id: 'R-12', entity: 'EquityDeal', action: 'SUBMIT', description: 'Large single-portfolio deals need PM then Compliance', thresholdLkr: 25_000_000, approverRoles: ['Portfolio Manager', 'Compliance'], effect: 'No broker instruction is generated until both approve', active: true },
  { id: 'R-13', entity: 'EquityDeal', action: 'SUBMIT', description: 'Every deal needs a Portfolio Manager signature', approverRoles: ['Portfolio Manager'], effect: 'Deal stays Pending; nothing goes to the broker', active: true },
  { id: 'R-14', entity: 'CashTransaction', action: '*', description: 'Client money in or out is checked by Operations', approverRoles: ['Operations'], effect: 'Custody cash balance is not moved until approved', active: true },
  { id: 'R-9', entity: 'User', action: '*', description: 'New users and role/status changes need a checker', triggerFields: ['roles', 'status', 'advisorCodes', 'password'], approverRoles: ['CEO / Director'], effect: 'Account cannot sign in until approved. CEO / Director bypasses this rule.', active: true },
]

// ---------------------------------------------------------------- approvals
export const seedApprovals: ApprovalRequest[] = [
  {
    id: 'APR-8817',
    entity: 'Strategy',
    entityId: 'STR-003',
    entityLabel: 'Strategy — Treasury Preservation',
    action: 'CREATE',
    payload: { name: 'Treasury Preservation', riskProfile: 'Conservative', benchmark: '3M T-Bill', equityCap: '0%' },
    requestedBy: 'R. Perera',
    requestedByRole: 'Portfolio Manager',
    source: 'Strategy screen',
    sourceKind: 'screen',
    status: 'Pending',
    currentLevel: 0,
    decisions: [{ level: 0, approverRole: 'Compliance' }],
    createdAt: t('10:02'),
    comments: [],
  },
  {
    id: 'APR-9002',
    entity: 'Client',
    entityId: 'CL-0019',
    entityLabel: 'Client — Silva Ceramics PLC',
    action: 'SUBMIT',
    payload: { clientCode: 'SIL0019', status: 'Active', mandate: 'LKR 120M treasury' },
    requestedBy: 'N. Silva',
    requestedByRole: 'Front Office',
    source: 'Onboarding ONB-2044 · stage 9',
    sourceKind: 'workflow',
    status: 'Pending',
    currentLevel: 0,
    decisions: [{ level: 0, approverRole: 'CEO / Director' }],
    correlationId: 'ONB-2044',
    createdAt: t('08:45'),
    comments: [{ by: 'N. Silva', at: t('08:45'), text: 'Documents still pending — submitted for visibility only.' }],
  },
  {
    id: 'APR-9114',
    entity: 'CustodianAccount',
    entityId: 'ACC-105',
    entityLabel: 'Custodian account — HNB Custody USD',
    action: 'UPDATE',
    payload: { bank: 'HNB Custody', accountNo: '5540-9982-1004', currency: 'USD', status: 'Active' },
    before: { bank: '—', accountNo: '—', currency: '—', status: 'Draft' },
    requestedBy: 'A. Jayasuriya',
    requestedByRole: 'Operations',
    source: 'Custodian Account screen',
    sourceKind: 'screen',
    status: 'Pending',
    currentLevel: 0,
    decisions: [{ level: 0, approverRole: 'Operations' }],
    createdAt: '2026-07-25 14:20',
    comments: [],
  },
  {
    id: 'APR-8790',
    entity: 'Strategy',
    entityId: 'STR-001',
    entityLabel: 'Strategy — Balanced Growth LKR',
    action: 'CREATE',
    payload: { name: 'Balanced Growth LKR', riskProfile: 'Moderate' },
    requestedBy: 'R. Perera',
    requestedByRole: 'Portfolio Manager',
    source: 'Strategy screen',
    sourceKind: 'screen',
    status: 'Approved',
    currentLevel: 1,
    decisions: [{ level: 0, approverRole: 'Compliance', decidedBy: 'A. Jayasuriya', decision: 'Approved', comment: 'Bands consistent with the signed mandate.', decidedAt: '2026-07-23 15:40' }],
    createdAt: '2026-07-23 15:12',
    comments: [],
  },
]



// ---------------------------------------------------------------- fixed income
export const seedFiDeals: FiDeal[] = [
  {
    id: 'FID-0301',
    instrument: 'T-Bill',
    portfolioId: 'PF-001',
    counterparty: 'NSB Fund Management',
    custodian: 'Bank of Ceylon',
    faceValue: 20_000_000,
    rate: 9.15,
    tradeDate: '2026-06-11',
    maturityDate: '2026-09-10',
    settlementDate: '2026-06-12',
    stage: 3,
    status: 'Settled',
    history: [
      { at: '2026-06-11 10:20', text: 'Deal entered — 91-day T-Bill, LKR 20M at 9.15%' },
      { at: '2026-06-11 10:35', text: 'Counterparty NSB Fund Management, custodian Bank of Ceylon assigned' },
      { at: '2026-06-11 15:02', text: 'Confirmation letter generated — awaiting counterparty' },
      { at: '2026-06-12 09:15', text: 'Confirmation received; placement sheet entry created, T+1 settlement' },
    ],
  },
  {
    id: 'FID-0312',
    instrument: 'Repo',
    portfolioId: 'PF-002',
    counterparty: 'Sampath Bank Treasury',
    custodian: 'Central Bank of Sri Lanka',
    faceValue: 8_000_000,
    rate: 8.4,
    tradeDate: '2026-07-24',
    maturityDate: '2026-08-24',
    stage: 2,
    status: 'Awaiting Confirmation',
    history: [
      { at: '2026-07-24 11:00', text: 'Deal entered — 31-day repo, LKR 8M at 8.40%' },
      { at: '2026-07-24 11:20', text: 'Counterparty and custodian assigned' },
      { at: '2026-07-24 14:45', text: 'Confirmation letter generated — awaiting counterparty' },
    ],
  },
]

// ---------------------------------------------------------------- master data
export const seedAllFiDeals = () => [...seedFiDeals, ...seedStructuredDeals]

export const seedCounterparties: Counterparty[] = [
  {
    id: 'CP-3', name: 'NSB Fund Management', code: 'NSBFM',
    types: ['Primary Dealer'], applicableInstruments: ['Repo', 'T-Bill', 'T-Bond'],
    contact: 'pd@nsbfm.lk', repoMarginXPct: 4, interestBasis: 'Actual/365',
    maturityMethod: 'Interest by days', savingsSlabs: [], status: 'Active',
  },
  {
    id: 'CP-4', name: 'Bank of Ceylon', code: 'BOC',
    types: ['Bank', 'Custodian'],
    applicableInstruments: ['Repo', 'Fixed Deposit', 'RID', 'Savings'],
    contact: 'custody@boc.lk', repoMarginXPct: 5, interestBasis: 'Actual/365',
    maturityMethod: 'Day count from start',
    savingsSlabs: [
      { id: 'SL-1', thresholdAmount: 0, ratePct: 3.5, fromDate: '2026-07-01' },
      { id: 'SL-2', thresholdAmount: 25_000_000, ratePct: 4.25, fromDate: '2026-07-01' },
      { id: 'SL-3', thresholdAmount: 100_000_000, ratePct: 5.1, fromDate: '2026-07-01' },
    ],
    status: 'Active',
  },
  {
    id: 'CP-5', name: 'Hatton National Bank', code: 'HNB',
    types: ['Bank', 'Custodian'],
    applicableInstruments: ['Repo', 'Fixed Deposit', 'RID', 'Savings', 'Debenture'],
    contact: 'custody@hnb.lk', repoMarginXPct: 6, interestBasis: 'Actual/Actual',
    maturityMethod: 'Interest by years',
    savingsSlabs: [
      { id: 'SL-4', thresholdAmount: 0, ratePct: 3.75, fromDate: '2026-07-01' },
      { id: 'SL-5', thresholdAmount: 50_000_000, ratePct: 4.9, fromDate: '2026-07-01' },
    ],
    status: 'Active',
  },
  {
    id: 'CP-6', name: 'Sampath Bank Treasury', code: 'SAMPT',
    types: ['Bank', 'Primary Dealer'],
    applicableInstruments: ['Repo', 'T-Bill', 'T-Bond', 'Fixed Deposit'],
    contact: 'treasury@sampath.lk', repoMarginXPct: 4.5, interestBasis: 'Actual/365',
    maturityMethod: 'Interest by days', savingsSlabs: [], status: 'Active',
  },
  {
    id: 'CP-7', name: 'NDB Wealth Management', code: 'NDBW',
    types: ['Unit Trust House'], applicableInstruments: ['Unit Trust'],
    contact: 'dealing@ndbwealth.com', savingsSlabs: [], status: 'Active',
  },
  {
    id: 'CP-8', name: 'Comtrust Asset Management', code: 'CTAM',
    types: ['Unit Trust House'], applicableInstruments: ['Unit Trust'],
    contact: 'ops@comtrust.lk', savingsSlabs: [], status: 'Active',
  },
  {
    id: 'CP-9', name: 'Deutsche Bank Colombo', code: 'DBCOL',
    types: ['Bank', 'Custodian'], applicableInstruments: ['Repo', 'Savings'],
    contact: 'custody.lk@db.com', repoMarginXPct: 4, interestBasis: 'Actual/360',
    maturityMethod: 'Day count from start', savingsSlabs: [], status: 'Active',
  },
  {
    id: 'CP-10', name: 'Deutsche Trustee Services', code: 'DBTRU',
    types: ['Trustee'], applicableInstruments: ['Securitization'],
    contact: 'trustee.lk@db.com', savingsSlabs: [], status: 'Active',
  },
]

// ---------------------------------------------------------------- §5.1 brokers
const rate = (pct: number, from = '2026-01-01') => [{ ratePct: pct, fromDate: from }]

export const seedBrokers: Broker[] = [
  {
    id: 'BRK-1', code: 'CTCLSA', name: 'CT CLSA Securities',
    emails: ['dealing@ctclsa.lk', 'ops@ctclsa.lk'],
    contactPerson: 'D. Wijeratne', telephone: '+94 11 255 2000',
    charges: {
      brokerage: rate(0.640), govtCess: rate(0.072), cseFee: rate(0.084),
      secCess: rate(0.072), cdsFee: rate(0.024), btt: rate(0.0),
    },
    ttrFormat: 'New', settlementCycle: 'T+3', status: 'Active',
  },
  {
    id: 'BRK-2', code: 'JKSB', name: 'John Keells Stockbrokers',
    emails: ['trades@jksb.lk'],
    contactPerson: 'S. Amarasinghe', telephone: '+94 11 234 2066',
    charges: {
      brokerage: rate(0.640), govtCess: rate(0.072), cseFee: rate(0.084),
      secCess: rate(0.072), cdsFee: rate(0.024), btt: rate(0.0),
    },
    // The legacy format carries no settlement date — EBO gap handling, §9.7.
    ttrFormat: 'Old (JKCS)', settlementCycle: 'T+3', status: 'Active',
  },
  {
    id: 'BRK-3', code: 'ASI', name: 'Asia Securities',
    emails: ['dealing@asiasecurities.lk'],
    contactPerson: 'N. Gunasekara', telephone: '+94 11 772 2000',
    charges: {
      brokerage: rate(0.615, '2026-04-01'), govtCess: rate(0.072), cseFee: rate(0.084),
      secCess: rate(0.072), cdsFee: rate(0.024), btt: rate(0.0),
    },
    ttrFormat: 'New', settlementCycle: 'T+1', status: 'Active',
  },
  {
    id: 'BRK-4', code: 'LSL', name: 'Lanka Securities',
    emails: ['equity@lankasec.lk'],
    charges: {
      brokerage: rate(0.640), govtCess: rate(0.072), cseFee: rate(0.084),
      secCess: rate(0.072), cdsFee: rate(0.024), btt: rate(0.0),
    },
    ttrFormat: 'New', settlementCycle: 'T+3', status: 'Inactive',
  },
]

// ---------------------------------------------------------------- §5.2 custodians
export const seedCustodians: Custodian[] = [
  {
    id: 'CUS-1', code: 'HNB', name: 'Hatton National Bank',
    branches: ['Head Office — Colombo 01', 'Cinnamon Gardens', 'Kandy', 'Negombo'],
    settlementCycle: 'T+3', reportFormat: 'Excel', status: 'Active',
  },
  {
    id: 'CUS-2', code: 'COMB', name: 'Commercial Bank of Ceylon',
    branches: ['Foreign Branch — Colombo 01', 'Union Place', 'Galle'],
    settlementCycle: 'T+3', reportFormat: 'TTR', status: 'Active',
  },
  {
    id: 'CUS-3', code: 'DB', name: 'Deutsche Bank Colombo',
    branches: ['Colombo Main'],
    settlementCycle: 'T+1', reportFormat: 'TTR', status: 'Active',
  },
  {
    id: 'CUS-4', code: 'BOC', name: 'Bank of Ceylon',
    branches: ['Head Office — Colombo 01', 'Corporate Branch'],
    // Some custodians send nothing and require a manual portal check — §9.8.
    settlementCycle: 'T+3', reportFormat: 'None (manual portal check)', status: 'Active',
  },
]

// ---------------------------------------------------------------- §5.3 securities
export const seedSecurities: SecurityMaster[] = [
  { id: 'SEC-1', ticker: 'JKH.N0000', name: 'John Keells Holdings PLC', sector: 'Diversified Holdings', issuer: 'John Keells Holdings PLC', status: 'Active' },
  { id: 'SEC-2', ticker: 'COMB.N0000', name: 'Commercial Bank of Ceylon PLC', sector: 'Banks', issuer: 'Commercial Bank of Ceylon PLC', status: 'Active' },
  { id: 'SEC-3', ticker: 'HNB.N0000', name: 'Hatton National Bank PLC', sector: 'Banks', issuer: 'Hatton National Bank PLC', status: 'Active' },
  { id: 'SEC-4', ticker: 'DIST.N0000', name: 'Distilleries Company of Sri Lanka PLC', sector: 'Beverage, Food & Tobacco', issuer: 'Distilleries Company of Sri Lanka PLC', status: 'Active' },
  { id: 'SEC-5', ticker: 'AEL.N0000', name: 'Access Engineering PLC', sector: 'Construction & Engineering', issuer: 'Access Engineering PLC', status: 'Active' },
  { id: 'SEC-6', ticker: 'SAMP.N0000', name: 'Sampath Bank PLC', sector: 'Banks', issuer: 'Sampath Bank PLC', status: 'Active' },
  { id: 'SEC-7', ticker: 'LION.N0000', name: 'Lion Brewery (Ceylon) PLC', sector: 'Beverage, Food & Tobacco', issuer: 'Lion Brewery (Ceylon) PLC', status: 'Active' },
  { id: 'SEC-8', ticker: 'DIAL.N0000', name: 'Dialog Axiata PLC', sector: 'Telecommunications', issuer: 'Dialog Axiata PLC', status: 'Active' },
]

// ---------------------------------------------------------------- §5.7 config registers
const cfg = (id: string, value: string, appliesTo: ConfigListItem['appliesTo'] = 'All'): ConfigListItem =>
  ({ id, value, appliesTo, active: true })

export const seedConfigLists: Record<ConfigListKey, ConfigListItem[]> = {
  instrumentTypes: [
    'T BILL', 'T BOND', 'REPO', 'FIXED DEPOSIT', 'RID', 'UNIT TRUST',
    'DEBENTURE', 'COMMERCIAL PAPER', 'SECURITIZATION', 'SAVINGS DEPOSIT', 'EQUITY',
  ].map((v, i) => cfg(`IT-${i + 1}`, v)),
  taxTypes: ['WHT-BC', 'WHT-DIV', 'WHT-INT', 'AIT'].map((v, i) => cfg(`TT-${i + 1}`, v)),
  sourceOfWealthIndividual: [
    'Personal Savings', 'Employment Income', 'Business Income', 'Investment Income',
    'Inheritance', 'Sale of Property', 'Retirement Proceeds', 'Other',
  ].map((v, i) => cfg(`SWI-${i + 1}`, v, 'Individual')),
  // §7.12 keeps a separate list — corporate source-of-wealth options differ.
  sourceOfWealthCorporate: [
    'Retained Earnings', 'Operating Revenue', 'Share Capital', 'Borrowings',
    'Disposal of Assets', 'Other',
  ].map((v, i) => cfg(`SWC-${i + 1}`, v, 'Corporate')),
  portfolioTypes: ['Fixed Income', 'Equity', 'Cash Management', 'Balanced'].map((v, i) => cfg(`PT-${i + 1}`, v)),
  sectors: [
    'Banks', 'Diversified Holdings', 'Beverage, Food & Tobacco', 'Construction & Engineering',
    'Telecommunications', 'Insurance', 'Hotels & Travel', 'Power & Energy',
  ].map((v, i) => cfg(`SC-${i + 1}`, v)),
}

// ---------------------------------------------------------------- §5.7 email templates
/**
 * Spec §17 B6 lists every template as a blocking dependency: "all email templates
 * are to be supplied by Lynear". The rows exist so routing and placeholder
 * substitution can be built and tested; `suppliedByLynear` tracks the gap.
 */
export const seedEmailTemplates: EmailTemplate[] = [
  {
    id: 'ET-1', key: 'Equity order',
    subject: 'Lynear Order - <Broker> - <Stock> - <Date>',
    body: 'CDS Account Number: <CDS No>\nCDS Account Name: <CDS Name>\nStock: <Stock>\nQuantity: <Qty>\nBuy/Sell: <Side>\nPrice: <Price>',
    placeholders: ['<Broker>', '<Stock>', '<Date>', '<CDS No>', '<CDS Name>', '<Qty>', '<Side>', '<Price>'],
    suppliedByLynear: false, updatedBy: 'System', updatedAt: '2026-07-01 09:00',
  },
  {
    id: 'ET-2', key: 'Order amendment',
    // §9.5 gives this template verbatim — it is a requirement, not a suggestion.
    subject: 'Lynear Order Amendment - <Order ID>',
    body: 'The previous order has been amended as follows:\n  Price:    <old> \u2192 <new>\n  Quantity: <old> \u2192 <new>\n  Comments: <user comment>',
    placeholders: ['<Order ID>', '<old>', '<new>', '<user comment>'],
    suppliedByLynear: true, updatedBy: 'System', updatedAt: '2026-07-01 09:00',
  },
  {
    id: 'ET-3', key: 'Order cancellation',
    subject: 'Lynear Order Cancellation - <Order ID>',
    body: 'The following order has been cancelled: <details>',
    placeholders: ['<Order ID>', '<details>'],
    suppliedByLynear: false, updatedBy: 'System', updatedAt: '2026-07-01 09:00',
  },
  {
    id: 'ET-4', key: 'T-Bill auction order',
    subject: 'Lynear Auction Bid - <ISIN> - <Phase>',
    body: 'Sorted by ISIN, then yield, then client.\n<bid table>',
    placeholders: ['<ISIN>', '<Phase>', '<bid table>'],
    suppliedByLynear: false, updatedBy: 'System', updatedAt: '2026-07-01 09:00',
  },
  {
    id: 'ET-5', key: 'T-Bill secondary market order',
    subject: 'Lynear Secondary Market Order - <ISIN>',
    body: '<deal table>',
    placeholders: ['<ISIN>', '<deal table>'],
    suppliedByLynear: false, updatedBy: 'System', updatedAt: '2026-07-01 09:00',
  },
  {
    id: 'ET-6', key: 'Repo letter',
    subject: 'Repurchase Agreement Instruction - <Client Name>',
    body: 'Client Name, Custody Bank, Custody Account, GSEC Account, Repo Type, Securities-Action, Maturity Instruction-Action, Investment Amount, Investment Date, Maturity Date, Maturity Amount',
    placeholders: ['<Client Name>', '<Custody Bank>', '<Custody Account>', '<GSEC Account>', '<Investment Amount>', '<Maturity Amount>'],
    suppliedByLynear: false, updatedBy: 'System', updatedAt: '2026-07-01 09:00',
  },
  {
    id: 'ET-7', key: 'Instruction letter',
    subject: 'Investment Instruction - <Counterparty> - <Date>',
    body: '<instruction body>',
    placeholders: ['<Counterparty>', '<Date>', '<instruction body>'],
    suppliedByLynear: false, updatedBy: 'System', updatedAt: '2026-07-01 09:00',
  },
  {
    id: 'ET-8', key: 'Premature letter',
    subject: 'Premature Withdrawal Instruction - <Security ID>',
    body: 'Pre-maturity Date: <date>\nPre-maturity Rate: <rate>\nPre-maturity Amount: <amount>',
    placeholders: ['<Security ID>', '<date>', '<rate>', '<amount>'],
    suppliedByLynear: false, updatedBy: 'System', updatedAt: '2026-07-01 09:00',
  },
  {
    id: 'ET-9', key: 'Maturity letter',
    subject: 'Maturity Instruction - <Security ID>',
    body: 'Maturity Date: <date>\nMaturity Amount: <amount>\nInstruction: <action>',
    placeholders: ['<Security ID>', '<date>', '<amount>', '<action>'],
    suppliedByLynear: false, updatedBy: 'System', updatedAt: '2026-07-01 09:00',
  },
  {
    id: 'ET-10', key: 'User change notification',
    // §6.3 — on any user modification, email the user AND the configured group.
    subject: 'ATrad Wealth - your user record was updated',
    body: 'The following details were changed on <date> by <actor>:\n<change detail>',
    placeholders: ['<date>', '<actor>', '<change detail>'],
    suppliedByLynear: true, updatedBy: 'System', updatedAt: '2026-07-01 09:00',
  },
]

export const seedEmailGroups: EmailGroup[] = [
  {
    id: 'EG-1', name: 'User change notifications',
    purpose: '\u00a76.3 — copied on every user create, update, activate or deactivate',
    recipients: ['admin@lynear.lk', 'compliance@lynear.lk', 'itsupport@lynear.lk'],
  },
  {
    id: 'EG-2', name: 'Front office dealing',
    purpose: '\u00a710.1 — CC on every counterparty deal instruction',
    recipients: ['dealing@lynear.lk', 'pm@lynear.lk'],
  },
  {
    id: 'EG-3', name: 'Operations',
    purpose: '\u00a79.9 — notified when a PM rejects an executed order',
    recipients: ['ops@lynear.lk', 'settlements@lynear.lk'],
  },
]

export const seedFees: FeeRule[] = [
  { id: 'FEE-1', name: 'Discretionary — standard', basis: 'AUM', ratePct: 1.5, tier: 'Up to LKR 100M', whtPct: 5, effectiveFrom: '2026-01-01' },
  { id: 'FEE-2', name: 'Discretionary — large mandate', basis: 'AUM', ratePct: 1.1, tier: 'Above LKR 100M', whtPct: 5, effectiveFrom: '2026-01-01' },
  { id: 'FEE-3', name: 'Advisory', basis: 'AUM', ratePct: 0.75, tier: 'All', whtPct: 5, effectiveFrom: '2026-01-01' },
  { id: 'FEE-4', name: 'Equity brokerage pass-through', basis: 'Transaction', ratePct: 0.64, tier: 'Per trade', whtPct: 0, effectiveFrom: '2026-04-01' },
  { id: 'FEE-5', name: 'Performance fee', basis: 'Performance', ratePct: 10, tier: 'Above benchmark + 2%', whtPct: 14, effectiveFrom: '2026-01-01' },
]

export const seedMarketData: MarketDataRow[] = [
  { instrument: 'JKH.N0000', name: 'John Keells Holdings', sector: 'Diversified', price: 195.25, changePct: 1.42, freeFloatPct: 88, rating: 'AAA(lka)', marketCap: 273_000_000_000, turnover: 412_000_000, issuedShares: 1_398_000_000, freeFloatUpdatedOn: '2026-07-01', source: 'CSE' },
  { instrument: 'COMB.N0000', name: 'Commercial Bank of Ceylon', sector: 'Banking', price: 104.75, changePct: -0.35, freeFloatPct: 74, rating: 'AA-(lka)', marketCap: 131_000_000_000, turnover: 208_000_000, issuedShares: 1_250_000_000, freeFloatUpdatedOn: '2026-07-01', source: 'CSE' },
  { instrument: 'HNB.N0000', name: 'Hatton National Bank', sector: 'Banking', price: 149.5, changePct: 0.68, freeFloatPct: 69, rating: 'AA-(lka)', marketCap: 89_000_000_000, turnover: 96_000_000, issuedShares: 595_000_000, freeFloatUpdatedOn: '2026-07-01', source: 'CSE' },
  { instrument: 'DIST.N0000', name: 'Distilleries Company', sector: 'Beverage', price: 24.1, changePct: 2.11, freeFloatPct: 45, rating: 'A+(lka)', marketCap: 72_000_000_000, turnover: 54_000_000, issuedShares: 2_988_000_000, freeFloatUpdatedOn: '2026-04-01', source: 'Bloomberg' },
  { instrument: 'LOLC.N0000', name: 'LOLC Holdings', sector: 'Diversified financials', price: 412.0, changePct: -1.2, freeFloatPct: 38, rating: 'A(lka)', marketCap: 195_800_000_000, turnover: 310_000_000, issuedShares: 475_000_000, freeFloatUpdatedOn: '2026-04-01', source: 'Bloomberg' },
  { instrument: 'SAMP.N0000', name: 'Sampath Bank', sector: 'Banking', price: 78.9, changePct: 0.51, freeFloatPct: 81, rating: 'A+(lka)', marketCap: 92_400_000_000, turnover: 143_000_000, issuedShares: 1_171_000_000, freeFloatUpdatedOn: '2026-07-01', source: 'CSE' },
]

// ---------------------------------------------------------------- equity deals & cash
export const seedEquityDeals: EquityDeal[] = [
  {
    id: 'EQD-10441',
    securityId: 'SEC-JKH-0441',
    clientId: 'CL-0007',
    portfolioId: 'PF-001',
    broker: 'CT CLSA',
    cdsAccountId: 'ACC-102',
    instrument: 'JKH.N0000',
    side: 'Buy',
    quantity: 42_000,
    price: 195.25,
    lastClosingPrice: 195.25,
    betterPrice: 'Better or equal',
    settlementBasis: 'T+3',
    pmNote: 'Core position for the balanced mandate. Work the order over two sessions.',
    status: 'Executed',
    createdBy: 'R. Perera',
    createdAt: '2026-07-24 09:40',
    execution: {
      quantity: 42_000,
      avgPrice: 188.5,
      broker: 'CT CLSA',
      contractNote: 'CT/2026/07/44120',
      tradeDate: '2026-07-24',
      capturedBy: 'T. Bandara',
      capturedAt: '2026-07-25 09:15',
    },
    history: [
      { at: '2026-07-24 09:40', text: 'Staged in the deal bucket by R. Perera' },
      { at: '2026-07-24 09:52', text: 'Submitted — APR-8802 to Portfolio Manager' },
      { at: '2026-07-24 11:10', text: 'Approved; broker instruction generated for CT CLSA' },
      { at: '2026-07-25 09:15', text: 'Contract note CT/2026/07/44120 captured — 42,000 @ 188.50' },
    ],
  },
  {
    id: 'EQD-10452',
    securityId: 'SEC-COMB-0452',
    clientId: 'CL-0007',
    portfolioId: 'PF-001',
    broker: 'John Keells Stockbrokers',
    cdsAccountId: 'ACC-102',
    instrument: 'COMB.N0000',
    side: 'Buy',
    quantity: 12_000,
    price: 104.75,
    lastClosingPrice: 104.75,
    betterPrice: 'Equal',
    settlementBasis: 'T+3',
    pmNote: 'Top up the banking exposure, stay under the 30% sector cap.',
    status: 'Instruction_Sent',
    createdBy: 'R. Perera',
    createdAt: t('09:05'),
    history: [
      { at: t('09:05'), text: 'Staged in the deal bucket by R. Perera' },
      { at: t('09:20'), text: 'Submitted — approved by A. Fonseka' },
      { at: t('09:35'), text: 'Broker instruction emailed to John Keells Stockbrokers' },
    ],
  },
  {
    id: 'EQD-10460',
    securityId: 'SEC-DIST-0460',
    clientId: 'CL-0011',
    portfolioId: 'PF-003',
    broker: 'CT CLSA',
    cdsAccountId: 'ACC-202',
    instrument: 'DIST.N0000',
    side: 'Sell',
    quantity: 43_000,
    price: 24.1,
    lastClosingPrice: 24.1,
    betterPrice: 'Better or equal',
    settlementBasis: 'T+3',
    pmNote: 'Funding the client redemption RDM-0007 — full exit of the smallest position.',
    status: 'Initial',
    createdBy: 'K. Fernando',
    createdAt: '2026-07-25 12:10',
    history: [{ at: '2026-07-25 12:10', text: 'Staged in the deal bucket to fund RDM-0007' }],
  },
]

export const seedCashTransactions: CashTransaction[] = [
  {
    id: 'CSH-30021',
    clientId: 'CL-0007',
    portfolioId: 'PF-001',
    accountId: 'ACC-101',
    type: 'Deposit',
    amount: 50_000_000,
    valueDate: '2026-07-24',
    bankReference: 'BOC/RTGS/26072400118',
    remark: 'Initial funding of the balanced mandate',
    status: 'Approved',
    by: 'A. Jayasuriya',
    createdAt: '2026-07-24 08:15',
  },
  {
    id: 'CSH-30044',
    clientId: 'CL-0011',
    portfolioId: 'PF-003',
    accountId: 'ACC-201',
    type: 'Deposit',
    amount: 2_000_000,
    valueDate: '2026-07-22',
    bankReference: 'COMB/SLIP/889201',
    remark: 'Top-up ahead of the equity purchase',
    status: 'Approved',
    by: 'A. Jayasuriya',
    createdAt: '2026-07-22 10:40',
  },
]



// ---------------------------------------------------------------- AUM history
/** Month-end AUM for the trend chart. The last point equals today's live total. */
export const seedAumHistory: { label: string; value: number }[] = [
  { label: 'Aug 25', value: 61_200_000 },
  { label: 'Sep 25', value: 63_400_000 },
  { label: 'Oct 25', value: 65_100_000 },
  { label: 'Nov 25', value: 64_200_000 },
  { label: 'Dec 25', value: 68_900_000 },
  { label: 'Jan 26', value: 71_400_000 },
  { label: 'Feb 26', value: 72_800_000 },
  { label: 'Mar 26', value: 70_600_000 },
  { label: 'Apr 26', value: 74_900_000 },
  { label: 'May 26', value: 78_200_000 },
  { label: 'Jun 26', value: 81_000_000 },
]

// ---------------------------------------------------------------- user management
export const seedPermissions: PermissionDef[] = [
  { key: 'client.view', module: 'Client Management', label: 'View clients & mandates' },
  { key: 'client.create', module: 'Client Management', label: 'Start onboarding / edit KYC' },
  { key: 'client.approve', module: 'Client Management', label: 'Final client approval' },
  { key: 'strategy.view', module: 'Investment', label: 'View strategies' },
  { key: 'strategy.edit', module: 'Investment', label: 'Create & amend strategies' },
  { key: 'portfolio.setup', module: 'Investment', label: 'Portfolio setup & activation' },
  { key: 'deal.equity', module: 'Front Office', label: 'Equity deal entry' },
  { key: 'deal.fi', module: 'Front Office', label: 'Fixed income deal entry' },
  { key: 'recon.run', module: 'Back Office', label: 'Upload & reconcile TTR files' },
  { key: 'recon.accept', module: 'Back Office', label: 'Accept reconciliation breaks' },
  { key: 'compliance.rules', module: 'Compliance', label: 'Maintain pre-trade restrictions' },
  { key: 'approval.decide', module: 'Compliance', label: 'Approve / reject queued changes' },
  { key: 'report.view', module: 'Reporting', label: 'Generate & view reports' },
  { key: 'masterdata.edit', module: 'Administration', label: 'Counterparties, fees, WHT lists' },
  { key: 'user.manage', module: 'Administration', label: 'Create & edit users' },
  { key: 'role.manage', module: 'Administration', label: 'Create roles, allocate permissions' },
  { key: 'audit.view', module: 'Administration', label: 'View activity & audit logs' },
]

export const seedRoleDefs: RoleDefinition[] = [
  {
    key: 'Admin',
    category: 'Platform',
    description:
      'Lynear Admin — day-to-day administration of Lynear staff accounts, advisor codes and dropdown lists. Cannot invent new roles.',
    managedBy: 'ATrad Admin',
    system: true,
    permissions: ['client.view', 'report.view', 'masterdata.edit', 'user.manage', 'audit.view'],
  },
  {
    key: 'Front Office',
    category: 'Front Office Users',
    description: 'Prospect intake, KYC collection and deal entry for the clients they cover.',
    managedBy: 'ATrad Admin',
    system: true,
    permissions: ['client.view', 'client.create', 'deal.equity', 'deal.fi', 'report.view'],
  },
  {
    key: 'Portfolio Manager',
    category: 'Front Office Users',
    description:
      'Owns strategies and portfolios for an assigned client list; tagged to an asset class.',
    managedBy: 'ATrad Admin',
    system: true,
    permissions: [
      'client.view',
      'strategy.view',
      'strategy.edit',
      'portfolio.setup',
      'deal.equity',
      'recon.accept',
      'approval.decide',
      'report.view',
    ],
  },
  {
    key: 'Compliance',
    category: 'Compliance Users',
    description: 'Pre-trade restriction rules and the checker half of every maker-checker pair.',
    managedBy: 'ATrad Admin',
    system: true,
    permissions: [
      'client.view',
      'strategy.view',
      'compliance.rules',
      'approval.decide',
      'report.view',
      'audit.view',
    ],
  },
  {
    key: 'Operations',
    category: 'Operations Users',
    description: 'Custodian / CDS account creation, fee and WHT setup, settlement instructions.',
    managedBy: 'ATrad Admin',
    system: true,
    permissions: ['client.view', 'portfolio.setup', 'masterdata.edit', 'approval.decide', 'report.view'],
  },
  {
    key: 'Back Office',
    category: 'Back Office Users',
    description: 'TTR / custody reconciliation, data entry and end-of-day processes.',
    managedBy: 'ATrad Admin',
    system: true,
    permissions: ['client.view', 'recon.run', 'report.view'],
  },
  {
    key: 'CEO / Director',
    category: 'Oversight',
    description:
      'Full visibility plus final client approval. Can create users without going through the user-creation checker.',
    managedBy: 'ATrad Admin',
    system: true,
    permissions: [
      'client.view',
      'client.approve',
      'strategy.view',
      'portfolio.setup',
      'approval.decide',
      'report.view',
      'user.manage',
      'audit.view',
    ],
  },
]

const pw = (set: string, days: number) => ({
  passwordSetAt: set,
  passwordExpiresAt: new Date(new Date(set).getTime() + days * 864e5).toISOString().slice(0, 10),
})

export const seedUsers: AppUser[] = [
  {
    id: 'U-001',
    username: 'nsilva',
    firstName: 'Nadeesha',
    lastName: 'Silva',
    email: 'nsilva@lynearwealth.com',
    mobile: '0777-335566',
    roles: ['Front Office'],
    advisorCodes: ['IAC-PM1234'],
    status: 'Active',
    mfaEnrolled: true,
    mustChangePassword: false,
    failedAttempts: 0,
    ...pw('2026-05-02', 90),
    lastLoginAt: t('08:41'),
    createdBy: 'System Admin',
    createdAt: '2025-11-04',
  },
  {
    id: 'U-002',
    username: 'rperera',
    firstName: 'Rohan',
    lastName: 'Perera',
    email: 'rperera@lynearwealth.com',
    mobile: '0768-548884',
    roles: ['Portfolio Manager'],
    advisorCodes: ['IAC-PM1234', 'IAC-CORP01'],
    status: 'Active',
    mfaEnrolled: true,
    mustChangePassword: false,
    failedAttempts: 0,
    ...pw('2026-06-18', 90),
    lastLoginAt: t('07:58'),
    createdBy: 'System Admin',
    createdAt: '2025-11-04',
  },
  {
    id: 'U-003',
    username: 'ajayasuriya',
    firstName: 'Anusha',
    lastName: 'Jayasuriya',
    email: 'ajayasuriya@lynearwealth.com',
    mobile: '0767-740411',
    roles: ['Operations'],
    advisorCodes: [],
    status: 'Active',
    mfaEnrolled: true,
    mustChangePassword: false,
    failedAttempts: 0,
    ...pw('2026-04-29', 90),
    lastLoginAt: '2026-07-25 17:22',
    createdBy: 'System Admin',
    createdAt: '2025-11-04',
  },
  {
    id: 'U-004',
    username: 'afonseka',
    firstName: 'Amali',
    lastName: 'Fonseka',
    email: 'afonseka@lynearwealth.com',
    mobile: '0771-224456',
    roles: ['Compliance'],
    advisorCodes: [],
    status: 'Active',
    mfaEnrolled: true,
    mustChangePassword: false,
    failedAttempts: 0,
    ...pw('2026-07-01', 90),
    lastLoginAt: t('09:05'),
    createdBy: 'System Admin',
    createdAt: '2025-11-04',
  },
  {
    id: 'U-005',
    username: 'tbandara',
    firstName: 'Tharindu',
    lastName: 'Bandara',
    email: 'tbandara@lynearwealth.com',
    mobile: '0712-889014',
    roles: ['Back Office'],
    advisorCodes: [],
    status: 'Blocked',
    mfaEnrolled: true,
    mustChangePassword: true,
    failedAttempts: 5,
    ...pw('2026-03-11', 90),
    lastLoginAt: '2026-07-25 16:44',
    createdBy: 'System Admin',
    createdAt: '2025-11-04',
  },
  {
    id: 'U-006',
    username: 'dwickrama',
    firstName: 'Dilhan',
    lastName: 'Wickrama',
    email: 'dwickrama@lynearwealth.com',
    mobile: '0777-101010',
    roles: ['CEO / Director'],
    advisorCodes: ['IAC-CORP01', 'IAC-PRIV07'],
    status: 'Active',
    mfaEnrolled: true,
    mustChangePassword: false,
    failedAttempts: 0,
    ...pw('2026-06-02', 180),
    lastLoginAt: '2026-07-25 19:10',
    createdBy: 'System Admin',
    createdAt: '2025-11-04',
  },
  {
    id: 'U-007',
    username: 'kfernando',
    firstName: 'Kasun',
    lastName: 'Fernando',
    email: 'kfernando@lynearwealth.com',
    mobile: '0778-124400',
    roles: ['Front Office', 'Portfolio Manager'],
    advisorCodes: ['IAC-PRIV07'],
    status: 'Active',
    mfaEnrolled: false,
    mustChangePassword: true,
    failedAttempts: 2,
    ...pw('2026-07-24', 90),
    createdBy: 'System Admin',
    createdAt: '2026-07-24',
  },
  {
    id: 'U-008',
    username: 'sperera',
    firstName: 'Shayan',
    lastName: 'Perera',
    email: 'sperera@lynearwealth.com',
    mobile: '0768-548001',
    roles: ['Back Office'],
    advisorCodes: [],
    status: 'Inactive',
    mfaEnrolled: true,
    mustChangePassword: false,
    failedAttempts: 0,
    ...pw('2025-12-15', 90),
    lastLoginAt: '2026-04-02 11:31',
    createdBy: 'System Admin',
    createdAt: '2025-11-20',
  },
  {
    id: 'U-009',
    username: 'sysadmin',
    firstName: 'System',
    lastName: 'Admin',
    email: 'itsupport@lynearwealth.com',
    mobile: '0112-556677',
    roles: ['Admin'],
    advisorCodes: [],
    status: 'Active',
    mfaEnrolled: true,
    mustChangePassword: false,
    failedAttempts: 0,
    ...pw('2026-07-10', 90),
    lastLoginAt: t('07:30'),
    createdBy: 'ATrad Support',
    createdAt: '2025-10-30',
  },
]

export const seedAdvisorCodes: AdvisorCode[] = [
  {
    id: 'IAC-PM1234',
    code: 'PM1234',
    name: 'Corporate coverage — Colombo',
    description: 'Corporate treasury mandates covered by R. Perera, with N. Silva as backup.',
    userIds: ['U-001', 'U-002'],
    clientIds: ['CL-0007', 'CL-0019'],
    status: 'Active',
    createdBy: 'System Admin',
    createdAt: '2025-11-05',
  },
  {
    id: 'IAC-CORP01',
    code: 'CORP01',
    name: 'Corporate — director oversight',
    description: 'Read-across for the CEO / Director on all corporate mandates.',
    userIds: ['U-002', 'U-006'],
    clientIds: ['CL-0007', 'CL-0019'],
    status: 'Active',
    createdBy: 'System Admin',
    createdAt: '2025-11-05',
  },
  {
    id: 'IAC-PRIV07',
    code: 'PRIV07',
    name: 'Private clients — Colombo 07',
    description: 'Family trusts and individual mandates.',
    userIds: ['U-006', 'U-007'],
    clientIds: ['CL-0011'],
    status: 'Active',
    createdBy: 'System Admin',
    createdAt: '2026-01-12',
  },
  {
    id: 'IAC-LEGACY',
    code: 'LEG002',
    name: 'Legacy Acuity book',
    description: 'Retired — kept for historic report filters only.',
    userIds: [],
    clientIds: [],
    status: 'Inactive',
    createdBy: 'System Admin',
    createdAt: '2025-11-05',
  },
]


export const seedSecurityPolicy: SecurityPolicy = {
  minLength: 12,
  requireUpper: true,
  requireLower: true,
  requireNumber: true,
  requireSpecial: true,
  lockoutAttempts: 5,
  lockoutRelease: 'indefinite',
  passwordExpiryDays: 90,
  mfaMandatory: true,
  inactivityFlagDays: 60,
  notificationGroup: ['itsecurity@lynearwealth.com', 'compliance@lynearwealth.com'],
}

export const seedUserAudit: UserAuditEntry[] = [
  { id: 'UA-1041', at: t('09:12'), username: 'kfernando', action: 'Login failed', description: 'Attempt 2 of 5 from 172.20.4.31 — account locks at 5', by: 'System' },
  { id: 'UA-1040', at: '2026-07-25 16:52', username: 'tbandara', action: 'User blocked', description: '5 consecutive failed logins — indefinite lock, admin reset required', by: 'System' },
  { id: 'UA-1039', at: '2026-07-24 10:04', username: 'kfernando', action: 'User created', description: 'Created with roles Front Office, Portfolio Manager · advisor code PRIV07', by: 'System Admin' },
  { id: 'UA-1038', at: '2026-07-24 10:04', username: 'kfernando', action: 'Password reset', description: 'Initial password set — forced change on first login', by: 'System Admin' },
  { id: 'UA-1037', at: '2026-07-18 14:20', username: 'rperera', action: 'User updated', description: 'Advisor code CORP01 added — cover for D. Wickrama during leave', by: 'System Admin' },
  { id: 'UA-1036', at: '2026-07-01 09:15', username: 'afonseka', action: 'Password reset', description: 'Password changed by user after expiry reminder', by: 'A. Fonseka' },
  { id: 'UA-1035', at: '2026-04-03 08:00', username: 'sperera', action: 'User deactivated', description: 'No login for 62 days — flagged by the system, confirmed by admin', by: 'System Admin' },
  { id: 'UA-1034', at: '2026-02-11 11:42', username: 'ALL', action: 'Role permissions changed', description: 'ATrad Admin added "recon.accept" to Portfolio Manager (CR-2026-014)', by: 'ATrad Support' },
]

// ---------------------------------------------------------------- activity
export const seedActivity: ActivityEntry[] = [
  { id: 'A1', at: t('10:20'), actor: 'A. Jayasuriya', role: 'Compliance', kind: 'screen', source: 'Approval Queue', text: 'Approved APR-8790 — Balanced Growth LKR' },
  { id: 'A2', at: t('10:02'), actor: 'R. Perera', role: 'Portfolio Manager', kind: 'screen', source: 'Strategy screen', text: 'Created strategy Treasury Preservation — raised APR-8817' },
  { id: 'A3', at: t('08:45'), actor: 'N. Silva', role: 'Front Office', kind: 'workflow', source: 'Onboarding ONB-2044', text: 'Compliance Review opened — 2 documents outstanding' },
  { id: 'A4', at: '2026-07-25 16:10', actor: 'T. Bandara', role: 'Back Office', kind: 'workflow', source: 'Reconciliation REC-0088', text: 'Uploaded CTCLSA_TTR_20260726.csv — 3 exceptions raised' },
  { id: 'A5', at: '2026-07-25 09:35', actor: 'System', role: 'Admin', kind: 'backend', source: 'UT handoff', text: 'UT payload acknowledged by Lynear Wealth — ref UT-55231' },
  { id: 'A6', at: '2026-07-24 16:40', actor: 'D. Wickrama', role: 'CEO / Director', kind: 'workflow', source: 'Onboarding ONB-2041', text: 'Final approval granted — Perera Holdings activated' },
]

export const CURRENT_USERS: Record<string, string> = {
  'Front Office': 'N. Silva',
  Operations: 'A. Jayasuriya',
  'Portfolio Manager': 'R. Perera',
  Compliance: 'A. Fonseka',
  'Back Office': 'T. Bandara',
  'CEO / Director': 'D. Wickrama',
  Admin: 'System Admin',
}

// ================================================================ equity front office
export const seedAssetAllocations: AssetAllocation[] = [
  {
    id: 'AA-001',
    clientId: 'CL-0007',
    basisValue: 64_660_000,
    equityLkr: 35_563_000,
    fixedIncomeLkr: 25_864_000,
    unitTrustLkr: 0,
    cashLkr: 3_233_000,
    setBy: 'R. Perera',
    setAt: '2026-07-24 09:30',
  },
  {
    id: 'AA-002',
    clientId: 'CL-0011',
    basisValue: 19_640_000,
    equityLkr: 18_068_800,
    fixedIncomeLkr: 0,
    unitTrustLkr: 0,
    cashLkr: 1_571_200,
    setBy: 'K. Fernando',
    setAt: '2026-06-18 10:15',
  },
]

export const seedTargetAllocations: TargetAllocation[] = [
  { id: 'TA-001', clientId: 'CL-0007', instrument: 'JKH.N0000', targetLkr: 9_000_000, setBy: 'R. Perera', setAt: t('08:40') },
  { id: 'TA-002', clientId: 'CL-0007', instrument: 'COMB.N0000', targetLkr: 6_500_000, setBy: 'R. Perera', setAt: t('08:41') },
  { id: 'TA-003', clientId: 'CL-0007', instrument: 'HNB.N0000', targetLkr: 2_000_000, setBy: 'R. Perera', setAt: t('08:41') },
  { id: 'TA-004', clientId: 'CL-0011', instrument: 'JKH.N0000', targetLkr: 15_000_000, setBy: 'K. Fernando', setAt: t('08:45') },
  { id: 'TA-005', clientId: 'CL-0011', instrument: 'DIST.N0000', targetLkr: 2_000_000, setBy: 'K. Fernando', setAt: t('08:45') },
]

export const seedPreTradeRules: PreTradeRule[] = [
  {
    id: 'PTR-001',
    kind: 'Maximum ownership %',
    instrument: 'JKH.N0000',
    limitPct: 5,
    enforced: true,
    note: 'No client may hold more than 5% of the issued shares of a single company.',
    active: true,
    createdBy: 'A. Fonseka',
    createdAt: '2026-01-15 09:00',
    history: [{ at: '2026-01-15 09:00', by: 'A. Fonseka', change: 'Created at 5%' }],
  },
  {
    id: 'PTR-002',
    kind: 'Maximum portfolio weight %',
    limitPct: 8,
    enforced: true,
    note: 'A single stock may not exceed 8% of any equity portfolio.',
    active: true,
    createdBy: 'A. Fonseka',
    createdAt: '2026-01-15 09:05',
    history: [
      { at: '2026-01-15 09:05', by: 'A. Fonseka', change: 'Created at 10%' },
      { at: '2026-05-02 14:20', by: 'A. Fonseka', change: 'Tightened from 10% to 8% after the board review' },
    ],
  },
  {
    id: 'PTR-003',
    kind: 'Sector exclusion',
    clientId: 'CL-0011',
    sector: 'Beverage',
    enforced: true,
    note: 'Fernando Family Trust excludes alcohol-based companies by mandate.',
    active: true,
    createdBy: 'A. Fonseka',
    createdAt: '2026-06-16 11:30',
    history: [{ at: '2026-06-16 11:30', by: 'A. Fonseka', change: 'Created — client instruction on file' }],
  },
  {
    id: 'PTR-004',
    kind: 'Name exclusion',
    instrument: 'LOLC.N0000',
    enforced: true,
    note: 'Related-party exclusion — a director of Lynear sits on the LOLC board.',
    active: true,
    createdBy: 'A. Fonseka',
    createdAt: '2026-03-01 10:00',
    history: [{ at: '2026-03-01 10:00', by: 'A. Fonseka', change: 'Created' }],
  },
  {
    id: 'PTR-005',
    kind: 'Minimum credit rating',
    minRating: 'A-(lka)',
    enforced: false,
    note: 'Advisory only — flag purchases below A-(lka) for the PM to consider.',
    active: true,
    createdBy: 'A. Fonseka',
    createdAt: '2026-04-10 15:40',
    history: [{ at: '2026-04-10 15:40', by: 'A. Fonseka', change: 'Created as advisory' }],
  },
]

export const seedSettlementCycles: SettlementCycle[] = [
  { id: 'SC-1', counterparty: 'CT CLSA Securities', assetClass: 'Equity', cycle: 'T+3', updatedBy: 'A. Jayasuriya', updatedAt: '2026-01-05' },
  { id: 'SC-2', counterparty: 'John Keells Stockbrokers', assetClass: 'Equity', cycle: 'T+3', updatedBy: 'A. Jayasuriya', updatedAt: '2026-01-05' },
  { id: 'SC-3', counterparty: 'Deutsche Bank', assetClass: 'Equity', cycle: 'T+1', updatedBy: 'A. Jayasuriya', updatedAt: '2026-02-11' },
  { id: 'SC-4', counterparty: 'HNB Custody', assetClass: 'Equity', cycle: 'T+3', updatedBy: 'A. Jayasuriya', updatedAt: '2026-02-11' },
  { id: 'SC-5', counterparty: 'Central Bank of Sri Lanka', assetClass: 'Government securities', cycle: 'T+1', updatedBy: 'A. Jayasuriya', updatedAt: '2026-01-05' },
  { id: 'SC-6', counterparty: 'CT CLSA Securities', clientId: 'CL-0011', assetClass: 'Equity', cycle: 'T+2', updatedBy: 'A. Jayasuriya', updatedAt: '2026-06-20' },
]

export const seedHolidays: MarketHoliday[] = [
  { date: '2026-08-11', name: 'Nikini Full Moon Poya' },
  { date: '2026-09-09', name: 'Binara Full Moon Poya' },
  { date: '2026-10-08', name: 'Vap Full Moon Poya' },
  { date: '2026-12-25', name: 'Christmas Day' },
]

export const seedBrokerInstructions: BrokerInstruction[] = [
  {
    id: 'BI-4471',
    broker: 'CT CLSA',
    instrument: 'JKH.N0000',
    side: 'Buy',
    dealIds: ['EQD-10441'],
    lines: [
      { cdsAccountNo: 'CDS-118824-01', cdsAccountName: 'Perera Holdings (Pvt) Ltd', quantity: 42_000, price: 195.25 },
    ],
    totalQuantity: 42_000,
    price: 195.25,
    generatedBy: 'R. Perera',
    generatedAt: '2026-07-24 11:15',
    amendedPrice: 188.5,
    amendedAt: '2026-07-24 15:40',
    status: 'Amended',
  },
]

export const seedDayEndRuns: DayEndRun[] = [
  {
    id: 'DE-20260725',
    date: '2026-07-25',
    status: 'Posted',
    runBy: 'T. Bandara',
    runAt: '2026-07-25 18:10',
    lines: [
      { portfolioId: 'PF-001', openingCash: 11_597_000, buys: 7_917_000, sells: 0, netSettlement: -7_917_000, closingCash: 3_680_000 },
      { portfolioId: 'PF-002', openingCash: 2_590_000, buys: 0, sells: 0, netSettlement: 0, closingCash: 2_590_000 },
      { portfolioId: 'PF-003', openingCash: 640_700, buys: 0, sells: 0, netSettlement: 0, closingCash: 640_700 },
    ],
  },
]

// ================================================================ equity back office
export const seedTtrFiles: TtrFile[] = [
  {
    id: 'TTR-0088',
    fileName: 'TTR 2026-07-25-CTCLSA-UI-2.csv',
    broker: 'CT CLSA',
    stream: 'Regular',
    format: 'New TTR',
    uploadedBy: 'T. Bandara',
    uploadedAt: '2026-07-25 16:10',
    status: 'Reconciled',
    trades: [
      { ref: 'T-1', cdsAccountNo: 'CDS-118824-01', clientCode: 'PER0007', instrument: 'JKH.N0000', side: 'BUY', quantity: 42_000, price: 188.5, tradeDate: '2026-07-24', settlementDate: '2026-07-29', statusFlag: '1', brokerage: 50_558, otherFees: 12_640, contractNote: 'CT/2026/07/44120' },
      { ref: 'T-2', cdsAccountNo: 'CDS-118824-01', clientCode: 'PER0007', instrument: 'COMB.N0000', side: 'BUY', quantity: 12_500, price: 104.75, tradeDate: '2026-07-25', settlementDate: '2026-07-30', statusFlag: '1', brokerage: 8_380, otherFees: 2_095, contractNote: 'CT/2026/07/44190' },
      { ref: 'T-3', cdsAccountNo: 'CDS-441120-02', clientCode: 'FER0011', instrument: 'DIST.N0000', side: 'SELL', quantity: 43_000, price: 24.35, tradeDate: '2026-07-25', statusFlag: '1', brokerage: 6_701, otherFees: 1_675, contractNote: 'CT/2026/07/44201' },
      { ref: 'T-4', cdsAccountNo: 'CDS-118824-01', clientCode: 'PER0007', instrument: 'HNB.N0000', side: 'BUY', quantity: 5_000, price: 149.5, tradeDate: '2026-07-25', settlementDate: '2026-07-30', statusFlag: '2', brokerage: 0, otherFees: 0, contractNote: 'CT/2026/07/44205' },
    ],
  },
]

export const seedExceptions: TradeException[] = [
  {
    id: 'EX-001',
    fileId: 'TTR-0088',
    dealId: 'EQD-10452',
    ttrRef: 'T-2',
    kind: 'Quantity — traded more than instructed',
    instrument: 'COMB.N0000',
    clientCode: 'PER0007',
    narrative: 'Traded 500 more than instructed — 12,500 executed against an instruction for 12,000',
    instructed: '12,000',
    executed: '12,500',
    status: 'Open',
  },
  {
    id: 'EX-002',
    fileId: 'TTR-0088',
    ttrRef: 'T-3',
    kind: 'Price violation',
    instrument: 'DIST.N0000',
    clientCode: 'FER0011',
    narrative: 'Sold at 24.35 against an instruction of 24.10 or better — the average across both splits violates the limit',
    instructed: '24.10 or better',
    executed: '24.35 average',
    splitGroup: 'SPL-1',
    status: 'Open',
  },
  {
    id: 'EX-003',
    fileId: 'TTR-0088',
    ttrRef: 'T-4',
    kind: 'Cancelled trade',
    instrument: 'HNB.N0000',
    clientCode: 'PER0007',
    narrative: 'Trade carries status flag 2 — cancelled by the broker. The portfolio is not updated and no fees apply.',
    executed: '5,000 @ 149.50 (cancelled)',
    status: 'Open',
  },
]

export const seedCustodyRecords: CustodyRecord[] = [
  { id: 'CR-1', custodyBank: 'Bank of Ceylon', cdsAccountNo: 'CDS-118824-01', clientCode: 'PER0007', instrument: 'JKH.N0000', side: 'BUY', quantity: 42_000, avgPrice: 188.5, tradeDate: '2026-07-24', settlementDate: '2026-07-29', source: 'TTR-style file' },
  { id: 'CR-2', custodyBank: 'Bank of Ceylon', cdsAccountNo: 'CDS-118824-01', clientCode: 'PER0007', instrument: 'COMB.N0000', side: 'BUY', quantity: 12_000, avgPrice: 104.75, tradeDate: '2026-07-25', settlementDate: '2026-07-30', source: 'TTR-style file' },
  { id: 'CR-3', custodyBank: 'Commercial Bank', cdsAccountNo: 'CDS-441120-02', clientCode: 'FER0011', instrument: 'DIST.N0000', side: 'SELL', quantity: 43_000, avgPrice: 24.35, tradeDate: '2026-07-25', settlementDate: '2026-07-30', source: 'Excel' },
]

export const seedCorporateActions: CorporateAction[] = [
  { id: 'CA-1', instrument: 'JKH.N0000', type: 'Cash Dividend', exDate: '2026-08-14', payDate: '2026-08-28', amountPerShare: 3.5, taxPct: 15, status: 'Announced', note: 'Final dividend for FY2026' },
  { id: 'CA-2', instrument: 'COMB.N0000', type: 'Scrip Dividend', exDate: '2026-08-20', ratioFrom: 20, ratioTo: 1, status: 'Announced', note: 'One new share for every twenty held' },
  { id: 'CA-3', instrument: 'DIST.N0000', type: 'Share Split', exDate: '2026-07-10', ratioFrom: 1, ratioTo: 2, status: 'Applied', appliedAt: '2026-07-10 18:00', appliedBy: 'T. Bandara', note: 'Two for one split' },
  { id: 'CA-4', instrument: 'HNB.N0000', type: 'Rights Issue', exDate: '2026-09-01', ratioFrom: 5, ratioTo: 1, rightsPrice: 120, status: 'Announced', note: 'One rights share per five held at LKR 120' },
]

export const seedRollRuns: RollRun[] = [
  {
    id: 'ROLL-20260725',
    date: '2026-07-25',
    action: 'Roll portfolios and mark to market',
    runBy: 'T. Bandara',
    runAt: '2026-07-25 18:40',
    lines: [
      { portfolioId: 'PF-001', openingValue: 51_920_000, transactions: 7_917_000, corporateActions: 0, closingValue: 52_480_000, totalCost: 48_800_000, avgCostChange: 'JKH 188.50 → 188.50', feeAccrued: 2_157 },
      { portfolioId: 'PF-003', openingValue: 19_640_000, transactions: 0, corporateActions: 0, closingValue: 19_640_000, totalCost: 17_000_000, avgCostChange: 'unchanged', feeAccrued: 941 },
    ],
  },
]

// ================================================================ fixed income desk
export const seedIsins: IsinRecord[] = [
  { isin: 'LKA10026H249', type: 'T-Bill', issueDate: '2026-06-11', maturityDate: '2026-09-10', status: 'Active', updatedOn: '2026-07-24' },
  { isin: 'LKA10027A152', type: 'T-Bill', issueDate: '2026-07-15', maturityDate: '2027-01-15', status: 'Active', updatedOn: '2026-07-24' },
  { isin: 'LKA10027G086', type: 'T-Bill', issueDate: '2026-07-29', maturityDate: '2027-07-29', status: 'Auction notice', updatedOn: '2026-07-26' },
  { isin: 'LKB05029C013', type: 'T-Bond', issueDate: '2024-03-01', maturityDate: '2029-03-01', couponPct: 11.5, status: 'Active', updatedOn: '2026-07-24' },
  { isin: 'LKB10031F117', type: 'T-Bond', issueDate: '2021-06-15', maturityDate: '2031-06-15', couponPct: 9.75, status: 'Active', updatedOn: '2026-07-24' },
  { isin: 'LKA03026D118', type: 'T-Bill', issueDate: '2026-01-10', maturityDate: '2026-04-10', status: 'Matured', updatedOn: '2026-04-11' },
]

export const seedHaircuts: HaircutBand[] = [
  { id: 'HC-1', maxYears: 1, pct: 4 },
  { id: 'HC-2', maxYears: 3, pct: 6 },
  { id: 'HC-3', maxYears: 5, pct: 8 },
  { id: 'HC-4', maxYears: 8, pct: 10 },
  { id: 'HC-5', maxYears: 99, pct: 12 },
]

export const seedCollateral: RepoCollateral[] = [
  {
    id: 'COL-1',
    dealId: 'FID-0312',
    isin: 'LKB05029C013',
    faceValue: 9_000_000,
    price: 98.2,
    marketValue: 8_838_000,
    custodian: 'Central Bank of Sri Lanka',
    haircutPct: 8,
    coverPct: 108.2,
    compliant: true,
  },
]

export const seedFiConfirmations: FiConfirmation[] = [
  {
    id: 'CNF-1',
    dealId: 'FID-0301',
    receivedOn: '2026-06-12 09:05',
    source: 'Uploaded',
    status: 'Matched',
    missingFields: [],
    fields: [
      { name: 'Client name', ours: 'Perera Holdings (Pvt) Ltd', theirs: 'Perera Holdings (Pvt) Ltd', matched: true },
      { name: 'Investment amount', ours: '20,000,000', theirs: '20,000,000', matched: true },
      { name: 'Rate', ours: '9.15%', theirs: '9.15%', matched: true },
      { name: 'Maturity date', ours: '2026-09-10', theirs: '2026-09-10', matched: true },
      { name: 'ISIN', ours: 'LKA10026H249', theirs: 'LKA10026H249', matched: true },
      { name: 'Day basis', ours: 'Actual/365', theirs: 'Actual/365', matched: true },
    ],
  },
]

export const seedFiLetters: FiLetter[] = [
  {
    id: 'LTR-1',
    type: 'Deal instruction',
    dealIds: ['FID-0301'],
    counterparty: 'NSB Fund Management',
    generatedBy: 'R. Perera',
    generatedAt: '2026-06-11 15:02',
    requiresPhysicalSignature: false,
    status: 'Sent',
  },
]

export const seedPlacement: PlacementRow[] = [
  { id: 'PL-1', date: '2026-06-12', dealId: 'FID-0301', securityType: 'T-Bill', counterparty: 'NSB Fund Management', clientCode: 'PER0007', direction: 'Investment', amount: 19_549_000, onDft: true },
  { id: 'PL-2', date: '2026-07-25', dealId: 'FID-0312', securityType: 'Repo', counterparty: 'Sampath Bank Treasury', clientCode: 'PER0007', direction: 'Investment', amount: 8_000_000, onDft: true },
  { id: 'PL-3', date: '2026-09-10', dealId: 'FID-0301', securityType: 'T-Bill', counterparty: 'NSB Fund Management', clientCode: 'PER0007', direction: 'Maturity', amount: 20_000_000, onDft: false },
]

export const seedSavings: SavingsSecurity[] = [
  {
    id: 'SAV-1',
    securityId: 'SAV-PER0007-BOC',
    clientId: 'CL-0007',
    portfolioId: 'PF-002',
    counterparty: 'Bank of Ceylon',
    accountNo: '0072-9911-4450',
    accountName: 'Perera Holdings (Pvt) Ltd — savings',
    accountType: 'Savings',
    issuerDate: '2026-07-01',
    balance: 2_580_000,
    ratePct: 7.25,
    rateFrom: '2026-07-01',
  },
]

export const seedSweepRules: SweepRule[] = [
  { id: 'SWP-1', clientId: 'CL-0007', custodyAccountId: 'ACC-101', savingsSecurityId: 'SAV-1', minimumBalance: 5_000, active: true },
]

export const seedMaturityInstructions: MaturityInstruction[] = []

// ---------------------------------------------------------------- debentures & structured
export const seedStructuredDeals: FiDeal[] = [
  {
    id: 'FID-0420',
    instrument: 'Debenture',
    clientId: 'CL-0007',
    portfolioId: 'PF-001',
    counterparty: 'Sampath Bank Treasury',
    custodian: 'Bank of Ceylon',
    faceValue: 10_000_000,
    rate: 12.5,
    tradeDate: '2026-07-10',
    maturityDate: '2031-07-10',
    stage: 2,
    status: 'Awaiting Confirmation',
    securityId: 'SEC-DEB-4471',
    debenture: {
      issuer: 'Sampath Bank PLC',
      appliedFaceValue: 10_000_000,
      couponPct: 12.5,
      zeroCoupon: false,
      interestPayable: true,
      status: 'Receivable',
    },
    history: [
      { at: '2026-07-10 09:30', text: 'IPO application emailed by the PM — LKR 10M applied for' },
      { at: '2026-07-10 14:00', text: 'Funds transferred by RTGS on the notified opening date' },
    ],
  },
  {
    id: 'FID-0431',
    instrument: 'Securitization',
    clientId: 'CL-0007',
    portfolioId: 'PF-002',
    counterparty: 'LOLC Finance',
    custodian: 'Deutsche Bank',
    faceValue: 15_000_000,
    rate: 13.25,
    tradeDate: '2026-07-18',
    maturityDate: '2027-07-18',
    stage: 3,
    status: 'Settled',
    securityId: 'SEC-SEC-9920',
    history: [
      { at: '2026-07-18 10:00', text: 'Trust "LOLC Receivables Trust 14" — trustee Deutsche Bank, 12 month tenure at 13.25%' },
      { at: '2026-07-18 15:20', text: 'Letter generated and signed; cash paid to the trust account' },
    ],
  },
  {
    id: 'FID-0435',
    instrument: 'Commercial Paper',
    clientId: 'CL-0011',
    portfolioId: 'PF-003',
    counterparty: 'HNB Custody',
    custodian: 'HNB Custody',
    faceValue: 5_000_000,
    rate: 11.75,
    tradeDate: '2026-07-20',
    maturityDate: '2026-10-18',
    stage: 3,
    status: 'Settled',
    securityId: 'SEC-CP-3310',
    history: [{ at: '2026-07-20 11:00', text: 'Commercial paper placed — 90 days at 11.75%' }],
  },
]
