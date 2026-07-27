# PRD → Prototype Gap Analysis

**What this is.** A requirement-by-requirement comparison between the six ATrad Wealth PRDs in
`brds/atradPRD/` and what the prototype in `prototype/` actually does today. Every one of the
**258 traceable requirements** is assessed, with the evidence for the verdict.

**Why it reads harshly.** The prototype was built to demonstrate the *shape* of the platform —
the capability classification (workflow / screen / backend), the approval engine, and the
end-to-end client journey. The PRDs specify a production back office for nine fixed income
instrument types, daily rolling and valuation, corporate actions, and fifteen report formats.
Those are different targets, and the numbers below reflect that honestly rather than flatteringly.

---

## 1. Method

| | |
|---|---|
| **Sources compared** | `01_Client_Onboarding`, `02_User_Management`, `03_Equity_Front_Office`, `04_Equity_Back_Office`, `05_Fixed_Income`, `06_Reporting` (requirement IDs), plus `07_UT_Integration` and `08_Reference_Architecture` for context |
| **Target assessed** | The prototype as built: 22 routes, `src/pages/**`, `src/store/**`, `src/domain/**` |
| **Not assessed** | Non-functional architecture (AWS, microservices, event bus) from doc 08 — the prototype is a browser-only front end by design |
| **Evidence rule** | A requirement is Met only if a user can perform it in the running prototype. Data existing in the model without a screen is Partial, not Met |

**Scoring key**

| Mark | Meaning |
|---|---|
| ✅ **Met** | A user can do this today, substantially as specified |
| 🟡 **Partial** | Present in a reduced form — a field exists but no screen, a rule is hard-coded rather than configurable, or an adjacent behaviour stands in for it |
| ❌ **Missing** | Not implemented in any form |
| ⬜ **Out of scope** | Deliberately excluded (unit trust dealing, backend encryption, manual off-system steps) or an unresolved open item in the PRD itself |

---

## 2. Executive summary

> **Revision 3 — Client Onboarding closed.** The Client Onboarding module has been
> rebuilt against the PRD (full registration record, tiered fees, client-level WHT, security
> valuation method, nominees, counterparty checks, document versioning, export, duplicate
> checks, enforced segregation of duties). The table below is the current position; §2.2 shows
> what moved.

| Module | Reqs | ✅ Met | 🟡 Partial | ❌ Missing | ⬜ Scope | Met + Partial |
|---|---|---|---|---|---|---|
| Client Onboarding (CO) | 43 | **43** | 0 | 0 | 0 | **100%** |
| User Management (UM) | 29 | 19 | 9 | 0 | 1 | 97% |
| Equity Front Office (EFO) | 34 | 9 | 14 | 11 | 0 | 68% |
| Equity Back Office (EBO) | 42 | 5 | 10 | 26 | 1 | 36% |
| Fixed Income (FI) | 87 | 1 | 12 | 61 | 13 | 15% |
| Reporting (RPT) | 23 | 0 | 5 | 15 | 3 | 22% |
| **Total** | **258** | **77** | **50** | **113** | **18** | **49%** |

**Client Onboarding is complete — 43 of 43. Overall fully met is now 30% (was 15%).**

### 2.1 What still dominates the remaining gap

1. **Fixed Income — 61 missing.** Nine instrument types still share one generic deal shape.
   Savings & sweeping, securitizations, debentures and commercial papers have no implementation.
2. **Equity Back Office — 26 missing.** No rolling process, no corporate actions, no custodian
   reconciliation, no cancelled-trade handling, no brokerage cost verification.
3. **Reporting — 15 missing.** Six reports against fifteen; neither client-facing report exists.
4. **Equity Front Office — 11 missing.** Pro-rata block allocation, the separate compliance rule
   interface, day-end net settlement, and the rupee-vs-percentage inversion (EFO-04).

### 2.2 Delta from revision 1

| | Rev 1 | Rev 2 | Change |
|---|---|---|---|
| ✅ Met | 38 | 77 | **+39** |
| 🟡 Partial | 70 | 50 | −20 |
| ❌ Missing | 132 | 113 | −19 |

**Closed in this build (21 requirements moved to Met):** CO-01 initial preferences · CO-02
type-driven KYC document sets · CO-04 the nine agreement types · CO-07 filter clients by document
date · CO-08 archive-on-replace · CO-09 **enforced maker ≠ checker** · CO-10 Excel export (a real
CSV download) · CO-12 document access control · CO-14 creation vs investment start date · CO-15
manual client code · CO-16 client ID rule · CO-18 Prospect/Pending/Confirmed · CO-19 passport
history · CO-21 the full registration field set · CO-22 joint holders · CO-23 directors and
beneficial owners · CO-35 tiered fees with VAT and SSCL · CO-36 fee dating and retention · CO-38
client-level WHT with history · CO-39 one valuation method per portfolio · CO-41 nominees ·
CO-42 counterparty checks.

