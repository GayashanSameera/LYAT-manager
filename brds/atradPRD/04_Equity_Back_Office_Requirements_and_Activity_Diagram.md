# ATrad Wealth Management System — Part IV: Equity Back Office Operations
## Requirements Analysis & Activity Diagram (Beginner-Friendly Guide)

> **Source document:** `ATrad Wealth_BRD_Equity Back Office_V1.1.docx` (Version 1.1, dated 29/11/2023)
> **Prepared for:** Readers with no trading/finance background who need to understand how Lynear verifies that trades were executed correctly, reconciles them against broker and custodian records, and closes out the daily equity books.

---

## 1. Introduction — What Is This Module, In Plain Language?

Recall from the Front Office document (Part III): the **Front Office** decides what to buy/sell and sends the order to a broker. The **Back Office** — this document — picks up from there. Its job is to answer: **"Did the broker actually do what we asked, correctly?"** and then to update all the internal records (portfolios, cash, fees) to reflect what really happened.

### 1.1 The core back-office responsibilities
- **Day-end verification** — checking that broker-reported trades match what was instructed.
- **Trade reconciliation** — comparing instructed trades, executed trades, and custodian records against each other.
- **Deal amendment/cancellation management** — handling changes or cancellations to orders, both before and after execution.
- **Exception handling** — dealing with anything that doesn't match cleanly (wrong price, wrong quantity, missing trade, etc.).
- **Communication with brokers and custodians** to keep reconciliation smooth.

### 1.2 Why this matters
Without a rigorous back office, a broker could execute a trade at the wrong price or quantity and nobody would notice until it was too late to fix. This module is essentially the **quality control and bookkeeping layer** for every equity trade Lynear makes on behalf of clients.

---

## 2. Glossary

| Term | Meaning |
|---|---|
| **TTR** | Trade/Transaction Report — a file the broker sends listing all trades executed that day. Two formats currently exist: an old format from "JKCS" and a newer format; the system must support both. |
| **Reconciliation** | The process of comparing two independent records of the same events (e.g., what was instructed vs. what was actually executed vs. what the custodian confirms) to make sure they agree. |
| **Exception** | Any mismatch found during reconciliation — e.g., a trade executed at a different price or quantity than instructed. |
| **Custodian Report** | A report from the bank holding the client's securities, used as an alternative or supplementary source of truth when a broker's TTR isn't available. |
| **Rolling / Roll Portfolio** | The daily process of updating each portfolio's holdings and valuations by combining yesterday's closing balance, today's transactions, and any corporate actions. |
| **Mark-to-Market (M2M)** | Valuing a security at its current market price rather than its original purchase price. |
| **Corporate Action** | An event initiated by a company that affects shareholders — e.g., Cash Dividend, Scrip Dividend (shares instead of cash), Rights Issue, or a Stock Split. |
| **CDS Account** | (Same as previous documents) — the account where a client's shares are electronically held. |
| **Fee Table** | Internal record specifying fees applicable per client, per portfolio, per day — used to compute portfolio valuations correctly. |
| **Price Violation** | An exception where the executed trade price differs unacceptably from the instructed price. |
| **Quantity Violation** | An exception where the executed trade quantity differs from the instructed quantity. |

---

## 3. Actors (Roles) Involved

| Actor | Responsibility |
|---|---|
| **Portfolio Manager / Fund Manager (PM)** | Approves or rejects orders after execution if a violation/exception is flagged; monitors a dashboard of exceptions. |
| **Back Office – Operations User** | Uploads and processes TTR files, performs reconciliation, handles exceptions, generates reports, initiates the daily portfolio rolling process. |
| **Broker** | Sends TTR files reporting executed trades; receives cancellation/amendment notifications. |
| **Custodian** | Provides custodian reports used to cross-check trades, especially when a broker doesn't send a TTR. |

---

## 4. Narrative Walkthrough

