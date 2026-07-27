# Unit Trust — Back Office Requirements Identification

| | |
|---|---|
| **Purpose** | Identify everything the platform must do **after** a unit trust instruction is approved — the operational, accounting and control layer that does not exist yet |
| **Status** | 🟠 Requirements identification / scoping (authored 2026-07-24) — not an as-built PRD |
| **Scope** | Unit Trust only (Fixed Income and Equity back office are covered by `atradPRD/04` and `atradPRD/05`) |
| **Inputs** | [businessFlow.docx](./businessFlow.docx) §3.1, §4.4–4.6, §5–§10 · the 20 as-built LIV PRDs in this folder · [07_ATrad_LIV_UnitTrust_Integration_Architecture.md](../atradPRD/07_ATrad_LIV_UnitTrust_Integration_Architecture.md) |
| **Audience** | Product, ops, engineering leads deciding what to build next |

> **How to read this.** §1–§3 establish the gap: what LIV does today (verified against the as-built PRDs) versus what the business guide says a unit trust operation must do. §4 is the operational day. §5–§19 are the fifteen back-office work-streams, each with numbered requirements. §20–§22 are cross-cutting rules, phasing and open decisions.
>
> Requirement IDs are stable: `BO-<stream>-<n>`. Nothing here is built yet unless explicitly marked ✅.

---

## 1. Executive summary

The front office is done. All thirteen LIV workflows — account opening, KYC, account details, subscribe (one-time and recurring), redeem (one-time and recurring), fund switch, transfer, strategy update, recurring cancellations, distribute notice, statements — capture, route, sign and approve **client instructions**. They are instruction-capture and approval machinery.

**What they do not do is execute those instructions.** At the end of every mandate workflow the system writes a row to `transaction_status` (Aurora) and stops. There is:

- **no unit register** — nobody's unit balance is authoritatively held anywhere;
- **no NAV engine** — the platform never computes a price;
- **no allocation** — the instruction is never converted into units at a price;
- **no fund accounting** — no journals, no trial balance, no fund balance sheet;
- **no cash management, settlement, or reconciliation**;
- **no distributions, fee accrual, or performance-fee calculation**;
- **no limit monitoring or breach management**;
- **no correction/reversal discipline**.

NAV and fund performance numbers that appear on the Fund Dashboard today are **not computed by the platform** — they arrive as Excel/CSV uploads into the Excubed analytics pipeline (see [analytic-file-upload-prd.md](./analytic-file-upload-prd.md)) and are used for charting only. They are display data, not a book of record.

This document identifies the ~15 work-streams needed to close that gap, in the order they must be built.

**The single most important one is BO-3, the unit register.** Until an immutable unit ledger exists, every other back-office function has nothing to reconcile to, and the business cannot legally state what a client owns.

---

## 2. Where the front office stops and the back office starts

The handoff point is precise and identical in every transactional workflow: `SA_AUTHORIZE_MANDATE`.

```mermaid
flowchart LR
    subgraph FO["FRONT OFFICE — built ✅"]
        F1[Client / PM raises<br/>instruction]
        F2[OTP / signing<br/>in-app · wet-ink · DocuSign]
        F3[LYNEAR admin<br/>confirmation]
        F4["SA_AUTHORIZE_MANDATE<br/>formType: SUBSCRIPTION /<br/>REDEMPTION / SWITCH / TRANSFER"]
        F5[(transaction_status<br/>row written)]
    end

    subgraph BO["BACK OFFICE — to be built 🔴"]
        B1[Order book<br/>+ cut-off]
        B2[Valuation<br/>+ accruals]
        B3[NAV calculation<br/>+ dual approval]
        B4[Price publication]
        B5[Unit allocation]
        B6[Unit register update]
        B7[Contract notes]
        B8[Fund accounting<br/>journals]
        B9[Settlement<br/>+ cash]
        B10[Reconciliation]
    end

    F1 --> F2 --> F3 --> F4 --> F5
    F5 -.->|"today: nothing<br/>happens here"| B1
    B1 --> B2 --> B3 --> B4 --> B5 --> B6 --> B7
    B5 --> B8
    B5 --> B9
    B8 --> B10
    B9 --> B10

    style BO fill:#fff4f4,stroke:#cc4444
    style FO fill:#f4fff4,stroke:#44aa44
```

### 2.1 What the workflows hand over

Verified from [pending-transaction-table-prd.md](./pending-transaction-table-prd.md) §8, `transaction_status` carries:

`transactionId`, `accountId`, `strategyId`, `fundId`, `createdDatetime`, `transactionType` (`S` subscribe / `R` redeem / `SS` switch-subscribe / `SR` switch-redeem), `status` (`pending` → `completed`/`workflow_completed`), `unitCount`, `amount`, `paymentMethod`, `isRecurring`.

### 2.2 Why that is not enough to be a back office

| Field present | What's still missing |
|---|---|
| `unitCount` | No price, no NAV date, no trade date vs settlement date, no way to know whether these units were ever actually issued |
| `amount` | No fee breakdown (entry/exit load), no gross-vs-net, no tax |
| `status` | Tracks the **workflow's** status, not the transaction's operational lifecycle (received → validated → priced → allocated → settled) |
| `transactionType` | No reversal/correction linkage (`reverses_txn_id`), no lot identity for FIFO |
| — | No `created_by` / `approved_by` at the transaction level, no immutability guarantee — rows are updated in place |

