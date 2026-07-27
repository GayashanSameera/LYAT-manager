# Domain Glossary & Concepts — A Beginner's Guide

> **Who this is for:** anyone new to wealth-management / capital-markets software who is reading
> the other five requirement documents and keeps hitting terms like *CDS Account*, *T-Bond*,
> *maker-checker*, *DVP*, *haircut*, or *TTR reconciliation* and thinking "…what does that even
> mean, and why does the system need it?"
>
> This document does **not** add new requirements. It explains, in plain language, the words the
> other documents assume you already know. For each concept: **what it is → why it exists → how
> the platform handles it.** Read this alongside `00-platform-overview.md`.
>
> **Context:** this is a **Sri Lankan** platform, so the market institutions referenced are the
> Colombo Stock Exchange (**CSE**), the Central Bank of Sri Lanka (**CBSL**), and Sri Lankan ID
> types (NIC/Passport/BRN). Amounts are in Sri Lankan Rupees (LKR).

---

## 0. First, the big picture — what kind of software is this?

Iron One (ATrad) is a **back-office platform for a wealth-management firm**. A wealth-management
firm invests *other people's money* (its clients') into shares, government bonds, unit trusts,
etc., on their behalf, and charges a fee for doing it.

"Back-office" is the key phrase. In any financial firm there are three layers:

| Layer | Who / what | What they do | In this platform |
|---|---|---|---|
| **Front office** | Relationship Managers, Portfolio Managers | Talk to clients, decide what to buy/sell | Deal entry, allocation planning |
| **Middle office** | Compliance, Risk | Check the rules are followed | Pre-trade compliance, approvals |
| **Back office** | Operations, Settlements | Make the trade *actually happen* and keep the records straight | Reconciliation, settlement, EOD, reporting |

So this system is mostly about **record-keeping, control, and settlement plumbing** — not a flashy
trading app. That's why so much of it is lists, approvals, reconciliations, and configuration.

---

## 1. The question you actually asked: does the system *really* open accounts?

You noticed onboarding steps called **"Custodian Account Creation," "CDS Account Creation,"
"GSEC Account Creation,"** and **"Fund Transfer Accounts,"** and asked: *is the software literally
creating an account at those institutions?*

**Short answer: almost certainly no — it is recording accounts that were opened elsewhere.**

Here's the distinction, because it matters a lot:

- **Opening a real account** (at a bank, at the stock exchange's depository, at the Central Bank)
  is a legal/regulatory act. It involves paperwork, KYC checks, signatures, and the *external*
  institution's own systems. A back-office platform does **not** have the authority to reach into
  a bank and mint a new account.
- **What "…Account Creation" means here** is: *creating a record inside this platform that says
  "this client owns this external account, here is its number, here is which institution it sits
  at."* Once that record exists, the platform can settle trades against it, move cash to/from it,
  and report on it.

Think of it like adding your bank card to a shopping app. The app didn't open your bank account —
you did that at the bank. The app just **stores the details so it can pay through it.**

> ⚠️ **Honest caveat:** the requirement docs flag (issue **ISS-G-01**) that onboarding steps 2–13,
> including all three account-creation steps, have **no field-level specification** — nobody wrote
> down exactly what fields these screens capture. So the *interpretation above is the industry
> norm*, but it should be **confirmed with whoever built the screens.** It is possible (less
> commonly) that one of these steps calls an external system's API to trigger a real account
> opening. That's precisely the kind of thing ISS-G-01 says needs to be nailed down.

The four "account" steps, and what each external account is *for*:

| Onboarding step | The external account it records | Why the client needs it |
|---|---|---|
| **Fund Transfer Accounts** | The client's ordinary **bank account(s)** | So cash can move in (funding) and out (withdrawals) |
| **Custodian Account** | An account at a **custodian bank** that safe-keeps the client's assets | A custodian holds securities/cash on the client's behalf and settles trades — required for institutional investing |
| **CDS Account** | The client's account in the **Central Depository System** (run by the CSE) | Shares in Sri Lanka are held electronically in the CDS; you cannot buy/sell listed equity without one |
| **GSEC Account** | The client's **Government Securities** account (CBSL's LankaSecure system) | Government bonds/bills (T-Bonds, T-Bills) are held here, separate from shares |

