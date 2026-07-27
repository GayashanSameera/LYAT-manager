# ATrad Wealth Management System — Part III: Equity Front Office Operations
## Requirements Analysis & Activity Diagram (Beginner-Friendly Guide)

> **Source document:** `ATrad Wealth_BRD_Equity Front Office_V1.1.docx` (Version 1.1, dated 23/11/2023)
> **Prepared for:** Readers with no trading/finance background who need to understand how Lynear decides what shares to buy or sell for clients, and communicates that to brokers.

---

## 1. Introduction — What Is This Module, In Plain Language?

"Equity" simply means **shares/stocks** of publicly listed companies (traded on the Colombo Stock Exchange, "CSE," based on context in this BRD). The **Equity module** as a whole is split into two halves:

- **Front Office Operations** (this document) — deciding *what* to buy/sell and *sending the order* to a broker. Think of this as "the decision-making and instruction-sending side."
- **Back Office Operations** (a separate document, Part IV) — *confirming* those trades actually happened correctly, reconciling records, and handling exceptions. Think of this as "the verification and bookkeeping side."

### 1.1 Why this distinction matters
A **broker** is a licensed intermediary who actually executes trades on the stock exchange. Lynear (as a wealth manager) doesn't trade directly — it tells a broker what to buy/sell on behalf of its clients, and the broker executes it. The Front Office module is entirely about **preparing and sending that instruction correctly** — including making sure the trade doesn't violate any rule the client has set (this is called **pre-trade compliance**).

### 1.2 The core front-office responsibilities
1. **Trade entry and execution instructions** — deciding what to buy/sell and telling the broker.
2. **Broker/counterparty communication** during execution.
3. **Pre-trade compliance validation** — checking client-specific investment restrictions *before* an order is sent (e.g., "this client refuses to invest in alcohol companies").

---

## 2. Glossary

| Term | Meaning |
|---|---|
| **Portfolio/Fund Manager (PM)** | The person who decides what to invest in for a client, within the client's agreed strategy. |
| **CDS Account** | Central Depository System account — where a client's shares are electronically held; every equity trade settles through one. |
| **Pre-Trade Compliance** | Rules checked *before* a trade happens, to ensure it's allowed (e.g., sector exclusions, maximum % ownership limits). Contrast with post-trade checks, which happen after execution. |
| **Target Allocation** | The percentage of a client's equity portfolio that *should* be invested in a specific share, based on the client's strategy. |
| **Current Allocation** | The percentage *actually* currently invested in that share. |
| **Deviation** | The gap between target allocation and current allocation — this gap is what drives buy/sell decisions. |
| **Pro-Rating** | Splitting one aggregated order (e.g., "buy 100,000 shares total") proportionally across multiple clients based on their individual target amounts, rather than executing it as separate individual orders. |
| **Netting Off** | Cancelling out buy and sell quantities against each other. The BRD explicitly **forbids** this across clients — every client's buy/sell must be tracked separately, never merged into a net figure. |
| **Ticker** | The short code identifying a specific listed company's shares on the exchange (e.g., `SUN.N000`). |
| **Liquidity / Buying Power** | The amount of available cash a client's portfolio has to spend on new purchases. |
| **CSE Freefloat** | The percentage of a company's shares that are freely tradable on the open market (not held by insiders/founders) — sourced from the Colombo Stock Exchange. |
| **Settlement Cycle (T+1, T+3)** | How many business days after a trade it takes for cash/shares to actually change hands. Different counterparties can use different cycles. |

---

## 3. Actors (Roles) Involved

| Actor | Responsibility |
|---|---|
| **Portfolio Manager / Fund Manager (PM)** | Discusses investment preferences with clients, sets asset allocation, approves pre-trade compliance parameters, authorizes final orders. |
| **Front Office – Operations User** | Executes the mechanics of order preparation: entering allocation data, generating deal tables, sending order emails to brokers. |
| **Broker** | External party who receives the order email and executes the trade on the exchange. |
| **Client** | Provides investment preferences and restrictions (indirectly, via the PM) at the start of the process. |