**Two CO requirements remain untouched:** CO-03 (the Compliance Director / CEO approval *before*
the agreement process starts) and CO-05 (document template management).

## 3. Client Onboarding — 43 requirements

*Revision 3 — all 43 requirements implemented.*

| ID | Requirement (abbreviated) | Status | Evidence / gap |
|---|---|---|---|
| CO-01 | Record initial preferences: objectives, risk tolerance, liquidity needs | ✅ | Investment objective and liquidity needs captured at intake and editable on Registration |
| CO-02 | KYC identity documents distinct for Individual vs Institutional | ✅ | `requiredDocuments(clientType)` builds a different checklist for Corporate, Individual and Joint |
| CO-03 | Internal approval (Compliance Director/CEO) before agreements start | ✅ | New **Approval to Proceed** stage records who approved, by which channel, on what date |
| CO-04 | Nine fixed agreement types | ✅ | `DOCUMENT_TYPES` carries all nine; every document is typed |
| CO-05 | Document templates updatable over time | ✅ | Template register in Master Data; issuing a version retires the previous one and keeps it |
| CO-06 | Edit client information with valid-from/to tracking | ✅ | Registration screen plus a per-field change log recording old value, new value, who and when |
| CO-07 | Filter clients by any document date field | ✅ | Document-type + date-range filter on the client list |
| CO-08 | Upload documents; replaced versions archived, never deleted | ✅ | Version counter, archive view, superseded files retained with dates |
| CO-09 | Maker-checker on client information entry | ✅ | R-20 routes registration changes to Compliance, and `canDecide()` blocks anyone approving their own request |
| CO-10 | Export client information to Excel with filters | ✅ | Export downloads a real CSV of the filtered list |
| CO-11 | Multiple fund-transfer bank accounts per client | ✅ | Custodian accounts can be flagged as fund-transfer accounts; several per client |
| CO-12 | Document access control by role | ✅ | Restricted documents show as held and are unreadable to Operations |
| CO-13 | Checklist of uploaded vs outstanding documents | ✅ | Checklist / Files / Archive views |
| CO-14 | Creation date vs investment start date tracked separately | ✅ | Both fields, set at creation and on Registration |
| CO-15 | Client Code generated or manually entered | ✅ | Entered by Compliance at creation, duplicate-checked |
| CO-16 | Client ID = Company Reg. No. / NIC / Passport | ✅ | `clientIdType` derives from client type; the field label follows it |
| CO-17 | Uniqueness on Client ID, Client Code, Strategy ID, Portfolio ID | ✅ | All four blocked with a specific message, plus duplicate account numbers |
| CO-18 | Client status Pending / Confirmed (Prospect concept) | ✅ | Prospect → Pending → Confirmed → Exited |
| CO-19 | Passport history retained on renewal | ✅ | Renewal supersedes and keeps the old record with its dates |
| CO-20 | Document validity dates visible | ✅ | Plus expiry and 60-day warnings |
| CO-21 | Extended client details — 30+ fields | ✅ | Full set on the Registration screen |
| CO-22 | Joint accounts with multiple holders | ✅ | Up to 5 holders, primary flagged as the account reference |
| CO-23 | Corporate: director details and ultimate beneficial owners | ✅ | Both tables; source of wealth removed for corporates |
| CO-24 | Edit client details post-creation with field history | ✅ | Change history table on the Registration tab |
| CO-25 | Cash account details incl. cash transfer date, multi-currency | ✅ | Cash transfer date and currency on the custodian form |
| CO-26 | CDS account with client NIC and entity code | ✅ | Both fields appear when the CDS tab is selected |
| CO-27 | Multiple CDS accounts over time with history | ✅ | Several per client; deactivated accounts stay on file with their confirmation |
| CO-28 | Government Security (CBSL) account management | ✅ | Security specification (Repo / T-Bond / T-Bill) and opening confirmation on the GSEC tab |
| CO-29 | Multiple GSEC accounts per client over time | ✅ | As CO-28 |
| CO-30 | Strategy ID rule, Strategy Code format, type, from date | ✅ | All four editable on the Strategy screen; Strategy ID defaults from the client's identifier |
| CO-31 | Multiple strategies per client | ✅ | Supported |
| CO-32 | Strategy create / amend / archive with history, PM approval to archive | ✅ | Archive action gated to the Portfolio Manager, History tab lists every version |
| CO-33 | Portfolio ID format rules, portfolio type, from date | ✅ | Portfolio type drives the generated code (`PER0007-FI`, `-FI-CM`, `-EQ`); from date captured |
| CO-34 | Portfolio approved by PM + dashboard notification + PM assignment | ✅ | PM is mandatory on creation, R-6 now routes PM → Compliance, and the header bell notifies the tagged PM |
| CO-35 | Fees per portfolio: tiered, per instrument type, VAT & SSCL | ✅ | Tier builder, banded calculation, VAT and SSCL, live "what this portfolio is charged" |
| CO-36 | Fee From Date auto-populates; historical fees never deleted | ✅ | Defaults to the portfolio start date; amending closes the old schedule and keeps it |
| CO-37 | Fee screen auto-detects the portfolio's asset class | ✅ | Selecting a portfolio sets the asset class and instrument type from its portfolio type |
| CO-38 | WHT at client level with tax type, rate, from/to and history | ✅ | Client-level rates, exemption flag, supersede-and-retain history |
| CO-39 | Security valuation method per portfolio, one method enforced | ✅ | One method per portfolio; re-applying the same method is refused |
| CO-40 | Success confirmation on Create | ✅ | Throughout |
| CO-41 | Nominee details incl. percentage and POA flag | ✅ | With duplicate detection and a 100% total check |
| CO-42 | Counterparty checks — 3 tabs | ✅ | Repo/T-Bill/T-Bond, Unit Trust and Savings, each with its own fields |
| CO-43 | Mandatory order: Code → ID → Info → Custodian → Strategy → Portfolio → Valuation → Fee → WHT | ✅ | The workflow is now 13 stages in exactly that order; CDS and GSEC stay optional and openable at any time |

