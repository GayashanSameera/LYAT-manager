# ATrad Wealth Management System — Part VI: Reporting Module
## Requirements Analysis & Activity Diagram (Beginner-Friendly Guide)

> **Source document:** `ATrad Wealth_BRD_Reporting_V1.1.docx` (Version 1.0, dated 16/07/2024)
> **Prepared for:** Readers with no reporting/finance background who need to understand what reports Lynear needs, what data each report contains, and what's still open for confirmation.

---

## 1. Introduction — What Is This Module, In Plain Language?

Every other module in this system (Client Onboarding, User Management, Equity, Fixed Income) **creates and updates data**. The **Reporting module** is where all of that data gets turned into something a human — a Portfolio Manager, a client, or a regulator — can actually read and act on.

Today, Lynear produces these reports largely through **manual Excel work**, with data spread across separate sheets/tabs. This BRD's purpose is different from the others: rather than proposing a brand-new process, it **documents the reports Lynear already relies on** (their exact fields, with real example data) and asks Lynear to confirm details and identify **enhancements** for the new system. You'll notice this document reads more like a **specification checklist** than a step-by-step process — that's intentional, and it's explained further in Section 4.

### 1.1 Two broad report families
| Family | Reports Included |
|---|---|
| **Transaction-wise Reports** | Transaction Report (Equity/FI/UT/Cash), Transaction Summary Report, Equity Settlement Report, Lynear Maturity Report, Cash Report |
| **Portfolio-wise Reports** | Portfolio Summary Report, Equity Deal Entry Report, Receivable Report (Interest/Coupons), Dividend Receivable Summary Report, Asset Receivables Report, Custodian Upload Reports, Settlement Diary Report, Balance Sheet (NAV) Report, Monthly Portfolio Report, Annual Tax Information Report |

### 1.2 The recurring "enhancement" pattern
After **almost every report** in the source BRD, there's an identical small table asking Lynear four standard questions:
1. Do you need more filtering options on this report?
2. What download formats are needed (Excel / PDF)?
3. Should the system be able to email this report directly?
4. Should the report support grouping (one sheet vs. multiple section-wise sheets)?

This repeated pattern is itself a requirement — it tells us the **new reporting engine needs a consistent, reusable framework** for filtering, exporting, emailing, and grouping, rather than one-off logic per report.

---

## 2. Glossary

| Term | Meaning |
|---|---|
| **WHT** | Withholding Tax — see Part I glossary; relevant here because several reports show WHT deductions. |
| **YTM** | Yield to Maturity — total anticipated return on a bond if held to maturity. |
| **MTD / YTD** | Month-to-Date / Year-to-Date — performance measured from the start of the current month/year to now. |
| **NAV** | Net Asset Value — the per-unit value of a pooled fund (relevant to the Unit Trust Balance Sheet report). |
| **CDS Quantity** | The settlement quantity of shares shown in a portfolio report — distinct from the traded quantity, and mainly used by PMs for decision-making. |
| **Receivable / Payable** | Money owed *to* Lynear/the client (receivable) vs. money owed *by* Lynear/the client (payable) — e.g., pending dividends are a receivable until actually received. |
| **Deferred Transaction** | A transaction (often an IPO-related allotment) whose final terms aren't yet settled/known. |
| **Scrip Dividend** | A dividend paid in the form of additional shares rather than cash. |
| **Xdiv Date (Ex-Dividend Date)** | The date after which a new buyer of a stock is no longer entitled to the upcoming declared dividend. |
| **Placement Sheet** | (Introduced in Part V) — the running settlement ledger; several reports here draw from or feed into it conceptually. |
| **Since-Inception Return** | Performance measured from the very start of a client's investment relationship with Lynear, not just the current period. |

---

## 3. Actors (Roles) Involved