> **Design consequence.** `transaction_status` is a workflow-side effect table. It should **not** be retrofitted into the unit register. BO-3 introduces a new, append-only `unit_transactions` ledger; `transaction_status` becomes an upstream instruction feed into it.

---

## 3. Gap map — business guide vs. what exists

Mapped from `businessFlow.docx` §10 "Modules" against the as-built LIV PRDs.

| Module (businessFlow §10) | Status in LIV today | Evidence |
|---|---|---|
| Client & KYC Service | ✅ Built | `LnrActOpn`, `ACCOUNT_USER_KYC`, [account-user-kyc-update-workflow-prd.md](./account-user-kyc-update-workflow-prd.md) |
| Order Management Service | 🟠 Partial — instructions captured, **no order book, no cut-off, no validation gate** | subscribe/redeem/switch PRDs |
| **Unit Register Service** | 🔴 **Absent** | No unit-balance store anywhere in the 20 PRDs |
| **Pricing / NAV Engine** | 🔴 **Absent** — NAV is uploaded for charting only | [analytic-file-upload-prd.md](./analytic-file-upload-prd.md), [fund-dashboard-prd.md](./fund-dashboard-prd.md) §6A `fund_daily_nav` |
| Fixed Income Service | ⚪ Out of scope here | `atradPRD/05` |
| Equity & Trade Service | ⚪ Out of scope here | `atradPRD/03`, `04` |
| **Corporate Action Service** | 🔴 Absent (UT distributions) | — |
| Portfolio Service | 🟠 Analytics-only (charts, not a book of record) | [performance-dashboard-prd.md](./performance-dashboard-prd.md) |
| **Fee & Commission Engine** | 🔴 Absent | — |
| **Fund Accounting Service** | 🔴 Absent | — |
| **Reconciliation Service** | 🔴 Absent | — |
| **Compliance Service** (limits/breach) | 🔴 Absent | — |
| Reporting Service | 🟠 Partial — statements + dashboards + Key Metrics exist; no regulatory/fund reporting | [lnr-account-statement-prd.md](./lnr-account-statement-prd.md), [key-metrics-prd.md](./key-metrics-prd.md) |
| Notification Service | ✅ Built | `notificationTemplates.yml` across all workflows |

**Six modules are entirely absent. Four are partial.** That is the scope of this document.

---

## 4. The operational day — target state

From `businessFlow.docx` §4.4. This timetable is the spine that every work-stream below plugs into; today none of it is automated.

```mermaid
flowchart TD
    T1["09:00 — Order intake opens<br/>instructions arrive from FO workflows"]
    T2{"Validate:<br/>account active? · KYC current? ·<br/>minimum met? · cash received? ·<br/>sufficient units?"}
    T3[Order held: PENDING]
    TR[Order REJECTED<br/>+ notify]
    T4["14:00 — CUT-OFF<br/>order book locked by SERVER time"]
    T5["16:30 — Market close"]
    T6["17:00 — Valuation<br/>equities at close · bonds off yield curve ·<br/>accrued interest · fee accruals"]
    T7["18:00 — NAV calculation"]
    T8{"Maker-Checker<br/>+ Trustee approval"}
    T9["19:00 — Unit price published"]
    T10[Unit allocation]
    T11[Register updated]
    T12[Contract notes issued]
    T13[Accounting entries posted]
    T14["T+1 — Settlement<br/>payments out / receipts in"]
    T15["T+1 — Daily reconciliation<br/>cash · units · securities · trades · CDS"]

    T1 --> T2
    T2 -->|pass| T3
    T2 -->|fail| TR
    T3 --> T4 --> T5 --> T6 --> T7 --> T8
    T8 -->|approved| T9
    T8 -->|rejected| T6
    T9 --> T10 --> T11 --> T12
    T10 --> T13
    T10 --> T14
    T13 --> T15
    T14 --> T15
```

**Orders received after 14:00 roll to the next dealing day and are priced at the next day's NAV.** This is forward pricing and it is a legal requirement, not a preference (§4.5 below).

---

## 5. BO-1 — Dealing / Order Management & Cut-off

**What it is.** The order book: the queue of validated, unpriced instructions waiting for tonight's NAV.

**Why it's needed.** Right now an approved instruction has nowhere to sit. There is no concept of a dealing day, a cut-off, or a batch. Without this, forward pricing cannot be enforced and allocation has no input set.

**Requirements**