**Why the platform bothers to store all four:** different asset types settle through different
pipes. Equity settles through the CDS; government securities settle through the CBSL's GSEC
system; cash moves through ordinary banks; and a custodian ties it together. To settle a trade the
back office must know *which account of the client's* the securities/cash land in. No account
record → the platform literally can't tell the settlement system where to deliver.

---

## 2. Who's who — the people (actors)

The docs name a lot of roles. They're job functions, not necessarily different people (one person
can hold several).

| Role | Plain meaning | What they do in the system |
|---|---|---|
| **Client** | The customer whose money is invested | Is onboarded; owns portfolios; doesn't log in here |
| **Relationship Manager (RM)** | The client's main point of contact | Onboards clients, views client summaries |
| **Portfolio Manager (PM)** | Decides the investment strategy for a portfolio | Sets target allocations, initiates deals |
| **Dealer / Operations user** | Executes and processes trades | Deal entry, reconciliation, uploads |
| **Approver / Checker** | A second person who signs off | Approves/rejects requests (see maker-checker) |
| **Compliance user** | Enforces rules/regulations | Risk & pre-trade compliance gates |
| **Administrator / System Admin** | Configures the platform | Users, counterparties, instruments, fees, settings |

---

## 3. The client lifecycle — onboarding & approval

### Onboarding (the 13-step stepper)
**What:** a guided, multi-screen wizard to take a brand-new client from "prospect" to "ready to
invest." **Why it's so long:** investing someone's money legally requires identity checks,
signed agreements, risk profiling, compliance sign-off, external accounts, and a portfolio to hold
everything — you can't skip these. **How:** each step is saved as you go; the whole thing can be
paused ("Initialized" = saved but incomplete) and resumed; only when every mandatory step is done
can it be sent for approval.

### Key onboarding words

- **KYC ("Know Your Customer")** — not named directly but it's what steps like Client Registration,
  Risk & Compliance, and ID capture *are*: the legally required checks on who a client is and
  whether it's safe/legal to do business with them (anti-money-laundering, sanctions, etc.).
- **Client Risk & Compliance / Pre-Trade Compliance** — *gates.* "Gate" = a check that must pass
  before you're allowed to proceed. Risk & Compliance decides *whether the client can invest at
  all*; Pre-Trade Compliance decides *whether a specific trade is allowed* (e.g. not over-exposed
  to one sector).
- **Nominee** — a person legally designated to receive the client's assets (e.g. on death). Optional.
- **Counterparty (in onboarding)** — the specific banks/brokers/institutions *this client* is
  allowed to trade with. (General counterparties are set up in Admin; this step links some to the
  client.)
- **Portfolio** — the "container" that actually holds a client's investments. A client can have
  more than one (e.g. "Retirement", "Growth"). **Everything downstream — deals, valuations,
  reports — hangs off a portfolio, not directly off the client.**
- **Portfolio Fee Assignment** — attaching a fee schedule (from Admin → Fee) so the firm knows
  what to charge this portfolio.

### Approval terms

- **Maker-checker** *(the single most important control concept in the whole platform)* —
  **What:** the person who *creates/changes* something (the "maker") can never *approve* it; a
  different person (the "checker") must approve before it takes effect. **Why:** it prevents fraud
  and honest mistakes — no single person can move money or change critical data unchecked. It's a
  banking-industry standard. **How:** you fill a form and click *Send to Approval* / *Submit*; the
  request lands in an **approval queue**; an approver opens it, reviews every field, and clicks
  **Approve** or **Reject**. Only on Approve does the change become real.
- **Approval queue** — the list of things waiting for a decision. States: **Requested →
  Pending → Approved / Rejected → Completed** (Completed is read-only history).
- **"Qualified" / "Initialized" (client states)** — *Initialized* = saved but not yet approved
  (work in progress). *Qualified* = approved and investable.
- **"Active / Inactive" (status)** — separate from approval. Records here are **never truly
  deleted** — they're set Inactive so history stays intact. (This is the CC-04 rule.)

---

## 4. Asset classes — the *kinds of things* you can invest in

The platform handles three broad asset classes. This is the vocabulary that dominates the
Investment Management doc.

### 4.1 Equity (shares / stocks)
**What:** part-ownership of a listed company (e.g. shares of "Asia Asset Finance PLC" on the CSE).
**Key terms:**
- **Stock / Security / Ticker** — the tradable company share. "Security" is the umbrella word for
  *any* tradable financial instrument (shares, bonds, etc.); "ticker" is its short code
  (e.g. `AAF.N0000`).