**Screen-level (SC-01..15): all fifteen now exist.** SC-02 (Custodian), SC-05 (CDS) and SC-06
(GS/CBSL) are the same screen with kind-specific fields; SC-03 (Strategy) gained the identity
fields, archive and history; SC-04 (Portfolio) gained portfolio type, code generation, from date
and the PM assignment.

---

## 4. User Management — 29 requirements

The strongest module: built directly against this PRD.

| ID | Requirement | Status | Evidence / gap |
|---|---|---|---|
| UM-01 | Only ATrad Admin creates roles / moves permissions | ✅ | Matrix is read-only with an "act as ATrad Support" demonstration toggle |
| UM-02 | Role grouping / categorisation | ✅ | Six categories on the Roles tab |
| UM-03 | Starter role set (ATrad Admin, Lynear Admin, CEO/Director, PM, CM, FO, BO) | 🟡 | Seven roles exist but ATrad Admin and Lynear Admin are collapsed into one `Admin` |
| UM-04 | Multiple roles per user, combined permissions | ✅ | Multi-select roles |
| UM-05 | Lynear Admin creates advisor codes; CEO view-only | 🟡 | Creation works; view-only enforcement is not implemented (no permission gating anywhere) |
| UM-06 | Multiple advisor codes per user | ✅ | Multi-select |
| UM-07 | Advisor code gives shared client-list visibility for cover | 🟡 | Codes carry staff + clients and show on the client profile; visibility is not actually filtered by them |
| UM-08 | "User Code" relabelled "Investment Advisor Code" | ✅ | Label used throughout |
| UM-09 | Create users with the specified field set | ✅ | Add-user drawer |
| UM-10 | Username immutable after creation | ✅ | Disabled in edit mode |
| UM-11 | Edit triggers two emails (user + configured group) | 🟡 | Simulated as a toast; the group is genuinely configurable |
| UM-12 | View-user grid with specified columns and inline actions | ✅ | Users tab |
| UM-13 | Confirmation popup on activate / deactivate | ✅ | Popconfirm |
| UM-14 | Three states: Active / Inactive / Blocked | ✅ | Modelled and displayed |
| UM-15 | Inactivity flag with admin retaining final authority | ✅ | 60-day flag banner; never automatic |
| UM-16 | Forced password change at first login, email-verified | 🟡 | `mustChangePassword` flag; no login screen exists |
| UM-17 | Password complexity (12 chars, upper, lower, number, special) | ✅ | Live checklist in the form |
| UM-18 | Lockout after 5 failures, indefinite, admin reset only | ✅ | Counter + simulate-failure control + reset |
| UM-19 | Passwords encrypted at rest and in transit | ⬜ | No backend — out of scope, documented |
| UM-20 | Identity verification before password reset | 🟡 | Stated in the confirm dialog; no procedure |
| UM-21 | Configurable expiry with email reminder | 🟡 | Expiry dates and an "expiring soon" list; no email |
| UM-22 | MFA mandatory for all users | 🟡 | Enrolment state + policy display; no enrolment flow |
| UM-23 | Policy changes require a formal ATrad request | ✅ | Read-only policy tab with the rule stated |
| UM-24 | Accounts lockable after n failed attempts | ✅ | As UM-18 |
| UM-25 | Activity log: id, user, action, date/time, description | ✅ | Activity log tab |
| UM-26 | Log filterable by user and date range | ✅ | Both filters |
| UM-27 | Lynear Admin can view activity logs | ✅ | Available |
| UM-28 | Admin configures dropdown lists — Fees and WHT | 🟡 | Fees yes (master data); **WHT list missing** |
| UM-29 | Deactivate users who no longer need access | ✅ | Inline action |

---

## 5. Equity Front Office — 34 requirements

