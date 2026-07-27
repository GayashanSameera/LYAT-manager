# Investment Management Module — Detailed Requirements & Wireframes

Components: **IM-1 Investment Allocation**, **IM-2 Transfers (Cash / Equity)**,
**IM-3 Equity lifecycle (Deal Entry → List → Generation → TTR Recon → Custody Recon → Files)**,
**IM-4 Fixed Income lifecycle (5 products + settlement outputs + uploads)**,
**IM-5 Unit Trust Internal Transfer**, **IM-6 End Processes (EOD)**, **IM-7 Market Data (gap)**.

Story source: `User Stories/Investment Management.xlsx` (240 stories).
Test source: `ATrad_Investment_Management_Full_Test_Cases.xlsx` (346 TCs, all Not Executed).
Flows: `Requirements/Activity Diagrams/Investment Management` (11 mermaid diagrams).
Screens: `Existing Screens/INVESTMENT MANAGEMENT/**`.

---

## IM-1 Investment Allocation

**Purpose:** the planning bridge between portfolio strategy and trading. Per client: total
portfolio value, target vs current allocation per asset class (Equity, FI, UT, Cash), and the
incremental value needed to reach target. Drives downstream deal creation.

**Actors:** PM / operations user. **Status:** Released.

### Wireframe

```
+---------------------------------------------------------------------------------------------------------------+
| Investment Allocation                                                                                          |
|                    (!) Previous day's data used. Click 'Recalculate' for current calculations.  [Recalculate]  |
+---------------------------------------------------------------------------------------------------------------+
|    |Client|Client   |Total Portfolio |Target |Current|Incremental   |Target|Current|Incremental|Target|Current |
|    |Code  |Name     |Value           |Equity |Equity |Equity Value  |FI    |FI     |FI Value   |UT ...|Cash ...|
|----|------|---------|----------------|-------|-------|--------------|------|-------|-----------|------|--------|
| [✏]| AEI  |Shanelle |104,977,385,496 |35.00% | 0.00% |36,741,728,924|15.00%| 0.00% |15,746,607,| 8.00%|88/100% |
| [✏]| AP   |Arun A.  |     80,458,846 | 0.00% |96.78% |  -77,868,568 | 0.00%| 0.00% |      0.00 | 0.00%|100/3.2%|
| [✏]| KM   |Kasthuri |    400,000,000 |60.00% | 0.00% |  240,000,000 |20.00%| 0.00% |80,000,000 | 0.00%|60/100% |
+---------------------------------------------------------------------------------------------------------------+
   (columns continue: Target/Current/Incremental for UT and Cash; horizontal scroll)
```

### Columns

Per client row: `Total Portfolio Value`, then for each of Equity / FI / UT / Cash:
`Target Allocation %`, `Current Allocation %`, `Incremental Value`.

### Behaviors & rules

- R1. One row per client; usable across a large client book (IM-ALLOC-002/012).
- R2. Incremental value = f(target %, current %, total portfolio value); positive = buy /
  add, negative = reduce (IM-ALLOC-008…011, 024).
- R3. `Recalculate` refreshes all metrics from latest holdings/valuations; result must
  reconcile with total portfolio value and targets (IM-ALLOC-013/015/016); audited (017).
- R4. Freshness indicator: "Previous day's data used…" shown until recalculation (IM-ALLOC-014).
- R5. Row ✏ opens **Allocation Edit** to maintain client target allocations; saved targets
  drive the next recalculation; invalid target structures blocked (IM-ALLOC-018…021).
  *Expected rule: targets across asset classes must sum to 100% — screenshot data violates
  this (AEI: 35+15+8+88 = 146%) — see ISS-I-01.*
- R6. Allocation outputs are consumable by downstream deal-entry flows; on approval an
  allocation may trigger deal creation routed to Equity / FI / UT / Transfer (activity diagram
  block 2).
- R7. Access, permissions, audit per CC-01/02.

---

## IM-2 Transfers

### IM-2a Cash Transfer (Released)

**Purpose:** record client cash movements (funding/withdrawals) against custody accounts.

```
+----------------------------------------------------------------------------------------------+
| Cash Transfer                                                                                 |
| CUSTODY ACCOUNT DETAILS                                                                       |
| Account Number: [CLIENT IS NOT SELECTED]  Bank Name: [CLIENT IS NOT SELECTED]                 |
| Branch: [CLIENT IS NOT SELECTED]          Cash Balance: [CLIENT IS NOT SELECTED]              |
+----------------------------------------------------------------------------------------------+
| CASH TRANSFERS                                                                                |
| Client Code *                    | Client Name *                                              |
| [ Please select client code v ]  | [ Please select client name v ]                            |
| Transaction Type *               | Amount *                                                   |
| [ Withdraw|Deposit|Other Credits | [ Please enter the amount     ]                            |
|   |Other Debits           v ]    | Transaction ID *                                           |
| Remark                           | [ Automated Transaction ID (disabled) ]                    |
| [ multiline                   ]  |                                                            |
|                                                                   [ Clear ]  [ Save ]         |
+----------------------------------------------------------------------------------------------+
```