| ID | Requirement |
|---|---|
| BO-1-1 | Create a **dealing-day order book** per fund per dealing date. Every mandate-authorized instruction enters it with a server-assigned `received_timestamp`. |
| BO-1-2 | Enforce a configurable **cut-off time per fund** using **server time only**. Never allow staff to choose which NAV date an order gets. |
| BO-1-3 | Orders received at or after cut-off are automatically assigned the **next** dealing date. Show the client the assigned dealing date, never a price. |
| BO-1-4 | **Validation gate** before an order becomes `PENDING`: account active · KYC not expired · minimum initial/additional investment met · funds actually received (subscriptions) · sufficient free unit balance (redemptions) · fund open for subscription/redemption. |
| BO-1-5 | Failed validation → `REJECTED` with a reason code, client notification, and an ops queue for repair-and-resubmit. |
| BO-1-6 | Support a **non-dealing-day calendar** per fund (weekends, public holidays, fund-specific closures); roll orders forward. |
| BO-1-7 | Lock the order book at cut-off. After lock, an order can only be changed by **cancellation + new order**, both audited — never by edit. |
| BO-1-8 | Handle **switches** as a linked pair (`SR` out of fund A, `SS` into fund B) that must price on the **same** NAV date and settle atomically. |
| BO-1-9 | Handle **transfers** (change of owner) as a unit movement with no cash and no pricing — but still a register event. |
| BO-1-10 | Drive **SIP/SWP** (recurring subscription/redemption mandates, already captured by `LnrSmSubscribe`/`LnrSmRedeem`) into the order book automatically on each due date, including a retry/dunning policy for failed direct debits. |
| BO-1-11 | Support **large-deal / anti-dilution controls**: flag orders above a configurable threshold for dealer review before cut-off. |

**Screens.** Order Book (by fund × dealing date, with status), Rejected Orders queue, Cut-off Control panel, Dealing Calendar maintenance.

**Depends on.** Nothing — this is the first buildable stream. **Feeds.** BO-3.

---

## 6. BO-2 — Valuation & Fee Accrual

**What it is.** Establishing, every evening, what the fund's assets and liabilities are worth.

**Why it's needed.** NAV is meaningless without it, and `businessFlow.docx` §3.1 flags **daily accrual of expenses** as the single most common and most damaging beginner error — booking fees monthly overstates NAV all month, over-pays redeemers, and dilutes everyone who stays. That is a reportable pricing error.

**Requirements**

| ID | Requirement |
|---|---|
| BO-2-1 | Ingest and store a **daily price for every holding** — equities at close, listed debt at market, unlisted debt off a yield curve — with source, timestamp and a stale-price alert. |
| BO-2-2 | Implement a **pricing hierarchy with fallbacks** (primary vendor → secondary → last traded → manually priced with dual approval + reason). Manual prices must be visibly flagged on the NAV pack. |
| BO-2-3 | Compute **accrued interest daily** on all fixed-income holdings and fixed deposits. |
| BO-2-4 | Compute **daily amortisation** of bond discount/premium. |
| BO-2-5 | Accrue **every fund expense daily**: management fee, trustee fee, custodian fee, audit fee provision, and any other periodic charges. Formula: `daily = (net assets × annual rate) ÷ 365` — day-count convention configurable per fee. |
| BO-2-6 | Recognise **dividend receivable** on ex-date, not on payment date. |
| BO-2-7 | Maintain a **valuation pack** per fund per date: every asset line, every liability line, both totals, and the resulting net assets — reproducible and exportable. |
| BO-2-8 | Never store fee rates in code. Rates live in an **effective-dated** table so historical recalculation uses the rate that applied on that date. |

**Screens.** Daily Valuation Pack (mirrors the ABC Growth Fund worked example in `businessFlow.docx` §3.1), Price Exception queue, Manual Price Override (dual approval), Fee Rate Maintenance (effective-dated).

---

## 7. BO-3 — Unit Register / Transfer Agency 🔴 **highest priority**

**What it is.** The definitive record of who owns how many units of which fund. In the businessFlow party model this is the **Registrar's** book.

**Why it's needed.** This is the legal record of client ownership. It does not exist. Everything else in this document reconciles *to* it.

**Requirements**

| ID | Requirement |
|---|---|
| BO-3-1 | Implement an **append-only `unit_transactions` ledger**. Balances are **derived by summation, never stored and updated**. Follow the schema in `businessFlow.docx` §10.1 (`txn_id`, `client_id`, `fund_id`, `txn_type`, `units DECIMAL(18,4)` signed, `price DECIMAL(18,4)`, `amount DECIMAL(18,2)`, `trade_date`, `nav_date`, `settlement_date`, `entry_timestamp`, `reverses_txn_id`, `created_by`, `approved_by`). |
| BO-3-2 | **Allocation engine**: at price publication, convert every order in the locked book into units. Subscriptions `units = net amount ÷ offer price`; redemptions `amount = units × bid price − exit fee`. |
| BO-3-3 | Apply and **document rounding**: units to 4 dp, cash to 2 dp, rates to 6 dp; apply the same rule in every module. Route residual rounding differences to a designated fund account. |
| BO-3-4 | Maintain **lot-level holdings** with acquisition date and cost, so tiered exit loads and capital gains can be computed **FIFO**. Storing only a net balance is insufficient. |
| BO-3-5 | Compute **tiered exit load** by holding period per lot (e.g. 0–6m 3%, 6–12m 1%, 12m+ 0%), rates effective-dated and per fund. |
| BO-3-6 | Support **partial and full redemption**, plus redeem-by-amount and redeem-by-units. |
| BO-3-7 | Process **switches** as an atomic redeem-from-A + subscribe-into-B on the same NAV date; a switch must never leave a client owning units of neither. |
| BO-3-8 | Process **transfers of ownership** (gift, inheritance, joint restructure) as paired unit movements with no cash leg and mandatory dual approval. |
| BO-3-9 | Maintain **units in issue** per fund, reconciling to the sum of all holder balances every day (BO-6). |
| BO-3-10 | Generate **contract notes** on allocation: units, price, NAV date, fees, resulting balance. |
| BO-3-11 | Support **unit blocking/pledging/lien** (units held as security, or blocked pending investigation) — blocked units are not redeemable. |
| BO-3-12 | Register **nominees and joint-holder mandates** (either/survivor vs. both-to-sign) and enforce them on redemption authorisation. |
| BO-3-13 | Provide **as-at balance queries** — the balance for any client, fund and historical date, computed from the ledger (`SUM(units) WHERE nav_date <= :date`). |