1. **The back-office process begins when TTR files are received** from brokers (typically at end of day). The back-office user downloads these files (via email) and **uploads** them into the system, following a required naming convention: `TTR YYYY-MM-DD-Broker-UI/HY-2`.
2. **Two TTR formats must be supported**: the older JKCS format and the newer format. There are also **two separate TTR streams** — one for clients with special requirements and one for regular clients — because Lynear can have multiple equity portfolios per client, each tied to the same CDS account but requiring individual mapping.
3. **The uploaded TTR is converted to Excel format** for verification, checking trade dates, settlement dates, and identifying any cancelled trades. Cancelled trades are flagged with a value of "2" (valid trades = "1") — cancelled trades do not incur fees but are still retained in the system for tracking.
4. **Settlement date handling**: settlement dates are picked from the TTR itself, since trades can settle on T+1 or T+3 and the system has no independent way to calculate this. The old-format TTR doesn't even include a settlement date, so the system needs to accommodate that gap.
5. **Cost verification is automated** — brokerage fees and other costs are checked automatically by the system rather than manually.
6. **Reconciliation against instructions begins.** The system compares what was instructed (the PM's order) against what the broker actually executed, and proactively flags exceptions with clear, human-readable messages:
   - Traded more than instructed → *"Traded 1111 more than instructed."*
   - Traded exactly as instructed → *"OK."*
   - Traded less than instructed → *"Traded -2222 less than instruction."*
   - Not executed at all → *"Did not execute the trade."*
   - Price matches → *"OK."* Price differs → *"Price violation."*
7. **Split trades are handled with average pricing.** If a broker executes the same stock in multiple pieces at different prices (e.g., 500 shares at one price, 250 at another), the system averages the price to determine whether a violation occurred; if a violation is found, **all** the split pieces get flagged.
8. **Trades executed without any prior instruction are allowed to exist** (they're just not linked to a deal entry), but they still need reconciling — handled through a separate report organized by counterparty, checking executed trades against custodian reports and highlighting any quantity discrepancies.
9. **Brokerage/fee reconciliation is automated** — currently there's no reconciliation process for brokerage charges at all; the new system calculates these automatically and compares them against Lynear's manual calculations.
10. **The PM reviews flagged exceptions on their dashboard** and can **approve or reject** orders — even after execution — including **bulk approve/reject** across multiple flagged items, with an optional comment field.
11. **If the PM rejects a trade, the back-office team is notified** and must manually communicate the rejection to the custodian (this step is deliberately **not automated** — a human decision is required to formally notify the custodian).
12. **When broker TTRs are missing entirely**, the operations user reconciles using custodian reports instead — noting that custodian report formats vary (TTR-style, Excel, or in some cases nothing at all, requiring manual portal lookups).
13. **Order Cancellation and Amendment**: individual orders (even for the same stock) can be cancelled independently without affecting others. PM, front office, or back office can flag orders for cancellation (Lynear to decide which department owns this — the BRD suggests: back office identifies problem orders, front office executes the rejection). Cancelling or amending an order triggers an automatic email notification. **Amendments are only allowed before execution** — after execution, the only path is approval or rejection as an exception, never a direct amendment. Every order gets a unique tracking ID.
14. **Once reconciliation completes**, the system notifies staff and shows any remaining pending transactions.
15. **Values, fees, and corporate actions are updated.** The standard daily workflow is: upload TTR → reconcile (noting custodian reconciliation may lag a day) → update market price and corporate actions → **roll** the portfolio immediately (without waiting for PM approval) → update values and fees. Corporate actions supported: **Rights, Cash Dividend, Scrip Dividend, Splits.** For dividends, expected share/cash calculations vary by tax treatment; cash and scrip dividend calculations differ from each other, and Lynear must supply the exact calculation logic. Expected share quantities are cross-checked against receivables at day-end.
16. **The equity "rolling" process runs**: start from yesterday's balance, add today's transactions, apply corporate actions, recalculate total cost and average cost/price, and determine the closing balance. Three distinct button actions exist:
    - **Roll Portfolios and Mark-to-Market** — full recalculation including security valuation.
    - **Update Portfolio Value and Fees** — recalculates fees per portfolio based on daily values.
    - **Update Fees Only** — reapplies fee rates if rates changed, without a full roll.
    - Rolling can be scoped to a specific Portfolio ID, or applied to all clients if no ID is given.
17. **At day's end, reports historically went to the PM manually** (transaction summaries, portfolio summaries); in the new system this manual step is **eliminated** because PMs can access reports directly and allocations are calculated within the system itself.
18. **Portfolio valuation** is computed using the fee tables (per client, per day, per portfolio).

---

## 5. Activity Diagram

```mermaid
flowchart TD
    Start([TTR files received from broker\nvia email]) --> Upload[Back Office uploads TTR\nwith naming convention:\nTTR YYYY-MM-DD-Broker-UI/HY-2]
    Upload --> FormatCheck{TTR format:\nOld JKCS or New?}
    FormatCheck -- Old --> Convert[Convert TTR to Excel\nfor verification]
    FormatCheck -- New --> Convert
    Convert --> DateCheck[Verify trade date,\nsettlement date,\nflag cancelled trades value=2]
    DateCheck --> CostVerify[Automated cost verification:\nbrokerage fees and charges]
    CostVerify --> Reconcile[Reconcile executed trades\nagainst PM instructions]
    Reconcile --> ExceptionCheck{Exception detected?\nQuantity/Price mismatch}
    ExceptionCheck -- No, matches --> MarkOK[Mark as 'OK']
    ExceptionCheck -- Yes --> FlagException[Display exception narrative:\ne.g. 'Traded 1111 more than instructed'\nor 'Price violation']
    FlagException --> Dashboard[PM reviews exceptions\non dashboard]
    Dashboard --> PMDecision{PM approves\nor rejects?}
    PMDecision -- Approved --> ProceedNormal[Trade proceeds normally\ninto the system]
    PMDecision -- Rejected --> NotifyBO[Back office notified;\nmanually informs custodian\nof rejection]
    MarkOK --> ProceedNormal
    NotifyBO --> BOHandling[Back office handles\nrejected trade]

    ProceedNormal --> NoTTRCheck{Broker sent TTR?}
    NoTTRCheck -- No --> CustodianRecon[Reconcile using\ncustodian reports instead]
    CustodianRecon --> ReconComplete
    NoTTRCheck -- Yes --> ReconComplete[Reconciliation complete;\npending items shown if any]

    ReconComplete --> ValuesUpdate[Update market price\nand corporate actions:\nRights / Dividend / Scrip / Splits]
    ValuesUpdate --> Roll[Initiate Equity Rolling process:\nprevious balance + transactions\n+ corporate actions]
    Roll --> RollType{Roll action selected}
    RollType -- Roll Portfolios and M2M --> FullRoll[Full recalculation\nincluding market valuation]
    RollType -- Update Value and Fees --> ValueFee[Recalculate fees\nbased on daily values]
    RollType -- Update Fees Only --> FeeOnly[Reapply updated\nfee rates only]
    FullRoll --> Valuation[Portfolio valuation computed\nusing fee tables]
    ValueFee --> Valuation
    FeeOnly --> Valuation
    Valuation --> End([Day-end equity back-office\nprocess complete])

    classDef manual fill:#fde3cf,stroke:#c96a2e,color:#5c2c0c;
    classDef system fill:#d8eefe,stroke:#2e73c9,color:#0c2d5c;
    classDef decision fill:#fff4cc,stroke:#c9a02e,color:#5c4a0c;

    class Start,NotifyBO,BOHandling manual;
    class Upload,Convert,DateCheck,CostVerify,Reconcile,MarkOK,ProceedNormal,CustodianRecon,ReconComplete,ValuesUpdate,Roll,FullRoll,ValueFee,FeeOnly,Valuation system;
    class FormatCheck,ExceptionCheck,PMDecision,NoTTRCheck,RollType decision;
```

---

## 6. Functional Requirements — Full Traceable List

**ID prefix key:** `EBO` = Equity Back Office.

| ID | Requirement | Actor | Type |
|---|---|---|---|
| EBO-01 | System must support uploading TTR files, initiating the day-end reconciliation process, and comparing them against system deal records and custodian reports. | Back Office | Functional |
| EBO-02 | System must support **both** old (JKCS) and new TTR file formats. | System | Functional |
| EBO-03 | Trade confirmations are **not** verified against trades — **only the TTR** is considered authoritative for reconciliation. | System | Business Rule |
| EBO-04 | TTR files must be saved using the naming convention `TTR YYYY-MM-DD-Broker-UI/HY-2`, uploaded via File Upload. | Back Office | Business Rule |
| EBO-05 | System must support two distinct TTR streams — one for clients with special requirements, one for regular clients — mapped to the correct portfolio via CDS account number (since one CDS account can support multiple equity portfolios for the same client). | System | Business Rule |
| EBO-06 | System must convert uploaded TTR into Excel format and verify trade date, settlement date, and cancelled trades, highlighting discrepancies. | System | Functional |
| EBO-07 | Cancelled trades are marked with value **"2"** (valid = "1"); the system must recognize "2" and **prevent portfolio updates** for those trades, while still retaining the cancelled trade details for tracking. Cancelled trades incur **no fees**. | System | Business Rule |
| EBO-08 | Settlement date must be read directly from the TTR (since T+1/T+3 timing can't be independently derived); old-format TTRs lacking a settlement date must be handled gracefully (fallback to traded date for equity upload templates). | System | Business Rule |
| EBO-09 | TTR upload must be performed **per broker individually**; additionally, a **bulk upload** feature is required to process all TTR files from a designated folder in one action. | System | Functional |
| EBO-10 | Cost verification (brokerage fees, other charges) must be **automated** by the system, not manually checked. | System | Functional |
| EBO-11 | System must proactively detect and display specific, human-readable exception narratives for quantity mismatches ("Traded X more/less than instructed," "Did not execute the trade") and price mismatches ("Price violation," "OK," "Did not execute"). | System | Functional |
| EBO-12 | For a single stock, two separate sets of instructions can exist; trade-by-trade reconciliation must be performed **per instruction set**, but if the broker is the same, the system should use the **average price** and **consolidate quantity**. | System | Business Rule |
| EBO-13 | All instructions must be cross-verified against trades to ensure alignment; trades executed **without** prior instructions are permitted to exist and will not be included in deal-entry-linked reconciliation. | System | Business Rule |
| EBO-14 | A separate report (organized by counterparty) must handle trades executed without reconciliation, checking executed trades against custodian reports and highlighting quantity discrepancies at the deal/trade level. | System | Functional |
| EBO-15 | System must automatically calculate brokerage charges and other fees, enabling reconciliation against Lynear's manual calculations to verify actual charges (currently no such reconciliation exists at all). | System | Functional |
| EBO-16 | The Portfolio Manager must be able to **approve or reject** orders even after execution, in case of violations — including **bulk approve/reject** across multiple selected items, with an optional comment field for reasons. | PM | Functional |
| EBO-17 | A new **approve/reject column** must be introduced for Portfolio Managers; valid trades proceed as usual; rejected orders trigger notifications to the operations team. | System | Functional |
| EBO-18 | If the back office is notified of a rejection, they must **manually** communicate the rejection to the custodian — this is explicitly **not** automated. | Back Office | Business Rule |
| EBO-19 | For price violations specifically, **both** approval and rejection options must be available; approved trades proceed into the system, rejected trades route to back office for handling. | System | Functional |
| EBO-20 | The Portfolio Manager must have a **dashboard** showing exceptions (price violations, quantity violations, pending orders, etc.) for easy identification, review, and approval/rejection. | System | Functional |
| EBO-21 | **Price violation calculation**: compare the broker's average price (across split executions of the same order) against the price specified in the PM's original order. If any split-share portion violates, **all** associated splits are flagged as violations. Rejection currently applies to the **entire transaction**, not partial pieces. | System | Business Rule |
| EBO-22 | **Quantity violation rules**: exact match = OK; broker executes **less** than instructed = acceptable (per BRD framing); broker executes **more** than instructed = exception requiring review. Price must meet or beat the average price ("average price or better"). | System | Business Rule |
| EBO-23 | When a broker fails to send a TTR, operations must be able to reconcile using **custodian reports** instead (noting Lynear would separately request the TTR from the broker in that case). | Back Office | Functional |
| EBO-24 | Custodian report formats vary (TTR-style, Excel, or none at all for some custodians, requiring manual portal checks) — the system must accommodate this variability. | System | Functional |
| EBO-25 | System must support **Order Cancellation** at the individual-order level — cancelling one order for a stock must not cancel other orders for the same stock. | System | Functional |
| EBO-26 | PM, back office, or front office should be able to tick/select orders for rejection — expanded multi-select UI required (Lynear to finalize which department owns final execution of the rejection; suggested split: back office identifies issues, front office executes the rejection). | System | Functional (Open decision) |
| EBO-27 | When an order is rejected, its transaction details must display in an **expanded view** for clarity. | System | Functional |
| EBO-28 | Order cancellation and order amendment must each trigger an **automatic email notification**. | System | Functional |
| EBO-29 | **Amendments are only permitted before execution.** After execution, amendment is not possible — the only paths are approval or rejection as an exception. | System | Business Rule |
| EBO-30 | Every order must be assigned a **unique tracking ID**, especially useful for Deal Cancellations and Trade Cancellations post-execution. | System | Functional |
| EBO-31 | Order amendment emails (pre-reconciliation) must follow a fixed template: Subject "Lynear Order Amendment - Order ID," body listing the amended Price and Quantity, with an optional comment field for the submitting user. | System | Functional |
| EBO-32 | Upon reconciliation completion, the system must notify staff, and separately surface any **pending transactions** still outstanding. | System | Functional |
| EBO-33 | System must support entering/managing values, fees, and corporate actions following the standard daily sequence: TTR upload → reconciliation (allowing pending custodian reconciliation to carry over) → market price/corporate action update → immediate rolling (no PM approval wait) → values/fees update. | System | Functional |
| EBO-34 | Supported corporate actions: **Rights, Cash Dividend, Scrip Dividend, Splits** — these are entered only when applicable, not daily. | System | Functional |
| EBO-35 | For dividends, the system must calculate expected shares, accounting for tax-driven variation; cash dividend and scrip dividend calculations differ and Lynear must supply the exact logic to ATrad. | System | Functional (Pending input) |
| EBO-36 | At day-end, expected share quantities must be cross-checked against receivables. | System | Functional |
| EBO-37 | Stock-by-stock rights issuances require individual updates when issued. | System | Functional |
| EBO-38 | System must support initiating the **Equity Rolling process**: combine previous day's balance + today's transactions + corporate actions; recalculate total cost, average cost/price, and closing balance. | System | Functional |
| EBO-39 | Three rolling actions must be supported: **Roll Portfolios and Mark-to-Market** (full recalculation incl. security valuation), **Update Portfolio Value and Fees** (per-portfolio fee recalculation based on daily values), and **Update Fees Only** (reapply new fee rates without a full roll). | System | Functional |
| EBO-40 | Rolling scope: if no Portfolio ID is entered, rolling applies to **all clients**; if a specific Portfolio ID is given, rolling is limited to that portfolio only. | System | Business Rule |
| EBO-41 | Portfolio valuation must be computed using a fee table tracking fee amounts per client, per day, per portfolio. | System | Functional |
| EBO-42 | The current manual step of the back office sending end-of-day reports (transaction summaries, portfolio summaries) to the PM is **eliminated** in the new system — PMs access reports directly, and allocations are calculated within the system. (Reporting details covered separately in the Reporting module, document 06.) | System | Functional |

---

## 7. Screen-Level (Interface) Requirements

Also explicitly marked as sample-only in the source BRD.

| Interface | Options Provided | Description |
|---|---|---|
| **Security Management** | Create / Update / Delete | Central hub for stock/security data, including an "Add New Stocks" option. Lives in the **Admin Management Module**. |
| **Broker Management** | Create / Update / Delete | Central repository of broker details. Lives in **Admin Management**. |
| **Custodian Management** | Create / Update / Delete | Central repository of custodian/bank details. Lives in **Admin Management**. |
| **File Upload** | TTR File Upload; File Upload – Securities; File Upload – Brokers | TTR uploads happen within the Equity module; bulk security uploads live in Admin Management. |
| **Reconciliation** | Reconciliation on TTR; Reconciliation on Custodian | Two distinct reconciliation paths depending on data source available. |
| **Exception Handling** | Handle Price/Quantity violations | Surfaces once TTR and Custodian data are compared and discrepancies identified. |
| **Equity – Roll Portfolio** | Roll – Portfolio and Mark to Market | Dedicated screen for the daily rolling process. |
| **Values, Fees and Corporate Actions** | Update Portfolio Values and Fees; Update Fees Only | Dedicated window(s) for these updates. |

---

## 8. Business Rules Summary (Quick Reference)

1. **Only the TTR is authoritative** for reconciliation — trade confirmations are not separately verified against trades.
2. **Cancelled trades (value "2") never update the portfolio**, but their details are retained for audit purposes and never incur fees.
3. **Amendments are execution-gated**: allowed freely before execution; impossible after — post-execution issues become approval/rejection exceptions instead.
4. **Custodian notification of a rejected trade is a manual, human step** — deliberately not automated.
5. **Rolling happens immediately after corporate-action updates, without waiting for PM approval** — a deliberate speed choice in the to-be design.
6. **Split-share price violations flag the entire split group**, and rejection currently applies to the whole transaction, not partial amounts.

---

## 9. Open Questions / Points Explicitly Flagged in the BRD

- **Which department (front office or back office) formally executes order rejection** is left for Lynear to decide; the BRD offers a suggested split (back office identifies, front office executes) but this is not finalized.
- **Exact cash-dividend vs. scrip-dividend calculation logic** (including tax variations) must be supplied by Lynear to ATrad — not defined in the BRD itself.
- Field-level layouts for all interfaces in Section 7 are explicitly marked as subject to change after technical discussion.

---

## 10. Document Traceability

| Attribute | Value |
|---|---|
| Source BRD | ATrad Wealth_BRD_Equity Back Office_V1.1.docx |
| Source Version | 1.1 |
| Source Date | 29/11/2023 |
| Source Author | Inoshika Herath (Senior Business Analyst) |
| Source Approver | Praveen De Silva (Associate Director) |
| This summary prepared | 22/07/2026 |
| Scope confirmed in source | In-scope: Equity Module – Back Office Operations. Front Office Operations covered separately (see document 03 in this set). |