Rules:
- R1. Custody Account panel (Account Number, Bank, Branch, Cash Balance) populates only after
  valid client selection; instructional chips before that (IM-TR-CASH-002).
- R2. Client Code ↔ Client Name kept consistent; mismatched selection prevented (CASH-004).
- R3. Transaction Type enum: **Withdraw, Deposit, Other Credits, Other Debits** (CASH-005);
  posting logic follows the selected type downstream (CASH-013).
- R4. Amount numeric-validated; Transaction ID auto-generated read-only (CASH-006/007).
- R5. Mandatory: client, transaction type, amount. Save → confirmation; then routed to central
  approval (activity diagram: Client Management → Approval; approve updates custody cash
  balance / transfer status; reject returns for correction).
- R6. Transaction Date is selected in the flow (activity diagram) though not visible in the
  screenshot form — reconcile (ISS-I-02).

### IM-2b Equity Transfer (Released)

**Purpose:** move equity holdings for a client (transfer in/out, CDS-to-CDS internal moves).

Rules (stories + activity diagram):
- R1. Screen stays in an instructional empty state until a client is selected (IM-TR-EQ-004).
- R2. After client selection load: client, CDS account, entity, approval status, holdings.
- R3. Modes: **Transfer In/Out** (select transfer type) or **Internal** (CDS→CDS).
- R4. Flow: select stock → load current holding qty → enter transfer qty → enter average price
  → amount calculated → auto transaction ID → transaction date → target portfolio → remarks.
- R5. Transfers cannot exceed available/transferable holdings (IM-TR-EQ-008).
- R6. Save → record appears under Equity Transfer records; submit → central approval; approval
  updates holdings/destination portfolio/status.

---

## IM-3 Equity Investment lifecycle (Released)

Deal statuses: `Initial → Pending → Approved → Instruction_Sent` (then reconciliation).

### IM-3a New Deal Entry

```
+------------------------------------------------------------------------------------------------+
| New Deal Entry                                                              [ Buying Power: 0 ] |
| Client *                          | Broker            [ Please select client first (disabled) ] |
| [ Please choose client       v ]  | CDS Account       [ Please select client (disabled)      ] |
| Portfolio ID *                    | Deal Id *         [ Auto-Generated DealId (disabled)     ] |
| [ Please choose portfolio    v ]  | Transactional Type * [ Buy                            v ] |
| Stock *                           | Price To Be Confirmed * [ enter price                    ] |
| [ Please select a stock      v ]  | Settlement Date Selection * [ select option           v ] |
| Quantity * [ enter quantity    ]  | Security ID * [ Auto Generated Security ID (disabled)   ] |
| Last Closing Price (disabled)     |                                                            |
| Better Price * [ Equal       v ]  |                                                            |
| Portfolio Manager Note            |                                                            |
| [ multiline note              ]   |                                                            |
|                                                        [ Clear ]  [ Add To Deal Bucket ]       |
+------------------------------------------------------------------------------------------------+
| Deal Bucket   (staged deals list before submission)                                            |
+------------------------------------------------------------------------------------------------+
```

Rules:
- R1. Portfolio dropdown restricted to the selected client's portfolios (IM-EQ-003).
- R2. Broker + CDS account derive from client; Buying Power reflects client/portfolio context
  (IM-EQ-004/014). *Shows `0` before selection — should be an empty state, ISS-I-03.*
- R3. Deal ID and Security ID auto-generated (IM-EQ-007/012); Last Closing Price derived from
  stock selection.
- R4. Better Price rule (e.g. Equal / better-price options) documents execution intent (IM-EQ-010).
- R5. `Add To Deal Bucket` stages one or more deals before submission; blocked until mandatory
  fields valid (IM-EQ-015/017).

### IM-3b List View

Filters: Client, Status (All/Initial/Pending/Approved/Instruction_Sent), Broker, Stock.
Columns: Client, Portfolio ID, Broker, Stock, (Quantity,) Confirmed Price, Better Price,
PM Note, Approval Status, Action. `Add Deal` opens IM-3a. Status transitions audited.

### IM-3c Deal Generator & IM-3d Email Generation

Generate dealing instructions / broker emails from eligible (approved) deals; output must carry
the deal's client, broker, stock, quantity, pricing accurately; generation actions create audit
+ email-log entries (IM-EQ-028…031). After generation, status → `Instruction_Sent`.
*No template specifications exist — ISS-G-04.*

### IM-3e TTR Reconciliation (post-trade broker matching)

