# ATrad Wealth Management System — Part V: Fixed Income Module
## Requirements Analysis & Activity Diagram (Beginner-Friendly Guide)

> **Source document:** `ATrad Wealth_BRD_Fixed Income_V1.1.docx` (Version 1.1, dated 06/05/2024)
> **Prepared for:** Readers with no fixed-income/debt-market background who need to understand how Lynear invests client money in non-equity instruments (government debt, deposits, corporate debt, etc.), and how the system should support this front-to-back.

---

## 1. Introduction — What Is This Module, In Plain Language?

"Fixed Income" refers to investments that pay a **predictable, fixed (or semi-fixed) return** — as opposed to equities, whose returns fluctuate with the stock market. This module is the largest and most varied in the whole system because there are **nine distinct types of Fixed Income securities**, each with its own quirks, and each split into **Front Office** (deciding and instructing the investment) and **Back Office** (settling, reconciling, and maintaining it) operations — mirroring the same Front/Back Office split used in the Equity module (Parts III and IV).

### 1.1 The nine Fixed Income security types covered
| # | Security Type | One-Line Description |
|---|---|---|
| 1 | **Repurchase Agreements (Repo)** | Short-term collateralized borrowing: securities are "sold" temporarily with a promise to buy them back later at a higher price — effectively a short-term loan secured by securities. |
| 2 | **Treasury Bills (T-Bills)** | Short-term government debt (up to 1 year), bought at a discount to face value, no coupon payments. |
| 3 | **Treasury Bonds (T-Bonds)** | Long-term government debt (1–30 years) that pays a fixed coupon (interest) every six months. |
| 4 | **Fixed Deposits (FD)** | A sum deposited with a bank for a fixed term at a fixed rate — either interest-at-maturity or regular (periodic) interest payouts. |
| 5 | **Unit Trust (UT) Investment** | Pooled mutual-fund-style investment; investors buy "units" representing a share of the fund. |
| 6 | **Securitizations** | Pooled debt (e.g., loans) converted into tradable securities backed by the underlying cash flows. |
| 7 | **Commercial Papers** | Short-term (up to 270 days) corporate debt, issued at a discount, no regular interest — repaid at face value on maturity. |
| 8 | **Debentures** | Long-term unsecured corporate/government debt, relying on the issuer's creditworthiness rather than collateral. |
| 9 | **Savings Deposits / Sweeping Accounts** | Interest-bearing accounts used to hold cash productively rather than idle, with automatic transfers ("sweeping") between operating and savings balances. |

### 1.2 Common building blocks across all nine types
Even though each security type has unique mechanics, the BRD repeats a common pattern across most of them:
1. **Security Determination** — the PM studies factors like duration, liquidity, interest frequency, and risk (internal Lynear risk rating + external agency rating like Fitch) to decide what's appropriate for a client.
2. **Deal Entry (Front Office)** — selecting a counterparty, selecting eligible clients/portfolios, entering investment amounts, and generating an instruction/order to send out.
3. **Maturity / Pre-Maturity Handling** — tracking when investments come due, and supporting early ("premature") exit if needed.
4. **Confirmation & Reconciliation (Back Office)** — comparing what the counterparty confirms against what was instructed, flagging discrepancies.
5. **Settlement** — the actual movement of cash and/or securities, tracked via the "Placement Sheet."

Understanding this common pattern makes the nine security-specific sections below much easier to follow — most of them are variations on the same basic shape.

---

## 2. Glossary

| Term | Meaning |
|---|---|
| **Repo (Repurchase Agreement)** | A short-term loan where securities are pledged as collateral, "sold" now and repurchased later at a higher price (the difference is effectively the interest). |
| **Haircut** | The percentage reduction applied to a security's market value when using it as loan collateral — a safety margin protecting the lender if the borrower defaults. Regulatory minimums apply based on how long until the security matures (e.g., 4% up to 1 year, rising to 12% beyond 8 years). |
| **RVP (Receive Versus Payment)** | A settlement method where securities are received only when payment is simultaneously made/confirmed. |
| **DVP (Delivery Versus Payment)** | The mirror of RVP — securities are delivered only when payment is simultaneously received. |
| **DVF (Delivery for Free)** | A security transfer with **no** cash movement — used when swapping collateral. |
| **RVF (Receive for Free)** | The receiving side of a DVF — receiving a security with no cash movement. |
| **ISIN** | International Securities Identification Number — the unique global code identifying a specific security (bond, bill, etc.). |
| **Primary Dealer (PD)** | An institution authorized to deal directly in government security auctions. |
| **CBSL** | Central Bank of Sri Lanka — the source of Treasury security auction data and government securities regulation. |
| **Placement Sheet** | A running settlement ledger that tracks all cash inflows/outflows across Fixed Income investments, tying directly into daily settlement operations. |
| **YTM** | Yield to Maturity — the total return anticipated on a bond if held until it matures. |
| **RID** | Regular Interest Deposit — a type of Fixed Deposit that pays interest periodically (monthly/quarterly/etc.) rather than only at maturity. |
| **Coupon** | The periodic interest payment made by a bond or debenture. |
| **Zero-Coupon vs. Coupon-Paying Debenture** | A zero-coupon debenture pays no periodic interest (return comes from buying at a discount); a coupon-paying debenture pays regular interest. |
| **Allotment** | The formal process by which newly issued securities (e.g., debentures in an IPO) are assigned to investors after subscription. |
| **Government Securities (GSEC) Account / CBSL Account** | The account used specifically for T-Bills, T-Bonds, and Repos (see also the Client Onboarding document, Part I). |
| **Sweeping Account / Money Market Account** | A cash account at the custodian used to earn interest on idle cash by automatically moving ("sweeping") excess balances into an interest-bearing savings vehicle, while keeping a small working minimum in the zero-interest custodian account. |
| **Mark-to-Market (M2M) vs. Interest Accrued Valuation** | Two ways to value a Fixed Income holding: M2M uses the last traded market price; Interest Accrued uses the cost plus interest earned so far. |

---

## 3. Actors (Roles) Involved