---

## 4. Narrative Walkthrough

1. **After a client is onboarded** and expresses interest in equities, the **PM discusses preferences** with them: which sectors to invest in, any restrictions (e.g., "no alcohol-related companies," "max 5% in any single company"), and the target allocation percentage for equities overall.
2. **The PM sets the overall asset allocation** between Fixed Income and Equity — either by entering the total portfolio value plus percentage splits, or by entering the LKR amounts for each asset class directly.
3. **The system calculates the target allocation for each individual share**, for each client — this can be done one client at a time, for all clients at once, or for a specific pre-defined client group.
   - Important nuance: the **rupee value is what gets saved**; the percentage shown is just a calculator convenience and is *not* itself persisted.
4. **The system compares current holdings against target holdings**, share by share, per client, and calculates:
   - The rupee-value deviation.
   - The last closing price (retrieved automatically).
   - The quantity of shares that need to be bought or sold to close the gap.
5. **Separate emails are prepared for buy orders vs. sell orders** — these are never merged/netted across clients. The system can **aggregate** all the individual buy quantities and all the individual sell quantities, letting the user input one total order size and one transaction price, then **pro-rate** that single executed order back across all the individual clients.
6. **Pre-trade compliance is automatically enforced** at this stage — the system rejects any attempted investment that breaks a client's stated restriction (e.g., sector exclusion or max-ownership limit). PMs cannot override or bypass this validation; a **separate interface** exists just to *manage* compliance rules and view their change history (kept separate from the trading screens so PMs can't quietly weaken a rule while placing an order).
7. **Liquidity is checked before an order is finalized.** If the total value of placed orders exceeds the portfolio's actual available liquidity, the order is rejected once it crosses that threshold — rejections apply in sequence (e.g., if the 6th and 7th orders in a batch are the ones that push past the limit, the PM can choose to let 6 and 7 proceed while cancelling 1 and 2 instead, since order execution isn't strictly first-come-first-served once a threshold is hit).
8. **Once details are filled for all clients, an order email is generated** and sent to the broker. Each stock gets **one email per broker**, containing: CDS Account Number, CDS Account Name, Stock, Quantity, Buy/Sell, and Price (price is typically amended after the broker responds).
9. **The user can view all sent orders** in an interface similar to the current "Lynear Order Execution" screen, with an added Remarks/comment field and filtering by client or by company.
10. **Market data (market cap, turnover, CSE Freefloat) is entered/maintained separately**, sourced from CSE and Bloomberg, updated quarterly by an operations team member.
11. **Settlement cycle differences are tracked per client/counterparty** (e.g., Deutsche Bank = T+1, HNB = T+3) — this affects when cash needs to be available.
12. **At day-end, cash balances and net settlements are recalculated automatically** — this replaces a manual adjustment step Lynear currently performs by hand. Users can also transfer available cash from Fixed Income into Equity as needed.
13. **A full history of order creations and amendments is maintained** for audit purposes.

---

## 5. Activity Diagram