Sub-screens: TTR List, TTR File Upload, TTR Manual Entry (2-part form), TTR Reconciliation
View, TTR Reconciliation Approval, Trade Rejection Processing.

```
| TTR Reconciliation View                                  Current Date: [Wed Jul 08 2026] |
| Search by Broker: [ Select a broker v ] [Search] [Clear]                                 |
|        Client Identification        |      | PM Order      | Broker Execution   | Variance      |
| CDS Account | Client Code | Type | Stock | Qty | Price | Qty | Avg Price | Broker | Qty | Price |
|                                  No Records Found                                        |
```

Rules:
- R1. Two ingestion paths: file upload (validated format) and manual entry (IM-EQ-032/033).
- R2. Reconciliation view compares PM order qty/price vs broker execution qty/avg price and
  computes variance columns (IM-EQ-035/036).
- R3. Match → TTR Reconciliation Approval (approver formally accepts execution) (IM-EQ-037).
- R4. Mismatch/rejected trades → Trade Rejection Processing workflow (IM-EQ-038).
- R5. All TTR actions audited (IM-EQ-039).
- TTR List columns include: trade date, execution ID, company ID, broker IDs, contract info,
  client prefixes, participant IDs, brokerage, fees (per Platform Overview).

### IM-3f Custody Reconciliation

```
| Custody Reconciliation View                                                               |
| Custody Bank * [ select v ]        CDS Account [ select v ]                               |
| Trade Date *   [ date 📅 ]         Settlement Date [ date 📅 (disabled until…) ]          |
|                                                          [ Process ] [ Clear ]           |
| ☐ | CDS Account | Client Code | Broker | Type | Stock | Broker Execution      | Custodian | Custody Execution     | Status |
|   |             |             |        |      |       | Qty | AvgPrice | Turnover |        | Qty | AvgPrice | Turnover |     |
|                        No deals available for custody reconciliation.                     |
```

Rules: filter by bank/CDS/trade/settlement date, Process returns matching records only after
mandatory inputs; broker vs custody side-by-side with status; upload + manual entry paths;
clear resets; audited (IM-EQ-040…046).

### IM-3g Other File Uploads

Price List File (market prices → valuations) and Portfolio Action File (corporate/portfolio
events). Valid files accepted, invalid blocked with descriptive feedback; ingestion audited
(IM-EQ-047…050).

---

## IM-4 Fixed Income lifecycle

**Common product pattern** (applies to T-Bill, T-Bond, Savings, Commercial Paper,
Securitization — activity diagrams blocks 5–10):

```
Deal Entry → validate → Save → List View → Submit → Approval (maker-checker)
   → (rejected: return & correct)
   → approved → Email Generation → Letter Generation → send instruction
   → [optional settlement output: RVP / DVP / Placement Sheet / DFT Sheet]
   → Reconciliation (match executed records; investigate exceptions)
   → [optional File Upload link] → done
```

Shared rules: auto Deal ID + Security ID; client/counterparty/instrument from masters;
purchase/sale (or deposit/withdraw) mode toggle; separate purchase & sale lists where
applicable; every step audited; permission-gated.

### IM-4a T-Bill (Released) — Purchase deal entry wireframe

```
| T-Bill                                                       [ Purchase ] | Sale          |
| ADD DEAL                                                                                  |
| Trade Date * [ 📅 ]                    | Market *        [ Primary v ]                    |
| Phase *      [ select v ]              | Counterparty *  [ select v ]                     |
| Deal ID *    [ auto (disabled) ]       | Client Code *   [ select a Counterparty first v ]|
| Portfolio *  [ select Client first v ] | ISIN *          [ select v ]                     |
| Security ID* [ auto (disabled) ]       | Face Value *    [ enter ]                        |
| Purchase Yield (%) * [ enter ]         | Settlement Date * [ T+3 v ]                      |
|                                                          [ Reset ] [ Save ]              |
```

Extras: separate Purchase and Sale list views; Sale entry selects by client and by ISIN
(two screens); approval screen; deal reconcile screen; email + letter generation; RVP output
when settlement instruction needed.

### IM-4b T-Bond (Released)

Same as T-Bill plus coupon/series context loaded from instrument selection (coupon, price,
YTM appear in downstream reporting). DVP settlement output in diagram. Purchase + sale entry,
list, approval, reconciliation, email/letter generation.

### IM-4c Savings (NOT Released — Hold)

Deposit / Withdraw toggle. Custody account panel (Bank, Branch, Account Number chips) +
Buying Power badge. Fields: Client Code*, Portfolio ID* (client-dependent), Counterparty*
(client-dependent), Deal ID* (auto after counterparty), Account Type* (client-dependent),
Security ID* (auto), Amount*, Settlement Date* (default `T`). Grid below: Client Code,
Portfolio ID, Custody Account, Security ID, Deal ID, Counterparty, Account No, Account Type,
Investment Date, Deposit Amount, Approval Status, Settlement Date, Action. Plus approval,
list, reconciliation, email/letter generation screens.