- **Buy / Sell (Transactional Type)** — direction of the trade.
- **Broker** — the licensed firm that actually executes the trade on the exchange for you. You
  can't trade directly on the CSE; you go through a broker.
- **CDS Account** — (see §1) where the shares are held.

### 4.2 Fixed Income (FI) — bonds, bills, deposits
**What:** you lend money and get paid interest, instead of owning a piece of a company. Called
"fixed income" because the return is largely known in advance. This platform supports five FI
products:

| Product | Plain meaning |
|---|---|
| **T-Bill (Treasury Bill)** | A **short-term** (≤1 year) loan to the government. Sold at a discount; no periodic interest — you buy for less than face value and get face value at maturity. |
| **T-Bond (Treasury Bond)** | A **long-term** (>1 year) loan to the government that pays periodic interest ("coupons"). |
| **Savings / Fixed Deposit** | Money placed with a bank/finance company at an agreed interest rate. |
| **Commercial Paper (CP)** | A short-term loan to a *company* (not the government). |
| **Securitization** | An investment backed by a bundle of underlying assets (e.g. a pool of loans) packaged into a tradable instrument. The most structurally complex FI product here. |

**Fixed-income vocabulary you'll keep seeing:**
- **Face Value / Par Value** — the amount the bond will be worth at maturity (what you get back).
- **Yield** — your effective annual return %, given the price you paid. (For a discount instrument
  like a T-Bill, yield is how the price is quoted.)
- **Coupon** — the periodic interest rate a bond pays (e.g. a "7% coupon" T-Bond).
- **YTM (Yield to Maturity)** — the total return if you hold the bond to the end, accounting for
  price paid, coupons, and face value. A standard way to compare bonds.