| Actor | Responsibility |
|---|---|
| **Lynear Staff (general)** | Runs reports for internal decision-making (PMs use Portfolio Summary heavily; Operations uses Cash/Settlement reports; Compliance may use Tax/Receivable reports). |
| **Client** | Receives certain reports directly — notably the **Monthly Portfolio Report** and **Annual Tax Information Report** — as client-facing deliverables. |
| **Custodian** | Receives certain files/reports Lynear shares outward (see Section 4, "Reports upload to the custodian systems"). |
| **ATrad (System)** | Generates, filters, exports, and optionally emails every report described here. |

---

## 4. Narrative Walkthrough — How to Read the Rest of This Document

Because this BRD is structured as **one report specification after another**, rather than a single end-to-end process, the "narrative" here is really a guide to the report catalogue. For each report below, you'll find:
- **What it's for** (in plain language).
- **Who runs it and for what period** (filters).
- **What data it contains** (fields, grouped into sections where the original report has multiple sections/tabs).
- **What's explicitly still open** (the BRD frequently says "please mention if there are more fields" or "samples and calculations required from Lynear" — these are genuine gaps in the source document, not omissions in this summary).

A single unifying activity diagram (Section 5) shows the **generic pattern every report follows** — since the BRD confirms the same filter → generate → view/export → (optional) email flow applies everywhere.

---

## 5. Generic Report-Generation Activity Diagram

This single diagram represents the common flow for **every** report catalogued in this module — the specific fields differ per report (see Section 6), but the mechanical process is identical throughout the BRD.

```mermaid
flowchart TD
    Start([User navigates to\nReporting module]) --> SelectReport[Select report type]
    SelectReport --> ApplyFilters[Apply filters:\nClient Code, Date Range,\nAsset Class, etc.]
    ApplyFilters --> Generate[System generates report\nfrom underlying transaction\nand portfolio data]
    Generate --> ViewOnScreen[View report on screen,\norganized into sections]
    ViewOnScreen --> ActionChoice{User action}
    ActionChoice -- Download --> ExportFormat{Excel or PDF?}
    ExportFormat -- Excel --> DLExcel[Download as Excel]
    ExportFormat -- PDF --> DLPdf[Download as PDF]
    ActionChoice -- Email --> EmailReport[System emails report\nto specified recipient]
    ActionChoice -- Group View --> GroupChoice{One sheet or\nsection-wise multi-sheet?}
    GroupChoice -- One sheet --> SingleSheet[Combined single-sheet view]
    GroupChoice -- Multi-sheet --> MultiSheet[Section-wise multi-sheet view]
    DLExcel --> End([Report delivered])
    DLPdf --> End
    EmailReport --> End
    SingleSheet --> End
    MultiSheet --> End

    classDef system fill:#d8eefe,stroke:#2e73c9,color:#0c2d5c;
    classDef decision fill:#fff4cc,stroke:#c9a02e,color:#5c4a0c;

    class SelectReport,ApplyFilters,Generate,ViewOnScreen,DLExcel,DLPdf,EmailReport,SingleSheet,MultiSheet system;
    class ActionChoice,ExportFormat,GroupChoice decision;
```

---

## 6. Report-by-Report Requirements Catalogue

### 6.1 Transaction Report
**Purpose:** Shows all transactions for a client or all clients, split by asset class.