### IM-4d Commercial Paper (Released)

Purchase + sale deal entry, list, approval, deal reconcile. Fields per pattern: issuer/
counterparty, CP instrument, principal, discount rate/yield, tenure/maturity, dates,
settlement details, remarks. (No email/letter screens captured; diagram includes them.)

### IM-4e Securitization (Released)

Structured product; most complex FI flow. Deal entry fields (screenshot):
Date*, Trust Name* (→ derives Issuer, Trustee, Arranger — disabled until trust chosen),
Deal ID* (auto), Market Type* (Primary), Tenure*, Rate (%)*, Client Code*, Portfolio ID*
(client-dependent), Investment Amount*, Security ID* (auto), Settlement Date* (default T),
Day Count* (Actual/365), "Settlment Value"* ← **typo, ISS-I-04**, Maturity Value* (computed, 0).
Plus list, approval, reconciliation, email/letter generation.

### IM-4f Settlement outputs (all NOT Released — Hold)

- **RVP Generation:** filters Collateral Type*, Trade Date*, Counterparty*; grid: No,
  Counterparty, Client Code/Name, ISIN, Face Value, GSEC Account, Account Type, Yield %,
  Price, Settlement Amount, Cash Account, Purpose, Maturity Value/Date, RVP Status.
  Pre-filter state: "Please apply the required filters and search to view records."
- **DVP Generation:** same operational pattern as RVP (IM-FI-STL-005).
- **Placement Sheet / DFT Sheet:** operational preparation/review outputs (IM-FI-OPS-001/002).

### IM-4g FI File Upload (NOT Released — Hold)

General FI file ingestion + valuation-method upload variant affecting pricing logic
(IM-FI-OPS-003/004); template-validated; audited.

---

## IM-5 Unit Trust — Internal Transfer (NOT Released — Hold)

```
| Internal Transfer                                                                      |
| Fund *                    [ Search and select fund                  v ]                |
| Client Name - From A/C *  [ Search and select source account (disabled until fund) v ] |
| Client Name - To A/C *    [ Search and select destination account  (disabled)      v ] |
| Value Date *              [ Select value date 📅 ]                                     |
| Price *                   [ Enter price ]                                              |
| Amount Transferred *      [ Enter amount ]                                             |
| No of Units Transferred * [ Enter units ]                                              |
|                                                   [ Clear ] [ Add ]                    |
|            Note - Add button is enabled when all the mandatory fields are filled       |
```

Rules: source/destination must both be valid accounts for the chosen fund and cannot be equal
(IM-UT-005/015/016); units cannot exceed transferable balance (IM-UT-017); amount–price–units
coherence validated (IM-UT-019); Add disabled until mandatory complete (IM-UT-011); processed
transfers adjust both holdings (IM-UT-021). The activity diagram additionally sketches a wider
UT lifecycle (deal entry, approval, email/letter, reconciliation, NAV file upload) — **screens
not built/captured; only Internal Transfer exists — ISS-G-05.**

---

## IM-6 End Processes (Released, incl. Approval; Approval screen has no screenshot)

### Run End-of-Day Process (modal)

```
| ▶ Run End-of-Day Process                                                    |
| Process Type * [ Equity v ]        Process Period * [ Day v ]               |
| Applicable Date * [ 2026-07-08 📅 ] Client Code [ Select client (optional) ]|
| Portfolio [ Select a client first (disabled) ]                              |
|                                              [ Cancel ] [ ▶ Run Process ]   |
```

Rules:
- R1. Mandatory: process type, period, applicable date (IM-EOP-009).
- R2. Scope: full population by default; optional client scope; optional portfolio scope
  (portfolio depends on client; invalid combinations blocked) (IM-EOP-011…014).
- R3. Duplicate/conflicting runs blocked with explanatory message (IM-EOP-016).
- R4. Success ("accepted for processing") and failure feedback (IM-EOP-017/018).
- R5. Prerequisites: pending approvals/uploads/reconciliations can block a run; failed runs
  reviewed via logs and retried (activity diagram block 11).
- R6. Governed process types route to **End Process Approval** (pending queue, approve/reject)
  before execution (IM-EOP-020…024).
- R7. Completed runs update downstream statuses/data only within selected scope; run history
  reviewable (IM-EOP-025…027).
- The End Processes list screen shows features with statuses, applicable dates, process start
  and end times (Platform Overview).

---

## IM-7 Market Data — GAP

Menu/folder exists; **no screenshots, no user stories, no test cases, complexity unscorable**.
Presumed home of price/yield/rate management. Requires discovery before any spec — ISS-G-06.