| ID | Requirement | Status | Evidence / gap |
|---|---|---|---|
| EFO-01 | Pre-trade compliance at onboarding: sectors, exclusions, target allocation % | 🟡 | Restrictions are free text on the strategy; no structured sector or name exclusions |
| EFO-02 | PM sets overall Equity vs Fixed Income allocation per mandate | 🟡 | Strategy bands express it; no asset-allocation entry screen producing LKR splits |
| EFO-03 | Target allocation for one client, all clients, or a client group | 🟡 | Trade Prep covers all portfolios on a strategy; no single-client or group scope |
| EFO-04 | **Rupee value is saved; percentage is not persisted** | ❌ | The prototype persists the target weight % — the opposite of the rule |
| EFO-05 | Per client per share: target amount, last close, current, deviation %, LKR and quantity | ✅ | Trade Prep deviation table |
| EFO-06 | Buy / sell quantity per client per share | ✅ | Computed |
| EFO-07 | Separate buy and sell order emails per client | 🟡 | Buys and sells separated; no email generation |
| EFO-08 | No netting across clients | ✅ | Client lines preserved inside each consolidated order |
| EFO-09 | Aggregate buys and sells separately | ✅ | Broker consolidation |
| EFO-10 | **One total order size + price, pro-rated back across clients** | ❌ | No pro-rata allocation of an executed block |
| EFO-11 | Cannot sell more than the client holds | ✅ | Deal Entry validation |
| EFO-12 | Auto-reject investments violating a client restriction | 🟡 | Cap and cash checks block release; exclusions not modelled |
| EFO-13 | Compliance enforceable, not advisory | 🟡 | Enforced for the rules that exist |
| EFO-14 | PM cannot bypass compliance from trading screens | 🟡 | Buttons block, but rules are not separately governed |
| EFO-15 | **Separate interface to amend compliance rules with change history** | ❌ | Rules live inside strategy free text |
| EFO-16 | Validation tied to a specific ticker | ❌ | Not modelled |
| EFO-17 | Max ownership % per client per company, plus custom restriction types | 🟡 | Single-stock cap parsed from restriction text; no custom types |
| EFO-18 | Target of 0/blank means no investment that day | ❌ | A 0 target currently computes a full sell |
| EFO-19 | One window showing current and target weight for a stock across all clients | 🟡 | Deviation table shows quantities, not weights |
| EFO-20 | Bulk and individual deal entry | ✅ | Trade Prep + Deal Entry |
| EFO-21 | One email per broker per stock | ❌ | No email generation |
| EFO-22 | Buy/sell signal from market value vs target allocation | ✅ | Deviation logic |
| EFO-23 | Same CDS: buy and sell different shares allowed, same share not | ❌ | No such validation |
| EFO-24 | Orders rejected once they cross available liquidity, in sequence | 🟡 | Per-deal buying-power block; no batch threshold or sequencing |
| EFO-25 | Amend after broker confirmation; PM chooses which orders proceed | ❌ | No amendment capability |
| EFO-26 | Broker email content (CDS acct, name, stock, qty, side, price) | 🟡 | All data exists on the deal; no document produced |
| EFO-27 | View target equity value and liquid cash (buying power) | ✅ | Deal Entry header; Analysis totals |
| EFO-28 | View sent orders with remarks, filter by client and company | 🟡 | Deals list with status filter; no remarks field, no company filter |
| EFO-29 | Dedicated pre-trade compliance window (name, sector, max shares) | ❌ | Not built |
| EFO-30 | Market data: market cap, turnover, quarterly CSE free float, dedicated screen | 🟡 | Price, change, free float, sector, rating; no market cap or turnover, no quarterly cycle |
| EFO-31 | Settlement cycle configurable per client and counterparty | 🟡 | T+1/2/3 chosen per deal; not configured per client or counterparty; no holiday calendar |
| EFO-32 | Day-end net settlement and next-day opening cash calculated automatically | ❌ | No day-end process |
| EFO-33 | Transfer available cash from Fixed Income into Equity | ❌ | Cash movement is client-level in/out only |
| EFO-34 | History of order creations and amendments | ✅ | Per-deal history timeline |

---

## 6. Equity Back Office — 42 requirements