**Screens.** Unitholder Register, Holding Enquiry (with lot breakdown), Allocation Run + review, Contract Note archive, Unit Blocking, Nominee maintenance.

**Depends on.** BO-1 (order book), BO-4 (price). **Feeds.** Everything.

---

## 8. BO-4 — Pricing / NAV Engine

**What it is.** The nightly calculation and controlled publication of the unit price.

**Why it's needed.** `businessFlow.docx` calls NAV "the single most important number in the business." Today the platform consumes NAV from spreadsheets; it must own it.

**Requirements**

| ID | Requirement |
|---|---|
| BO-4-1 | Compute `NAV per unit = (total assets − total liabilities) ÷ units in issue` per fund per valuation date, from BO-2 valuation and BO-3 units in issue. |
| BO-4-2 | Support **single pricing** (one NAV, fees charged separately) and **dual pricing** (offer = NAV × (1+entry load), bid = NAV × (1−exit load)) — configurable per fund. |
| BO-4-3 | Enforce **forward pricing** absolutely: the price applied to an order is derived from the order's server-timestamped dealing date. No manual NAV-date selection anywhere in the UI. |
| BO-4-4 | **Maker-Checker on NAV publication** — the calculating user can never be the approving user. Add **Trustee approval** as a distinct third step where the fund's deed requires it. |
| BO-4-5 | **NAV tolerance check**: if day-on-day movement exceeds a configurable threshold, block auto-publication and force investigation with a documented reason. |
| BO-4-6 | Publish an immutable, versioned **NAV history** per fund. A published NAV is never overwritten — corrections go through BO-11. |
| BO-4-7 | Produce a **NAV pack** (assets, liabilities, units, NAV, movement vs prior day, exceptions) for approver review and audit retention. |
| BO-4-8 | Distribute the published NAV to downstream consumers: allocation, statements, dashboards, the analytics pipeline, and external publication. |

**Screens.** NAV Calculation Run, NAV Approval (maker/checker/trustee), NAV History, NAV Exception dashboard.

---

## 9. BO-5 — Cash Management, Settlement & Payments

**What it is.** Getting subscription money in, getting redemption money out, and knowing the bank balance is right.

**Requirements**

| ID | Requirement |
|---|---|
| BO-5-1 | **Receipt matching**: match incoming bank credits to pending subscriptions (reference, amount, account). Unmatched receipts go to a suspense queue with ageing. |
| BO-5-2 | Do not allocate units against **uncleared funds**; support a configurable clearing rule per payment method (`paymentMethod` already distinguishes cheque — cheques need a clearing period). |
| BO-5-3 | **Redemption payout run**: generate payment instructions on the settlement date, batched by bank, with maker-checker on release. |
| BO-5-4 | **Pay only to the registered, verified bank account** of the holder. Third-party payments must be blocked outright — this is a primary money-laundering route (`businessFlow.docx` §4.3). |
| BO-5-5 | Bank account changes require **penny-drop verification + maker-checker**, and a **cooling-off period** during which redemptions to the new account are held. |
| BO-5-6 | **Daily bank reconciliation** with the four-line proof: statement balance + deposits in transit − unpresented payments = adjusted balance = book balance. |
| BO-5-7 | Any reconciling item **older than 2 days must auto-escalate**. |
| BO-5-8 | Track the **settlement cycle** (T+0 trade, T+1 confirm/match, T+2/T+3 exchange) and manage **failed settlements**: reason capture, counterparty contact log, penalty calculation, escalation after 3 days. |
| BO-5-9 | Enforce **client-money segregation** structurally: client bank accounts are a distinct account class that AMC-expense payments can never draw on. |
| BO-5-10 | Manage **fund liquidity**: forecast the day's net cash requirement (subscriptions in vs redemptions out) so the PM can raise or deploy cash. |

**Screens.** Cash Book, Receipt Matching / Suspense, Payment Run + Release Approval, Bank Reconciliation, Failed Settlement queue, Liquidity Forecast.

---

## 10. BO-6 — Reconciliation

**What it is.** Proving two independent records agree, every day. `businessFlow.docx` §4.5 names five that are mandatory.

**Requirements**

