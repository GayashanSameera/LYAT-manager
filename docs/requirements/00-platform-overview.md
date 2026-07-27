# Iron One (ATrad) Wealth Management Back-Office Platform — Consolidated Requirements Overview

> Source basis: `Requirements/Platform Oveview.docx`, `Requirements/Feature Matrix and Complexity.xlsx`,
> `Requirements/Iron One Platform Release Status.xlsx`, `Requirements/User Journey` (draw.io/mermaid),
> `Requirements/Activity Diagrams/Investment Management` (11 mermaid flows),
> `Requirements/User Stories/*.xlsx` (4 workbooks), `Test Cases/*.xlsx` (5 workbooks + bug list),
> `Existing Screens/**` (129 screenshots).
> Document date: 2026-07-15.

---

## 1. What the platform is

Iron One (test suites label it "ATrad Wealth Platform") is the full back-office and operating
platform for a wealth-management business. It supports the entire client lifecycle:

1. **Client onboarding** with governance and compliance stages (13-step guided flow).
2. **Maker-checker approvals** for client and operational changes (centralized approval workflow).
3. **Multi-asset investment execution** — Equity, Fixed Income (T-Bill, T-Bond, Savings,
   Commercial Paper, Securitization), Unit Trust.
4. **Operational money and position transfers** (cash, equity, unit trust internal transfers).
5. **Reconciliation and exception handling** (TTR/broker, custody, per-FI-product reconciles).
6. **Batch / end-of-day controls** (End Processes with scoped runs and approvals).
7. **Reporting and auditability** (report suite, activity logs, email logs).
8. **Configurable master data** — users/roles, counterparties, instruments, fees, taxes,
   valuation methods, calendars, settings.

Primary actors: **Back-office user, Relationship Manager (RM), Portfolio Manager (PM),
Dealer/Operations user, Approver, Administrator, Compliance user, System Administrator.**

## 2. Module map

| Module | Sub-modules (Level 2/3) |
|---|---|
| **Client Management** | Client (List, Add, 13-step Onboarding), Approval (Requested, Pending, Completed) |
| **Investment Management** | Investment Allocation; Transfer (Cash, Equity); Equity (Investment, TTR Reconciliation, Custody Reconciliation, Other File Upload); Fixed Income (T-Bill, T-Bond, Savings, Commercial Paper, Securitization, DFT Sheet, Placement Sheet, DVP Generation, RVP Generation, File Upload); Unit Trust (Internal Transfer); Market Data *(no evidence)*; End Processes (Process, Approval) |
| **General** | Dashboard; Client Summary; Reporting Module (Cash, Portfolio Valuation, FI Maturity, Transaction, Deal Entry, Transactions: T-Bill/T-Bond/Debenture) |
| **Administration** | User (User, Agent-RM, Client Group Code); Counterparty (+Services, Branches); Strategy; Asset Configurations (Equity, FI, UT, Risk Rating); Instruments; Fee (Equity/FI/UT); Tax (Tax, WHT); Security Valuation; General Settings (Management, Country, Email, Calendar, Time); Logs (Activity, Email) |
| **Lending Management** | *Mentioned in Feature Matrix only — no screens, no stories. Scope unknown.* |

## 3. Release & QA status (from Iron One Platform Release Status / test tracking)

| Area | Status |
|---|---|
| Client Management (Client, Approval) | **Released** |
| IM: End Processes, Equity (all), FI: CP / Securitization / T-Bill / T-Bond, Investment Allocation, Cash & Equity Transfer | **Released** |
| IM: FI DFT Sheet, DVP, RVP, Placement Sheet, File Upload, Savings | **Not Released (Hold)** |
| IM: Unit Trust, Market Data | **Not Released (Hold)** |
| General: Client Summary | **Released** |
| General: Dashboard, all Reporting | **Not Released (Hold)** |
| Administration (all listed areas) | **Released** |
| QA coverage | Only Admin → User area executed (Agent-RM Done, Client Group Code In-progress, User Done, assignee: Hashvini). Everything else: Not Executed. |

**Consequence:** the platform is largely "Released" with **613 of 725 Administration test cases
unexecuted** and zero executed test cases in Client Management, Investment Management, and
General suites (all statuses "Not Executed"). See `05-issues-gaps-register.md`.

## 4. Complexity hot spots (Feature Matrix, "Overall" = VH)

| Feature | Why |
|---|---|
| Client Onboarding Stepper (13 screens, ~45 rules) | Save/resume, inter-step dependencies, validation-heavy |
| Custodian / CDS / GSEC account setup | External-account setup, heavy downstream dependency |
| Cross-Module Approval Engine (0 screens, ~20 rules) | Shared maker-checker backbone across modules |
| Instrument Master | Multi-asset security master, broad downstream use |
| TTR Reconciliation (7 screens) | Uploads, manual correction, approvals, exceptions |
| Custody Reconciliation | External custody matching + manual correction |
| Securitization workflow | Most structurally complex FI product |
| End Process / EOD | Batch control, operational timing, high business risk |
| Market Data / Lending Management | **Unknown — cannot be scored, no evidence** |

## 5. End-to-end user journey (from User Journey diagram)