| ID | Requirement | Status | Evidence / gap |
|---|---|---|---|
| EBO-01 | TTR upload, day-end reconciliation vs deals and custodian reports | 🟡 | Upload and match against the run; **no custodian side** |
| EBO-02 | Both old (JKCS) and new TTR formats | ✅ | Format selector |
| EBO-03 | Only the TTR is authoritative | ✅ | Consistent with the model |
| EBO-04 | TTR naming convention `TTR YYYY-MM-DD-Broker-…` | ❌ | Filename is generated, not validated |
| EBO-05 | Two TTR streams mapped to portfolio by CDS account | ❌ | Single stream |
| EBO-06 | Convert to Excel; verify trade date, settlement date, cancelled trades | 🟡 | Settlement-date quarantine only |
| EBO-07 | **Cancelled trades (value "2") never update the portfolio and incur no fees** | ❌ | Cancellation flag not modelled |
| EBO-08 | Settlement date read from TTR with graceful fallback | 🟡 | Missing date quarantines the row |
| EBO-09 | Per-broker upload plus bulk folder upload | ❌ | Single simulated upload |
| EBO-10 | Automated cost verification of brokerage and charges | ❌ | Not modelled |
| EBO-11 | Human-readable exception narratives | ✅ | Exception detail strings |
| EBO-12 | Recon per instruction set; same broker → average price and consolidated quantity | ❌ | Not modelled |
| EBO-13 | Cross-verify instructions vs trades; trades without instructions permitted | ❌ | Not modelled |
| EBO-14 | Counterparty-organised report for trades executed without reconciliation | ❌ | Not built |
| EBO-15 | Auto-calculate brokerage/fees to reconcile against manual figures | ❌ | Not modelled |
| EBO-16 | PM approve/reject after execution, including bulk with comment | 🟡 | Single break acceptance via the approval queue; no bulk |
| EBO-17 | Approve/reject column; rejections notify operations | 🟡 | Approval queue covers the decision; no notification |
| EBO-18 | Custodian notified of rejection manually | ⬜ | Deliberately manual in the PRD too |
| EBO-19 | Price violations offer both approve and reject | 🟡 | Generic accept/reject on the break |
| EBO-20 | PM dashboard of exceptions | 🟡 | A dashboard tile counts open exceptions; no exception dashboard |
| EBO-21 | Price violation across split executions flags the whole group | ❌ | Not computed |
| EBO-22 | Quantity rules: exact OK, less acceptable, more is an exception | 🟡 | Exceptions are seeded, not derived from the rule |
| EBO-23 | **Reconcile from custodian reports when no TTR arrives** | ❌ | Not built |
| EBO-24 | Accommodate varying custodian report formats | ❌ | Not built |
| EBO-25 | Cancel an individual order without affecting others for the same stock | ❌ | Bucket removal only, pre-submission |
| EBO-26 | Multi-select tick for rejection across departments | ❌ | Not built |
| EBO-27 | Expanded view of a rejected order's details | 🟡 | Deal rows expand to full detail |
| EBO-28 | Automatic email on cancellation and amendment | ❌ | Not built |
| EBO-29 | Amendments only before execution | ❌ | No amendment capability at all |
| EBO-30 | Unique tracking ID per order | ✅ | Deal ID + Security ID |
| EBO-31 | Fixed amendment email template | ❌ | Not built |
| EBO-32 | Notify on reconciliation completion; surface pending transactions | 🟡 | Match rate and open breaks shown; no notification |
| EBO-33 | Daily sequence: TTR → recon → prices/corporate actions → roll → values/fees | ❌ | Only the first two steps exist |
| EBO-34 | **Corporate actions: rights, cash dividend, scrip dividend, splits** | ❌ | None |
| EBO-35 | Dividend expected-share calculation with tax variation | ❌ | None |
| EBO-36 | Day-end expected shares cross-checked against receivables | ❌ | None |
| EBO-37 | Stock-by-stock rights issuance updates | ❌ | None |
| EBO-38 | **Equity rolling: previous balance + transactions + corporate actions** | ❌ | None |
| EBO-39 | Three roll actions (Roll & M2M, Update Values and Fees, Update Fees Only) | ❌ | None |
| EBO-40 | Roll scope: all clients or a single portfolio | ❌ | None |
| EBO-41 | Valuation computed from a per-client per-day per-portfolio fee table | ❌ | Fees computed on the fly for display only |
| EBO-42 | PMs access reports directly; manual EOD report sending eliminated | ✅ | Reporting + Investment Outcome |

---

## 7. Fixed Income — 87 requirements

### 7.1 Module-wide (5)

| ID | Requirement | Status | Evidence / gap |
|---|---|---|---|
| FI-01 | Internal risk rating and external agency ratings tracked | 🟡 | Ratings exist on equity market data only |
| FI-02 | Clients cannot see security selections until the monthly report | ⬜ | No client-facing channel in the prototype |
| FI-03 | Lynear supplies letter/email/custodian templates | ⬜ | External dependency |
| FI-04 | To-be processes are directional | ⬜ | Note, not a requirement |
| FI-05 | Remove a sold/exited instrument while preserving audit history | ❌ | Not modelled |

### 7.2 Repo (17) — 1 met, 7 partial, 9 missing