| ID | Requirement |
|---|---|
| BO-6-1 | **Cash** — bank statement vs fund accounting cash ledger. |
| BO-6-2 | **Units** — registrar total units in issue vs units in the fund's accounting records. |
| BO-6-3 | **Securities** — custodian statement vs internal holdings. |
| BO-6-4 | **Trades** — broker contract notes vs internal orders. |
| BO-6-5 | **CDS** — CDS statement vs custodian records. |
| BO-6-6 | Every reconciliation produces a **dated, signed-off result** with each break itemised, aged, owned and commented. |
| BO-6-7 | **Breaks older than 2 days escalate automatically**; a fund cannot be signed off as reconciled with unexplained breaks. |
| BO-6-8 | Support **automated matching rules** (exact, tolerance-based, many-to-one) with a manual match/unmatch facility that is fully audited. |
| BO-6-9 | Recon status must **gate the day-end**: BO-13 cannot close the day for a fund with an unresolved critical break. |

**Screens.** Reconciliation Dashboard (5 recs × N funds, RAG status), Break Detail & Ageing, Matching Rule maintenance, Sign-off.

---

## 11. BO-7 — Fund Accounting

**What it is.** Each fund is a **separate accounting entity**. Its books can never be commingled with another fund's or with the AMC's.

**Requirements**

| ID | Requirement |
|---|---|
| BO-7-1 | A **chart of accounts per fund** and a general ledger where every posting carries a `fund_id`. Cross-fund postings are structurally impossible. |
| BO-7-2 | **Automated daily journals** for every event type (per `businessFlow.docx` §4.6): subscription (Dr Bank / Cr Unit Capital + Cr Entry Fee Income), management fee accrual, interest accrual, dividend received (with withholding tax split), mark-to-market, redemption (Dr Unit Capital / Cr Redemptions Payable + Cr Exit Fee Income), distribution declaration and payment. |
| BO-7-3 | Produce a **daily trial balance** per fund that must balance before NAV can be approved. |
| BO-7-4 | Produce the **fund balance sheet** and **statement of net assets** as at any date, tying exactly to the published NAV. |
| BO-7-5 | Produce the **income statement / statement of operations** per fund per period. |
| BO-7-6 | Produce the **statement of movement in unitholders' funds** (opening units/value, subscriptions, redemptions, distributions, gains, closing). |
| BO-7-7 | Support **period close** (monthly, annual) with a lock: once closed, postings to that period require a formal reopen with dual approval. |
| BO-7-8 | Distinguish **realised vs unrealised** gains and hold cost pools per security. |
| BO-7-9 | Provide an **audit export** — full journal detail with drill-down from balance sheet line to originating transaction. |

**Screens.** Chart of Accounts, Journal Enquiry, Trial Balance, Fund Financial Statements, Period Close.

---

## 12. BO-8 — Fees, Commissions & Billing

**Requirements**

| ID | Requirement |
|---|---|
| BO-8-1 | Configure all fee types per fund with **effective dating**: front-end load, exit load (tiered by holding period), management, trustee, custodian, performance, audit. |
| BO-8-2 | Accrue fund-borne fees **daily** (BO-2-5) and invoice/settle them on their own cycle (usually monthly). Accrual and payment are separate events. |
| BO-8-3 | Calculate **performance fees with a High Water Mark**: fee only on gains above the previous peak, so the manager is never paid twice for the same gain. Support hurdle rates and crystallisation frequency. |
| BO-8-4 | Maintain **per-holder HWM** where the fund's deed uses holder-level equalisation rather than fund-level. |
| BO-8-5 | Calculate **adviser/RM commission**: tiered on new business, plus trail commission on retained AUM, paid monthly. |
| BO-8-6 | Implement **commission clawback** — recover commission when a client redeems within the clawback window (e.g. 6 months). |
| BO-8-7 | Produce **commission statements** per adviser with full calculation transparency, and an approval step before payout. |
| BO-8-8 | Support **fee waivers, rebates and discounts** at client or agreement level, each with an approval trail and an expiry date. |

**Screens.** Fee Configuration (effective-dated), Fee Accrual Report, Performance Fee Calculation + HWM history, Commission Statement, Clawback queue, Waiver approval.

---

## 13. BO-9 — Distributions / Income

**Requirements**

| ID | Requirement |
|---|---|
| BO-9-1 | Declare a distribution per fund: rate per unit, **ex-date, record date, payment date** — with maker-checker on declaration. |
| BO-9-2 | Determine entitlement from the **register as at the record date**, using BO-3's as-at balance query. |
| BO-9-3 | **Drop the NAV on ex-date by the distribution per unit** and post the corresponding accounting entries. The system must model this explicitly — treating a distribution as "free money" is the classic error called out in `businessFlow.docx` §12. |
| BO-9-4 | Support both **cash payout** and **automatic reinvestment** (new units at ex-date NAV, normally with no entry load), per unitholder election. |
| BO-9-5 | Apply and account for **withholding tax** at the correct rate, per holder tax status. |
| BO-9-6 | Produce **distribution advices** per holder and a distribution register per fund. |
| BO-9-7 | Handle **unclaimed distributions** — ageing, reminders, and the statutory escheatment path. |