```mermaid
flowchart TD
    A[Prospect identified] --> B[Client Mgmt: search existing client]
    B --> C{Exists?}
    C -->|No| D[Add Client → 13-step onboarding:\nCreation → Agreement → Registration → Fund Transfer Accts →\nNominees → Risk & Compliance → Pre-Trade Compliance →\nCustodian Acct → CDS Acct → GSEC Acct → Counterparty →\nPortfolio → Portfolio Fee Assignment]
    C -->|Yes| E[Open existing record]
    D --> S[Send To Approval]
    E --> S
    S --> T[Approval queue: Requested/Pending]
    T --> U{Approved?}
    U -->|No| V[Rejected → correct → resubmit]
    V --> D
    U -->|Yes| W[Client Activated / Qualified / Investable]
    W --> X[Funding readiness: Cash Transfer / Equity & UT transfers]
    W --> AB[Investment Allocation review: target vs current]
    AB --> AD{Action needed?}
    AD -->|Yes| AF{Asset class}
    AF -->|Equity| AG[Equity deal → approval → instruction →\nTTR recon → custody recon]
    AF -->|Fixed Income| AH[T-Bill/T-Bond/Savings/CP/Securitization deal →\napproval → email/letter/settlement docs → reconcile]
    AF -->|Unit Trust| AI[UT / internal transfer]
    AG --> AJ[Portfolio updated]
    AH --> AJ
    AI --> AJ
    AJ --> AK[Dashboard / Client Summary / Reporting]
    AJ --> AN[End-of-Day process → statuses, logs, audit]
    AN --> AQ[Administration supports the whole journey:\nusers/roles, counterparties, instruments, fees/taxes,\nsettings, activity & email logs]
```

## 6. Cross-cutting (platform-wide) requirements

These recur verbatim in every user-story workbook and must be treated as global NFR/behavioral
requirements, not per-screen extras:

- **CC-01 Access control.** Every screen loads only for authorized roles; unauthorized users see
  neither menu entry nor screen (also on direct URL). Every create/edit/delete/status-change/
  approve/reject/run/export action is permission-based (hidden or blocked without permission).
  *A role-permission matrix is referenced everywhere but does not exist as a document — gap.*
- **CC-02 Audit.** All critical actions (create, edit, delete, status change, approve, reject,
  upload, generation, recalculation, process run, export where policy requires) create an
  Activity Log entry with actor, action type, feature, target record, timestamp. Log screens are
  read-only; history immutable.
- **CC-03 Validation.** Mandatory fields block save with clear field-level messages; format
  validation (email, numeric, date); duplicate-key rejection (username, counterparty code,
  strategy ID, sector code, exchange code, security code, client group code); range and overlap
  validation (fee slabs, fee schedules, haircut bands).
- **CC-04 Status model.** Master data is activated/inactivated, never hard-deleted; inactive
  records disappear from new downstream selections but keep historical references intact and
  explainable.
- **CC-05 Standard form behaviors.** `Save`/`Add` (disabled until mandatory fields valid),
  `Clear`/`Reset` (reset editable fields), `Cancel` (exit without persisting), success/failure
  feedback messages, prefilled values in edit mode.
- **CC-06 Standard list behaviors.** Filter bar → `Filter` + `Clear`; row count above table;
  "No Records Found" empty state; row actions (edit ✏, status toggle, view 👁, history, delete);
  stable behavior at large volumes (pagination where implemented — see issues register).
- **CC-07 Empty states.** Every result area shows an intentional empty state (illustration or
  "No Records Found"), including pre-query states ("Please apply the required filters…",
  "CLIENT IS NOT SELECTED" chips).
- **CC-08 Exports.** Excel/PDF exports must reflect the active filters and current tab; page vs
  all-records variants exist (Email Logs); exports preserve audit-relevant fields.
- **CC-09 Maker-checker.** Nothing operationally sensitive becomes effective on save alone:
  client onboarding, transfers, all deal types, TTR reconciliation results, and governed end
  processes route through an approval step (in-module approval screens for FI/Equity/EOD;
  central Client Management → Approval for client/transfer requests).
- **CC-10 Data freshness/consistency.** Reports and dashboards use latest committed data;
  Investment Allocation flags "Previous day's data used" until Recalculate is run; the same deal
  context must render identically across entry, list, approval, reconciliation, communication.
- **CC-11 Master-data reuse.** Downstream dropdowns load only active master records (clients,
  counterparties, instruments, exchanges, sectors, funds, strategies, fee schedules, tax
  mappings, valuation methods); dependent dropdowns stay disabled until their parent is chosen
  ("Please select a client first" pattern).

## 7. Standard UI patterns observed in screenshots

- Top bar: hamburger menu, dark-mode toggle, fullscreen, mail (badge), notifications, avatar.
- Page = title + card sections; blue primary buttons right-aligned; outline secondary buttons.
- Dependent fields render disabled with instructional placeholder ("Please select a Counterparty
  first"); auto-generated identifiers render disabled ("Auto-Generated deal ID").
- Status chips: `Active` (green), `Qualified` (blue), `Initialized` (dark), `PENDING` (blue),
  investment-type chips (`Pwm`, `Pwm And Ut`).
- Mandatory fields marked with red asterisk; toggle switches for Active Status.
- Purchase/Sale (or Deposit/Withdraw) mode toggle at top-right of deal-entry screens.
- Approval detail = modal with two-column Field/Request table + Cancel / Approve / Reject.
- Context chips for account details ("CUSTODY ACCOUNT DETAILS … CLIENT IS NOT SELECTED").
- Grouped-header comparison tables for reconciliation (PM Order vs Broker Execution vs Variance;
  Broker Execution vs Custody Execution).

## 8. Document set

| File | Content |
|---|---|
| `01-client-management.md` | Client list, 13-step onboarding, approval workflow — component specs + wireframes |
| `02-investment-management.md` | Allocation, transfers, equity lifecycle, FI products, UT, EOD — component specs + wireframes |
| `03-general-module.md` | Dashboard, client summary, reporting suite — component specs + wireframes |
| `04-administration.md` | All admin masters and settings — component specs + wireframes |
| `05-issues-gaps-register.md` | Every identified defect, spec gap, inconsistency, and open question |