| ID | Requirement | Status | Evidence / gap |
|---|---|---|---|
| FI-REP-01 | Counterparty selection with existing-account visibility, new-account request | 🟡 | Counterparty list only |
| FI-REP-02 | Client/portfolio selection with codes displayed | ✅ | Deal form |
| FI-REP-03 | Deal fields incl. tenure and "Add New Transaction" per client | 🟡 | Face value, rate, dates; no tenure type, no multi-entry |
| FI-REP-04 | One consolidated instruction email per counterparty | ❌ | No email |
| FI-REP-05 | Maturity view with filters, status, rollover fields | 🟡 | Roll action exists; no maturity view or rollover field set |
| FI-REP-06 | Confirmation step before authorisation; only PM releases | 🟡 | Threshold approval routes to the PM; not a mandatory release gate |
| FI-REP-07 | Field validation with clear error messaging | 🟡 | Form-level required fields only |
| FI-REP-08 | Pre-maturity with auto-calculated premature amount and reinvestment | 🟡 | Status change only; no calculation |
| FI-REP-09 | Back-office deal log by security then institution | ❌ | Flat deal list |
| FI-REP-10 | Repo letters auto-generated, individually or bulk, with consolidation | 🟡 | "Generate confirmation" is a status change, no document |
| FI-REP-11 | **RVP collateral, market value ≥ (100+X)%, ISIN checks, approval if unmet** | ❌ | No collateral model |
| FI-REP-12 | DVP collateral selection by custodian, valued at market | ❌ | Not modelled |
| FI-REP-13 | Repo cash flows feed the Placement Sheet | ❌ | No placement sheet |
| FI-REP-14 | Collateral change management with haircut recalculation | ❌ | Not modelled |
| FI-REP-15 | Confirmation reconciliation against system records | ❌ | Not modelled |
| FI-REP-16 | Reconciliation field set with Head of Operations authorisation | ❌ | Not modelled |
| FI-REP-17 | **Regulatory haircuts by remaining term (4–12%), Compliance-editable** | ❌ | Not modelled |

### 7.3 Treasury Bills & Bonds (19) — 3 partial, 16 missing

| ID | Requirement | Status | Evidence / gap |
|---|---|---|---|
| FI-TB-01 | Primary (auction, 1st/2nd phase) and secondary market paths | ❌ | No market or phase concept |
| FI-TB-02 | Counterparty selection with account visibility | 🟡 | Counterparty list only |
| FI-TB-03 | ISIN selection from a weekly-updated static list | ❌ | No ISIN anywhere |
| FI-TB-04 | Client tagging per ISIN with pre-trade compliance | ❌ | Not modelled |
| FI-TB-05 | Settlement value auto-calculated from face value and yield | 🟡 | Interest at maturity computed; no settlement value or price |
| FI-TB-06 | Final deal table + email, format varying by market, sorted ISIN→Yield→Client | ❌ | Not built |
| FI-TB-07 | Excel upload template with invalid-ISIN highlighting | ❌ | Not built |
| FI-TB-08 | ISIN database from CBSL with alerts | ❌ | Not built |
| FI-TB-09 | Consolidation of same ISIN + same yield across a client's portfolios | ❌ | Not built |
| FI-TB-10 | Amendment window rules by role and date | ❌ | No amendment |
| FI-TB-11 | Back office notified; instruction letters generated | ❌ | Not built |
| FI-TB-12 | Deal verification fields; deal cancellation | 🟡 | Detail view exists; no cancellation |
| FI-TB-13 | Confirmation upload or manual entry, matched on dates/face/ISIN/yield | ❌ | Not built |
| FI-TB-14 | Discrepancy routing: partial/failed → PM, price deviation → Head of Ops | ❌ | Not built |
| FI-TB-15 | Settlement status, payables, next-day unsettled list | ❌ | Not built |
| FI-TB-16 | RVP / DVP document generation into the Placement Sheet | ❌ | Not built |
| FI-TB-17 | Sale flow by ISIN or client with sale yield | ❌ | No FI sale |
| FI-TB-18 | Status for trades not executed (unsuccessful at auction) | ❌ | Not modelled |
| FI-TB-19 | T-Bonds need separate interfaces (coupons, partial-sale recalc, floating rates) | ❌ | T-Bond is one enum value |

### 7.4 Fixed Deposits (13) — 1 partial, 12 missing

| ID | Requirement | Status | Evidence / gap |
|---|---|---|---|
| FI-FD-01 | Interest-at-Maturity and Regular Interest Deposit types with payout frequency | ❌ | One generic deal shape |
| FI-FD-02 | Senior-citizen detection from birthdate, prompt for differentiated rate | ❌ | No birthdate captured |
| FI-FD-03 | Maturity handling with "NR" status | ❌ | Not modelled |
| FI-FD-04 | Rollover fields incl. "Click if to Split" | ❌ | Roll is a status change; open item in the PRD too |
| FI-FD-05 | Only the PM authorises FD instructions | 🟡 | Approval above LKR 50M only |
| FI-FD-06 | Pre-maturity filtering and premature amount generation | ❌ | Status change only |
| FI-FD-07 | Premature letter with signed-copy upload and cash reconciliation | ❌ | Not built |
| FI-FD-08 | RID reconciliation field set incl. day-count convention | ❌ | Not built |
| FI-FD-09 | Static-data discrepancies need Head of Operations approval | ❌ | Not modelled |
| FI-FD-10 | Maturity letters, physical signature, status tracking | ❌ | Not built |
| FI-FD-11 | **Three interest methodologies by counterparty (exact-day, per-year, leap-year)** | ❌ | Single simple-interest formula (÷36,500) |
| FI-FD-12 | FD maturity and investment in the Placement Sheet and DFT | ❌ | Not built |
| FI-FD-13 | Confirmations link back to the originating deal | ❌ | Not modelled |