```mermaid
flowchart TD
    Start([Client onboarded and interested\nin equity investment]) --> PMDisc[PM discusses preferences:\nsectors, restrictions, allocation %]
    PMDisc --> SetAlloc[PM sets overall Equity vs\nFixed Income allocation]
    SetAlloc --> TargetCalc[System calculates target allocation\nper share per client]
    TargetCalc --> Compare[System compares current vs target\nallocation and computes deviation]
    Compare --> QtyCalc[System calculates buy/sell\nquantities per client]
    QtyCalc --> ComplianceCheck{Pre-Trade Compliance\nvalidation passes?}
    ComplianceCheck -- Rejected --> Blocked([Investment attempt blocked,\ncompliance detail shown for reference])
    ComplianceCheck -- Passed --> Aggregate[Aggregate Buys and Sells\nseparately — no netting across clients]
    Aggregate --> BulkOrEntry{Bulk entry\nor single client entry?}
    BulkOrEntry -- Single --> DealEntry[Deal entry for one client]
    BulkOrEntry -- Bulk --> BulkEntry[Bulk deal entry\nall or selected clients]
    DealEntry --> LiquidityCheck{Order value within\navailable liquidity?}
    BulkEntry --> LiquidityCheck
    LiquidityCheck -- Exceeds threshold --> RejectPartial[Reject orders exceeding threshold,\nPM may reprioritize which orders proceed]
    RejectPartial --> LiquidityCheck
    LiquidityCheck -- Within limit --> ProRate[Input total order size + price;\nsystem pro-rates across clients]
    ProRate --> GenEmail[Generate order email per broker\nper stock: CDS Acct, Name, Stock,\nQty, Buy/Sell, Price]
    GenEmail --> SendBroker[Send email to broker]
    SendBroker --> ViewOrders[User views sent orders,\nfilter by client/company,\nadd remarks]
    ViewOrders --> History[Order history retained\nfor creations and amendments]
    History --> End([Front Office process complete;\nhands off to Back Office])

    classDef manual fill:#fde3cf,stroke:#c96a2e,color:#5c2c0c;
    classDef system fill:#d8eefe,stroke:#2e73c9,color:#0c2d5c;
    classDef send fill:#f3d8fa,stroke:#8a2ec9,color:#3d0c5c;

    class Start,PMDisc,SetAlloc manual;
    class TargetCalc,Compare,QtyCalc,Aggregate,DealEntry,BulkEntry,ProRate,ViewOrders,History system;
    class SendBroker send;
```

---

## 6. Functional Requirements — Full Traceable List

**ID prefix key:** `EFO` = Equity Front Office.