**Screens.** Distribution Declaration + Approval, Entitlement Run, Reinvestment Election, Distribution Register, Unclaimed queue.

---

## 14. BO-10 — Compliance, Limits & Breach Management

**Requirements**

| ID | Requirement |
|---|---|
| BO-10-1 | Configure **investment limits per fund** (per `businessFlow.docx` §6 and the fund deed): ≤10% single issuer, ≤10% of an issuer's issued shares, ≤15% unlisted, ≤20% single-bank deposits, borrowing ≤15% of net assets for ≤30 days, derivatives for hedging only. |
| BO-10-2 | **Pre-trade check** — warn or block an order that would breach a limit. |
| BO-10-3 | **Post-trade daily check** — run all limits after valuation; produce a breach report. |
| BO-10-4 | Classify each breach **active** (deliberate — immediate correction, immediate reporting) vs **passive** (caused by market movement — correct within a reasonable window, typically 30 days). |
| BO-10-5 | Maintain a **breach register**: detection date, type, cause, remediation plan, owner, resolution date, trustee/regulator notification status. |
| BO-10-6 | Enforce a **maker-checker matrix** covering, at minimum: NAV/unit price publication · client bank detail changes · large redemptions above threshold · static data changes (fee rates, fund parameters) · backdated transactions · payment release. |
| BO-10-7 | Run ongoing **AML surveillance** on the transaction stream: unusual-pattern detection, threshold monitoring, sanctions/PEP rescreening, and **STR** generation and filing. |
| BO-10-8 | Enforce **KYC periodic review** by client risk rating; block transactions on lapsed KYC (feeds BO-1-4). |
| BO-10-9 | Provide a **regulator/trustee reporting pack** on the required cadence. |

**Screens.** Limit Configuration, Daily Compliance Report, Breach Register, Maker-Checker Queue, AML Alerts, STR Filing.

---

## 15. BO-11 — Corrections, Reversals & NAV Error Remediation

**What it is.** Real operations produce errors. `businessFlow.docx` §9 treats this as a first-class function, and §10.1 makes the rule absolute.

**Requirements**

| ID | Requirement |
|---|---|
| BO-11-1 | **Never update or delete a transaction.** Corrections are: original → reversal (`reverses_txn_id` pointing at the original) → corrected entry. Enforce this at the database level; the ledger has no UPDATE or DELETE path. |
| BO-11-2 | Support **backdated transactions** with effective dating, mandatory reason, and dual approval. Backdating must be possible — it is a real-world necessity — but never silent. |
| BO-11-3 | **NAV error detection and restatement**: recalculate the corrected NAV, quantify the error as a percentage, and compare against the materiality threshold (commonly 0.5%). |
| BO-11-4 | **Impact analysis** — identify every subscription and redemption transacted at the erroneous price and compute each holder's gain or loss. |
| BO-11-5 | **Compensation processing**: issue additional units to under-allocated subscribers; the AMC compensates the fund for over-paid redemptions. Full calculation audit trail. |
| BO-11-6 | Drive the **mandated remediation checklist**: document the error → quantify impact → notify trustee → report to regulator → calculate and pay compensation → notify affected clients → root-cause analysis. |
| BO-11-7 | Maintain an **error register** with root cause, corrective action, and preventive action, reportable to the audit committee. |

**Screens.** Reversal/Correction entry (dual approval), NAV Restatement, Compensation Calculation, Error Register.

---

## 16. BO-12 — Static Data & Fund Master Maintenance

**Requirements**

| ID | Requirement |
|---|---|
| BO-12-1 | **Fund master**: code, name, type, deed parameters, base currency, dealing frequency, cut-off, pricing model, launch/close dates, minimum initial and additional investment, minimum holding, settlement cycle. |
| BO-12-2 | **All rate and parameter changes are effective-dated** (`effective_from` / `effective_to`), never overwritten — so recalculating a historical date uses the rate that applied then. |
| BO-12-3 | **Security master**: instrument identifiers, asset class, issuer, sector, credit rating, maturity, coupon, day-count convention. |
| BO-12-4 | **Counterparty/broker/custodian/bank master** with settlement instructions. |
| BO-12-5 | **Calendar master**: business days, holidays, dealing days per fund. |
| BO-12-6 | **All static data changes require maker-checker** (BO-10-6) with before/after values captured in audit. |
| BO-12-7 | Support **fund lifecycle events**: launch, soft close, hard close, suspension of dealing, merger, and termination/wind-up with final distribution. |

---

## 17. BO-13 — Reporting, Statements & Regulatory Returns

The existing [lnr-account-statement-prd.md](./lnr-account-statement-prd.md) covers the **request workflow** for a statement, not its content generation. Once BO-3 exists, statements can be generated from the register rather than assembled manually.

**Requirements**