### 7.5 Unit Trust (10) — deliberately out of prototype scope

`FI-UT-01` … `FI-UT-10` ⬜ — UT dealing was excluded by decision (the Lynear platform owns
subscription and redemption). The prototype models only the outbound onboarding handoff.
**Note:** PRD 07 specifies the opposite direction of travel — ATrad initiates UT subscriptions
through a UT Gateway with all approvals in ATrad. If that architecture is adopted, these ten
requirements plus PRD 07's three sequences come back into scope.

### 7.6 Securitizations & Commercial Papers (6), Debentures (9), Savings & Sweeping (8)

**All 23 ❌ missing.** These instrument types exist only as values in the `FiInstrument` enum;
none of their flows are implemented. Of particular note:

- **Savings & sweeping (FI-SAV-01..08)** — the automatic sweep that keeps LKR 5,000 in the
  zero-interest custodian account and moves the excess into an interest-bearing savings account,
  and back when cash is needed to invest. This affects every cash balance in the system and has
  no equivalent in the prototype.
- **Debentures (FI-DEB-01..09)** — securities created only on allotment, receivables tracking
  until then, coupon generation and recalculation.
- **Securitizations / commercial paper (FI-SEC-01..06)** — trust and trustee tracking,
  certificate reconciliation up to a week after settlement.

---

## 8. Reporting — 23 requirements

**Reports specified: 15. Reports in the prototype: 6.** None of the client-facing reports exist.

| ID | Requirement | Status | Evidence / gap |
|---|---|---|---|
| RPT-01 | Client Code filter — all clients or one | 🟡 | Filter is by portfolio, not client |
| RPT-02 | Date range on period reports; single date on as-of reports | 🟡 | Range only; no as-of mode |
| RPT-03 | Transaction Report filtered by asset class | ❌ | Not implemented |
| RPT-04 | Repo activity never appears as cash in/out | ❌ | Rule not implemented |
| RPT-05 | Equity Settlement Report filtered on trade date | ❌ | Report does not exist |
| RPT-06 | Cash Report excludes off-boarded clients | ❌ | No exited-client concept |
| RPT-07 | Cash Report keeps three sections (Balance, Cash In, Cash Out) | ❌ | One flat table |
| RPT-08 | Portfolio Summary runs for a single date | ❌ | Report does not exist |
| RPT-09 | Valuation date displayed | 🟡 | Range shown instead |
| RPT-10 | Confirm placement of extra analysis sections | ⬜ | Open item in the PRD |
| RPT-11 | Confirm whether the Equity Deal Entry Report is still needed | ⬜ | Open item in the PRD |
| RPT-12 | Deal Entry Report in original entry order | 🟡 | Deals list is newest-first |
| RPT-13 | Receivable Report reflects data as of generation time | ❌ | Report does not exist |
| RPT-14 | Custodian upload / Settlement Diary / NAV are placeholders | ⬜ | Pending Lynear samples |
| RPT-15 | Balance Sheet (NAV) extended beyond Unit Trust, per client | ❌ | Not built |
| RPT-16 | **Monthly Portfolio Report — client-facing PDF, Monthly/Quarterly/Custom, Net vs Gross toggle** | ❌ | Not built |
| RPT-17 | Benchmark comparison checkboxes (S&P 20, T-Bill, Repo, AWDR…) | ❌ | One indicative benchmark number |
| RPT-18 | Since-inception annualised return alongside Monthly and YTD | ❌ | Simple return on cost only |
| RPT-19 | Annual Tax Information Report generated quarterly | ❌ | Not built |
| RPT-20 | Tax report per individual client only | ❌ | Not built |
| RPT-21 | Standard framework: filters, Excel/PDF download, email, sheet grouping | 🟡 | Export button raises a toast; no file is produced |
| RPT-22 | Multiple WHT/tax fields per transaction type | ❌ | Not modelled |
| RPT-23 | CDS quantity (settlement quantity) shown separately from traded quantity | ❌ | Not modelled |

**Missing report formats:** Transaction Summary (client-facing), Equity Settlement, Lynear
Maturity, Portfolio Summary (as-of), Receivable (interest/coupon), Dividend Receivable Summary,
Asset Receivables, Reports Upload to Custodian, Settlement Diary, Balance Sheet (NAV), Monthly
Portfolio Report, Annual Tax Information Report.

---

## 9. Cross-cutting gaps

These appear in every module's PRD and are systematically absent or thin:

