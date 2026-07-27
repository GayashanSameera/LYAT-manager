# General Module — Detailed Requirements & Wireframes

Components: **GN-1 Dashboard**, **GN-2 Client Summary**, **GN-3 Reporting Module**
(Cash, Portfolio Valuation, FI Maturity, Transaction, Deal Entry, T-Bill/T-Bond/Debenture
Transactions).

Story source: `User Stories/General.xlsx` (57 stories).
Test source: `ATrad_General_Full_Test_Cases.xlsx` (70 TCs, all Not Executed).
Screens: `Existing Screens/GENERAL/**`.

**Release status:** Client Summary is **Released**; Dashboard and the entire Reporting Module
are **Not Released (Hold)**, despite screenshots and full test suites existing for both.

---

## GN-1 Dashboard (Not Released)

**Purpose:** cross-functional operational snapshot — urgent/expiring items and approval
backlog grouped by business area.

### Wireframe (matches screenshot exactly)

```
+------------------------------------------------------------------------------------------+
| Dashboard                                                                                 |
| ⚠ Deals Nearing Expiration - Action Required                                             |
|   The below deals will expire at [ ] on [ ]. Please review and approve before expiry.    |
+------------------------------------------------------------------------------------------+
| APPROVALS                                                                                 |
|                                                                                            |
| ADMIN MODULE                                                                              |
| No | Deal Number | Section | Expiry Countdown | Status | Action                          |
|                    No admin approvals found.                                              |
|                                                                                            |
| CLIENT APPROVALS                                                                           |
| No | Deal Number | Section | Expiry Countdown | Status | Action                          |
|                    No client approvals found.                                             |
|                                                                                            |
| EQUITY MODULE                                                                              |
| No | Deal Number | Section | Expiry Countdown | Status | Action                          |
|                    No equity deals found.                                                 |
+------------------------------------------------------------------------------------------+
```

### Rules

- R1. Alert banner appears only when ≥1 deal is nearing expiration; hidden otherwise
  (US-DSH-002/003). **Observed defect:** banner text shows "expire at **[blank]** on **[blank]**"
  — placeholder tokens not interpolated even in the empty-data state — see ISS-G-07.
- R2. Three fixed sections — Admin Module, Client Approvals, Equity Module — each with its own
  empty-state copy: "No admin approvals found.", "No client approvals found.",
  "No equity deals found." (US-DSH-007).
- R3. Each populated row: No, Deal Number, Section, Expiry Countdown, Status, Action
  (US-DSH-004/005/006). Countdown computed from current date/time vs item expiry
  (US-DSH-009); Action routes to the source workflow/detail screen (US-DSH-010).
- R4. Content reflects live approval/expiry data from source modules (US-DSH-012).
- R5. Access gated by permission (US-DSH-001 + CC-01).
- **Notable gap:** three sections only cover Admin/Client/Equity — **Fixed Income and Unit
  Trust approvals have no dashboard section**, even though those modules also route through
  maker-checker approval — ISS-G-08.

---

## GN-2 Client Summary (Released)

**Purpose:** lookup-driven consolidated client view, useful when an RM wants a fast focused
snapshot without navigating multiple modules.

### Wireframe (matches screenshot)

```
+------------------------------------------------------------------------------------------+
| Client Summary                                                                            |
+------------------------------------------------------------------------------------------+
| Client Code                | Client Name              | Client NIC                       |
| [ Filter by Client Code v ]| [ Filter by Client Name v]| [ Filter by Client NIC v]        |
|                                                                [ Process ]  [ Clear ]     |
+------------------------------------------------------------------------------------------+
|                              (illustration)                                              |
|                         empty state before Process is clicked                            |
+------------------------------------------------------------------------------------------+
```

### Rules

- R1. Three independent lookup/select filters — Client Code, Client Name, Client NIC — any
  combination honored together (US-CSM-002…004, 009).
- R2. `Process` retrieves consolidated summary from client master + related data; empty state
  if no match (US-CSM-005/009).
- R3. `Clear` resets all three filters (US-CSM-006).
- R4. Result panel shows an intentional neutral empty state **before** first Process click —
  not blank, not stale (US-CSM-008) — confirmed in screenshot (clipboard illustration).
- R5. Access-gated (US-CSM-010 + CC-01).
- **Gap:** no story/screenshot defines what the *populated* summary actually displays once
  Process succeeds — content spec is entirely missing — ISS-G-09.

---

## GN-3 Reporting Module (Not Released — full suite)

**Shared pattern (CC-06/07/08 applied throughout):** filter bar → `Filter`/`Process` +
`Clear`; result table with **No Records Found** empty state; one or more export buttons
(`Export Excel`, `Export PDF`, or both) that must reflect the active filters/current tab.

### GN-3a Cash Report

```
| Cash Report                                                                              |
| Clients [ Select Clients v ]   From Date [2026-07-08 📅]   To Date [2026-07-08 📅]       |
| ☐ Include Inactive Clients                                    [ Filter ] [ Clear ]      |
|                                                     [ Export Excel ] [ Export PDF ]      |
|                         Summary Cash Report  |  Cash In-Out          (tabs)             |
| Client Code | Date | In | Out | Account Balance                                          |
|                        No Records Found                                                  |
| Items Per Page: [10 v]                                                    [ » ]         |
```
Two tabs sharing one filter set: **Summary Cash Report** (Client Code, Date, In, Out, Account
Balance) and **Cash In-Out** (transaction-level detail). (US-RPT-006…009)