| ID | Requirement |
|---|---|
| BO-13-1 | **Unitholder statement**: opening units, every transaction, distributions, closing units, closing value at the period-end NAV, plus gain/loss — generated from `unit_transactions`. |
| BO-13-2 | **Contract note** per transaction (BO-3-10). |
| BO-13-3 | **Annual tax certificate** per holder: income distributed, tax withheld, capital gains where applicable. |
| BO-13-4 | **Fund factsheet** per month: NAV history, returns, allocation, top holdings — fed from the book of record, not from spreadsheets. |
| BO-13-5 | **Fund financial statements** for audit (BO-7-4 to BO-7-6). |
| BO-13-6 | **Regulatory returns** (SEC and trustee) on the required cadence, with a submission log. |
| BO-13-7 | **AUM and flow reporting**: gross/net subscriptions and redemptions, net flows, AUM movement by fund, by adviser, by channel — this is the revenue-driver view (`Revenue = AUM × fee rate`). |
| BO-13-8 | **Performance measurement**: TWR (manager skill) and MWR/IRR (client experience) as distinct figures, plus risk-adjusted measures. |
| BO-13-9 | Every report must be **reproducible as at a past date** and carry a generation timestamp, parameters, and the identity of the person who ran it. |

---

## 18. BO-14 — Tax Operations

**Requirements**

| ID | Requirement |
|---|---|
| BO-14-1 | Hold **all tax rates as effective-dated configuration**, never hard-coded — tax law changes frequently and historical recalculation must use the rate of the day. |
| BO-14-2 | Apply **fund-level withholding** on dividend and interest income; hold the WHT asset and reclaim where recoverable. |
| BO-14-3 | Apply **holder-level withholding** on distributions, driven by each holder's tax status and residency. |
| BO-14-4 | Compute **capital gains** on redemption using FIFO lot costing (BO-3-4). |
| BO-14-5 | Issue **annual tax certificates** (BO-13-3). |
| BO-14-6 | Support **tax recalculation of historical transactions** when a rate is corrected retrospectively. |

---

## 19. BO-15 — Day-End Orchestration & Operational Control

**What it is.** The batch controller that runs the §4 timetable and shows ops where the day stands. Without it, the fourteen streams above are disconnected jobs.

**Requirements**

| ID | Requirement |
|---|---|
| BO-15-1 | Model the day as an **explicit sequence of gated steps** (cut-off → valuation → accrual → NAV → approval → publication → allocation → register → contract notes → accounting → settlement → reconciliation), each with a status, owner, timestamp and dependency. |
| BO-15-2 | **Hard dependency gates**: allocation cannot run before NAV approval; day-end cannot close with an unresolved critical reconciliation break or an unbalanced trial balance. |
| BO-15-3 | An **EOD control dashboard** — one row per fund, one column per step, RAG status, with drill-down to the blocking exception. |
| BO-15-4 | **Restart and replay**: any step must be re-runnable from a clean point after failure. This is the practical argument for the event-driven design in `businessFlow.docx` §10.3 (`OrderPlaced → OrderValidated → CashReceived → OrderPending → CutOffReached → NavCalculated → NavApproved → UnitsAllocated → RegisterUpdated → ContractNoteGenerated → AccountingEntryPosted → NotificationSent`). |
| BO-15-5 | **SLA monitoring and alerting** per step against the timetable, with escalation when a step overruns. |
| BO-15-6 | A **formal day-end sign-off** by a named operations user, retained as evidence. |

---

## 20. Cross-cutting principles — non-negotiable

These come straight from `businessFlow.docx` §10.4 and §12, and must be designed in from the first line of code. Retrofitting them into a live register is, in the guide's words, "painful and sometimes impossible."

| # | Principle | Consequence if ignored |
|---|---|---|
| X-1 | **Immutable ledger** — append transactions, derive balances; never UPDATE a balance | Audit trail destroyed; cannot prove what a client owned on a past date |
| X-2 | **Effective dating everywhere** — every rate, parameter and static datum carries `effective_from`/`effective_to` | Historical recalculation silently uses today's rates and produces wrong answers |
| X-3 | **Maker-checker on every critical action** | Single-person control over client money |
| X-4 | **DECIMAL only, never FLOAT/DOUBLE** — units `(18,4)`, prices `(18,4)`, cash `(18,2)`, rates `(10,6)` | Rounding drift accumulates until the fund's books stop tying |
| X-5 | **Documented rounding rules applied identically everywhere** | Small differences compound; units in issue stops matching holder balances |
| X-6 | **Server-time cut-off enforcement, no staff discretion** | Late trading — a fraud on existing unitholders, and illegal |
| X-7 | **Daily accrual of all expenses** | NAV overstated intra-month; reportable pricing error requiring compensation |
| X-8 | **Fund-level segregation of books; client money never in AMC accounts** | Regulatory breach; client assets exposed to AMC creditors |
| X-9 | **Event sourcing for replayability** | Cannot recover cleanly from a mid-batch failure |
| X-10 | **Full audit on every state change** — who, when, before, after, why | Cannot answer the auditor or the regulator |

---

## 21. Suggested build sequence

Derived from the dependency graph, not from `businessFlow.docx`'s greenfield phasing — LIV already has Phase 1's client/KYC half built.