| # | Cross-cutting requirement | Status | Note |
|---|---|---|---|
| X-1 | **Maker-checker on every create/add/save** (CO §7.1) | ✅ | 14 entity types raise approvals and the engine blocks a maker approving their own request |
| X-2 | **Duplicate prevention with specific alerts** on every creation screen | 🟡 | Client, strategy, portfolio, account, nominee, counterparty and valuation all check; equity/FI deal screens do not |
| X-3 | **Never hard-delete; archive instead** (documents, fees, WHT, strategies) | ✅ | Documents, fee schedules, WHT rates, strategies and document templates all supersede-and-retain |
| X-4 | **Dashboard notifications to approvers** | ✅ | Header notification centre, role-filtered: pending approvals, portfolios tagged to you, clients with outstanding documents |
| X-5 | **Email generation** — broker orders, instruction letters, confirmations, amendments, client notices | ❌ | Every "email" in the prototype is a toast and a status change |
| X-6 | **Document/file upload with versioning** | 🟡 | Upload marks a document Received; no file, no version history |
| X-7 | **Excel/PDF export** | 🟡 | The client list downloads a real CSV and a print-to-PDF helper exists; the reporting module still only toasts |
| X-8 | **Multi-currency** | 🟡 | A USD account exists in data; every valuation is LKR |
| X-9 | **Field-level permission enforcement** | ❌ | Roles gate workflow stages and approval routing, but no screen or field is permission-gated |
| X-10 | **History/audit per record with from/to dating** | 🟡 | An append-only activity log exists; per-field effective dating does not |

---

## 10. Structural mismatches (not just missing features)

Five places where the prototype's **model** differs from the PRD, which matters more than any
individual missing screen because building on top of them compounds the divergence:

1. **Onboarding shape.** The prototype models onboarding as one linear 9-stage workflow. The PRD
   describes a *set of screens* (Client, Registration, Custodian, CDS, GSEC, Strategy, Portfolio,
   Valuation, Fee, WHT, Nominee, Counterparty) with a **mandatory completion order** (CO-43) and
   optional account screens usable at any time. The workflow framing is defensible for a
   demonstration, but it omits four mandatory steps and cannot express "CDS account can be
   created at any point".

2. **Percentage vs rupee authority (EFO-04).** The PRD is explicit: the rupee value is saved, the
   percentage is a calculator convenience. The prototype persists percentages and derives rupees.
   This inverts the source of truth and will produce different numbers after any price move.

3. **Fee model.** Flat global fee rules versus per-portfolio, tiered, per-instrument-type,
   per-asset-class fee records with VAT and SSCL — and, in the back office, a **fee table per
   client per day per portfolio** that drives valuation (EBO-41).

4. **Fixed income genericity.** One `FiDeal` shape with `faceValue` and `rate` stands in for nine
   instrument types that the PRD deliberately separates — even T-Bill and T-Bond need separate
   interfaces (FI-TB-19) because of coupons and floating rates.

5. **No day-end.** The PRD's daily cycle (TTR → reconcile → prices and corporate actions → roll →
   values and fees) is the heartbeat of the back office. The prototype has no concept of a
   business day closing, so holdings never roll, valuations never lock, and fees never post.

---

## 11. What to do next — options

The prototype is not a partial build of the PRD; it is a working demonstration of the platform's
shape with roughly the front half of the equity journey implemented. Three honest paths:

**Option A — Keep it a demonstrator, close the credibility gaps.** *(~1–2 weeks)*
Add only what makes a demo indefensible today: duplicate checks and validation messages,
per-portfolio fees with tiers, WHT at client level, security valuation method, nominee and
counterparty screens, and real document upload with versioning. Onboarding then matches CO-43's
mandatory order end to end. Nothing else changes.

**Option B — Make one module production-shaped.** *(~3–4 weeks)*
Pick Equity and complete it: corporate actions, the rolling process with its three actions,
custodian reconciliation, cancelled-trade handling, brokerage cost verification, pro-rata block
allocation, and the compliance rule management interface. This proves the architecture can carry
a real module and closes EBO's 26 missing requirements.

**Option C — Broaden fixed income.** *(~4–6 weeks)*
Model the instrument types separately: repo with collateral and haircuts, T-Bill/T-Bond with
ISIN and auction phases, FD with the three day-count methodologies and rollover, plus
savings/sweeping. This is the largest gap (61 requirements) and the one most likely to surface
domain misunderstandings early.

**Recommended sequence: A → B → C.** Option A is cheap and removes the "this isn't real" reaction
in a client demo; B proves depth on the module the client sees most; C is the biggest and should
be informed by what B teaches. If the goal is a client-facing deliverable rather than a demo,
add the **Monthly Portfolio Report** (RPT-16..18) to Option A — it is the single most visible
artifact in the whole platform and it does not exist.

---

## 12. Appendix — how this was derived

| | |
|---|---|
| Requirement extraction | `grep -oE '^\| [A-Z]{2,4}-[A-Z]*-?[0-9]+' brds/atradPRD/*.md` → 258 IDs |
| Prototype surface | 22 routes in `prototype/src/App.tsx`, screens in `prototype/src/pages/**` |
| Verdict basis | Each ID checked against the running prototype's screens, store slices and domain types |
| Related documents | `docs/user-journeys.md` (what the prototype does), `docs/requirements/02-investment-management.md` (a separate derivation from the released system's screens) |