- **Maturity / Maturity Date** — when the loan ends and principal is repaid.
- **Tenure / Term** — how long until maturity.
- **ISIN (International Securities Identification Number)** — a globally-unique 12-character code
  for a security (like a barcode for a bond/share). **Why it matters:** it removes ambiguity about
  *exactly* which instrument a trade refers to. (Issue ISS-A-07 flags that this column is blank in
  the build even though it's mandatory — a real gap.)
- **Day Count (e.g. "Actual/365")** — the convention for how interest is calculated across a
  period. Different conventions give slightly different interest; it must be stated explicitly.
- **Face Value vs Settlement Value vs Maturity Value** — *Face* = redemption amount; *Settlement
  Value* = cash you actually pay/receive now to settle the trade; *Maturity Value* = total you'll
  receive at the end. (Note: "Settlment Value" is misspelled in the UI — issue ISS-I-04.)
- **Haircut** — a **safety discount** applied to the value of collateral. If a bond worth 100 is
  used as collateral with a 12% haircut, it's only *counted* as worth 88, to protect the lender if
  prices move. In this platform, haircuts are configured in bands by the asset's remaining years
  (Admin → Asset Configurations → Haircut Configuration).
- **Repo (Repurchase Agreement)** — a short-term loan secured by securities: you "sell" a security
  and agree to buy it back later at a slightly higher price (the difference is the interest). Shows
  up as a counterparty *service type* and in tax config.

### 4.3 Unit Trust (UT)
**What:** a pooled fund — many investors' money is combined and managed together; each investor
owns "units." (Elsewhere called a mutual fund.)
- **NAV (Net Asset Value)** — the per-unit value of the fund = (total fund assets − liabilities) ÷
  number of units. Recalculated regularly; it's the price at which units are bought/sold.
- **Fund** — the specific unit trust product (set up in Admin → UT Fund Creation).
- **Internal Transfer** — moving units from one client's account to another *within the same fund*
  (the only UT screen actually built — see ISS-G-05).

---

## 5. Doing a trade — the deal lifecycle

- **Deal** — one buy/sell transaction (of any asset type). The platform assigns each an
  auto-generated **Deal ID**.
- **Deal Bucket** — a "shopping cart" for deals: you stage several deals, then submit them
  together. Nothing is committed until you submit.
- **Buying Power** — how much cash the client/portfolio has available to buy with. Prevents buying
  more than the client can pay for. (Issue ISS-I-03: it shows "0" before a client is picked, which
  is misleading — should say "select a client first.")
- **Better Price (e.g. "Equal")** — an instruction about acceptable execution price: e.g. "only
  execute at this price or better." Documents the PM's intent to the dealer/broker.
- **Settlement Date / "T+3" / "T+n"** — **When money and securities actually change hands**, which
  is *not* the same day you agree the trade. "T" = trade date; "T+3" = three business days later.
  **Why the gap exists:** it takes time for the back office/custodian/depository to move cash and
  securities. Different products settle on different timelines (equity often T+3, some FI on T or
  T+1). This is a core back-office concept — most of the "settlement" machinery exists to make the
  T+n handoff happen correctly.
- **Instruction / "Instruction_Sent"** — after a deal is approved, the platform generates a formal
  **instruction** (an email/letter) telling the broker or counterparty to execute/settle. The deal
  status moves to `Instruction_Sent`.
- **DVP / RVP** — settlement instruction types for government securities:
  - **DVP (Delivery Versus Payment)** — deliver the security *only if* payment happens
    simultaneously (used when **buying** — you pay, you get the bond, at the same instant).
  - **RVP (Receive Versus Payment)** — receive payment *only if* the security is delivered
    simultaneously (the mirror image, used when **selling**).
  - **Why:** these prevent one side handing over value without getting the other side — no "I paid
    but never got the bond" risk. It's the settlement world's fundamental safety mechanism.
- **DFT Sheet / Placement Sheet** — operational preparation/review documents produced during FI
  settlement (their exact content isn't specified — see the docs). Treat them as settlement
  paperwork the back office generates.

---

## 6. Reconciliation — the back-office heartbeat

**What "reconciliation" means in general:** comparing *two independent records of the same thing*
and resolving any differences. **Why:** the firm's own record of a trade and the broker's/
custodian's record of that same trade must match exactly — if they don't, someone's numbers are
wrong and money/securities could be lost or misallocated. Catching that is a core back-office duty.

- **TTR Reconciliation** — comparing the firm's intended equity order (**PM Order**: what quantity
  and price the PM wanted) against what the **Broker actually executed** (quantity + average
  price), and computing the **Variance** (the difference). "TTR" is the trade/execution feed used
  for this matching. If they match → approve; if they don't → **Trade Rejection Processing**.
- **Custody Reconciliation** — comparing what the *broker* says was executed against what the
  *custodian* says it received/holds. Another independent cross-check, one layer further down the
  settlement chain.
- **Variance** — simply "the difference between the two sides." Zero variance = a clean match.
- **File Upload (in reconciliation)** — brokers/custodians send data as files (spreadsheets); the
  platform ingests them to reconcile automatically instead of typing every row by hand.

---

## 7. End-of-day & batch processing

- **End Process / EOD (End of Day)** — **What:** a controlled batch run, usually at day's end,
  that finalizes the day's activity: updates positions, recalculates valuations, rolls statuses
  forward, produces logs. **Why:** many things are only correct once the whole day's trades are
  in — you can't value a portfolio mid-stream. So the firm "closes the books" for the day in one
  governed run. **How:** you pick a Process Type (Equity / FI / …), a period, and a date, optionally
  scope it to one client/portfolio, and run it. Some process types must be *approved* before they
  execute, and pending approvals/reconciliations can **block** a run until they're cleared.
- **Recalculate (Investment Allocation)** — a smaller, on-demand version: refresh a client's
  target-vs-current allocation numbers from the latest holdings. Until you do, the screen warns
  "Previous day's data used."

---

## 8. Valuation — what is everything worth *right now*?

- **Valuation** — assigning a current monetary value to each holding and to the whole portfolio.
  Needed for reports, fees, and allocation decisions.
- **MTM (Mark to Market)** — valuing a holding at its *current market price* rather than what was
  paid for it. E.g. "M2 — MTM based on CBSL Price data" means: value this bond using today's CBSL
  price. **Why:** so the portfolio's value reflects reality, not stale purchase prices.
- **Security Valuation (Admin screen)** — where you map *each asset type* to *which valuation
  method* it should use. (Issues ISS-A-09/10/11 flag real bugs here: a broken date, duplicate
  mappings, and stale form state.)
- **Pricing Date** — the "as of" date a valuation was taken.
- **Market Data (the gap)** — the price/yield/rate feed that valuation depends on. In this
  platform it's an empty module (ISS-G-06) — a notable blind spot, since valuations and pricing
  can't be trusted without a known source.

---

## 9. Fees & taxes — how the firm and the government get paid

- **Fee Category → Fee Schedule → Fee Slab** — a three-level structure:
  - **Category** = a named fee plan (per asset class/instrument).
  - **Schedule** = a *date-effective* version of that plan (Start/End dates) — so fees can change
    over time without losing history.
  - **Slab** = a tier: "for amounts from X to Y, charge this fix amount + this rate %." Bigger
    trades often get a lower %. This is just **tiered pricing**.
- **Fix vs Rate(%)** — a fee can be a flat amount ("Fix"), a percentage of the trade ("Rate"), or
  both.
- **WHT (Withholding Tax)** — tax deducted *at source* (before the client receives interest/income)
  and remitted to the government. Each FI asset type maps to a WHT rule (Admin → Tax → WHT).
- **VAT / SSCL** — Sri Lankan taxes. VAT = Value Added Tax; **SSCL** = Social Security Contribution
  Levy (a Sri Lankan turnover-based levy). Configured under Tax.
- **Brokerage** — the broker's commission for executing an equity trade.
- **CSE_Fee / SEC_CESS / Govt_Cess** — statutory trade charges on CSE equity transactions
  (exchange fee, Securities & Exchange Commission cess, government cess). These are small
  regulatory levies added to each trade. (The docs note these internal-looking names leak into
  user-facing reports — ISS-G-10.)

---

## 10. Configuration / master-data terms (the Admin module)

**"Master data"** = the reference/lookup data everything else depends on (the list of clients,
brokers, instruments, fees…). It's set up once and reused everywhere. The recurring rule (CC-11)
is that dropdowns only ever show **active** master records.

- **Counterparty** — any external institution the firm transacts *with* (a bank, a broker, a
  finance company). "Counter-party" literally = the other party to a deal. Each can have
  **Services** (what you do with them, e.g. Repo) and **Branches**.
- **Instrument / Instrument Master** — the central catalogue of every tradable security (shares,
  bills, bonds…). Every deal-entry screen picks from this. Also called the "security master."
- **Instrument Status (the numeric code 1, 9…)** — an internal status code whose meaning isn't
  labeled anywhere in the UI (ISS-A-08) — you'd need a legend to know what "9" means.
- **Strategy** — a named investment approach (e.g. "Short Term FI") that can be assigned to
  portfolios. Changes are version-tracked in a History view.
- **Client Group Code** — a label to segment/group clients (and tie users to sets of clients).
- **Rating Agency / Agency Rating / Internal Rating** — creditworthiness grades. An external
  **rating agency** (e.g. Fitch) gives an **agency rating** (like "AA−"); the firm may also keep
  its own **internal rating**. Used to assess counterparty risk.
- **Exchange / Sector / Board** — how equities are categorized: which **exchange** they trade on
  (CSE), which industry **sector**, which market **board**.
- **Trade Compliance (Sector/Stock restriction)** — a *live control*: mark a sector or stock as
  "disable buy" and the platform **blocks** new purchases of it. Not just reference data — it
  actually stops trades.

---

## 11. Cross-cutting / technical terms

- **NIC / Passport / BRN** — Sri Lankan identity types: **NIC** = National Identity Card (people);
  **Passport**; **BRN** = Business Registration Number (companies).
- **SWIFT Code** — a standard international bank identifier (for cross-border payments). Optional
  on counterparties.
- **SMTP / TLS (Email Settings)** — the plumbing for the platform to *send emails* (instructions,
  approval notifications). **SMTP** = the email-sending protocol; **Port/Host** = where to send;
  **TLS** = encryption. This is purely infrastructure config. (ISS-A-13 flags port defaulting to
  `0`, which is not a valid port.)
- **Activity Log / Audit / Audit Trail** — an immutable record of *who did what, when*. **Why:**
  in finance you must be able to prove after the fact who moved money or changed a rule
  (regulatory requirement + fraud defense). The platform writes a log entry for every significant
  action; logs are read-only and never editable.
- **Email Log** — a record of every email the platform sent (with success/fail status).
- **Empty state / instructional chip** — the little "CLIENT IS NOT SELECTED" / "No Records Found"
  messages. **Why they're specified so carefully:** a blank screen is ambiguous (is it loading? is
  it broken? is there genuinely no data?), so every screen must say *which* it is.
