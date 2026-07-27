# ATrad Wealth Back Office — User Journeys in the Prototype

**What this document is.** A complete walk-through of every user journey the prototype
supports: who does what, on which screen, with which fields, what the system does in
response, and what the next step is. It is written so that a reader who has never opened
the application can follow a client's money from the first phone call to the final payout.

**What the prototype is.** A working front-end simulation of the ATrad Wealth back-office
platform for Lynear Wealth Management. It runs entirely in the browser with prefilled demo
data and no backend: state lives in Redux and is persisted to `localStorage`, so every
action survives a page refresh, and "Reset demo data" in the user menu returns everything
to the seeded state.

**Scope note.** Equity and fixed income are covered end to end. Unit trust is present only
as the outbound handoff to the Lynear platform, because unit-trust subscription and
redemption are handled by Lynear's own client-facing application, not by this back office.

---

## Table of contents

1. [How to read the application](#1-how-to-read-the-application)
2. [The client journey in one page](#2-the-client-journey-in-one-page)
3. [Client onboarding form](#3-client-onboarding-form)
4. [Creating the client ID](#4-creating-the-client-id)
5. [Strategies — how they are created and what they are for](#5-strategies--how-they-are-created-and-what-they-are-for)
6. [Portfolio setup and what a portfolio is used for](#6-portfolio-setup-and-what-a-portfolio-is-used-for)
7. [Custodian, CDS and bank accounts](#7-custodian-cds-and-bank-accounts)
8. [Fees and withholding tax](#8-fees-and-withholding-tax)
9. [Approvals — how they happen and who does them](#9-approvals--how-they-happen-and-who-does-them)
10. [Money in and out — cash transactions](#10-money-in-and-out--cash-transactions)
11. [Analysing before investing](#11-analysing-before-investing)
12. [Equity trade handling](#12-equity-trade-handling)
13. [Fixed income and deposits](#13-fixed-income-and-deposits)
14. [Reconciliation](#14-reconciliation)
15. [Checking investment details and outcome](#15-checking-investment-details-and-outcome)
16. [Redemption — selling and paying the client](#16-redemption--selling-and-paying-the-client)
17. [Reporting](#17-reporting)
18. [User management and administration](#18-user-management-and-administration)
19. [Backend capabilities](#19-backend-capabilities)
20. [Screen inventory](#20-screen-inventory)
21. [Worked demonstration scripts](#21-worked-demonstration-scripts)
22. [Missing user actions and known gaps](#22-missing-user-actions-and-known-gaps)

---

## 1. How to read the application

### 1.1 The three kinds of capability

Every page in the platform is one of three things, and the chip in the page heading tells
you which:

| Kind | Meaning | Examples |
|---|---|---|
| **Workflow** | Multi-step, multi-role, survives pauses. State lives in a workflow instance that can be resumed days later by a different person. | Client onboarding, portfolio setup, redemption, equity reconciliation, fixed income deal lifecycle |
| **Screen** | One role, one sitting. Save is done. It may still raise an approval — that does not make it a workflow. | Strategies, custodian accounts, equity deal entry, cash transfer, pre-investment analysis, master data, user management |
| **Backend** | Event or schedule driven. No stages; the user only ever sees a status. | Unit trust handoff, activity and audit log |

The distinction matters because it tells a user what to expect: a workflow can be left
half-finished and picked up by a colleague, a screen cannot.

### 1.2 Roles

The role selector in the top bar changes who you are acting as. Approval routing, stage
gating and the dashboard all follow it.

| Role | Demo user | Responsible for |
|---|---|---|
| Front Office | N. Silva | Prospect intake, KYC, documents, deal entry |
| Operations | A. Jayasuriya | Custodian and CDS accounts, fees and WHT, cash movement approval |
| Portfolio Manager | R. Perera | Strategies, portfolios, analysis, dealing, approving deals and breaks |
| Compliance | A. Fonseka | Pre-trade restrictions, checking strategies, portfolios and large deals |
| Back Office | T. Bandara | Reconciliation, capturing broker fills |
| CEO / Director | D. Wickrama | Final client approval, large redemptions, user creation bypass |
| Admin | System Admin | Users, advisor codes, master data, audit |

### 1.3 The annotation switch

The toggle beside the role selector shows or hides the explanatory callouts on each page.
Turn it on for a walkthrough; turn it off to see the screens as an end user would.

---

## 2. The client journey in one page

Open **Client Journey** (`/journey`) and pick a client. It draws the whole chain with the
live status of that client at every step, and each step links to the screen that does the
work.

```
  OFF-SYSTEM                    IN THE PLATFORM
  ──────────                    ───────────────
1 Client asks to invest  ───►  recorded when the analysis is raised
                                        │
2                              Onboarding workflow (9 stages, 5 roles)
                                        │
3                              Strategy + portfolio created
                                        │
4                              Client funds the custody account (Cash Transfer)
                                        │
5                              Pre-Investment Analysis  →  proposal PRP-xxxx
                                        │
                    ┌───────────────────┴───────────────────┐
6a           Equity Deal Entry                       Fixed Income Deals
             (per portfolio)                         (T-Bill, T-Bond, FD, repo…)
                    │                                        │
             Approval queue                            Approval queue
                    │                                        │
             Broker instruction                       Confirmation letter
                    │                                        │
             Contract note captured                   Settlement captured
                    │                                        │
                    └───────────────────┬───────────────────┘
7                              Reconciliation → holdings roll
                                        │
8                              Investment Outcome / client reports
                                        │
9 Client asks for money  ───►  Redemption workflow → sell deals → payout
```

Two steps are deliberately outside the platform: the client asking to invest, and the
client asking for money back. Both arrive by phone, email or a meeting. Everything between
them is the platform's job, and the proposal reference raised at step 5 is what ties a
phone call to a broker order and, later, to a line in the client's report.

---

## 3. Client onboarding form

**Screen:** Clients & Onboarding (`/clients`) → **New client intake**
**Kind:** workflow · **Owner of stage 1:** Front Office

### 3.1 Purpose

Capture enough of the prospect to open a workflow instance. Nothing here is final — the
form deliberately accepts an incomplete client, because onboarding runs over days.

### 3.2 Fields on the intake form

| Field | Type | Notes |
|---|---|---|
| Legal name | Text, required | As it appears on the registration document |
| Client type | Corporate / Individual / Joint | Drives which KYC documents are expected |
| Registration no. | Text | Company registration for corporates |
| Tax ID | Text | Used later for WHT |
| Email, Phone | Text | Contact for confirmations and notices |
| Registered address | Text | Verified against proof of address |
| Adviser / coverage | Text | The relationship manager or PM who owns the client |
| Risk profile | Conservative / Moderate / Growth / Aggressive | Must be consistent with the strategy attached later |
| Unit Trust interest | Yes / No | If yes, a handoff payload is queued to Lynear at final approval |
| Mandate summary | Text | One line describing what the client wants |

### 3.3 What the system does on save

1. Creates a client record with status **Draft** and client code `(pending)`.
2. Creates an onboarding workflow instance `ONB-xxxx` with nine stages.
3. Adds the first history entry and opens the workflow screen.

### 3.4 The nine onboarding stages

**Screen:** `/onboarding/:id` — the Process Navigator on the left shows every stage, its
owning role, its completion, and whether it is handled on a dedicated screen.

| # | Stage | Role | Kind | What happens |
|---|---|---|---|---|
| 1 | Prospect Intake | Front Office | workflow | Confirms the captured details |
| 2 | KYC Collection | Front Office | workflow | Five checks: beneficial ownership, source of funds, PEP/sanctions screening, risk questionnaire, FATCA/CRS declaration |
| 3 | Document Upload | Front Office | workflow | Each required document is uploaded and marked Received; the stage cannot complete while any document is Missing or Expired |
| 4 | Compliance Review | Compliance | workflow | Sees the outstanding document list; can **Clear compliance** or **Return to Front Office**, which sends the instance back to stage 3 with nothing lost |
| 5 | Account Creation | Operations | **screen** | Opens the Custodian Account screen; the workflow only consumes the result |
| 6 | Strategy Link | Portfolio Manager | **screen** | Picks an approved strategy; strategies that are not Active cannot be selected |
| 7 | Portfolio Setup | Portfolio Manager | workflow | Opens Portfolio Setup |
| 8 | Fees & WHT | Operations | workflow | Fee schedule, management fee %, WHT %, billing note |
| 9 | Final Approval | CEO / Director | workflow | Submits the client for activation |

**Role gating.** If the active role does not own the current stage, a banner says so and
the action buttons are disabled. The instance keeps its state either way — that is exactly
what makes onboarding a workflow rather than a form.

**Saving a draft.** "Save draft" records partial completion (a percentage on the stage) and
writes a history line. Anyone in that role can pick it up later.

---

## 4. Creating the client ID

The client code is the identifier every other module uses — portfolios, reports, advisor
codes and the unit trust handoff all key off it.

- At intake the code is `(pending)`.
- When the client is submitted for final approval (stage 9), the system generates a code
  from the legal name and the internal id — for example **PER0007** for Perera Holdings.
- The code becomes visible on the client list, the client profile, every portfolio code
  (`PER0007-P1`), and in the reports.
- The internal id (`CL-0007`) is never shown as the client's identity; it exists so records
  survive a name change.

In the seeded data you can see this in the onboarding history of Perera Holdings:
*"Client Code PER0007 generated"* immediately after Compliance Review cleared.

---

## 5. Strategies — how they are created and what they are for

**Screen:** Strategies (`/strategies`) · **Kind:** screen · **Owner:** Portfolio Manager
**Checker:** Compliance

### 5.1 What a strategy is for

A strategy is the machine-readable version of the client's mandate. It answers four
questions that every later step depends on:

1. **What may be bought?** — the asset-class universe.
2. **In what proportions?** — allocation bands (minimum, target, maximum per asset class).
3. **What is forbidden?** — restrictions such as a single-stock cap or a sector cap.
4. **How much cash must always be held?** — the liquidity constraint.

Pre-Investment Analysis reads all four to decide whether a proposed deployment is legal.
Equity Trade Prep reads the bands to compute deviations. A portfolio cannot be attached to
a strategy that is not Active.

### 5.2 Creating or amending a strategy

Tabs on the strategy screen:

| Tab | Fields |
|---|---|
| **Mandate** | Strategy name, strategy code, risk profile, investment objective, benchmark, coverage owner, linked client, base currency, liquidity constraint, asset-class universe (multi-select), mandate text |
| **Allocation bands** | One row per asset class: minimum %, target %, maximum %, and a within/breach indicator |
| **Compliance rules** | Restrictions (free text, e.g. "Max 5% single stock. No related-party securities."), management fee %, WHT % |
| **Versions** | Every version with its effective date and owner; historic trades are unaffected by a new version |

Buttons: **New strategy**, **Clone** (copies an existing strategy as a starting point),
**Save changes**.

### 5.3 What happens on save

- A new strategy is created with status **Pending Approval** and raises an approval to
  **Compliance** (rule R-1).
- An amendment raises an approval only if a material field changed — bands, restrictions,
  universe or risk profile (rule R-2). Cosmetic edits apply immediately and are still
  audited.
- While Pending Approval the live record still shows the last approved version, and the
  strategy cannot be attached to a portfolio.

### 5.4 Seeded examples

| Code | Name | Risk | Bands | Restrictions |
|---|---|---|---|---|
| BAL-GR-LKR | Balanced Growth LKR | Moderate | Equity 40/55/65, Gov sec 20/30/45, FD 0/10/25, Cash 5/5/15 | Max 5% single stock; no related-party securities; no unrated corporate debt |
| EQ-GROWTH | Equity Growth | Growth | Equity 80/92/98, Cash 2/8/20 | Max 8% single stock; banking sector cap 30% |
| TRS-PRES | Treasury Preservation | Conservative | Gov sec 70/85/95, Repo 0/10/25, Cash 5/5/20 | Government securities only; max duration 12 months |

---

## 6. Portfolio setup and what a portfolio is used for

**Screen:** Portfolio Setup (`/portfolios`) · **Kind:** workflow · **Owner:** Portfolio
Manager with Operations · **Checker:** Compliance

### 6.1 What a portfolio is used for

The portfolio is the account that actually holds things. Every downstream number is
attached to it:

- **Holdings** — the shares and securities owned, with quantity and average cost.
- **Cash balance** — uninvested money, which is also the buying power for a deal.
- **Market value** — holdings valued at market price plus cash.
- **Realised P&L** — booked when a sell executes.
- **Settlement instructions** — which custodian and CDS account a trade settles through.

A client may have several portfolios (Perera Holdings has a Balanced portfolio and a
Liquidity portfolio) and each one follows exactly one strategy. This is why deals are
entered per portfolio, not per client.

### 6.2 The five setup steps

| Step | What is decided |
|---|---|
| 1 · Identity | Portfolio code, name, base currency, mandate type (Discretionary / Advisory / Execution only) |
| 2 · Strategy | Which approved strategy governs the portfolio |
| 3 · Accounts | The custodian and CDS accounts used for settlement |
| 4 · Funding | Opening cash, valuation frequency (Daily / Weekly / Monthly), reporting group |
| 5 · Activation | Compliance sign-off before the first trade |

The workflow can sit half-finished at step 3 for days while a custodian account is opened —
that waiting is precisely why this is a workflow and not a form.

### 6.3 Activation

**Submit for activation** raises an approval to Compliance (rule R-6). Until it is
approved, the portfolio is **Draft** and every dealing screen refuses to trade it — Deal
Entry shows *"PER0007-P3 is Draft — it cannot trade yet"* and Pre-Investment Analysis
fails the "Portfolio active" check.

---

## 7. Custodian, CDS and bank accounts

**Screen:** Custodian Accounts (`/accounts`) · **Kind:** screen · **Owner:** Operations

### 7.1 The custodian's role in the system

The custodian is the bank that holds the client's money and settles trades. In the
platform this shows up in four concrete places:

1. **Account records.** Each client has one or more accounts, by kind:
   **Custodian** (cash and safekeeping), **CDS** (Central Depository System account for
   listed shares), **GSEC/CBSL** (LankaSecure account for government securities),
   **Settlement**, **Bank**.
2. **Settlement routing.** The portfolio points at a custodian account and a CDS account;
   equity deal entry derives the CDS and custody account from the client and shows them on
   the deal.
3. **Cash.** Every deposit and withdrawal is recorded against the custody account and the
   custody cash balance is what buying power is measured against.
4. **Reconciliation.** The custody statement is the third party against which broker
   executions are checked (see §22 — custody reconciliation is a known gap).

### 7.2 Fields and rules

Fields: bank / venue, branch, account number, account name, currency, supporting documents,
and a **default** flag per kind. Changing the account number, bank or status raises an
approval to Operations (rule R-3); the old account keeps settling until the change is
approved.

Seeded example — Perera Holdings has BOC custody (default), a CDS account, a CBSL
LankaSecure account, a second Sampath custody account, a USD HNB account pending approval
and an inactive Seylan account.

---

## 8. Fees and withholding tax

### 8.1 Where fees are defined

**Master Data → Fees & WHT** (`/master-data`). Each fee rule carries:

| Field | Meaning |
|---|---|
| Fee name | e.g. "Discretionary — standard" |
| Basis | **AUM** (charged on portfolio value), **Transaction** (charged per trade), **Performance** (charged on outperformance) |
| Tier | The band it applies to, e.g. "Up to LKR 100M", "Above benchmark + 2%" |
| Rate % | The fee rate |
| WHT % | Withholding tax applied to the fee |
| Effective from | The date the rule starts to apply |

Seeded rules: Discretionary standard 1.5% (WHT 5%), Discretionary large mandate 1.1%,
Advisory 0.75%, Equity brokerage pass-through 0.64% per trade, Performance fee 10% above
benchmark + 2% (WHT 14%).

### 8.2 Where fees are attached to a client

Onboarding **stage 8 — Fees & WHT** (Operations): pick the fee schedule, confirm the
management fee %, the WHT % and a billing note (e.g. "Quarterly in arrears, invoiced to
treasury@…"). The strategy also carries a `managementFeePct` and `whtPct` so the mandate
document and the billing agree.

### 8.3 Where fees are calculated and shown

**Investment Outcome** (`/outcome`) shows, per client:

- **Fees this quarter** = portfolio value × fee rate ÷ 400 (a quarter of the annual rate).
- **WHT** = that fee × the WHT rate.

**Reporting → Fee & WHT statement** produces the same per portfolio, alongside market
value and the applicable rate.

Withholding tax matters because it is deducted at source in Sri Lanka: the client is
charged the fee, and the tax portion is remitted rather than received by the manager.

---

## 9. Approvals — how they happen and who does them

### 9.1 The engine

There is no "new approval" button anywhere in the platform. Every approval is raised by a
screen or a workflow stage calling the approval engine, which:

1. Looks for the first **active rule** matching the entity, the action, the value
   threshold and the changed fields.
2. If a rule matches — creates a request with one decision level per approver role, and
   **stages the payload**. The live record is not written.
3. If no rule matches — marks the request **Auto-approved**, applies the change
   immediately, and still records it in the audit trail.

On final approval the staged payload is applied to the live record. On rejection the work
returns to wherever it came from, with the checker's comment attached.

### 9.2 The rules (all held as data, visible on the Approval Queue)

| Rule | Entity | Fires when | Approvers | Effect until approved |
|---|---|---|---|---|
| R-1 | Strategy | Any new strategy | Compliance | Cannot be attached to a portfolio |
| R-2 | Strategy | Bands, restrictions, universe or risk profile change | Compliance | Live record shows the last approved version |
| R-3 | Custodian account | Account number, bank or status changes | Operations | The old account keeps settling |
| R-4 | Equity order (rebalance run) | Value above LKR 25,000,000 | Portfolio Manager → Compliance | No broker email is generated |
| R-5 | Reconciliation exception | Accepting a break | Portfolio Manager | Holdings are not rolled |
| R-6 | Portfolio | Activation | Compliance | Portfolio cannot receive trades |
| R-7 | Client | Final onboarding approval | CEO / Director | Client is not Active |
| R-8 | Fixed income deal | Face value above LKR 50,000,000 | Portfolio Manager | Deal cannot settle |
| R-9 | User | Roles, status, advisor codes or password change | CEO / Director | The account cannot sign in |
| R-10 | Redemption | Amount above LKR 10,000,000 | Portfolio Manager → CEO / Director | Nothing is sold |
| R-11 | Redemption | Any redemption | Portfolio Manager | Liquidation cannot start |
| R-12 | Equity deal | Consideration above LKR 25,000,000 | Portfolio Manager → Compliance | No broker instruction |
| R-13 | Equity deal | Any deal | Portfolio Manager | Deal stays Pending |
| R-14 | Cash transaction | Any client money movement | Operations | Custody balance does not move |

Rules are evaluated in order, so the threshold rule sits above the catch-all: a LKR 30M
deal takes two checkers, a LKR 2M deal takes one.

### 9.3 The Approval Queue screen

**Screen:** `/approvals` · **Kind:** screen

Four tabs: **Pending me** (routed to the active role, with a count badge), **My requests**,
**All**, **Decided**. Selecting a row shows:

- the entity, the action and where it was raised (with a workflow/screen/backend chip),
- the **staged payload** and, for an update, the before/after difference,
- the decision ladder — which role is at which level and who has already signed,
- the comment thread.

Actions: **Approve** and **Reject**. A rejection requires a comment, because the comment
becomes permanent on the request and is what the originator sees.

To see routing work, change the role in the header: the seeded APR-8817 sits with
Compliance, APR-9114 with Operations and APR-9002 with the CEO / Director.

### 9.4 Who approves what, in practice

| The person doing the work | The person checking it |
|---|---|
| Front Office raises a client for activation | CEO / Director |
| Portfolio Manager writes or amends a strategy | Compliance |
| Operations changes a custodian account | Operations (a second pair of eyes) |
| Portfolio Manager enters an equity deal | Portfolio Manager, plus Compliance above LKR 25M |
| Front Office books a fixed income deal | Portfolio Manager above LKR 50M |
| Back Office accepts a reconciliation break | Portfolio Manager |
| Operations records client cash in or out | Operations |
| Adviser raises a redemption | Portfolio Manager, plus CEO / Director above LKR 10M |
| Admin creates or edits a user | CEO / Director (who bypasses this rule for their own actions) |

---

## 10. Money in and out — cash transactions

**Screen:** Cash Transfer (`/cash`) · **Kind:** screen · **Owner:** Front Office or
Operations · **Checker:** Operations

### 10.1 Why this screen exists

The platform has no bank integration. Money physically moves in the bank's own system; the
platform's job is to **capture** that movement accurately, attach it to the right
portfolio, have it checked, and only then let it count as buying power.

### 10.2 Fields

| Field | Notes |
|---|---|
| Client | Loads the custody account panel: account number, bank, branch, current cash balance |
| Portfolio | Which portfolio the money belongs to |
| Transaction type | **Deposit**, **Withdrawal**, **Other Credit**, **Other Debit** |
| Amount | In LKR |
| Value date | The date the bank credited or debited |
| **Bank reference** | Mandatory. The bank's own reference (e.g. `BOC/RTGS/26072600118`) — this is the capture point that replaces a bank feed and is what the statement is reconciled against |
| Remark | Free text, e.g. "Initial funding of the balanced mandate" |

### 10.3 What happens

1. Save records the transaction with status **Pending Approval** and an auto-generated
   transaction ID (`CSH-3xxxx`).
2. An approval is raised to **Operations** (rule R-14) carrying the signed delta.
3. On approval, the delta is applied to the portfolio's cash balance and market value.
   Credits increase it, debits reduce it.
4. The transaction appears in the list with its bank reference, value date and status.

Until the approval clears, the money is visible but not spendable — Deal Entry's buying
power does not include it.

---

## 11. Analysing before investing

**Screen:** Pre-Investment Analysis (`/analysis`) · **Kind:** screen · **Owner:** Portfolio
Manager

This is the step between *"the client wants to invest"* and a broker order. Nothing is
bought here; it produces a **proposal** that the dealing screens consume.

### 11.1 Section 1 — the client's request

The request itself arrives off-system. This panel records it: client, portfolio, amount to
invest, how it was received (**Phone / Email / Letter / In person**), the request date, and
a free-text note of what the client actually said. Below the form the screen shows cash on
hand and cash including this request.

### 11.2 Section 2 — the proposed split

A single control sets the equity / fixed income split (e.g. 60% equity), and an equity
instrument is selected. The screen computes:

- the equity line — amount and indicative quantity at the last price, rounded to 100s,
- the fixed income line — amount and the face value it buys at an indicative 98.40 per 100.

### 11.3 Section 3 — against the mandate

- **Where the portfolio sits today** — a stacked bar of the current allocation.
- **Strategy bands vs the money** — per asset class: the band (min–max), the target %, the
  current %, the amount needed to reach target, and a **buy** / **reduce** / **on target**
  tag. This is the calculation that tells the PM what actually needs doing.

### 11.4 Section 4 — pre-trade compliance

Every check is shown with a pass, warning or fail icon:

| Check | What it proves |
|---|---|
| Portfolio active | The portfolio has been activated and can receive trades |
| Strategy approved | The governing strategy is Active, not pending a checker |
| Asset-class universe | Every proposed line is inside the mandate's universe |
| Single-stock cap | Where the position lands as a percentage after the buy, against the cap in the restrictions |
| Liquidity | Cash remaining after deployment, against the strategy's minimum |
| Funds available | The amount does not exceed cash on hand plus the incoming money |
| Band tolerance | No asset class ends above its band ceiling |

**A failing check blocks routing.** The buttons in section 5 are disabled and the reason is
listed.

### 11.5 Section 5 — hand it to the dealing desk

Two buttons: route the equity amount to **Equity Deal Entry**, or the fixed income amount
to **Fixed Income Deals**. Routing:

1. creates a proposal `PRP-xxxx` recording the request, the lines and every check result,
2. opens the dealing screen with the client, portfolio, instrument and quantity prefilled,
3. carries the proposal reference into the deal, so the deal, its approval and its
   settlement can all be traced back to the phone call.

---

## 12. Equity trade handling

There are two equity paths, and they answer different questions.

### 12.1 Equity Deal Entry — one portfolio at a time

**Screen:** `/equity/deals` · **Kind:** screen · **Owner:** Portfolio Manager

This is the everyday path, and the one to use when a specific client wants a specific
stock. A client does not necessarily want every stock the strategy holds.

**Fields**

| Field | Notes |
|---|---|
| Client | Required first — everything else derives from it |
| Portfolio ID | Restricted to that client's portfolios; a Draft portfolio is refused |
| Stock | From the market data list |
| Transaction type | **Buy** or **Sell** |
| Quantity | Number of shares |
| Price to be confirmed | Defaults to the last close, editable |
| Better price | **Equal**, **Better or equal**, **Any price** — documents the execution intent |
| Settlement | T+1, T+2 or T+3 |
| Broker | From the active brokers in master data |
| Portfolio manager note | Free text instruction to the dealer, e.g. "work the order over two sessions" |

**Derived and displayed:** buying power (cash for a buy, the holding's value for a sell),
last close, consideration, the client's CDS account, the custody account, the quantity
currently held, and the auto-generated Deal ID and Security ID.

**Validation.** The screen blocks adding a deal when the portfolio is not active, the
consideration exceeds buying power on a buy, or the quantity exceeds what is held on a
sell.

**The deal bucket.** *Add to deal bucket* stages the deal without submitting it. Several
deals — different clients, different stocks — can be staged and then submitted together
with **Submit bucket**.

**Deal statuses**

```
Initial ──► Pending ──► Approved ──► Instruction_Sent ──► Executed
   │                        │
   └── removed              └── Rejected (returned with the checker's comment)
```

| Status | Meaning |
|---|---|
| **Initial** | Staged in the bucket, not submitted. Nothing has happened. |
| **Pending** | Submitted; sitting with a checker (PM, plus Compliance above LKR 25M). |
| **Approved** | Signed off. The instruction can now be generated. |
| **Instruction_Sent** | The dealing instruction has gone to the broker. Awaiting the contract note. |
| **Executed** | The fill has been captured. Holdings and cash have moved. |
| **Rejected** | Returned by the checker with a comment. |

**Sending the instruction.** On an approved deal, *Send instruction* generates the broker
instruction and moves the deal to Instruction_Sent.

**Capturing the fill.** There is no market connection, so when the broker's contract note
arrives the back office types it in: executed quantity, average price, contract note
reference and trade date. Saving it is the **only** thing in the prototype that moves a
position:

- **Buy** — quantity is added, the average cost is re-weighted across old and new shares,
  and the consideration leaves the cash balance.
- **Sell** — quantity is reduced, the proceeds are added to cash, and the gain over average
  cost is booked as **realised P&L**. A position sold to zero disappears from the holdings.
- Market value is recomputed as holdings plus cash after every fill.

Each deal keeps a full history: staged → submitted → approval reference → approved →
instruction sent → contract note captured.

### 12.2 Equity Trade Prep — rebalancing a whole strategy

**Screen:** `/equity/prep` · **Kind:** workflow · **Owner:** Portfolio Manager

The other job: applying one target weight across every portfolio that follows a strategy.

1. **Target** — pick the strategy, the instrument, the target weight % and the broker.
2. **Deviation** — for every active portfolio on that strategy, the screen computes the
   target quantity (target % × portfolio value ÷ price, rounded to 100s), compares it with
   what is held, and shows the delta as BUY / SELL / HOLD with its value.
3. **Compliance check** — each line is checked against the single-stock cap and cash
   sufficiency; any breach blocks release.
4. **Broker consolidation** — all buys collapse into one broker order and all sells into
   another, with the number of underlying client lines recorded.
5. **Approval & release** — the gross value decides the routing (rule R-4): above LKR 25M
   it needs the PM and then Compliance, and no broker email exists until both have signed.

Use Deal Entry for "this client wants this stock". Use Trade Prep for "every balanced
portfolio should hold 4% JKH".

---

## 13. Fixed income and deposits

**Screen:** Fixed Income Deals (`/fixed-income`) · **Kind:** workflow · **Owner:** Front
Office with the Portfolio Manager as checker

### 13.1 Instruments covered

T-Bill, T-Bond, Repo, **Fixed Deposit**, Commercial Paper, Debenture, Securitization.

### 13.2 Deal entry fields

Instrument, portfolio, counterparty (from master data, e.g. NSB Fund Management), custodian
(e.g. Bank of Ceylon), face value / deposit amount, rate %, trade date, maturity date. The
deal ID is generated automatically.

### 13.3 The lifecycle

| Stage | What happens |
|---|---|
| 1 · Deal entry | The deal is booked as **Draft**; above LKR 50M an approval goes to the Portfolio Manager (rule R-8) before it can settle |
| 2 · Counterparty & custodian | Both are assigned on the deal |
| 3 · Confirmation | *Generate confirmation* produces the confirmation letter; status becomes **Awaiting Confirmation** |
| 4 · Settlement | *Confirm & settle* records the counterparty's confirmation and the placement entry; status **Settled** |
| 5 · Maturity | At maturity the deal can be **Rolled** into a new tenor, or **Pre-matured** early at the client's request with a penalty |

Every transition writes a dated line to the deal history.

### 13.4 The economics a client asks about

The screen shows tenor in days and the interest at maturity. The client's Investments tab
shows, per deal: invested amount, rate, tenor, **interest earned to date**, value at
maturity, days to maturity and status. Interest is simple interest:
`amount × rate × days ÷ 36,500`.

---

## 14. Reconciliation

**Screen:** Equity Reconciliation (`/equity/recon`) · **Kind:** workflow · **Owner:** Back
Office · **Checker:** Portfolio Manager

1. **Upload** — the broker's TTR file (New TTR or Legacy TTR format) is dropped in; the
   parser normalises both layouts.
2. **Parse & validate** — rows are read; a row missing a settlement date is quarantined.
3. **Match** — parsed rows are matched against the released orders; the match rate is shown
   (e.g. 8 of 9).
4. **Resolve exceptions** — each break is listed by type (**Quantity**, **Price**,
   **Missing trade**, **Format**) with expected versus actual. *Accept break* raises an
   approval to the Portfolio Manager (rule R-5) — because accepting a break rather than
   fixing it is a decision someone must sign for.
5. **Roll holdings** — only possible when every exception has been accepted or rejected.
   Until then a warning explains that valuation cannot be trusted.

---

## 15. Checking investment details and outcome

### 15.1 The client's investment detail

**Client profile** (`/clients/:id`) → **Investments** tab. For each portfolio:

**Shares owned** — company, number of shares, average cost per share, current market price,
amount invested, market value, gain or loss in rupees, and return %. A stock with a deal in
flight is tagged.

**Deposits, bills and bonds** — deal reference, counterparty, invested amount, rate, tenor,
interest earned so far, value at maturity with the interest component, maturity date with
days remaining, and status.

**Government securities held directly** — face value, cost per 100, price per 100, amount
invested, market value and gain or loss.

**Per portfolio** — cash, realised P&L, opening cash and valuation frequency.

At the top: total invested value, equity total, fixed income and deposits total, realised
P&L, and a bar showing what the money is in.

### 15.2 The outcome view

**Screen:** Investment Outcome (`/outcome`) · **Kind:** screen

- Portfolio value, unrealised P&L with the return on cost, fixed income income accrued, and
  fees for the quarter with WHT.
- A twelve-month value trend with a crosshair readout, and a Chart / Data toggle so every
  value is also readable as a table.
- Positions with cost, market value and unrealised P&L, totalled.
- Contribution by position — gains and losses around a zero line.
- Against the mandate — strategy, benchmark, portfolio return, benchmark return, excess.
- How the money got here — the instructions (proposals) and the fixed income deals behind
  the position.

---

## 16. Redemption — selling and paying the client

**Screen:** Redemption (`/redemption`) · **Kind:** workflow · **Owner:** Front Office /
Portfolio Manager · **Checker:** Portfolio Manager, plus CEO / Director above LKR 10M

### 16.1 Stage 1 — record the client's request

Like the investment request, this arrives off-system. Recorded: client, portfolio, amount,
how it was received, request date, and **the date the client needs the money**. That date
is what decides whether a fixed income deal can be held to maturity or must be broken.

### 16.2 Stage 2 — build the funding plan

The screen lists every possible source with its available amount, ordered by what it costs
the client:

| Source | Note |
|---|---|
| **Cash** | Uninvested cash — no market impact |
| **FI maturity** | A deal that matures before the payout date |
| **Equity sale** | Raises a sell deal at the prevailing price |
| **FI pre-mature** | A deal maturing *after* the payout date — breaking it early carries a penalty, which is flagged in red |

*Use* adds a source to the plan, taking only as much as is still needed. On an equity line
the share count is scaled to the cash required, so a partial sale sells only the shares
that raise that amount. The plan cannot be submitted while there is a shortfall.

### 16.3 Stage 3 — approval

**Submit for approval** raises the request. Nothing is sold before the checker signs.

### 16.4 Stage 4 — liquidation

Once approved, **Raise sell deals** stages a sell deal in the Equity Deal Entry bucket for
each equity line, tagged with the redemption reference and the note "Funding redemption
RDM-xxxx". From there they follow the normal deal path: submit → approve → instruction →
capture the fill, which credits the portfolio's cash.

### 16.5 Stage 5 — payout

**Record payout** captures the **bank reference** of the outward transfer and creates a
**Withdrawal** cash transaction for the amount, routed to Operations. On approval the
custody cash balance falls by the amount paid. The redemption is marked Settled and its
history records the payout reference, the destination account and the approval.

---

## 17. Reporting

**Screen:** Reporting (`/reporting`) · **Kind:** screen

Pick a report, set the scope (all portfolios or one) and the date range, then generate.
Export produces PDF and XLSX.

| Report | Contents | Owner |
|---|---|---|
| Portfolio valuation | Holdings, cost, market value and unrealised P&L per portfolio, with totals | Back Office |
| Transaction report | Every booked trade in the period, by portfolio | Back Office |
| Cash report | Opening cash, invested, closing cash, valuation frequency | Operations |
| FI maturity report | Deals maturing in the window with days to maturity | Front Office |
| Deal entry report | Fixed income deals entered in the period with rates and tenors | Front Office |
| Fee & WHT statement | Market value, fee rate, quarterly accrual and WHT per portfolio | Operations |

Reports read the records the workflows wrote — nothing is recalculated. A valuation that
disagrees with the reconciliation means the reconciliation has not rolled yet.

---

## 18. User management and administration

**Screen:** User Management (`/users`) · **Kind:** screen · **Owner:** Lynear Admin

### 18.1 Users tab

Grid columns: advisor code, user name, name and email, mobile, roles, security (MFA state,
password expiry or failed-login count), status, and inline actions.

**Add / edit user fields:** user name (never editable after creation), first and last name,
Investment Advisor Code(s), email, mobile, roles (several allowed — the user gets the
combined permissions), active status (Active / Inactive / **Blocked**), and password with a
live policy checklist.

**Actions per row:** edit, deactivate (with confirmation), activate, reset password /
unlock, and a simulate-failed-login control that demonstrates the lockout counter.

**Rules demonstrated:** a new user is created **Inactive** and the checker's approval is
what makes it Active; a CEO / Director bypasses that gate; role, status and advisor-code
changes are staged for approval while contact-detail edits apply immediately; every change
queues two notification emails — one to the user and one to the configured group; accounts
with no login for more than 60 days are flagged for review but never deactivated
automatically.

### 18.2 Roles & permissions tab

Every role with its category (Platform, Front Office Users, Back Office Users, Operations
Users, Compliance Users, Oversight), its description, user count and permission count, plus
the full permission matrix by module. The matrix is read-only: role creation and permission
allocation belong to ATrad, not to Lynear staff. A demonstration toggle allows editing to
show what an ATrad change request would do.

### 18.3 Investment Advisor Codes tab

Create a code (e.g. PM1234) with a name, description, the staff on it and the clients in
the group. One code groups a client list under several staff so cover is possible when
someone is away, and one user may hold several codes.

### 18.4 Agents / RMs tab

The register of agents and relationship managers — role, name, NIC/passport/BRN, telephone,
email, advisor code and status. These are not system logins.

### 18.5 Security policy tab

The enforced controls, all read-only because changing them needs a formal request to ATrad
support: minimum 12 characters with upper, lower, number and special character; forced
password change at first login verified by email; lockout after 5 consecutive failures with
no automatic release; identity verification before a reset; encryption at rest and in
transit; 90-day expiry with email reminders; mandatory MFA; and the 60-day inactivity flag.
The only editable item is the **change notification group**.

### 18.6 Activity log tab

Every user-management action with an auto-generated ID, user name, action, description, who
did it and when — filterable by user and date range. Append-only.

### 18.7 Master Data

**Screen:** `/master-data`. Three tabs: **Counterparties** (brokers, custodians, primary
dealers, banks — with code, dealing contact, status and activate/suspend), **Fees & WHT**
(see §8), and **Market data** (instrument, name, sector, editable price, change %, free
float, rating).

---

## 19. Backend capabilities

### 19.1 Unit Trust handoff

**Screen:** UT Handoff Monitor (`/ut-handoff`) · **Kind:** backend

Nobody opens this as a task. A client flagged with Unit Trust interest at intake produces a
payload when final onboarding approval is granted. The monitor shows the queue with each
client's correlation ID, the UT reference returned by Lynear, and the status:
**Queued → Sent → Acknowledged**, or **Failed**. The only human actions are dispatch, retry
and simulating the acknowledgement. Delivery behaviour is documented on the page: three
retry attempts with exponential backoff, idempotency by correlation ID so a repeat send
never creates a second UT account, and failures handled here rather than by reopening
onboarding.

### 19.2 Activity & Audit

**Screen:** `/audit` · **Kind:** backend

One append-only trail across every capability, filterable by capability kind, role, date
range and free text. Each entry carries the actor, the role, the source and what happened.
Below it, the **approval trail**: every request with its entity, action, who raised it, the
source, the decision ladder and the timestamps. Auto-approved rows are shown explicitly as
"no rule matched" so a silent change is impossible.

---

## 20. Screen inventory

| Route | Screen | Kind | Primary role |
|---|---|---|---|
| `/` | Dashboard | — | All |
| `/journey` | Client Journey | — | All |
| `/clients` | Clients & Onboarding | workflow | Front Office |
| `/clients/:id` | Client profile (Profile, **Investments**, Documents, Accounts, Portfolios) | — | All |
| `/onboarding/:id` | Onboarding workflow | workflow | Five roles |
| `/portfolios` | Portfolio Setup | workflow | Portfolio Manager |
| `/redemption` | Redemption | workflow | Front Office / PM |
| `/cash` | Cash Transfer | screen | Operations |
| `/equity/deals` | Equity Deal Entry | screen | Portfolio Manager |
| `/equity/prep` | Equity Trade Prep | workflow | Portfolio Manager |
| `/equity/recon` | Equity Reconciliation | workflow | Back Office |
| `/fixed-income` | Fixed Income Deals | workflow | Front Office |
| `/analysis` | Pre-Investment Analysis | screen | Portfolio Manager |
| `/outcome` | Investment Outcome | screen | Portfolio Manager |
| `/approvals` | Approval Queue | screen | All checkers |
| `/strategies` | Strategies | screen | Portfolio Manager |
| `/accounts` | Custodian Accounts | screen | Operations |
| `/reporting` | Reporting | screen | Back Office / Operations |
| `/users` | User Management | screen | Admin |
| `/master-data` | Master Data | screen | Admin / Operations |
| `/ut-handoff` | UT Handoff Monitor | backend | Operations |
| `/audit` | Activity & Audit | backend | Compliance / Admin |

---

## 21. Worked demonstration scripts

### 21.1 A new client, from nothing to a first trade

1. Role: **Front Office**. `/clients` → New client intake → fill the form → Start workflow.
2. Complete stages 1–3, uploading each document.
3. Switch role to **Compliance**. Reopen the workflow → stage 4 → *Clear compliance*.
   (Try *Return to Front Office* first to see the instance go back to stage 3 intact.)
4. Role: **Operations**. Stage 5 → open Custodian Accounts → add a custodian and a CDS
   account.
5. Role: **Portfolio Manager**. Stage 6 → link a strategy. Stage 7 → open Portfolio Setup →
   create the portfolio → *Submit for activation*.
6. Role: **Compliance**. `/approvals` → approve the portfolio activation.
7. Role: **Operations**. Stage 8 → fees and WHT. `/cash` → record the client's deposit with
   the bank reference → approve it on the queue as Operations.
8. Role: **CEO / Director**. Stage 9 → *Submit for final approval* → approve it on the
   queue. The client becomes Active and gets a client code.
9. Role: **Portfolio Manager**. `/analysis` → record the request, set the split, watch the
   checks pass → route to Equity Deal Entry → add to bucket → submit → approve → send
   instruction → capture the fill.
10. `/clients/:id` → **Investments** — the shares now appear with cost and market value.

### 21.2 Investing LKR 20M for an existing client

Role **Portfolio Manager**: `/analysis` → client Perera Holdings → amount 20,000,000 →
split 60/40 → check the band table and the compliance list → route the equity leg →
`/equity/deals` opens prefilled → *Add to deal bucket* → *Submit bucket* → approve on the
queue → *Send instruction* → *Capture fill* with a contract note reference. Holdings, cash
and the client's Investments tab all move.

### 21.3 Redeeming LKR 5M

Role **Front Office**: `/redemption` → New redemption request → amount and payout date.
Build the plan: cash first, then an equity line. Submit for approval. Switch to
**Portfolio Manager** and approve. Back on the redemption: *Raise sell deals* → the sell
appears in the Deal Entry bucket → submit, approve, send, capture the fill → cash rises.
Then *Record payout* with the bank reference → approve as **Operations** → the custody
balance falls and the redemption is Settled.

---

## 22. Missing user actions and known gaps

These are actions a user can perform in the released system or expects from the domain, but
cannot perform in the prototype today. They are listed most useful first.

### 22.1 High value — the natural next builds

| # | Missing action | Where it belongs | Why it matters |
|---|---|---|---|
| 1 | **Custody reconciliation** — compare broker execution against the custodian's record by custody bank, CDS account, trade date and settlement date | New screen under equity | The other half of trade verification; the prototype checks the broker but never the custodian |
| 2 | **TTR manual entry and trade rejection processing** | Equity Reconciliation | Files arrive broken; without manual entry a break cannot be resolved at all, and rejected trades have no workflow |
| 3 | **Equity transfer in / out and CDS-to-CDS internal transfer** | New screen under investments | Clients arrive holding shares; today they can only be bought, never transferred in |
| 4 | **Deal generator and broker email templates** | Equity Deal Entry | The instruction changes status but produces no document; a real desk needs the letter and the email log |
| 5 | **Investment allocation grid across the whole client book** — target vs current vs incremental per client with a Recalculate action | New screen | The per-portfolio version exists inside Pre-Investment Analysis, but there is no book-wide view for a PM covering many clients |

### 22.2 Operational actions not yet available

| # | Missing action | Note |
|---|---|---|
| 6 | End-of-day process run and its approval | Valuation, accrual and roll-forward are implied but never executed |
| 7 | Price list file upload and portfolio action (corporate action) file upload | Prices are edited by hand; dividends, rights and splits cannot be processed at all |
| 8 | Settlement outputs — RVP, DVP, placement sheet, DFT sheet | Marked "hold" in the requirements, but fixed income settlement is incomplete without them |
| 9 | FI sale before maturity as a dealt transaction | Pre-maturing is a status change; there is no sale entry with a yield and a counterparty |
| 10 | Fee invoicing and the actual charging run | Fees are calculated and displayed but never raised, billed or posted |
| 11 | Corporate actions on equity — dividends, bonus issues, rights | No income accrual on equity at all |
| 12 | Multi-currency handling | A USD custody account exists in the data but every valuation is LKR |

### 22.3 Client-facing and administrative gaps

| # | Missing action | Note |
|---|---|---|
| 13 | Client statement generation and dispatch | Reporting produces on-screen tables; there is no client-addressed statement with a period, a covering note and a delivery record |
| 14 | Document expiry monitoring | Documents carry validity dates but nothing watches them or prompts a refresh |
| 15 | Mandate renewal and periodic KYC refresh | Onboarding is one-time; there is no re-KYC cycle |
| 16 | Client contact and interaction log | The channel of a request is recorded on that request, but there is no relationship history |
| 17 | Delegation and out-of-office for approvals | Advisor codes cover client visibility, not approval authority |
| 18 | Bulk actions — bulk deal entry from a file, bulk client upload | Every record is typed in individually |

### 22.4 Deliberate simplifications in the prototype

These are not omissions to fix but decisions to be aware of when demonstrating:

- **No market or bank connection.** Prices are edited by hand, fills are typed in from the
  contract note, and bank movements are captured with the bank's own reference. This is by
  design and is the honest model for a system that will integrate later.
- **Fixed income deals are the detail behind the fixed income positions**, not additional
  money. Valuing both would count the same rupees twice.
- **Benchmark return is indicative** on the outcome screen — the comparison is real, the
  benchmark number is not fed from an index.
- **One equity price per instrument.** No bid/offer spread, no intraday prices.
- **Approval rules are visible and editable as data**, which is realistic, but there is no
  rule-editing screen — they are seeded and toggled from the Approval Queue.