| ID | Requirement | Actor | Type |
|---|---|---|---|
| EFO-01 | System must support pre-trade compliance assessment as part of onboarding equity clients: sector identification, exclusions (specific stocks/sectors), and target allocation percentage for the equity portfolio. | PM | Functional |
| EFO-02 | System must let the PM manually set overall asset allocation between Fixed Income and Equity, following the percentage split specified in the client's mandate. | PM | Functional |
| EFO-03 | Target share allocation can be set for: a single client, all clients in one action, or all clients belonging to a pre-determined group in one action. | System | Functional |
| EFO-04 | The **calculated rupee value is saved**; the percentage figure is a calculator convenience only and is **not persisted**. | System | Business Rule |
| EFO-05 | System must calculate, per client per share: target investment amount (allocation % × equity allocation in LKR), automatically retrieved last closing price, current invested amount, deviation (%) between current and target allocation, and the rupee-value and quantity of that deviation. | System | Functional |
| EFO-06 | System must automatically calculate the buy quantity and sell quantity needed per client per share. | System | Functional |
| EFO-07 | Separate order emails must be generated for shares to be **sold** vs. shares to be **bought**, per client. | System | Functional |
| EFO-08 | **No netting off** of buy vs. sell quantities is permitted across different clients — every client's position must be tracked and actioned individually. | System | Business Rule |
| EFO-09 | System must aggregate all Buy quantities and all Sell quantities separately across clients. | System | Functional |
| EFO-10 | System must allow entry of one total order size and one transaction price, then **generate a single pro-rated Buy order** (and separately, Sell order) across all relevant clients. | System | Functional |
| EFO-11 | System must prevent a user from selling more shares than a client actually holds for that share. | System | Business Rule |
| EFO-12 | System must automatically **reject** any investment attempt that violates a client's pre-trade compliance restriction (e.g., a stated exclusion such as "no alcohol-based companies"). | System | Business Rule |
| EFO-13 | Pre-trade compliance validation must be **enforceable**, not just advisory, though additional (non-enforced) compliance notes may still be displayed to the user for reference. | System | Business Rule |
| EFO-14 | **PMs must not be able to modify or bypass** pre-trade compliance validations from the trading/order-entry screens. | System | Business Rule |
| EFO-15 | A **separate interface** must exist to amend pre-trade compliance rules and to view the history of changes made to them — kept apart from order entry. | System | Functional |
| EFO-16 | Pre-trade compliance validation must be associated with the specific **ticker** (stock) it applies to. | System | Business Rule |
| EFO-17 | System must support maximum-ownership-percentage restrictions per client per company (e.g., "max 5% of a specific company") and must block further purchases once that limit is reached; additional custom restriction types must also be supportable. | System | Functional |
| EFO-18 | If a target allocation is set to 0 (or left blank), all related cells remain empty — meaning **no funds are invested for that client that day** (this is Lynear's explicit allocation guideline, not a system error). | System | Business Rule |
| EFO-19 | Users must be able to view, in a single consolidated window (for one stock), both the **current portfolio weight** and the **target portfolio weight** across all clients simultaneously. | System | Functional |
| EFO-20 | Deal entry must support both **bulk entry** (multiple/all clients) and **individual entry** (a single client). | System | Functional |
| EFO-21 | When sending order details to a broker, **each stock must be tied to exactly one email per broker** — orders are not to be scattered across multiple emails for the same stock/broker combination. | System | Business Rule |
| EFO-22 | Pro-rated orders: system must determine buying vs. selling opportunity per client by comparing market value against the client's target allocation (e.g., if a client's target is 10% but market value implies more than that target amount, it's a sell signal; less, a buy signal). | System | Business Rule |
| EFO-23 | From the same CDS account, simultaneous buy and sell orders are allowed **on different shares**, but **not** on the same share at the same time. | System | Business Rule |
| EFO-24 | If total placed-order value exceeds the portfolio's available liquidity, orders must be rejected once they cross that liquidity threshold (e.g., 100M available shown, but actual liquidity only 50M — an order of 70M gets rejected once past 50M, meaning 20M of it is rejected). | System | Business Rule |
| EFO-25 | Order rejection normally follows sequence order, but the system must allow amending an order after broker confirmation, and must allow the PM to selectively let later orders (e.g., #6, #7) proceed while cancelling earlier ones (e.g., #1, #2) if that better serves execution needs. | System | Business Rule |
| EFO-26 | The generated broker email must include: CDS Account Number, CDS Account Name, Stock (Company), Stock Quantity, Buy/Sell indicator, and Price (with the explicit expectation that price will often be amended after the broker responds). | System | Functional |
| EFO-27 | System must provide an interface to view target equity portfolio value and liquid cash (buying power) for a client. | System | Functional |
| EFO-28 | System must provide a view of all sent-out orders (similar to the current "Lynear Order Execution" screen) with columns for Account Name, CDS Account, Ticker, Buy/Sell, Quantity, Price, and Remarks, plus filtering by Client and by Company. | System | Functional |
| EFO-29 | System must provide a dedicated **Pre-Trade Compliance** management window, with validations covering: name-based exclusions, sector-based exclusions, and maximum-allowable-shares limits. | System | Functional |
| EFO-30 | System must store and validate **Market Data**: market capitalization and turnover (sourced from CSE), and quarterly-updated Initial Public Floating / "CSE Freefloat" data (sourced from Bloomberg, manually extracted, entered by an operations team member). A dedicated market-data entry screen is required. | Operations | Functional |
| EFO-31 | System must support amending settlement cycle configurations per client, accounting for both the client's GSEC settlement cycle and the general Equity settlement cycle — noting that different counterparties use different cycles (e.g., Deutsche Bank T+1 vs. HNB T+3) and it may vary by client too. | System | Functional |
| EFO-32 | At day-end, net settlement must be **automatically incorporated** into the system, and the opening cash balance for the next day must be **automatically calculated** — replacing the current manual adjustment process. | System | Functional |
| EFO-33 | Users must be able to **transfer available cash from Fixed Income into Equity** as needed. | System | Functional |
| EFO-34 | System must maintain a **history** of all order creations and amendments for the Front Office process, viewable by users (replacing the current deal-entry-system-only history). | System | Functional |

---

## 7. Screen-Level (Interface) Requirements

The BRD explicitly notes these interfaces are **samples only**, meant to convey workflow, not exact field layouts — expect them to change after technical discussion.

| Interface | Options Provided | Description |
|---|---|---|
| **Pre-Trade Compliance Validation Screen** | Add validations with calculations; add other compliance notes as comments; amend pre-trade compliance | Enforced validations plus a reference-only comments area; "Update" action changes the comment text specifically. |
| **Market Data Entry Screen** | Data Entry option; Update option | Enter market cap/turnover from CSE with validation; quarterly "Update" action for refreshed data. |
| **Equity Settlement Cycle Update Screen** | Add & validate settlement cycles; update settlement cycles | Amendments based on client's GSEC and Equity settlement cycles; a holiday calendar is maintained to correctly identify trade days. |
| **Asset Allocation – Data Entry Screen** | Data entry for asset allocation | Two input scenarios: (1) Total portfolio value + % to equity + % to FI → system outputs LKR splits; (2) direct LKR entry for Equity and FI allocations. |
| **Target Allocation Screen** | Insert target allocation | Where per-share target allocation is entered. |
| **Allocation Summary Screen** | Display allocation based on target | Shows order calculations derived from target allocations; user can select any prospective transaction to jump into the Deal Entry screen. |
| **Deal Entry – Equity Screen** | Deal entry (single client); bulk entry (all/selected clients); amend deal entries; view trade executions; automatic email generation | The central working screen for front-office trade instructions. |
| **View Trade Execution** | (accessed from Deal Entry screen) | Shows sent-out orders: Account Name, CDS Account, Ticker, Buy/Sell, Quantity, Price, Remarks, Broker — filterable by Client and Company. |
| **View History – Front Office Screen** | View History | Shows all order creations and amendments for audit purposes. |

---

## 8. Business Rules Summary (Quick Reference)

1. **Rupee value is authoritative** — percentages are calculator conveniences only, never saved as the source of truth.
2. **No cross-client netting** — every client's buy/sell activity is tracked and actioned individually, even when orders are pro-rated together for broker execution.
3. **Pre-trade compliance cannot be bypassed by a PM** — enforcement happens automatically at the system level, with a separate, auditable interface for managing the rules themselves.
4. **Liquidity caps orders hard** — once a batch of orders crosses the available liquidity threshold, further orders in that batch are rejected, with PM discretion on which specific orders proceed versus get cancelled.
5. **One email per broker per stock** — order communication is structured to avoid duplicate or fragmented broker instructions.
6. **Same CDS account can buy and sell simultaneously — but never the same share at the same time.**

---

## 9. Open Questions / Points Explicitly Flagged in the BRD

- The exact email formats (auction orders vs. secondary market, etc. — though this note applies more directly to Fixed Income, similar exact-format specification is implied here for broker order emails) are subject to confirmation.
- The precise UI field layouts for every interface listed in Section 7 are explicitly marked as **samples subject to change** pending technical team discussion.
- Whether market data updates (CSE Freefloat, etc.) should be automated or remain a manual quarterly task is an open question for the technical team to decide.

---

## 10. Document Traceability

| Attribute | Value |
|---|---|
| Source BRD | ATrad Wealth_BRD_Equity Front Office_V1.1.docx |
| Source Version | 1.1 |
| Source Date | 23/11/2023 |
| Source Author | Inoshika Herath (Senior Business Analyst) |
| Source Approver | Praveen De Silva (Associate Director) |
| This summary prepared | 22/07/2026 |
| Scope confirmed in source | In-scope: Equity Module – Front Office Operations. Back Office Operations covered in a separate BRD (see document 04 in this set). |