- **Effective-dated / date-effective** — a record that is only valid between a start and end date
  (fees, schedules). Lets rules change over time while old transactions still resolve against the
  rule that applied *then*.

---

## 12. A worked example — following one client end-to-end

To tie the vocabulary together, here's the journey of a hypothetical client, "Client X":

1. **Onboarding.** An RM adds Client X: captures identity (**NIC**), runs **KYC**/compliance
   gates, uploads the signed **agreement**, records Client X's **bank account** (Fund Transfer),
   their **custodian**, **CDS**, and **GSEC** account numbers (all opened *externally* — the
   platform just stores them), creates a **portfolio**, and assigns a **fee** schedule.
2. **Approval.** The RM (maker) clicks *Send to Approval*. A different person (checker) reviews and
   **approves** → Client X becomes **Qualified / Active**.
3. **Funding.** Client X wires money in; the back office records a **Cash Transfer (Deposit)**
   against the custody account; it too is approved via **maker-checker**.
4. **Planning.** The PM opens **Investment Allocation**: Client X should be 60% equity, 40% FI. The
   **Incremental Value** column shows how much to buy to hit those targets.
5. **Trading.** The PM enters an **equity Deal** (buy shares via a **Broker**), stages it in the
   **Deal Bucket**, submits. Approved → the platform generates a **broker instruction**
   (`Instruction_Sent`).