| Actor | Responsibility |
|---|---|
| **Portfolio Manager / Fund Manager (PM)** | Studies client preferences and security determinants; selects investment instruments; authorizes deals for release to counterparties. |
| **Front Office Operations User** | Executes deal entry mechanics: counterparty selection, client/portfolio tagging, amount entry, generating instruction emails. |
| **Back Office Operations User** | Generates instruction/confirmation letters, verifies deals, reconciles confirmations, handles discrepancies, manages settlements and corporate-action-like events (maturities, rollovers, premature closures). |
| **Counterparty** | The bank, primary dealer, or institution on the other side of the trade (varies by security type). |
| **Custodian** | Holds securities/cash in safekeeping and provides confirmation/settlement support. |
| **Broker** | Involved specifically in secondary-market Debenture trading. |
| **Head of Operations** | Escalation authority for larger discrepancies (e.g., missing confirmation fields, clean price deviations). |
| **Compliance** | Sets and can change certain thresholds (e.g., the "X" margin value in Repo collateral checks, haircut percentages). |

---

## 4. Narrative Walkthrough — Overall Fixed Income Flow (Applies Before Any Security-Specific Steps)

1. Once a client is onboarded (see Part I) and their **Investment Plan** specifies an asset allocation split (e.g., 30% Equity / 70% Fixed Income — adjustable anytime on client request), Fixed Income investing can begin. **Clients do not receive details of individual securities chosen on their behalf** — they only see this via the monthly report (see Part VI, Reporting).
2. **The PM gathers client preferences**: investment horizon, asset allocation preference, liquidity needs, income objectives, risk tolerance, and constraints (these are actually set during onboarding, but repeated here to give full context of the investment decision flow).
3. **The PM studies security determinants**: duration, liquidity, interest payment frequency, risk (Lynear's own internal risk rating **and** external agency rating like Fitch), and mark-to-market risk.
4. **The PM researches the market**, in parallel with security-level analysis: equity market forecasts, interest rate trend projections, credit environment analysis, and prospects for various securities/issuers.
5. **A Strategy (or multiple strategies) is created**, reflecting the client's time horizon (short vs. long-term) — this reuses the Strategy concept from Client Onboarding (Part I).
6. **The PM selects the appropriate instrument type** from the nine listed above, and the security-specific process (detailed per-type below) takes over.

> **Note on document scope:** Lynear is responsible for supplying ATrad with all instruction letter templates, counterparty email templates, and custodian letter templates referenced throughout this module — these are not defined within the BRD itself.

---

## 5. Overall Fixed Income Activity Diagram

```mermaid
flowchart TD
    Start([Client onboarded with\nFixed Income allocation]) --> Gather[PM gathers client preferences:\nhorizon, liquidity, income,\nrisk tolerance, constraints]
    Gather --> Determinants[PM studies security determinants:\nduration, liquidity, interest frequency,\nLynear risk rating, Fitch rating, M2M risk]
    Determinants --> Research[PM researches market:\nequity forecast, interest rate trends,\ncredit environment, security prospects]
    Research --> Strategy[Create Strategy or\nmultiple strategies]
    Strategy --> Select{Select instrument type}
    Select --> Repo[Repurchase Agreement]
    Select --> TBill[Treasury Bill]
    Select --> TBond[Treasury Bond]
    Select --> FD[Fixed Deposit]
    Select --> UT[Unit Trust]
    Select --> Sec[Securitization]
    Select --> CP[Commercial Paper]
    Select --> Deb[Debenture]
    Select --> Sav[Savings Deposit]

    Repo --> FOProc[Front Office:\nDeal Entry, Maturity handling,\nPre-maturity handling]
    TBill --> FOProc
    TBond --> FOProc
    FD --> FOProc
    UT --> FOProc
    Sec --> FOProc
    CP --> FOProc
    Deb --> FOProc
    Sav --> FOProc

    FOProc --> PMApprove{PM authorizes\ndeal for release?}
    PMApprove -- No --> FOProc
    PMApprove -- Yes --> SendInstr[Email instruction\nto counterparty]
    SendInstr --> BONotify[Back Office notified\nof pending deal]
    BONotify --> BOProc[Back Office:\nLetter generation,\nverification, reconciliation]
    BOProc --> Discrepancy{Discrepancy found\nvs confirmation?}
    Discrepancy -- Yes --> Escalate[Escalate to PM or\nHead of Operations]
    Escalate --> BOProc
    Discrepancy -- No --> Matched[Status: Matched]
    Matched --> Settle[Settlement:\nRVP / DVP / cash transfer\nvia Placement Sheet]
    Settle --> End([Investment recorded\nand reconciled])

    classDef manual fill:#fde3cf,stroke:#c96a2e,color:#5c2c0c;
    classDef system fill:#d8eefe,stroke:#2e73c9,color:#0c2d5c;
    classDef decision fill:#fff4cc,stroke:#c9a02e,color:#5c4a0c;

    class Start,Gather,Determinants,Research manual;
    class Strategy,FOProc,SendInstr,BONotify,BOProc,Matched,Settle system;
    class Select,PMApprove,Discrepancy decision;
```

---

## 6. Repurchase Agreements (Repo) — Detailed Section

### 6.1 What is it?
A short-term loan where Lynear (as lender or borrower, depending on the side) exchanges securities for cash with a counterparty, agreeing to reverse the exchange later at a higher price. It's essentially collateralized short-term financing.

### 6.2 Front Office Narrative
- User selects a **counterparty** (bank/Primary Dealer). New counterparties are added by the administrator, not the front-office user.
- System shows which clients already have a Repo account at that counterparty; if a client doesn't have one, the front-office user can **request the back office to open one**.
- User selects clients/portfolios, then enters deal details: amount, tenure, rate. An "Add New Transaction" option supports multiple transactions per client.
- **Maturity handling**: view securities maturing today or in a date range, with status ("Instructed"/"Pending Instructions"), sortable/filterable by security type and date. Users can roll over a maturing repo (adding new amount, tenure, rate fields) or enter a brand-new repo.
- **Pre-maturity (early exit) handling**: view outstanding repos, select one, enter a premature date and rate — the system then **calculates** the premature amount automatically. Reinvestment details can be entered at the same time.
- **Final approval**: only the **PM** can authorize a deal, which is then emailed to the counterparty. One email is sent per counterparty containing all relevant instructions.

### 6.3 Back Office Narrative
- Process starts with a **comprehensive log of all deals**, organized first by security, then by institution.
- **Repo letters** are generated automatically from deal details (individually or for all counterparties), sent for digital signature, then emailed to counterparties. Multiple same-amount deals for one client across different portfolios can be **consolidated into a single instruction letter** (e.g., two 5M deals → one 10M letter) — but portfolio-level detail must remain distinguishable within.
- **RVP (Receive Versus Payment) process**: counterparty-provided collateral details (ISIN, Face Value, Price, Investment Value, sometimes Maturity Value) are logged. The system retrieves market prices to calculate the security's market value and validate that it exceeds `(100+X)%` of the maturity value — where **X is a compliance/PM-controlled margin** (e.g., 4% for bills). If this requirement isn't met, **PM or Head of Operations approval** is required. Multiple collaterals per transaction are supported. The system alerts if an entered ISIN isn't found in the weekly-updated outstanding government securities database. A pop-up confirms pre-trade compliance if a T-Bond is selected.
- **DVP (Delivery Versus Payment) process**: collateral is selected from existing assets, separated by custodian, and automatically valued at market price on the DVP date. This also applies to Repo Maturity handling.
- **Repo amounts integrate automatically into the Placement Sheet** for settlement tracking.
- **Managing collateral changes**: users access outstanding repos grouped by counterparty, select a security, and either recall/add collateral amounts (triggering **DVF/RVF** — security-only exchanges with no cash movement) or add new collateral (triggering a new haircut calculation and, if LKB-related, a pre-trade compliance pop-up).
- **Confirmation document reconciliation**: counterparty confirmations are input (manually or extracted) and compared against system deal records. Matches update status to "Matched"; mismatches pop up an "unmatched trade" alert, and a status report of unmatched trades is generated for resolution. Reconciliation fields: Client Name, Address, Investment Amount, Maturity Amount, Rate, Transaction/Investment Date, Maturity Date, ISIN, Face Value, Day Basis. If a field is missing from a confirmation, **Head of Operations** authorizes proceeding anyway.
- **Regulatory haircut minimums** (system-enforced, but Compliance can change the percentages): ≤1 year = 4.0%; 1–3 years = 6.0%; 3–5 years = 8.0%; 5–8 years = 10.0%; >8 years = 12.0%.

### 6.4 Repo Activity Diagram

```mermaid
flowchart TD
    A([Select Counterparty]) --> B{Client has\nRepo account here?}
    B -- No --> C[Request Back Office\nto open new account]
    B -- Yes --> D[Select Client(s) and Portfolio(s)]
    C --> D
    D --> E[Enter Amount, Tenure, Rate\nper transaction]
    E --> F{New investment,\nMaturity rollover,\nor Pre-maturity exit?}
    F -- New --> G[Standard deal entry]
    F -- Maturity Rollover --> H[Enter Rollover/Redemption Amount,\nNew Tenure, New Rate]
    F -- Pre-maturity --> I[Enter Premature Date/Rate;\nsystem auto-calculates Premature Amount]
    G --> J{PM authorizes deal?}
    H --> J
    I --> J
    J -- No --> D
    J -- Yes --> K[Email sent to counterparty;\nBack Office notified]
    K --> L[Back Office generates\nRepo letter, sends for signature]
    L --> M[RVP or DVP collateral process]
    M --> N{Market value ≥\n(100+X)% of maturity value?}
    N -- No --> O[PM or Head of Operations\napproval required]
    O --> P
    N -- Yes --> P[Collateral logged]
    P --> Q[Counterparty sends\nconfirmation document]
    Q --> R{Confirmation matches\nsystem records?}
    R -- No --> S[Flag unmatched trade;\ngenerate status report]
    S --> Q
    R -- Yes --> T[Status: Matched]
    T --> U[Integrate into\nPlacement Sheet]
    U --> End([Repo settled and reconciled])

    classDef decision fill:#fff4cc,stroke:#c9a02e,color:#5c4a0c;
    class B,F,J,N,R decision;
```

---

## 7. Treasury Bills (T-Bill) — Detailed Section

### 7.1 Purchase — Front Office
- T-Bills can be bought in the **primary market** (via auction, through Primary Dealers — with a **default first phase** for bids, and an optional **second phase** if the first is unsuccessful) or the **secondary market**.
- User selects market type (primary/secondary) and phase (if primary), then selects a counterparty (PD or bank), sees which clients have accounts there, and can request the back office to open new accounts as needed.
- **ISIN selection**: system shows all currently available market ISINs (static data requiring **weekly updates**, including auction notices and matured ISINs — automation vs. manual update to be confirmed with the technical team).
- **Client tagging**: portfolio IDs are shown per selected ISIN, with pre-trade compliance considerations built in.
- **Deal table**: face value and purchase yield are entered; settlement value is **auto-calculated**. Multiple bids per portfolio are supported.
- **Deal submission**: a Final Deal Table adds client name, GSEC account, and custody account details; email format varies for auction vs. secondary-market orders, sorted by ISIN, then yield, then client.
- **File upload alternative**: a standardized downloadable Excel template (fields: ISIN, Client Code, Portfolio ID, Amount, Yield, Settlement Date) supports bulk deal entry, with invalid-ISIN highlighting both in Excel and on upload.
- **Deal consolidation**: same ISIN + same yield across two portfolios of the same client → merged into one line in the generated email.
- **Deal amendment**: allowed up to the transaction date from the front office; after that, only back office (at reconciliation) can amend. Already-PM-authorized deals are visibly marked as such.

### 7.2 Purchase — Back Office
- After deal approval, back office is notified of pending T-Bill deals.
- **Instruction letters** are generated from deal data (noting: two related deal entries may still generate just **one** external instruction letter).
- **Deal verification**: back office reviews a queue of pending deals; verification fields are Client Name, Address, Traded Date, Settlement Date, Settlement Value, Face Value, Price, ISIN, Maturity Date, Yield. Deals not accepted can be **cancelled**.
- **Counterparty confirmation handling**: confirmations are uploaded or manually entered, then matched against Date, Face Value, ISIN, Counterparty, and Yield; the system calculates price for comparison.
- **Discrepancies**: partially-executed/failed trades → PM authorizes; clean-price deviations → Head of Operations authorizes.
- **Settlement**: once matched, status becomes "matched"; payables are generated for settlement dates after the transaction date; both FO and BO can view a next-day list of unsettled trades; valuation method may vary by portfolio.
- **RVP generation**: back office generates the RVP document; the Placement Sheet reflects the settlement value.

### 7.3 Sale — Front Office
- Similar structure: select counterparty, then select **either** by ISIN **or** by client (each path surfaces the relevant complementary data — Portfolio ID, Purchase Yield, Security ID, Face Value). Enter Sale Face Value and Sale Yield; settlement value auto-calculates. Final Deal Table adds client name, GSEC account, settlement date, custody account.

### 7.4 Sale — Back Office
- Mirrors the purchase back-office flow, but with **DVP** (Delivery Versus Payment) generation instead of RVP, and a status option for **trades not executed** (e.g., unsuccessful at auction).

### 7.5 T-Bill Activity Diagram (Purchase)

```mermaid
flowchart TD
    A([Open T-Bill Purchase screen]) --> B{Primary or\nSecondary market?}
    B -- Primary --> C[Select auction phase:\n1st or 2nd]
    B -- Secondary --> D[Select Counterparty]
    C --> D
    D --> E[View client accounts at PD;\nrequest new account if needed]
    E --> F[Select ISIN\nweekly-updated static list]
    F --> G[Tag Portfolio IDs to ISIN\nwith pre-trade compliance check]
    G --> H[Enter Face Value + Purchase Yield;\nsystem auto-calculates Settlement Value]
    H --> I{Deal entry method}
    I -- Manual --> J[Add bids in Deal Table]
    I -- File Upload --> K[Download/fill/upload\nstandard Excel template]
    J --> L[Final Deal Table:\nadd client name, GSEC account,\ncustody account]
    K --> L
    L --> M{Deal consolidation:\nsame ISIN + yield,\nsame client, multi-portfolio?}
    M -- Yes --> N[Merge into single email line]
    M -- No --> O[Keep as separate line]
    N --> P[Send deal email to broker/PD]
    O --> P
    P --> Q[Back Office notified\nof pending deal]
    Q --> R[Generate instruction letter;\nsend for signature]
    R --> S[Verify deal fields:\nname, dates, value, ISIN, yield]
    S --> T{Counterparty\nconfirmation matches?}
    T -- No --> U[Discrepancy escalated:\nPM or Head of Operations]
    U --> T
    T -- Yes --> V[Status: Matched]
    V --> W[Generate RVP;\nreflect in Placement Sheet]
    W --> End([T-Bill purchase settled])

    classDef decision fill:#fff4cc,stroke:#c9a02e,color:#5c4a0c;
    class B,I,M,T decision;
```

---

## 8. Treasury Bonds (T-Bond)

T-Bonds follow a **very similar process to T-Bills** but with key differences:
- T-Bills are **discount securities** (bought below face value; the discount is the return); T-Bonds pay **coupons every six months** until maturity, then repay the face value.
- The system must **track expected coupons as receivables** until actually received.
- **Partial sales** of bonds require the system to **re-calculate the receivable coupon** on the remaining held quantity.
- The system must support **floating-rate** T-Bonds, adjusting rates based on market conditions, with **alerts** prompting users to update rates when adjustments are needed.
- T-Bonds and T-Bills must be presented in **separate interfaces** despite the process similarity, due to these structural differences.

---

## 9. Fixed Deposits (FD)

### 9.1 Front Office Narrative
- Two FD sub-types: **Interest-at-Maturity** deposits, and **Regular Interest Deposits (RID)** — coupon-style, paid monthly/quarterly/semi-annually/annually as agreed at inception.
- **Senior citizen detection**: system tracks client birthdate and automatically checks senior-age eligibility; if applicable, a pop-up asks the PM whether a different (senior) rate applies.
- **Maturity handling**: same pattern as Repo (view maturing holdings by date/range, status Instructed/Pending/**"NR"** — Not Required, used for Debentures and Treasury Securities where instructions aren't needed). Rollover fields: Rollover Amount, Tenure Type, Tenure, Interest Frequency, Rate, plus a "Click if to Split" option (**flagged as needing further clarification from Lynear** — exact behavior undefined in the BRD). New (non-rollover) FDs require Investment Date, Investment Amount, Interest Rate, Interest Frequency, Tenure.
- **Pre-maturity handling**: view outstanding deposits (FD + RID), filter by date range/counterparty, select a security, enter premature date — system generates the premature amount. FD Number is also displayed.
- **Premature letter generation**: generated from stored details; can be sent digitally (with signed-letter upload) or printed/physically signed/scanned back in. Received amounts must then be reconciled in cash.

### 9.2 Back Office Narrative
- Process begins with a comprehensive deal log, organized by security then institution.
- **RID reconciliation fields**: Client Name, Address, Investment Amount, Rate, Investment Date, Maturity Date, FD Number, Interest Payment Frequency, Counterparty, Interest Calculation method (day/month basis, day-count convention e.g. actual/actual, actual/365). Static data discrepancies require **Head of Operations** approval to correct.
- Back office can run an **FD submission letter (report)**.
- **Maturity Deposits Reconciliation**: maturity letters generated (individually or for all counterparties), sent for **physical** signature, then emailed to counterparties, with status tracking (e.g., "certificate signed and sent to CP"). Maturity-date calculation methodology **varies by counterparty**:
  - Some count exact days from investment start (accounting for leap years and month lengths).
  - Some calculate interest per full year held (e.g., 5-year FD at 10% = 10%/year for 5 years).
  - Others calculate per exact day held (including leap-year adjustments).
- FD maturity and FD investment must both appear in the **Placement Sheet** (investment also appears in "DFT" — likely a daily fund transfer/tracking mechanism).
- Prematurity and FD rollover processes must be supported; confirmations must link back to the originating deal.

### 9.3 Fixed Deposit Activity Diagram

```mermaid
flowchart TD
    A([FO: Select counterparty + client]) --> B[Select FD type:\nInterest-at-Maturity or RID]
    B --> C{Client qualifies\nas senior citizen?}
    C -- Yes --> D[Pop-up: apply\nsenior rate?]
    C -- No --> E[Enter Investment Date,\nAmount, Rate, Frequency, Tenure]
    D --> E
    E --> F[Deal sent for\nPM authorization]
    F --> G[Back Office: log deal\nby security then institution]
    G --> H[RID reconciliation:\nverify name, rate, dates,\nfrequency, day-count convention]
    H --> I{Maturity approaching\nor requested early exit?}
    I -- Standard maturity --> J[Generate maturity letter;\nphysical signature; email to CP]
    I -- Premature exit --> K[Enter premature date;\nsystem calculates premature amount]
    J --> L{Client rolls over?}
    L -- Yes --> M[Enter Rollover Amount,\nTenure, Frequency, Rate]
    L -- No --> N[Redemption processed;\nreconcile received cash]
    K --> N
    M --> F
    N --> O[Reflect in Placement Sheet]
    O --> End([FD lifecycle event\ncomplete])

    classDef decision fill:#fff4cc,stroke:#c9a02e,color:#5c4a0c;
    class C,I,L decision;
```

---

## 10. Unit Trust (UT) Investment

### 10.1 Front Office Narrative
- User selects a **counterparty** (Unit Trust fund provider, sourced from UTASL database), sees clients with existing accounts there, and can request back office to open new accounts.
- User selects client(s)/portfolio(s), enters **investment amounts**; an "Add Another Investment" option supports investing in a second fund within the same deal.
- **Redemption** can be added within the same deal ("Add a Redemption"), showing clients with holdings at that counterparty. Users enter **either** redemption units **or** redemption value (never both), with a "Full" redemption shortcut and validation preventing redeeming more than the current holding (a pop-up suggests "Full" redemption if the entered LKR value exceeds the current value).
- **Deal creation**: multiple redemptions for the same client/fund are consolidated into one grouped line in the email. Deal details sent: Date, Client Name, Custody Bank, Custody Account, Fund, Transaction type, Units (redemption) or Value (investment).

### 10.2 Back Office Narrative
- **Client Creation Request**: logged in the system when initiated; back office has visibility of pending requests plus email notification; forms are ideally auto-populated (manual entry as fallback); upon approval, the account is opened and the database updated.
- **Investments and Redemptions**: deals generate back-office module entries; documentation (letters/forms) is prepared, filled electronically or manually, and sent to the counterparty based on the sender's access level.
- **Reconciliation**: confirmations are uploaded and enriched with Number of Units, Value, Fund, Date, and Type (subscription/redemption); dates are matched; status updates once reconciled. **Units created remain "uncleared" until reconciled** for investment transactions.
- **Document Submission to Custodian**: system status is updated once the document is submitted.
- **Holdings update**: the system automatically updates holdings following recent investment/redemption activity.

---

## 11. Securitizations

- **Request for Securitizations**: Front Office initiates via email, specifying Issuer, Trust Name, Trustee, Tenures, and Rates.
- **Deal Entry**: FO selects from available securities, tagging multiple clients per security, then specifies investment amounts per client.
- **Letter generation**: system-generated letter is printed and routed for authorized signature.
- **Settlement**: cash transfers to the Trust account (linked to Placement Sheet) on settlement date; certificates may arrive up to a week later and must be reconciled (fields: Maturity Date, Maturity Amount, Rate, Trust Name, Client Name) — null-value handling supported with Head of Operations authorization when fields are missing.
- **Maturity Handling**: instead of a deal order, a system-generated letter to trustees provides fund-transfer instructions. If a certificate is sold or a client exits, there must be a mechanism to remove it from the database — this rule applies across **all** security types, not just securitizations.

---

## 12. Commercial Papers

- Works **identically to the Securitization process**, with one difference: Commercial Papers **do not maintain any trustee details**. The BRD explicitly states the detailed process is not repeated since it mirrors Securitizations.

---

## 13. Debentures

### 13.1 Primary Market (including IPOs) — Front & Back Office
- **Security Creation and Issuance**: securities are created only once allotted (not before); the process specifies a start/issuer date and whether interest is payable (zero-coupon vs. coupon-paying debentures both supported).
- **IPO Applications & Receivables**: PM sends an application email; interest calculation is **deferred until debentures are actually received**.
- **Fund Transfer**: executed once opening dates are notified; RTGS payments apply for transfers exceeding 100 million.
- **Investment Amounts**: rupee receivables (interest) tracked based on the IPO.
- **Allotment**: until allotment, debentures are receivables; upon allotment, positions update and coupons generate. **Partial allotments** are supported, adjusted during reconciliation.
- **Reconciliation**: verifies receipt of allotment letters; all fields (Received Face Value, Received Number of Debentures, Category/Type, Issuer, Rate, Maturity Date) must be reconciled before the record is considered fully complete (flagged in the BRD as needing further clarification from Lynear on exact completion criteria).
- **Refunds**: handled via a separate cash-transaction recording window.
- **Maturity/Valuation**: Mark-to-Market (using last traded price) or Interest-Accrued-basis valuation; some cases may need to be spread over a specific T-Bond reference — this needs to be incorporated into the design.

### 13.2 Secondary Market — Front & Back Office
- **Front Office deal entry**: security selection (requesting back office to add a security if not already in static data, unless a full listed-securities download is available), multi-client selection, quantity, yield or price. Instruction letters are dispatched to brokers only after **physical director signatures** are obtained.
- **Back Office**: reconciles broker confirmations against deal entries upon receipt; generates coupons for available securities; if a client already holds a position in the debenture being newly acquired, the system adjusts the existing position and recalculates coupons accordingly.

---

## 14. Savings Deposits and Sweeping Account Management

### 14.1 Savings Deposits — Front Office
- PM selects counterparty and client, checks for an existing account, and requests back office to open one if needed.
- Multiple portfolio IDs can be selected for investment (similar pattern to UTI/Repo); **only the investment amount is required** — tenure/rate are not entered at this stage.

### 14.2 Savings Deposits — Back Office
- Back office enters **investment rates**, which can vary month to month and are managed within defined **thresholds/slabs** per counterparty (Issuer ID, effective From Date, account type).
- Floating interest rates are updated with default interest dates.
- Each savings deposit gets its **own separate Security ID**, comprising Account Number, Client ID, Issuer, Issuer Date, Portfolio ID, Account Name, and Account Type.

### 14.3 Sweeping Account Mechanics
- A single money-market/sweeping account is maintained at the custodian (example given: Hatton National Bank).
- Because the plain custodian/cash account earns **0% interest**, Lynear keeps only a **minimum balance (LKR 5,000)** there and automatically transfers the excess into the interest-bearing savings account.
- When cash is needed for a new investment, funds automatically transfer **back** from the savings account to the custodian/cash account tied to the relevant client portfolio.
- Portfolio summary and settlement diary reports give PMs the cash visibility needed for purchasing/settlement decisions.
- Every credit/debit to the custodian/cash account must be **allocated to the correct portfolio** — normally determined by Security ID, but the system must also let a PM specify the portfolio directly for cash transactions they request (e.g., a fund transfer to a client).
- **Example structure** — one counterparty account can map to multiple internal Lynear savings-deposit securities, one per portfolio:

| Client Code | Portfolio IDs | Lynear Savings Deposit Account (Custodian) | Account at Counterparty |
|---|---|---|---|
| Client 001 | FI-INV | SD FI INV 001 | SD 001 |
| | FI-Cash | SD FI CASH 001 | |
| | FI-CORE | SD FI Core 001 | |

- **At end of day, all portfolio values and savings account values are matched/reconciled** to ensure accuracy.

### 14.4 Savings/Sweeping Activity Diagram

```mermaid
flowchart TD
    A([Cash received/available\nin custodian account]) --> B{Balance exceeds\nLKR 5,000 minimum?}
    B -- No --> C[Retain balance,\nno sweep needed]
    B -- Yes --> D[Automatically sweep excess\nto Savings Deposit account]
    D --> E[Back Office applies\ncurrent rate slab/threshold]
    E --> F[Track under portfolio-specific\nSecurity ID]
    F --> G{PM needs cash\nfor new investment?}
    G -- No --> H[Continue earning interest]
    G -- Yes --> I[Auto-transfer funds back to\ncustodian/cash account\nfor that portfolio]
    I --> J[Allocate credit/debit\nto correct portfolio\nvia Security ID or PM instruction]
    J --> K[Day-end: match portfolio values\nagainst savings account values]
    K --> End([Reconciled])
    H --> K

    classDef decision fill:#fff4cc,stroke:#c9a02e,color:#5c4a0c;
    class B,G decision;
```

---

## 15. Functional Requirements — Full Traceable List

**ID prefix key:** `FI` = Fixed Income (module-wide); `FI-REP` = Repo; `FI-TB` = Treasury Bill/Bond; `FI-FD` = Fixed Deposit; `FI-UT` = Unit Trust; `FI-SEC` = Securitization/Commercial Paper; `FI-DEB` = Debenture; `FI-SAV` = Savings/Sweeping.

### 15.1 Module-Wide
| ID | Requirement | Type |
|---|---|---|
| FI-01 | System must manage Lynear's internal risk rating and external agency ratings (e.g., Fitch) as tracked security determinants. | Functional |
| FI-02 | Clients must not see which specific securities were purchased on their behalf until the monthly report is issued. | Business Rule |
| FI-03 | Lynear must supply all instruction letter, counterparty email, and custodian letter templates referenced throughout the module — these are inputs ATrad depends on, not something the BRD defines. | Dependency |
| FI-04 | Every security type's process is described as **to-be** and may change based on development feasibility — treat as directional, not final, design. | Note |
| FI-05 | Across all security types, if a certificate/instrument is sold or a client exits, the system must provide a way to **remove it from the database** while preserving audit history. | Business Rule |

### 15.2 Repurchase Agreements (Repo)
| ID | Requirement | Type |
|---|---|---|
| FI-REP-01 | Support counterparty selection (banks and PDs), showing existing Repo account holders and enabling new-account requests to back office. | Functional |
| FI-REP-02 | Support client/portfolio selection with client code and portfolio ID display. | Functional |
| FI-REP-03 | Deal entry fields: Client Code, Portfolio ID (pre-loaded), Amount, Tenure, Rate; "Add New Transaction" for additional entries per client. | Functional |
| FI-REP-04 | One consolidated instruction email per counterparty, covering all relevant deals. | Business Rule |
| FI-REP-05 | Maturity view: current-date and date-range filtering, status (Instructed/Pending), sortable/filterable by security type and date, with rollover support (new fields: Addition/Redemption Amount, New Amount auto-populated, New Tenure Type, Tenure, New Rate). | Functional |
| FI-REP-06 | Confirmation/submission step required before instructions go to next-level authorization; only the **PM** authorizes release to counterparty. | Business Rule |
| FI-REP-07 | Validation checks required on all input fields (required fields filled, values within acceptable ranges) with clear error messaging. | Functional |
| FI-REP-08 | Pre-maturity: filter outstanding repos by client/date/counterparty; select a security; enter premature date/rate; system **auto-calculates** the premature amount; supports reinvestment detail entry. | Functional |
| FI-REP-09 | Back office: comprehensive deal log organized by security then institution. | Functional |
| FI-REP-10 | Repo letters auto-generated from deal details, individually or bulk per counterparty; consolidation of same-amount same-client multi-portfolio deals into one letter, while keeping per-portfolio detail intact. | Functional |
| FI-REP-11 | RVP: log collateral details (ISIN, Face Value, Price, Investment/Maturity Value); auto-retrieve market price; validate market value ≥ (100+X)% of maturity value, where X is Compliance/PM-configurable per counterparty; require PM/Head of Operations approval if unmet; support multiple collaterals per transaction; alert on unknown ISIN (against weekly-updated GSEC database); pre-trade compliance pop-up for T-Bonds. | Business Rule |
| FI-REP-12 | DVP: select collateral from existing assets, separated by custodian; auto-value at market price on DVP date; applies to Repo Maturity too. | Functional |
| FI-REP-13 | Repo cash flows integrate automatically into the Placement Sheet. | Functional |
| FI-REP-14 | Collateral change management: access outstanding repos by counterparty; recall/add amounts trigger DVF/RVF (security-only exchange); new collateral triggers new haircut calculation and pre-trade compliance pop-up (for LKB). | Functional |
| FI-REP-15 | Confirmation reconciliation: input/extract confirmation data; compare against system records; flag unmatched trades with alerts and a status report; link confirmations to their originating deal. | Functional |
| FI-REP-16 | Reconciliation fields: Client Name, Address, Investment Amount, Maturity Amount, Rate, Transaction/Investment Date, Maturity Date, ISIN, Face Value, Day Basis; missing fields require Head of Operations authorization. | Functional |
| FI-REP-17 | Regulatory minimum haircuts by remaining term: ≤1yr 4.0%, 1–3yr 6.0%, 3–5yr 8.0%, 5–8yr 10.0%, >8yr 12.0% — Compliance can change these percentages. | Business Rule |

### 15.3 Treasury Bills
| ID | Requirement | Type |
|---|---|---|
| FI-TB-01 | Support primary market (auction, with default 1st phase and optional 2nd phase) and secondary market purchase paths. | Functional |
| FI-TB-02 | Counterparty selection with account-existence visibility and new-account request capability. | Functional |
| FI-TB-03 | ISIN selection from a static, weekly-updated list including auction notices and matured ISINs. | Functional |
| FI-TB-04 | Client tagging per ISIN with pre-trade compliance considerations. | Functional |
| FI-TB-05 | Deal table auto-calculates Settlement Value from Face Value and Purchase Yield; supports multiple bids per portfolio. | Functional |
| FI-TB-06 | Final Deal Table + email generation, varying format for auction vs. secondary market, sorted by ISIN → Yield → Client. | Functional |
| FI-TB-07 | File-upload alternative via standardized Excel template (ISIN, Client Code, Portfolio ID, Amount, Yield, Settlement Date), with invalid-ISIN highlighting. | Functional |
| FI-TB-08 | ISIN database sourced from CBSL, kept current, with alerts for invalid/matured/missing ISINs. | Functional |
| FI-TB-09 | Deal consolidation: same ISIN + same yield within same client's multiple portfolios merges into one email line. | Business Rule |
| FI-TB-10 | Deal amendment allowed up to transaction date from Front Office; after that, only Back Office at reconciliation; PM-authorized deals visibly marked. | Business Rule |
| FI-TB-11 | Back office notified of pending deals post-approval; generates instruction letters (2 internal deals may = 1 external letter). | Functional |
| FI-TB-12 | Deal verification fields: Client Name, Address, Traded Date, Settlement Date, Settlement Value, Face Value, Price, ISIN, Maturity Date, Yield; supports deal cancellation. | Functional |
| FI-TB-13 | Confirmation handling: upload/manual entry; match Dates, Face Value, ISIN, Counterparty, Yield; system calculates and compares price. | Functional |
| FI-TB-14 | Discrepancy routing: partial/failed trades → PM; clean-price deviation → Head of Operations. | Business Rule |
| FI-TB-15 | Settlement: status "matched" post-confirmation; payables generated; next-day unsettled-trades list available to both FO and BO; valuation method may vary by portfolio. | Functional |
| FI-TB-16 | RVP document generation (purchase) / DVP document generation (sale) from the system, reflected in the Placement Sheet. | Functional |
| FI-TB-17 | Sale flow: select by ISIN or by Client; enter Sale Face Value and Sale Yield; auto-calculate Settlement Value. | Functional |
| FI-TB-18 | Sale back-office: supports a status for trades not executed (e.g., unsuccessful at auction). | Functional |
| FI-TB-19 | T-Bonds require separate interfaces from T-Bills despite process similarity, due to coupon tracking, partial-sale coupon recalculation, and floating-rate support with update alerts. | Business Rule |

### 15.4 Fixed Deposits
| ID | Requirement | Type |
|---|---|---|
| FI-FD-01 | Support two FD types: Interest-at-Maturity and Regular Interest Deposits (RID) with configurable payout frequency. | Functional |
| FI-FD-02 | Auto-detect senior-citizen eligibility from client birthdate; prompt PM about applying a differentiated senior rate. | Functional |
| FI-FD-03 | Maturity handling mirrors the Repo pattern; includes an "NR" (Not Required) status for Debentures/Treasury Securities where instructions aren't needed. | Functional |
| FI-FD-04 | Rollover fields: Rollover Amount, Tenure Type, Tenure, Interest Frequency, Rate, plus a "Click if to Split" option — **behavior needs clarification from Lynear.** | Open Item |
| FI-FD-05 | Only the PM may authorize submission of FD instructions. | Business Rule |
| FI-FD-06 | Pre-maturity: filter outstanding deposits by date range/counterparty; enter premature date; system generates the premature amount; FD Number displayed. | Functional |
| FI-FD-07 | Premature letter generation, sent digitally (with signed-copy upload) or physically signed/scanned; received amounts reconciled in cash. | Functional |
| FI-FD-08 | RID reconciliation fields: Client Name, Address, Investment Amount, Rate, Investment Date, Maturity Date, FD Number, Interest Frequency, Counterparty, Interest Calculation method (day/month basis, day-count convention). | Functional |
| FI-FD-09 | Static data discrepancies require Head of Operations approval to correct. | Business Rule |
| FI-FD-10 | Maturity letters generated (individually/bulk), require **physical** signature, then emailed, with status tracking. | Functional |
| FI-FD-11 | Maturity date/interest calculation methodology varies by counterparty (exact-day count vs. per-year vs. per-day-with-leap-year); system must accommodate all three methodologies. | Business Rule |
| FI-FD-12 | FD maturity and investment both reflected in the Placement Sheet (investment also in "DFT"). | Functional |
| FI-FD-13 | Confirmations must link back to their originating deal. | Business Rule |

### 15.5 Unit Trust Investment
| ID | Requirement | Type |
|---|---|---|
| FI-UT-01 | Counterparty selection sourced from UTASL database, with existing-account visibility and new-account request capability. | Functional |
| FI-UT-02 | Client/portfolio selection followed by per-client investment amount entry, with "Add Another Investment" for multi-fund entry in one deal. | Functional |
| FI-UT-03 | Redemption addable within the same deal; user enters **either** units **or** value (not both), with "Full" redemption option and over-redemption validation (pop-up suggesting Full redemption). | Business Rule |
| FI-UT-04 | Multiple redemptions for same client/fund consolidate into one grouped email line. | Business Rule |
| FI-UT-05 | Deal details sent: Date, Client Name, Custody Bank, Custody Account, Fund, Transaction type, Units/Value. | Functional |
| FI-UT-06 | Client Creation Request: logged in system, visible to back office with email notification, ideally auto-populated forms (manual fallback), account opened on approval with database update. | Functional |
| FI-UT-07 | Investment/Redemption deals generate back-office entries; documentation prepared and sent per user access level. | Functional |
| FI-UT-08 | Reconciliation: confirmation upload, enrichment (Units, Value, Fund, Date, Type), date matching, status update; investment units remain **"uncleared" until reconciled.** | Business Rule |
| FI-UT-09 | Custodian document submission status tracked in system. | Functional |
| FI-UT-10 | Holdings auto-update following investment/redemption activity. | Functional |

### 15.6 Securitizations & Commercial Papers
| ID | Requirement | Type |
|---|---|---|
| FI-SEC-01 | Front Office initiates a Securitization request via email, specifying Issuer, Trust Name, Trustee, Tenures, Rates. | Functional |
| FI-SEC-02 | Deal entry: select from available securities, multi-client selection, per-client investment amounts. | Functional |
| FI-SEC-03 | System-generated letter, printed and routed for signature. | Functional |
| FI-SEC-04 | Settlement: cash to Trust account linked to Placement Sheet; certificates reconciled up to a week later against fields Maturity Date, Maturity Amount, Rate, Trust Name, Client Name; null-value handling with Head of Operations authorization. | Functional |
| FI-SEC-05 | Maturity handling via system-generated letter to trustees (no separate deal order). | Functional |
| FI-SEC-06 | Commercial Papers reuse the identical process, minus trustee-detail tracking. | Functional |

### 15.7 Debentures
| ID | Requirement | Type |
|---|---|---|
| FI-DEB-01 | Security creation occurs only upon allotment; captures start/issuer date and interest-payable flag (zero-coupon vs. coupon-paying support). | Business Rule |
| FI-DEB-02 | IPO applications sent by PM email; interest calculation deferred until debentures are actually received. | Business Rule |
| FI-DEB-03 | Fund transfers executed on notified opening dates; RTGS required for transfers over 100 million. | Business Rule |
| FI-DEB-04 | Until allotment, debentures are tracked as receivables; upon allotment, positions update and coupons generate; partial allotments supported, adjusted at reconciliation. | Functional |
| FI-DEB-05 | Reconciliation requires verifying receipt of allotment letters and completing all fields (Received Face Value, Received Number, Category/Type, Issuer, Rate, Maturity Date) — **exact completion criteria pending clarification from Lynear.** | Open Item |
| FI-DEB-06 | Refunds handled via a separate cash-transaction recording window. | Functional |
| FI-DEB-07 | Valuation: Mark-to-Market (last traded price) or Interest-Accrued basis; some cases spread over a specific T-Bond reference (needs incorporation into design). | Functional |
| FI-DEB-08 | Secondary market deal entry: security selection (request back office to add if missing, unless full static download available), multi-client selection, quantity, yield/price; instruction letters require **physical director signatures** before dispatch to brokers. | Business Rule |
| FI-DEB-09 | Back office reconciles broker confirmations against deal entries; generates coupons for available securities; adjusts and recalculates coupons if the client already holds a position in the same debenture. | Functional |

### 15.8 Savings Deposits & Sweeping Accounts
| ID | Requirement | Type |
|---|---|---|
| FI-SAV-01 | Front Office: counterparty/client selection, existing-account check, new-account request to back office; multi-portfolio investment selection; only investment amount required (no tenure/rate at this stage). | Functional |
| FI-SAV-02 | Back office manages investment rates (can vary monthly) within counterparty-specific thresholds/slabs (Issuer ID, effective From Date, account type). | Functional |
| FI-SAV-03 | Floating interest rates updated with default interest dates. | Functional |
| FI-SAV-04 | Each savings deposit gets a distinct Security ID (Account Number, Client ID, Issuer, Issuer Date, Portfolio ID, Account Name, Account Type). | Business Rule |
| FI-SAV-05 | Sweeping logic: retain a minimum LKR 5,000 balance in the zero-interest custodian account; auto-transfer excess to the interest-bearing savings account; auto-transfer back when cash is needed for investment. | Business Rule |
| FI-SAV-06 | Every custodian-account credit/debit must be allocated to the correct portfolio, normally via Security ID, but with PM override capability for specific cash-transaction requests. | Business Rule |
| FI-SAV-07 | One counterparty account may correspond to multiple internal Lynear savings-deposit securities (one per portfolio). | Business Rule |
| FI-SAV-08 | Day-end reconciliation: match all portfolio values against savings account values. | Functional |

---

## 16. Business Rules Summary (Quick Reference)

1. **Clients never see individual security selections until the monthly report** — this is a deliberate confidentiality/authority rule, not a system limitation.
2. **The "X" margin value in Repo RVP checks, and haircut percentages, are Compliance/PM-controlled configuration**, not hardcoded constants.
3. **Debentures are only "created" as securities once allotted** — this differs from most other instruments, which typically exist as static data before a deal.
4. **Physical signatures are still required** in several flows (FD maturity letters, Debenture secondary-market instruction letters) — these are not fully digital processes even in the to-be design.
5. **One counterparty account can map to multiple internal Lynear-side accounts** (seen in both Repo collateral-by-custodian separation and the Savings/Sweeping structure) — the system must track this many-to-one relationship carefully.
6. **Unit Trust investment units remain "uncleared" until reconciled** — a specific intermediate state that must be modeled, not just "pending" vs. "complete."

---

## 17. Open Questions / Points Explicitly Flagged in the BRD

- **FD Rollover "Click if to Split" button**: exact behavior needs clarification from Lynear.
- **Debenture reconciliation completion criteria**: the BRD notes uncertainty about whether reconciliation is only "complete" once literally every field is filled — flagged for Lynear to clarify.
- **Debenture valuation spread over a specific T-Bond reference**: needs to be incorporated into the design but isn't fully specified yet.
- **Automation vs. manual update** of ISIN/auction-notice data (T-Bills) and CSE market data is left for the technical team to decide.
- Precise **department ownership** for various account-opening requests (who exactly fulfills "request back office to open an account") is implied but not exhaustively specified per security type.

---

## 18. Document Traceability

| Attribute | Value |
|---|---|
| Source BRD | ATrad Wealth_BRD_Fixed Income_V1.1.docx |
| Source Version | 1.1 |
| Source Date | 06/05/2024 |
| Source Author | Inoshika Herath (Senior Business Analyst) |
| Source Approver | Praveen De Silva (Associate Director) |
| This summary prepared | 22/07/2026 |
| Scope confirmed in source | In-scope: Fixed Income Module — all listed security types, front and back office. Out of scope: Equity Module. |