### GN-3b Portfolio Valuation Report

```
| Portfolio Valuation Report                                                              |
| Client [ Select Client v ]                    To Date [ Select To Date 📅 ]             |
| ☐ Include Inactive Clients                                    [ Filter ] [ Clear ]      |
|                                                                       [ Export Excel ]  |
| Portfolio ID | Client Code | Ticker | Quantity | Average Price | Cost | Market Price |   |
|   MTM Value | Pricing Date | Weight(%)                                                  |
|                        No Records Found                                                 |
```
Single-date-as-of report ("holdings and valuation as of a selected date") — likely one of the
most important client-facing/advisory reports (US-RPT-010…012).

### GN-3c FI Maturity Report

```
| FI Maturity Report                                                                       |
| Clients [ Select Clients v ]   From Date [2026-07-08 📅]   To Date [2026-07-08 📅]       |
| ☐ Include Inactive Clients                                    [ Filter ] [ Clear ]      |
|                                                     [ Export Excel ] [ Export PDF ]      |
| Portfolio ID | Client Code | Security ID | Issuer | Maturity Date | Instrument Type |     |
|   Investment Amount | Maturity Amount                                                    |
|                        No Records Found                                                 |
```
Identifies upcoming FI maturities for reinvestment/liquidity planning (US-RPT-013…015).

### GN-3d Transaction Report

```
| Transaction Report                                                                       |
| Client [All Clients v]  Asset Type [All asset types v]  From Date [📅] To Date [📅]       |
| ☐ Include Inactive Clients                                    [ Filter ] [ Clear ]      |
|                                                                       [ Export Excel ]  |
| Transaction ID | Transaction Date | Portfolio ID | Client Code | Transaction Type |       |
|   Quantity | Price | Amount | Broker Code | Contract ID | Brokerage | Govt_Cess |         |
|   CSE_Fee | SEC_CESS | Settlement Date | Description                                     |
|                        No Records Found                                                 |
```
Widest schema in the suite; audited on export (US-RPT-016…018). Note internal-looking
field names surfaced directly to end users (`Govt_Cess`, `CSE_Fee`, `SEC_CESS`) — ISS-G-10.

### GN-3e Deal Entry Report

```
| Deal Entry Report                                                                        |
| Clients [ Select Clients v ]  From [📅] To [📅]  Deal Types [ Select Deal Types v ]       |
|                                                              [ Clear ]  [ Process ]      |
|            Equity   |   FI   |   UT                                (tabs)              |
| Deal Date | Deal ID | Broker | Client Code | Portfolio ID | Ticker | Buy/Sell | Quantity |
|   Price | Amount | Price To Be Confirmed | CDS Account | Validity | Inputer ID |          |
|   Reviewer ID                                                                            |
|                        No Records Found                                                 |
|                                             [ Export to PDF ]  [ Export to Excel ]       |
```
- Deal Types filter is multi-select (Pending / Approved / Rejected …) (US-RPT-020).
- Equity/FI/UT tabs preserve filters when switching (US-RPT-021).
- Equity tab schema captured exactly as above; FI/UT tab schemas not specified — ISS-G-11.

### GN-3f Instrument-specific Transaction reports

| Report | Filters | Columns |
|---|---|---|
| **T Bill Transaction** | Trade Date, Transaction Type (All/Buy/Sell), ISIN, Client, Portfolio | Transaction ID, Portfolio ID, Security ID, Issuer ID, Type, Transaction Date, Investment Amount, Maturity Date, Settlement Date, Settlement Value, Transaction Type, Maturity Amount, Rate (%), Term, Broker, Day Count |
| **T Bond Transaction** | same filter set as T-Bill | Transaction ID, Portfolio ID, Security ID, Issuer ID, Type, Investment Date, Investment Amount, Maturity Date, Settlement Date, Settlement Value, Transaction Type, Maturity Amount, Coupon, Price, YTM, Term, Broker |
| **Debenture Transactions** | Transaction Date, Market Type (All Markets…) | Trade Date, Security ID, Market, Counterparty/Issuer, Client Code, CDS Account, Portfolio ID, Broker/Dealer, Tenure, Coupon Frequency, Quantity, Investment Amount, Day Count, Coupon Rate (%), Purchase Yi[eld]… (truncated column, Action) |

Screenshots confirm all three follow the filter→table→"No Records Found" pattern; T-Bill/T-Bond
have 5 filters vs Debenture's 2 — inconsistent filter depth across instrument types worth
flagging for UX parity (ISS-G-12).

### Cross-report rules

- R1. All filter dropdowns (client, portfolio, ISIN, market, asset type, deal type) load only
  valid, active master-data values (US-RPT-004).
- R2. Access restricted per report by permission; unauthorized users cannot view or export
  (US-RPT-005).
- R3. `Clear` resets the current report's filters to default (US-RPT-003).
- R4. Reports reflect the latest committed data at run/refresh time (US-RPT-035, CC-10).
- R5. Exported files (Excel and/or PDF depending on report) must match the active filter/tab
  state exactly (CC-08).