| Phase | Streams | Why this order | Rough shape |
|---|---|---|---|
| **A — Book of record** | BO-3 (unit register), BO-1 (order book/cut-off), BO-4 (NAV engine), BO-2 (valuation & accruals) | Nothing else can be built or reconciled without these four. At the end of Phase A the platform can legally state what a client owns and at what price. | Largest phase; treat as one program |
| **B — Money & proof** | BO-5 (cash/settlement), BO-6 (reconciliation), BO-7 (fund accounting) | Makes Phase A provable and the cash real. Recon needs a register to reconcile to. | |
| **C — Economics** | BO-8 (fees/commission), BO-9 (distributions), BO-14 (tax) | Revenue and income events. Depend on register + accounting. | |
| **D — Control** | BO-10 (compliance/limits), BO-11 (corrections/NAV errors), BO-12 (static data) | BO-12 is technically needed early — build its **effective-dating skeleton in Phase A**, the full maintenance UI here. | |
| **E — Output** | BO-13 (reporting/statements), BO-15 (day-end orchestration) | BO-15's control dashboard should be **stubbed in Phase A** and enriched as streams land; full orchestration once all steps exist. | |

> **Two things to pull forward.** Effective dating (BO-12-2) and the day-end step model (BO-15-1) are architectural, not features. If they aren't in Phase A's foundation, every later phase pays for it.

---

## 22. Open decisions

| # | Decision needed | Why it matters |
|---|---|---|
| D-1 | **Build vs. buy the fund accounting / transfer agency engine.** Streams BO-3, BO-4, BO-6, BO-7 are exactly what a packaged TA/fund-accounting product delivers. | Determines whether this is a multi-year build or an integration program. Should be answered before Phase A starts. |
| D-2 | **Is LYNEAR the registrar, or is there an external registrar/trustee whose register is authoritative?** | If external, BO-3 becomes a shadow register + reconciliation (BO-6-2) rather than the book of record — a fundamentally different build. |
| D-3 | **Who calculates NAV today, and on what?** The Excel models feeding the analytics pipeline imply an existing external or manual process. | Determines whether BO-4 is a replacement (migration + parallel run) or a first build. |
| D-4 | **Fund-level vs. holder-level performance-fee equalisation** (BO-8-3 vs BO-8-4). | Holder-level is substantially more complex; must be read off each fund's deed. |
| D-5 | **Single pricing or dual pricing per fund** (BO-4-2). | Affects allocation, contract notes, statements and every client-facing number. |
| D-6 | **Dealing frequency per fund** — daily, weekly, monthly? | Drives the entire BO-15 timetable and BO-1's calendar. |
| D-7 | **Where does the back office live — inside LIV, or as a new service tier?** Given ATrad will proxy both LIV roles (see `atradPRD/07` §2.1), the back office must serve instructions from both LIV-native and ATrad-originated flows. | Architectural placement; affects the integration contract with ATrad. |
| D-8 | **Materiality threshold and compensation policy for NAV errors** (BO-11-3). | Commonly 0.5%, but must be confirmed against the deed and the regulator's rules. |
| D-9 | **Relationship between `transaction_status` and the new `unit_transactions` ledger.** Recommendation: `transaction_status` remains the workflow-side instruction feed; `unit_transactions` is the book of record. | Prevents the register being built on a mutable workflow table. |
| D-10 | **Custodian, trustee and bank integration capability** — file-based or API? | Sets the effort for BO-5 and BO-6, which are only as automated as the counterparties allow. |

---

## 23. Traceability

| This document | Source |
|---|---|
| §3 gap map | `businessFlow.docx` §10 Modules ↔ the 20 LIV PRDs in this folder |
| §4 operational day | `businessFlow.docx` §4.4 Order to Allocation |
| BO-1 cut-off / forward pricing | `businessFlow.docx` §3.1 Forward Pricing, §12 |
| BO-2 daily accrual | `businessFlow.docx` §3.1 Key Points About Liabilities |
| BO-3 immutable ledger + schema | `businessFlow.docx` §10.1 |
| BO-4 NAV + maker-checker | `businessFlow.docx` §3.1 NAV, §6 Maker-Checker |
| BO-5 cash / settlement | `businessFlow.docx` §4.5 |
| BO-6 five daily reconciliations | `businessFlow.docx` §4.5 |
| BO-7 journals + balance sheet | `businessFlow.docx` §4.6 |
| BO-8 HWM + commission tiers + clawback | `businessFlow.docx` §7 |
| BO-9 distributions + ex-date NAV drop | `businessFlow.docx` §3.1 Distributions |
| BO-10 limits + breach classification | `businessFlow.docx` §6 |
| BO-11 reversal principle + pricing errors | `businessFlow.docx` §9 |
| BO-14 tax | `businessFlow.docx` §8 |
| BO-15 event chain | `businessFlow.docx` §10.3 |
| §20 cross-cutting | `businessFlow.docx` §10.4, §12, Summary |
| §2 handoff point, `transaction_status` schema | [pending-transaction-table-prd.md](./pending-transaction-table-prd.md) §8, mandate workflow PRDs |
| §22 D-7 | [07_ATrad_LIV_UnitTrust_Integration_Architecture.md](../atradPRD/07_ATrad_LIV_UnitTrust_Integration_Architecture.md) §2.1 |