6. **Settlement & reconciliation.** On **T+3** the trade settles. The back office runs **TTR
   Reconciliation** (did the broker execute what the PM ordered?) then **Custody Reconciliation**
   (does the custodian hold what the broker executed?). Clean **variance** → approved.
7. **Valuation & EOD.** At day's end the **End Process** runs: positions update, holdings are
   **marked to market**, statuses roll forward, everything is **logged**.
8. **Reporting.** The RM pulls a **Portfolio Valuation Report** to show Client X what their
   portfolio is worth today.

Every one of those bold terms is defined above — and every money-moving step passed through
**maker-checker** and left an **audit** trail. That, in one paragraph, is what this platform is.

---

## 13. Quick-reference: the acronyms in one table

| Acronym | Stands for | One-line meaning |
|---|---|---|
| **RM** | Relationship Manager | Client's main contact |
| **PM** | Portfolio Manager | Sets investment strategy |
| **CDS** | Central Depository System | Where CSE shares are held electronically |
| **GSEC** | Government Securities | Account/system for T-Bills & T-Bonds |
| **CSE** | Colombo Stock Exchange | Sri Lanka's stock exchange |
| **CBSL** | Central Bank of Sri Lanka | Issues govt securities; price source |
| **KYC** | Know Your Customer | Legally-required client due diligence |
| **FI** | Fixed Income | Bonds/bills/deposits (interest-earning) |
| **UT** | Unit Trust | Pooled fund; investors own "units" |
| **T-Bill / T-Bond** | Treasury Bill / Bond | Short / long-term govt loans |
| **CP** | Commercial Paper | Short-term company loan |
| **ISIN** | Int'l Securities ID Number | Unique code per security |
| **YTM** | Yield to Maturity | Total return if held to end |
| **NAV** | Net Asset Value | Per-unit value of a unit trust |
| **MTM** | Mark to Market | Value at current market price |
| **TTR** | (trade/execution recon feed) | Broker-execution reconciliation |
| **DVP / RVP** | Delivery / Receive vs Payment | Safe simultaneous settlement |
| **DFT** | (settlement prep sheet) | FI operational paperwork |
| **EOD** | End of Day | Day-close batch process |
| **WHT** | Withholding Tax | Tax deducted at source |
| **VAT / SSCL** | Value Added Tax / Social Security Contribution Levy | Sri Lankan taxes |
| **NIC / BRN** | Nat'l Identity Card / Business Reg. Number | Sri Lankan ID types |
| **SWIFT** | (bank identifier code) | International bank ID |
| **SMTP / TLS** | Email protocol / encryption | Email-sending infrastructure |
| **CC-xx** | Cross-Cutting requirement | Platform-wide rules (see overview doc) |

---

### Where to go next
- Big picture & module map → `00-platform-overview.md`
- The screens themselves, field by field → `01`…`04`
- What's broken or undefined (incl. the account-creation ambiguity, ISS-G-01) →
  `05-issues-gaps-register.md`
</content>
</invoke>