**Filters:** Client Code (All / specific), Date Range (From/To), Asset Class (Equity / Fixed Income / Cash / All — **Unit Trust is explicitly out of scope for ATrad Wealth's Transaction Report**, though a UT field set is still documented separately, see below).

**Sub-report — Equity:** Transaction Date, Transaction ID, Portfolio ID, Security ID, Transaction Type (B/S), Quantity, Price, Amount, Broker Code, Contract ID, Brokerage, Govt. Cess, CSE Fee, SEC Cess, BTT, Settlement Date.

**Sub-report — Fixed Income:** Transaction Date, Transaction ID, Portfolio ID, Security ID, Maturity Date, Price, Tax, Investment Amount, Maturity Amount, YTM, Broker, Settlement Date.

**Sub-report — Unit Trust:** Transaction Date, Transaction ID, Portfolio ID, Security ID, Type (R = Redemption), Number of Units, Unit Price, Amount.

**Sub-report — Cash:** Transaction Date, Transaction ID, Client Code, Type (W = Withdrawal, BC = Bank Charges, plus others: Direct Cash In, Dividends, Interest Income, Management Fee, Custodian Fee, etc.), Value, Description.

**Important business rule:** Repo investments/maturities are **never** shown as cash inflows/outflows in this report. Fixed Income transactions are instead tracked as **receivable/payable** entries, updated only within FI-specific views — not the generic Cash sub-report.

### 6.2 Transaction Summary Report
**Purpose:** A **client-facing** summary sent directly to clients, covering a given period.

**Filters:** Client Code, Date Range.

Contains multiple sections: (1) Cash Transactions with Custodian Account, (2) Custody Balance as at month end (Payable: Management Fees by asset class, SSC, NBT, VAT; Receivable; Lynear Balance as at month end), (3) Unit Trust Transactions, (4) Equity Transactions, (5) Fixed Income Transactions — split further into Interest-at-Maturity instruments, Savings Account activity, Deferred Transactions, Scrip Dividend Transactions, Rights Transactions, and Share Transfers.

### 6.3 Equity Settlement Report
**Purpose:** Daily-operations report showing net/buy/sell settlement amounts. **Currently generated for all clients; needs to support single-client filtering** in the new system.

**Filters:** Client Code, Date Range (note: the date range considers **trade date**, not settlement date).

Three sections: Net Settlements, Buy Settlements, Sell Settlements — each with Client Code, Portfolio ID, Date, and the relevant Amount.

**Explicit enhancement requested:** add a Settlement Date column, and rename the existing "Date" field to "Trade Date" for clarity.

### 6.4 Lynear Maturity Report
**Purpose:** Shows Fixed Income securities maturing within a given period.

**Filters:** Client Code, Date Range.

Fields: Portfolio ID, Client Code, Security ID, Issuer, Maturity Date, Instrument Type (R = Redemption — BRD asks Lynear to confirm if other instrument types exist), Investment Amount, Maturity Amount.

### 6.5 Cash Report
**Purpose:** Shows a client's cash position (all transactions, receivable and payable) as of a given date.

**Filters:** Client Code, Date Range.

Three sections (currently separate Excel tabs, to remain conceptually separate): Cash Balance (summary: Client Code, Date, In, Out, Account Balance), Cash In (detail: adds Portfolio ID, Transaction ID, Type — two Sell types exist: Sell-Equity / Sell-FI), Cash Out (detail: adds Portfolio ID, Transaction ID, Type — two Buy types exist: Buy-Equity / Buy-FI — plus Bank Charges).

**Explicit business rule:** Off-boarded (exited) clients must be excluded from this report.

### 6.6 Portfolio Summary Report
**Purpose:** Shows a client's full holdings **as of a single date** (not a date range — this report is a snapshot, not a period summary).

**Filters:** Client Code, "Show Portfolio breakdown" (radio button), "Include Return" toggle, Date (single date picker). Valuation Date must be displayed in the output.

**Section 1 – Summary:** breakdown by Asset Class (Equity, Fixed Income, Unit Trust, Cash, Cash Receivable/Payable, Total), each with Value and Allocation %.

**Section 2 – Fixed Income Portfolio:** Portfolio ID, Client Code, Security ID, Issuer, Rating, Rating Agent, Type, Rate, Issue Date, Maturity Date, Investment Amount, Current Value, Investment Date, Settlement Date, Quantity (used specifically for Debentures, T-Bills, and T-Bonds).

**Section 3 – Unit Trust Portfolio:** Portfolio ID, Client Code, Fund, No. of Units, Unit Price, Value, Pricing Date — headed additionally by Client Code, Portfolio Value, MTD Return, YTD Return.

**Section 3 (continued) – Equity Portfolio:** Portfolio ID, Client Code, Ticker, Quantity, Avg. Price, Cost, Market Price, MtM Value, Pricing Date, Weight %, Allocation %, Final Allocation %, Amount to Buy/Sell, Price, Quantity, Broker, Pending Buy/Sell, **CDS Quantity** (settlement quantity, used by PM for decision-making) — headed additionally by Client Code, Portfolio Value, MTD Return, YTD Return, Cash Available, Buy Amount, Sell Amount, Balance.

**Open item explicitly flagged:** Additional analysis sections exist in the current report (Equity PM screen, Asset Allocation, BBG, Aurora Restrictions, Equity Sector, Equity Settlement, FI Settlement, Fee) — **Lynear must confirm** whether these belong inside the Portfolio Summary Report or should be split into a separate report, and must supply the underlying calculation formulas and sample data for these analysis sections.

### 6.7 Equity Deal Entry Report
**Purpose:** Historically needed because deal entries were tracked manually; **may become unnecessary** now that the system has a native Deal Entry feature (see Part III) — **explicit confirmation required from Lynear** on whether to keep this report at all.

**Filters:** Client Code, Date Range.

Fields: Deal Date, Group Deal ID, Individual Deal ID, Broker, Client Code, Portfolio ID, Ticker, Buy/Sell, Quantity, Price, "Price to be confirmed" (True/False), CDS Account, Validity (Valid/Cancelled).

**Explicit requirement:** the report must list deals in the **order they were entered**, not resorted.

### 6.8 Receivable Report for a Period (Interest/Coupons)
**Purpose:** Shows expected vs. received interest/coupon payments (from T-Bonds, Debentures, etc.) for a period.

**Filters:** Client Code, Date Range.

Fields: Client Code, Strategy Code, Portfolio ID, Security ID, Transaction ID, Expected Date, Received Date, Type, Amount.

**Behavior note:** once interest is received and entered by the user, it appears correctly on the **next report run** — i.e., this report reflects data as of generation time, not real-time.

### 6.9 Dividend Receivable Summary Report for the Period
**Filters:** Client Code, Date Range.

Fields: Client Code, Portfolio ID, Equity ID, Announced Date, Xdiv Date, Payment Date, Received Date, Type (Cash/Scrip), DPS (Dividend Per Share), Scrip, Expected Dividend Amount, Actual Dividend Amount, Actual Dividend Amount Net, Tax.

### 6.10 Asset Receivables Report
**Purpose:** Shows pending asset receivable details (i.e., assets Lynear/the client is owed but hasn't yet received).

Fields: Client Code, Portfolio Name, Portfolio ID, Asset Type, Security Type (Equity/Cash/CP), Security ID, Transaction Category (e.g., Bonus, FI, Cash, ScripDiv), Transaction ID, Transaction Date, Expected Date, Received Date, Expected Quantity.

**Open item:** BRD explicitly asks Lynear to confirm if additional fields are needed.

### 6.11 Reports Upload to Custodian Systems
**Purpose:** Files/reports Lynear currently shares outward with custodians. **The BRD does not yet contain the actual samples or calculation logic** — this is purely a placeholder requiring Lynear to supply real examples.

### 6.12 Settlement Diary Report
**Purpose:** Details not yet supplied — Lynear needs to provide samples and calculation logic. Referenced elsewhere (e.g., Section 6.6 mentions PMs use "portfolio summaries and settlement diary reports" for cash visibility), but the report's own structure isn't documented in this BRD version.

### 6.13 Balance Sheet Report – Unit Trust (NAV Report Format)
**Purpose:** Currently used for Unit Trust; **the requirement is to extend this report format to other asset types**, run on a per-client basis. Samples and calculations still required from Lynear — not yet documented.

### 6.14 Monthly Portfolio Report
**Purpose:** A **client-facing PDF report** sent at month-end, showing holdings, performance, and profit for the month — arguably the most detailed and important client deliverable in this module.

**Filters:** Client Code (client-wise only — no "All" option), Strategy Code, Date Range, Report Type (Monthly/Quarterly/Custom), Value Type (Net / Gross after WHT reduction), GSEC Positions (Individual Holdings with purchase yield), Since Inception Calculations toggle, and several checkboxes for benchmark indices (**currently unused**, but modeled for future use): S&P 20, One-Year T-Bill, Repo, Five-Year T-Bond, Three-Month T-Bill, AWDR, AWFDR, Other (free-text), plus a Cumulative Return Included toggle.

**Header fields:** Client Name, Report Date, Inception Date (client's portfolio start/cash-in date), Overall Portfolio Value.

**Section 1 – Front Page Performance Summary:** for Portfolio/Equity/Fixed Income, shows Value, Weight, Monthly Return (vs. benchmark), YTD Return (vs. benchmark), Since-Inception Annualized Return (vs. benchmark); plus Cash Receivable/Payable and Asset Receivable, each with Value and Weight.

**Section 2 – Front Page Performance (Detailed):** breaks down Fixed Income into Government Securities (Monthly Return %, Purchase Yield, Maturity Date, Value, Monthly Gain/Loss, Face Value), Repos/Deposits/Corporate Debt (Rate, Maturity Date, Investment Amount, Value), and Unit Trust (Monthly Return %, Type, Quantity, Value, Gain/Loss, Market Price); Equity (Monthly Return %, S&P 20 Return %, Quantity, Total Cost, Value, Gain/Loss, Market Price); and Cash Receivable/Payable (Custody Cash Balance at month end, Fee Payable incl. VAT/SSCL, WHT Payable, Net Investment Receivable/Payable, Equity/FI Settlements, Dividend/Interest Receivables, Net Cash, Cash In, Cash Out).

### 6.15 Annual Tax Information Report
**Purpose:** A **client-facing quarterly report** (despite the name "Annual," the BRD states it's shared **at the end of each quarter**) summarizing all holdings and income earned (interest, dividends) during the period, generated per client.

**Header fields:** Start Date, End Date, Client Name.

This is the **most granular report in the entire module**, comprising 14 sections:
1. **Summary Income** — Interest Income by instrument type (Deposits, Debentures, Securitizations, Repos, T-Bonds, T-Bills); Unit Trust Income by fund name; Dividend Income total; Brokerage total; Net Profit/Loss from T-Bond transactions.
2. **Balances** — Fixed Deposits, Savings Deposits, Custody Account Balance, Debentures, Commercial Papers, and Repo balances, each with institution, rate, dates, and amounts.
3. **Interest Income** — detailed per-instrument breakdown (Deposits, Listed Debentures, Securitizations, Government Securities: Repos/T-Bonds/T-Bills), each with received date, institution/counterparty, dates, amounts, and WHT deduction where applicable.
4. **Unit Trust** — Portfolio ID, Fund, Income from Sale.
5. **Unit Trust Transactions** — Date, Fund, Type (S/R), Price, Quantity, Amount.
6. **Gain/(Loss) on Equity Transactions** — per entity: holding quantity/cost as of date, purchases (quantity/cost), sales (quantity/cost/consideration), scrip shares, resulting holding, and final Gain/Loss.
7. **Dividend Income** — per stock: Date Received, Ticker, Number of Shares, DPS, Total Dividend Received.
8. **Brokerage** — Transaction Date, Ticker, Type, Name, Quantity, Price, Amount, Broker Code, Brokerage, Govt. Cess, CSE Fee, Sec Cess, CDS Fee, Settlement Amount.
9. **Fixed Income Transactions with Maturity Date During the Period** — Transaction ID, Portfolio ID, Security ID, dates, Transaction Type, Investment/Maturity Amount, YTM, Broker Code, Security Type, Face Value, Buy Price Clean/Dirty.
10. **Cash Received** — Client ID, Transaction ID, Date, Type, Amount, Portfolio ID.
11. **Interest Received** — Portfolio ID, Security ID, From/To Date, Client ID, Transaction ID, Type, Amount.
12. **Cash Transactions** — Date, Transaction ID, Amount, In/Out.
13. **Profit from Treasury Bill/Bond Transactions** — Investment/Maturity dates, Sale Proceeds, Accrued Interest, Profit on Sale, plus a dedicated Sell Transactions sub-list.
14. **Deferred Transactions (IPO)** and **Asset Receivable / Asset Payable** — Transaction ID, Portfolio ID, Security ID, Date, Asset Type, Transaction Category, Price, Applied Quantity, Amount, plus From/To Date and Security Type for Receivable/Payable specifically.

---

## 7. Functional Requirements — Full Traceable List

**ID prefix key:** `RPT` = Reporting module.

| ID | Requirement | Type |
|---|---|---|
| RPT-01 | Every report must support **Client Code filtering**, offering both an "All clients" option and single-client selection (except the Monthly Portfolio Report, which is client-wise only by design). | Business Rule |
| RPT-02 | Every period-based report must support a **Date Range** filter (From Date / To Date); date-picker "as-of" reports (Portfolio Summary) instead take a **single date**. | Functional |
| RPT-03 | The Transaction Report must support filtering by Asset Class: Equity, Fixed Income, Cash, or All. **Unit Trust filtering is explicitly excluded** from this particular report despite a UT field set being documented. | Business Rule |
| RPT-04 | Repo investments/maturities must **never** appear as cash inflow/outflow entries in the Cash sub-report of the Transaction Report; Fixed Income activity is tracked via receivable/payable mechanics instead. | Business Rule |
| RPT-05 | The Equity Settlement Report's date range must filter on **trade date**, not settlement date; a separate Settlement Date column and a rename of "Date" to "Trade Date" are required enhancements. | Functional |
| RPT-06 | The Cash Report must exclude **off-boarded (exited) clients**. | Business Rule |
| RPT-07 | The Cash Report must maintain **three distinct sections** (Balance, Cash In, Cash Out) — conceptually mirroring the separate Excel tabs used today, not merged into one flat table. | Business Rule |
| RPT-08 | The Portfolio Summary Report must run for a **single date**, not a date range, since its purpose is a point-in-time snapshot of holdings. | Business Rule |
| RPT-09 | The Portfolio Summary Report must display the **Valuation Date** explicitly in its output. | Functional |
| RPT-10 | Lynear must confirm whether the additional analysis sections (Equity PM screen, Asset Allocation, BBG, Aurora Restrictions, Equity Sector, Equity/FI Settlement, Fee) belong inside the Portfolio Summary Report or a separate report, and must supply calculation formulas and sample data for them. | Open Item |
| RPT-11 | Lynear must confirm whether the **Equity Deal Entry Report is still needed** at all, now that native Deal Entry functionality exists in the system (Part III). | Open Item |
| RPT-12 | The Equity Deal Entry Report must list deals in their **original entry order** (not resorted by any other criterion). | Business Rule |
| RPT-13 | The Receivable (Interest/Coupon) Report reflects data **as of generation time** — once interest is entered into the system, it appears correctly on the **next** report run, not retroactively on already-generated reports. | Business Rule |
| RPT-14 | The Reports Upload to Custodian Systems, Settlement Diary Report, and Balance Sheet (NAV) Report are all **placeholder requirements** pending Lynear supplying actual samples and calculation logic — not yet implementable from this BRD alone. | Open Item |
| RPT-15 | The Balance Sheet (NAV) Report format, currently used only for Unit Trust, must be **extended to other asset types**, runnable on a per-client basis. | Functional |
| RPT-16 | The Monthly Portfolio Report is a **client-facing PDF** delivered at month-end; it must support Monthly/Quarterly/Custom period types and a Net vs. Gross (post-WHT) value toggle. | Functional |
| RPT-17 | The Monthly Portfolio Report must support benchmark comparison checkboxes (S&P 20, 1-Year T-Bill, Repo, 5-Year T-Bond, 3-Month T-Bill, AWDR, AWFDR, Other) — **currently unused by Lynear but must be modeled for future use.** | Functional |
| RPT-18 | The Monthly Portfolio Report must support a "Since Inception" annualized return calculation, alongside Monthly and YTD returns, each compared against the relevant benchmark. | Functional |
| RPT-19 | The Annual Tax Information Report, despite its name, is generated and shared **quarterly**, not annually — this naming should not be taken literally when implementing the schedule/trigger logic. | Business Rule |
| RPT-20 | The Annual Tax Information Report must be generated **per individual client**, never as an all-clients batch view. | Business Rule |
| RPT-21 | Every report must support a standard **enhancement framework**: additional filtering (report-specific, to be confirmed by Lynear), download in Excel and/or PDF, an in-system email-sending option, and a grouping choice between single-sheet and section-wise multi-sheet output. | Functional (Cross-cutting) |
| RPT-22 | System must support recording **multiple WHT-deduction and tax fields per transaction type** where applicable (seen in the Annual Tax Information Report's Interest Income and Balances sections). | Functional |
| RPT-23 | System must track and display **CDS Quantity (settlement quantity)** separately from traded quantity in the Equity Portfolio section of the Portfolio Summary Report, since PMs use this specific figure for decision-making. | Functional |

---

## 8. Business Rules Summary (Quick Reference)

1. **Repo cash flows never appear as generic Cash In/Out** — they live in FI-specific receivable/payable tracking instead (consistent with the Fixed Income module's design in Part V).
2. **Off-boarded clients are excluded** from the Cash Report specifically (an explicit exclusion, not assumed for every report).
3. **The Portfolio Summary Report is a snapshot (single date), not a period report** — this is a structurally different filter pattern from almost every other report in this module.
4. **The Annual Tax Information Report actually runs quarterly** — a naming trap to watch for during implementation and testing.
5. **Every report shares the same four-part enhancement framework** (filters, download formats, email, grouping) — build this as a reusable capability, not per-report logic.

---

## 9. Open Questions / Points Explicitly Flagged for Lynear to Confirm

This module has **more open items than any other**, because its entire purpose is to document current reports and ask Lynear what should change. Key gaps:

- **Reports Upload to Custodian Systems** — no samples or calculations provided yet.
- **Settlement Diary Report** — no structure/samples provided yet, despite being referenced elsewhere.
- **Balance Sheet / NAV Report** — no samples or calculations provided yet for extending beyond Unit Trust.
- **Portfolio Summary Report's extra analysis sections** (Equity PM screen, Asset Allocation, BBG, Aurora Restrictions, Sector, Settlement, Fee) — placement and calculation logic undecided.
- **Equity Deal Entry Report** — may be entirely redundant given native Deal Entry; needs a yes/no decision from Lynear.
- **Additional fields** requested by name across several reports: Transaction Report (Equity/FI), Equity Transactions section of the Transaction Summary Report, Asset Receivables Report, Lynear Maturity Report's Instrument Type list.
- For **every single report**, the standard enhancement questions (extra filters, download formats, email option, grouping) are open pending Lynear's answers — none of these are finalized in the source BRD.

---

## 10. Document Traceability

| Attribute | Value |
|---|---|
| Source BRD | ATrad Wealth_BRD_Reporting_V1.1.docx |
| Source Version | 1.0 |
| Source Date | 16/07/2024 |
| Source Author | Inoshika Herath (Associate Business Analyst Lead) |
| Source Approver | Gayan Philips / Prarthana Marasinghe (Senior Solution Architect / Senior Technical Project Manager) |
| This summary prepared | 22/07/2026 |
| Scope confirmed in source | Reporting requirements across Transaction-wise and Portfolio-wise report families for Lynear Wealth. |
