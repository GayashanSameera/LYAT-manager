# ATrad Wealth — Consolidated Application Build Specification

**Derived from:** all seven source documents in this repository
**Date compiled:** 2026-07-27
**Status:** Implementation blueprint — supersedes nothing; consolidates everything

---

## 0. About this document

The seven `.docx` files in this repository are business requirement documents written per-module by the ATrad/IronOne BA team, plus one bilingual domain primer. They describe *what the business does*. They do not describe, in one place, *what must be built*.

This document extracts and reorganises every buildable requirement into a single implementation blueprint: modules → processes → screens → fields → validations → approvals → data → integrations.

### 0.1 Source documents

| # | Document | Version | Dated | What it contributes |
|---|---|---|---|---|
| 1 | BRD Part I — Client Management (Client Onboarding) | 1.2 | 2023-10-20 | Onboarding sequence, 14 screens with full field tables, approval model |
| 2 | BRD Part II — User Management | 1.6 | 2023-10-26 | Roles, permissions, Investment Advisor Codes, password/MFA policy, activity log |
| 3 | BRD Part III — Equity Front Office | 1.1 | 2023-11-23 | Asset/target allocation, pro-rating, pre-trade compliance, deal entry, broker email |
| 4 | BRD Part IV — Equity Back Office | 1.1 | 2023-11-29 | TTR upload, reconciliation, exception handling, corporate actions, rolling |
| 5 | BRD Part V — Fixed Income | 1.1 | 2024-05-06 | Repo, T-bill, T-bond, FD, UT, securitization, CP, debentures, savings/sweeping |
| 6 | BRD Part VI — Reporting | 1.0 | 2024-07-16 | 14 reports with filters and field lists |
| 7 | `LIVprd/businessFlow.docx` | — | — | Domain primer (SI/EN): NAV, accruals, corporate actions, maker-checker, system design principles |

### 0.2 Scope boundary — read this first

The BRDs repeatedly mark **Unit Trust as out of scope for ATrad Wealth**:

- Client Management BRD: *"Out of Scope — Unit Trust Client Onboarding Process"*
- User Management BRD: *"Out of Scope — Unit Trust User Management"*
- Reporting BRD, transaction report filters: *"(Unit Trust will not be considered in ATrad Wealth)"*

Yet **Unit Trust *Investment* is firmly in scope** as a fixed-income instrument type the firm invests client money into (BRD Part V §UT Investment), and Unit Trust appears in the Fees tab, portfolio summary, and transaction summary reports.

**The distinction that matters for the build:**

| In scope for ATrad Wealth | Out of scope (handled by LIV / separate system) |
|---|---|
| Lynear *investing client money into* third-party unit trusts (NDB Wealth, Comtrust, …) — subscription, redemption, holdings, reconciliation | Lynear *operating its own* unit trust funds — unitholder register, NAV calculation, allocation, distributions |
| UT holdings in portfolio summary and tax reports | Unit trust client onboarding, unit trust user management |

`businessFlow.docx` and the `LIVprd/*.md` PRDs describe the **second** column. They are the LIV unit-trust platform. Treat that document as **domain reference and design-principle input** to ATrad Wealth (§3 below), not as an ATrad Wealth feature list. Section 12 states what does carry across.

### 0.3 How to read the screen specifications

Every screen spec follows the same shape:

- **Purpose** — one line
- **Entry point** — where in the nav it sits, what precedes it
- **Fields** — name, control type, mandatory, source, validation
- **Actions** — buttons and exactly what each does, including confirmation dialogue text and approval routing
- **Rules** — anything that is not obvious from the field table

Where the BRD gives literal dialogue text (e.g. *"Do you want to create the Client?"*), it is quoted verbatim. Those strings are requirements, not suggestions.

---

## 1. System scope — module map

```mermaid
graph TB
    subgraph FOUND["Foundation — build first"]
        ADM["Administration &<br/>Master Data"]
        USR["User Management<br/>& Security"]
        APR["Approval Engine<br/>Maker-Checker"]
        DOC["Document Store<br/>& Versioning"]
        AUD["Audit &<br/>Activity Log"]
    end

    subgraph CLIENT["Client Domain"]
        ONB["Client Onboarding<br/>10-step sequence"]
        CLM["Client Management<br/>update / archive / history"]
        ACC["Account Management<br/>Custodian / CDS / CBSL / Counterparty"]
    end

    subgraph INVEST["Investment Domain"]
        EFO["Equity<br/>Front Office"]
        EBO["Equity<br/>Back Office"]
        FIF["Fixed Income<br/>Front Office"]
        FIB["Fixed Income<br/>Back Office"]
    end

    subgraph POST["Post-Trade & Output"]
        VAL["Valuation, Rolling<br/>Fees & Corporate Actions"]
        REC["Reconciliation<br/>& Exceptions"]
        RPT["Reporting"]
    end

    FOUND --> CLIENT
    CLIENT --> INVEST
    INVEST --> POST
    ADM -.master data.-> INVEST
    APR -.gates.-> CLIENT
    APR -.gates.-> INVEST
```

### 1.1 Module inventory

| # | Module | Source BRD | Build priority | Notes |
|---|---|---|---|---|
| M1 | Administration & Master Data | Part IV (interfaces), Part V (counterparty), Part II (dropdown config) | **P0** | Broker, Custodian, Security, Counterparty, Issuer, ISIN, holiday calendar, email templates, tax/haircut config |
| M2 | User Management & Security | Part II | **P0** | Roles, permissions, Advisor Codes, password policy, MFA, activity log |
| M3 | Approval Engine (maker-checker) | Part I (every screen), Part II | **P0** | Cross-cutting; every create/update in M4–M7 routes through it |
| M4 | Client Onboarding & Management | Part I | **P0** | 10-step sequence, 14 screens |
| M5 | Document Management | Part I §2.2.12a | **P1** | Upload, checklist, view, archive, version history, access control |
| M6 | Equity Front Office | Part III | **P1** | Allocation, pre-trade compliance, deal entry, order emails |
| M7 | Equity Back Office | Part IV | **P1** | TTR upload, reconciliation, exceptions, corporate actions, rolling |
| M8 | Fixed Income — Repo | Part V §2.2.1 | **P1** | Deal entry, maturity, premature, RVP/DVP, collateral, haircut |
| M9 | Fixed Income — T-Bill / T-Bond | Part V §T-Bills, T-Bonds | **P1** | Primary/secondary market, ISIN, bids, coupons |
| M10 | Fixed Income — Fixed Deposits | Part V §Fixed Deposits | **P2** | FD & RID, rollover, premature, senior citizen rates |
| M11 | Fixed Income — UT Investment | Part V §UT Investment | **P2** | Subscription, redemption, unit/value validation |
| M12 | Fixed Income — Securitization / CP / Debentures | Part V | **P2** | Trust structures, IPO allotment, secondary market |
| M13 | Savings Deposit & Sweeping | Part V §Saving Deposit | **P2** | Per-portfolio security IDs, threshold rates, auto-sweep |
| M14 | Valuation, Rolling, Fees & Corporate Actions | Part IV | **P1** | Roll + M2M, fee table, dividends, rights, splits, scrip |
| M15 | Reporting | Part VI | **P2** | 14 reports, Excel/PDF, email delivery |

---

## 2. Roles and the segregation model

### 2.1 Role catalogue (to-be)

| Role | Owns | Key permissions |
|---|---|---|
| **ATrad Admin** | The role model itself | Create/modify roles, allocate permissions. **Only this role may create new roles or change role permissions.** Enable/disable password expiry policy on Lynear request |
| **Lynear Admin** | Users and master data | Create/update/deactivate users, create Investment Advisor Codes, role grouping/categorisation, configure dropdowns (Fees, WHT), view activity log |
| **CEO / Director** | Oversight | Comprehensive system access; view-only on Investment Advisor Code creation. **User-creation approval is explicitly not part of the User Management module** |
| **Compliance Manager** | Client integrity | Pre-trade compliance validations (add/change), client list access, client information edit/update, document upload, report generation. Sets the repo margin `X` value per counterparty. Authorised to change regulatory haircut percentages |
| **Portfolio Manager / Fund Manager** | Investment decisions | Deal entry (FO), authorise deals for email dispatch, approve/reject portfolios assigned to them, approve/reject executed-order exceptions, view own mapped client list, reports |
| **Head of Operations** | Operational exceptions | Authorises clean-price deviations, missing-field reconciliation authorisations, static data corrections |
| **Front Office User** | Execution support | Deal entry FI/Equity, request BO to open counterparty accounts, reports |
| **Back Office User** | Post-trade | Operation data entry, reconciliation, TTR upload, letter generation, account opening, reports |

> **Open item.** The BRD states plainly: *"Lynear is to provide the exact roles and role permission that need to be created."* The above is the BA's derived model. The permission matrix (§14) must be confirmed before build.

### 2.2 The two segregation rules that govern the whole system

**Rule 1 — Maker ≠ Checker.** *"The person who is entering data to the system should not be the person who approves."* A single human may hold multiple roles, but the system must compare **user identity**, not role, when deciding whether an approval is valid.

**Rule 2 — Portfolio Manager approves their own portfolios.** *"The person who created the portfolio should not be the person who approves."* Portfolios are tagged to a PM at creation; approval notification lands on that PM's dashboard.

These are not per-screen features. They are enforced centrally by the Approval Engine (§4).

---

## 3. Cross-cutting foundations

These apply everywhere. Getting them wrong later is expensive — `businessFlow.docx` §10 is explicit that retrofitting them into a running ledger *"is painful and sometimes impossible."*

### 3.1 Immutable ledger

Never update a balance in place. Record transactions; derive balances.

```
✗ UPDATE holdings SET units = 4976.61 WHERE id = 12345;

✓ txn 12345: +5,000.0000 units          (original)
  txn 12346: −5,000.0000 units          (reverses 12345)
  txn 12347: +4,976.6099 units          (corrects 12345)
```

Every correction is a reversal plus a re-entry. The audit trail survives. Cancelled trades are **retained** — the Equity BO BRD requires cancelled TTR trades (flag `2`) to be stored but excluded from portfolio updates.

### 3.2 Effective dating

Every rate, fee, and configuration carries `effective_from` / `effective_to`. The Client Management BRD is explicit: *"Lynear wants to retain data without deletion or overwriting, treating outdated data as historical."* This applies to:

- Fee rates (per portfolio, per instrument type, tiered)
- WHT rates (client level, with full history for audit)
- Savings deposit threshold rates (change month to month)
- Repo haircut percentages
- Client static data (address changes, workplace changes — *"from/to date maintenance for each information would be ideal"*)
- Passport details (*"capability to access the history of passport details for a specific client"*)
- Strategies (archive, never delete; view history to check reuse)

### 3.3 Numeric precision

Never `FLOAT` or `DOUBLE`. Decimal only:

| Quantity | Type |
|---|---|
| Units / quantity | `DECIMAL(18,4)` |
| Price / NAV | `DECIMAL(18,4)` |
| Money | `DECIMAL(18,2)` |
| Rates / percentages | `DECIMAL(10,6)` |

Rounding rules must be documented once and applied identically everywhere. WHT default is `0.05%`; fee rates carry 5 decimals (`0.00500`).

### 3.4 Field length constraint

*"Please ensure that the character count for IDs and Codes in each field remains under 100 characters. Longer character counts will be provided for other details, such as names and addresses."*

- All ID/code fields: `VARCHAR(100)` max
- Names, addresses: longer, per field spec

### 3.5 Daily accrual

Fees and interest accrue **daily**, not monthly. Booking a management fee only at month-end overstates value all month. Formula: `daily = (net_assets × annual_rate) ÷ 365`.

### 3.6 Uniqueness registry

The following must be unique and validated at entry, with duplicate checks:

- Client ID
- Client Code
- Strategy ID
- Portfolio ID
- Order ID (assigned per order for cancellation/amendment tracking)
- Security ID (including one per portfolio for savings deposits)

### 3.7 Notification substrate

Two channels, both required:

1. **Dashboard notifications** — approval requests land on the approver's dashboard. PM exception dashboard shows price/quantity violations and pending orders.
2. **Email** — order dispatch to brokers/counterparties, user detail changes (to user + to a configurable email group), order cancellation/amendment notices, rejection notices to operations.

Email group membership is configurable from the admin centre. **All email templates are to be supplied by Lynear** — see §17.

---

## 4. The Approval Engine (maker-checker)

This is the single most repeated requirement across the BRDs. Build it once, centrally.

### 4.1 Canonical flow

```mermaid
sequenceDiagram
    participant M as Maker (Ops/Compliance)
    participant S as System
    participant A as Approver (PM/CM/Admin)
    participant D as Target record

    M->>S: Fill screen, click Create/Add/Save
    S->>M: Confirm dialogue "Do you want to …?" [Yes/No]
    M->>S: Yes
    S->>S: Duplicate check
    alt Duplicate exists
        S->>M: Alert "This … is already available"
    else Valid
        S->>S: Create pending request, snapshot payload
        S->>A: Dashboard notification + queue entry
        A->>S: Review payload (before/after diff on updates)
        alt Approve
            S->>D: Commit record
            S->>M: Notify maker
            S->>S: Write activity log
        else Reject
            S->>M: Notify maker with reason
            S->>S: Write activity log
        end
    end
```

### 4.2 What routes through approval

| Object | Approver | Source |
|---|---|---|
| Client (create) | Configured approver | Part I, Table 4 |
| Client Registration (create/update) | Configured approver | Part I, Table 11/12 |
| Custodian Account (add) | Configured approver | Part I, Table 5 |
| CDS Account (add) | Configured approver | Part I, Table 8 |
| GS/CBSL Account (add) | Configured approver | Part I, Table 9 |
| Strategy (create) | Configured approver | Part I, Table 6 |
| Strategy (archive) | **Portfolio Manager** | Part I, Table 6 |
| Portfolio (create) | **Assigned Portfolio Manager** | Part I, Table 7 |
| Fees (save) | Configured approver | Part I, Table 13 |
| WHT rates (save) | Configured approver | Part I, Table 14 |
| Nominee (add) | Configured approver | Part I, Table 16 |
| FI deal entry (all instrument types) | **Portfolio Manager only** | Part V, Repo/FD FO |
| Equity executed-order exceptions | **Portfolio Manager** (bulk approve/reject supported) | Part IV |
| Clean-price deviations | **Head of Operations** | Part V, T-bill BO |
| Partially executed / failed trades | **Portfolio Manager** | Part V, T-bill BO |
| Missing reconciliation fields | **Head of Operations** | Part V, Repo/Securitization BO |
| Repo collateral below margin threshold | **PM or Head of Operations** | Part V, Repo BO |
| Static data corrections | **Head of Operations** | Part V, FD BO |

**Explicitly NOT approved:** user creation (*"The user creation approval feature is not available in the user management module"*). Counterparty Checks screen has Save/Update/Clear only — no approval mentioned, though the savings-account tab carries *"an associated Approval Level"*. Confirm with Lynear.

### 4.3 Approval queue screen

| Element | Behaviour |
|---|---|
| Queue grid | Request ID, object type, object key, maker, submitted date/time, status |
| Filters | Object type, maker, date range, status |
| Detail panel | Full payload; for updates, before/after field diff |
| Actions | Approve, Reject (with reason), Bulk approve, Bulk reject |
| Guard | Approve disabled when `approver_user_id == maker_user_id` |
| Comment field | Required on reject; optional on approve |

---

## 5. M1 — Administration & Master Data

Master data must exist before any client or deal can be created. This is the true first build.

### 5.1 Broker Management

**Purpose:** maintain the broker register used for equity order routing, TTR file attribution, and brokerage reconciliation.
**Owner:** Admin. *"This feature will be handled in admin management."*

| Field | Type | Mandatory | Rules |
|---|---|---|---|
| Broker Code | Text | Yes | Unique. Used in TTR filename convention and transaction reports. e.g. `JKB`, `ASI` |
| Broker Name | Text | Yes | e.g. Lanka Securities, JKCS |
| Contact Email(s) | Text, repeatable | Yes | Order emails dispatched here. One email per stock per broker |
| Contact Person / Telephone | Text | No | |
| Brokerage Rate | Decimal(10,6) | Yes | Effective-dated. Used for automated cost verification |
| Other Charge Rates | Decimal(10,6) set | Yes | Govt Cess, CSE Fee, SEC Cess, CDS fee, BTT — each effective-dated |
| TTR Format | Dropdown | Yes | `Old (JKCS)` / `New`. System must support both concurrently |
| Settlement Cycle | Dropdown | Yes | T+1 / T+3 — varies by broker and by client |
| Status | Toggle | Yes | Active / Inactive |

**Actions:** Create, Update, Delete, **Bulk Upload** (file upload — brokers).

**Rules**
- Brokerage and charge rates drive **automated cost verification** in the Equity BO reconciliation. *"Presently, there is no reconciliation process in place for brokerages or other charges incurred from brokers. The new system should have the capability to automatically calculate brokerage charges and other fees."*
- Broker code participates in the TTR naming convention: `TTR YYYY-MM-DD-Broker-UI/HY-2`.
- Deleting a broker with historical trades must be prevented — deactivate instead.

### 5.2 Custodian Management

| Field | Type | Mandatory | Rules |
|---|---|---|---|
| Custodian Code | Text | Yes | Unique |
| Custodian / Bank Name | Text | Yes | e.g. Hatton National Bank, Commercial Bank, Deutsche Bank |
| Branch list | Repeatable | Yes | Feeds the Branch dropdown on Custodian Account screen |
| Settlement Cycle | Dropdown | Yes | T+1 (Deutsche) / T+3 (HNB). *"the settlement cycle may vary among different clients"* |
| Report Format | Dropdown | Yes | TTR / Excel / None (manual portal check) |
| Status | Toggle | Yes | Active / Inactive |

**Actions:** Create, Update, Delete.

**Rule:** *"a single CDS account can have only one custodian."* Enforce at CDS account creation.

### 5.3 Security Management

**Purpose:** the equity/stock register.

| Field | Type | Mandatory | Rules |
|---|---|---|---|
| Ticker / Security ID | Text | Yes | Unique. e.g. `JKH.N0000`, `AEL.N0000` |
| Security Name | Text | Yes | |
| Sector | Dropdown | Yes | Drives sector-exclusion pre-trade compliance |
| Issuer | Link | Yes | |
| Status | Toggle | Yes | |

**Actions:** Create, Update, Delete, **Add New Stocks**, **Bulk Upload (File Upload — Securities)**.

### 5.4 Market Data Entry (Equity)

**Purpose:** quarterly CSE/Bloomberg reference data. Separate window, per BRD Part III.

| Field | Type | Rules |
|---|---|---|
| Ticker | Search dropdown | From Security Management |
| Market Capitalisation | Decimal | Sourced from CSE |
| Turnover | Decimal | Sourced from CSE |
| CSE Freefloat % | Decimal(10,6) | **Manually extracted** from Bloomberg |
| Initial Public Floating | Decimal | Updated **quarterly** |
| As-at Date | Date | |

**Actions:** Data Entry, Update. Validations required on received data. Operations team member owns the quarterly update.

### 5.5 Counterparty Management

**Purpose:** the register of banks, Primary Dealers, and unit trust counterparties used across Fixed Income. *"Creating/Adding a new counterparty to the system will be handled by the administrator. The created counterparty will be listed here for the front office user to select."*

| Field | Type | Rules |
|---|---|---|
| Counterparty Code / Name | Text | Unique |
| Counterparty Type | Multi-select | Bank / Primary Dealer / Unit Trust House / Trustee / Issuer |
| Applicable Instruments | Multi-select | Repo, T-Bill, T-Bond, FD, RID, UT, Securitization, CP, Debenture, Savings |
| Repo Margin `X` % | Decimal(10,6) | **Per counterparty.** Only Compliance or PM may set/change. Market value of collateral must exceed `(100 + X)%` of maturity value |
| Interest Calculation Basis | Dropdown | actual/actual, actual/365, day-count vs year-count — *varies by counterparty* |
| Savings Rate Slabs | Table | Threshold amount → rate, effective-dated |
| Status | Toggle | Active / Inactive |

**Rule:** UT counterparties and funds are *"available in the database sourced from UTASL."*

### 5.6 ISIN / Government Securities Register

| Field | Type | Rules |
|---|---|---|
| ISIN | Text | e.g. `LK02349271921` |
| Security Type | Dropdown | T-Bill / T-Bond |
| Issue Date, Maturity Date | Date | |
| Coupon Rate, Coupon Dates | Decimal / Date set | T-Bonds: semi-annual on fixed dates |
| Floating Rate Flag | Boolean | If floating, system raises alerts when rate adjustment is due |
| Status | Derived | Active / Matured / Invalid |

**Rules**
- Sourced from the **CBSL site**. Updated **weekly**. *"will have to check with the technical team to decide whether it's an automated or manual update"* — **open item**.
- System alerts if an ISIN is **invalid, matured, or missing**.
- Auction notices uploaded, allowing selection from listed ISINs.
- Repo collateral entry pops an alert if the entered ISIN is not in the outstanding-GSEC database.

### 5.7 Configuration registers

| Register | Contents | Owner |
|---|---|---|
| **Holiday Calendar** | Trade days, used for settlement cycle calculation | Admin |
| **Settlement Cycles** | Equity cycle and GSEC cycle, amendable per client | Ops |
| **Instrument Types** | Dropdown source for Fees screen | Admin |
| **Tax Types** | Dropdown source for WHT screen (e.g. `WHT-BC`) | Admin |
| **Valuation Methods** | M2M, interest-accrued, amortised | Admin |
| **Source of Wealth** | Multi-select options; **separate list for corporate vs individual/joint** | Admin |
| **Regulatory Haircuts** | See table below | Compliance |
| **Email Templates** | Order, amendment, cancellation, repo letter, instruction letter, premature letter, maturity letter | Admin (templates from Lynear) |
| **Email Groups** | Recipients for user-change notifications | Admin |
| **Document Templates** | KYC, FMA, Fee Annexure, POA, indemnities — *"can be changed time to time and might differ from client to client"* | Compliance |

**Minimum repo haircut percentages by remaining term to maturity** (Compliance may amend):

| Remaining term | Minimum haircut |
|---|---|
| Up to 1 year | 4.0% |
| > 1 and ≤ 3 years | 6.0% |
| > 3 and ≤ 5 years | 8.0% |
| > 5 and ≤ 8 years | 10.0% |
| > 8 years | 12.0% |

---

## 6. M2 — User Management & Security

### 6.1 Investment Advisor Code Creation

**Purpose:** allocate a code to one or more users so a **client list** can be managed under it. *"This will allow another employee at the same role level when a specific user(s) is unable to perform their tasks for an extended duration, ensuring the continuity of work."*

**Access:** Admin creates. **CEO/Director has view-only.**

| Field | Type | Rules |
|---|---|---|
| Investment Advisor Code | Text | Unique. e.g. `PM1234`. Manual entry |

**Actions:** Add (creates immediately — no approval), Clear.

**Rules**
- Created codes populate the **User Creation → User Code** dropdown.
- **Rename requirement:** the field currently labelled "User Code" must be renamed **"Investment Advisor Code"** in the implementation.
- One user may hold **multiple** codes.
- `Portfolio Manager ID` on the Portfolio screen **= Investment Advisor Code**.

### 6.2 User Creation

| Field | Type | Mandatory | Rules |
|---|---|---|---|
| User Name | Text | Yes | Unique identifier. **Immutable after creation** |
| First Name | Text | Yes | |
| Last Name | Text | Yes | |
| Investment Advisor Code(s) | Multi-select search dropdown | No | From §6.1. Multiple allowed |
| Email Address | Text | Yes | |
| Mobile Number | Text | Yes | |
| Roles | Dropdown | Yes | Multiple roles permitted; permissions union |
| Password | Password | Yes | Must satisfy §6.4 |
| Confirm Password | Password | Yes | Must match |

**Actions:** Add (user created immediately — **no approval step**), Clear.

### 6.3 Edit User / View User

**Edit User**

- **User Name is read-only** — *"It cannot be altered after the initial creation."*
- Editable: First Name, Last Name, Investment Advisor Code(s), Email, Mobile, Roles, Password, Active Status
- **Active Status** toggle with three states: `Active`, `Inactive`, `Blocked`
- Update dialogue: *"Do you want to update this User?"* [Yes / No]
- **On any user modification:** email to the user with the change detail **and** email to the configured email group

**View User**

| Element | Behaviour |
|---|---|
| Grid columns | Investment Advisor Code, User Name, First Name, Last Name, Mobile Number, Role, Active Status |
| Edit icon | Yellow, in Action column → routes to Edit User |
| Active icon | Red **unlocked** icon → click prompts *"Do you want to deactivate this user"* [Yes/No] |
| Inactive icon | Red **locked** icon → click prompts *"Do you want to activate this user"* [Yes/No] |

### 6.4 Security policy

| Control | Requirement |
|---|---|
| Password minimum length | **12 characters** |
| Composition | Mixed upper and lower case, ≥1 number, ≥1 special character (`! @ # $ % ^ & *`) |
| Initial password change | **Mandatory** on first login, with email verification |
| Account lockout | **Indefinite lock after 5 failed attempts.** Administrator must reset the password — no auto-unlock timer |
| Password storage & transmission | Encrypted |
| Password reset | Requires identity verification |
| Password expiration | Configurable period with email verification. **Lynear to define the interval** — open item |
| Inactivity | After `n` days inactive → account set to Inactive. Lynear Admin has authority to mark inactive. **`n` to be defined** — open item |
| MFA | **Mandatory.** Multi-Factor Authentication implementation is required |
| Policy toggling | If Lynear wants password expiry/policy enabled or disabled, they must **request the ATrad application support team** — Lynear cannot self-serve |

> **Open item.** *"Please Share the password policy document with ATrad."*

### 6.5 Activity Log

| Element | Behaviour |
|---|---|
| User filter | Search dropdown, select by user name |
| Date range filter | From Date / To Date pickers |
| Grid | Auto-generated ID, User Name, Action, Date and Time, Description |

**Must capture:** user creation, user updates, role permission modifications, user inactivation, and — by extension of §3.1 — every approval decision and every record mutation across the system.

---

## 7. M4 — Client Onboarding

This is the module the BRD specifies in most detail, and the one most likely to be built first after foundations.

### 7.1 The business process (as-is + to-be)

```mermaid
graph TD
    A["Client shows interest<br/>MANUAL — in-person meeting"] --> B["Compliance collects basic info<br/>MANUAL"]
    B --> C["Approval from Compliance Director / CEO<br/>MANUAL — in person or email"]
    C --> D["Agreement process starts<br/>MANUAL"]
    D --> E["Prepare & print agreements<br/>MANUAL"]
    E --> F["Dual approval from 2 Directors<br/>MANUAL — FMA + Fee Annexure only"]
    F --> G["Fill agreements & upload to system<br/>TO BE IMPLEMENTED"]
    G --> H["Agreements sent to customer for signing<br/>MANUAL"]
    H --> I["Compliance uploads signed docs<br/>SYSTEMISED"]
    I --> J["Review checklist against uploads<br/>TO BE IMPLEMENTED"]
    J --> K["Compliance emails PM: which accounts to open<br/>SYSTEMISED"]
    K --> L["Client sends funds/assets<br/>MANUAL — this sets Investment Date"]
    L --> M["SYSTEM ONBOARDING SEQUENCE<br/>see 7.2"]
    M --> N["Client onboarded — Success message"]

    style G fill:#c8e6c9
    style J fill:#c8e6c9
    style M fill:#bbdefb
```

**Two dates that are not the same and must both be stored:**

| Date | Meaning |
|---|---|
| **Client Creation Date** | When the client record is created in the system. Clients may be created at any time |
| **Investment Date / Inception Date** | The date the client sends cash or assets to Lynear. *"Wealth management services will commence on the date of asset transfer, rather than the initial manual registration date"* |

**Client Status** carries `Pending` and `Confirmed` — pending until assets arrive. This is the "prospect method."

### 7.2 The mandatory system sequence

The BRD gives the hierarchical order explicitly:

```
Client Code
   → Client ID
      → Update Client Information (Client Registration)
         → Custodian Account Creation
            → Strategy Creation
               → Portfolio Creation
                  → Security Valuation
                     → Adding Fee
                        → Adding WHT
                           → CDS Account / GSEC Account  [OPTIONAL, any time]
```

**Rules on sequence**
- *"Basic client information, CDS account details, custodian account, strategy, portfolio, and security valuation methods must be completed step by step to finalize the process."*
- *"CDS Account creations and CBSL account creations are optional. CDS Account and (Cash) CBSL Account can be created at any time."*
- The left-hand nav must present the screens **in this order** even though the wireframes in the BRD are not ordered this way: *"the implementation will follow the sequence outlined in the menu list located in the side panel."*
- A wizard/stepper UI showing completion state per step is the correct pattern here.

### 7.3 Global search bar

Persistent across the top of all onboarding screens. Searches by client and exposes common features — *"Deal Entry" option, "File Upload" option etc.*

### 7.4 Screen — Client Creation

| Field | Type | Mandatory | Rules |
|---|---|---|---|
| Client ID | Text | Yes | Corporate → Company Registration Number. Individual → NIC or Passport. Unique, validated. Sample: `882345981V` |
| Client Name | Text | Yes | Sample: `Marlon Perera` |
| Client Code | Text | Yes | Decided by Compliance. **No standardised format currently exists.** Unique, ≤100 chars |
| Status | Dropdown | Yes | `Pending` / `Confirmed` (prospect method) |

**Actions**

| Button | Behaviour |
|---|---|
| Create | Dialogue: *"Do you want to create the Client?"* [Yes/No]. Yes → approval request to approver's dashboard → on approval, client created. If already present: alert *"This client is already available."* |
| Update | Provided. **Lynear to specify which fields are editable vs non-editable** — open item |
| Clear | Clears all fields on the Client window |

### 7.5 Screen — Custodian Account

| Field | Type | Mandatory | Rules |
|---|---|---|---|
| Custodian Bank | Select-search dropdown | Yes | Type 1–2 letters to search. From §5.2 |
| Branch | Dropdown | Yes | Branches of selected custodian |
| Bank Account Number | Text | Yes | Manual entry |
| Client Code | Select-search dropdown | Yes | Previously created client codes |
| Account Name | Text | Yes | Client name **as per the bank account** (may differ from Client Name) |
| Cash Transfer Date | Date picker | Yes | Date of asset transfer |
| Currency | Dropdown | Yes | **Multi-currency selection required.** Default LKR |
| Status | Toggle | Yes | Active / Inactive. **A default custodian account must be maintained** |
| Account Opening Confirmation | File upload | No | Upload confirmation/link |
| Account Deactivation Confirmation | File upload | No | Upload confirmation/link |

**Actions**

| Button | Behaviour |
|---|---|
| Add | Dialogue: *"Do you want to Add the Custodian Bank Details?"* [Yes/No] → approval. Duplicate alert: *"This custody account is already available."* |
| Update | Editable/non-editable fields — Lynear to specify |
| Clear | Erases all fields |

**Rule:** the client's **fund-transferring accounts** must be maintainable — *"can be multiple accounts per client."*

### 7.6 Screen — Strategy

| Field | Type | Mandatory | Rules |
|---|---|---|---|
| Client Code | Select-search dropdown | Yes | |
| Strategy ID | Text | Yes | Individual → NIC. Joint → **primary holder's NIC**. Institutional → Company Registration Number |
| Strategy Code | Text | Yes | Standardised format. Sample `MA-88567890-C` = first two letters of client name + Client Code + `C` for Cash Investment (the `C` suffix is *not currently utilised in the system*) |
| Strategy Type | Text | **No** | Currently left blank |
| From Date | Date picker | Yes | Commencement date |

**Actions**

| Button | Behaviour |
|---|---|
| Create | Dialogue: *"Do you want to Create the 'Strategy Code'?"* [Yes/No] → approval. If exists: *"This strategy is already available. Do you need to re-create?"* [Yes/No] |
| Update | Pop-up with editable fields. **Lynear to provide the field list** — open item |
| **Archive** | Select client code first → grid of that client's strategies → archive individually → **routes to Portfolio Manager approval** |
| **View History** | Per-client list of previously created strategies, so a user can check whether an existing strategy can be reused before creating a new one |

**Rules**
- Multiple strategies per client; strategies are customisable to client preference.
- **Current pain point being solved:** *"Strategy archiving requires coordination with IT as the operations team does not have the authority to archive a strategy."* The new system gives Ops the archive action, gated by PM approval.
- Strategy start date and Portfolio start date **may differ** — strategies can be created in advance and applied to new portfolios.

### 7.7 Screen — Portfolio

| Field | Type | Mandatory | Rules |
|---|---|---|---|
| Client Code | Select-search dropdown | Yes | |
| Strategy ID | Select-search dropdown | Yes | **Auto-populates** from the strategy created in the previous step |
| Portfolio ID | Text | Yes | Fixed Income → `NIC-FI`. Cash management → `NIC-FI-CM`. Default strategy is `Investment`; no extensions currently managed. Sample `88567890-Fi` |
| Portfolio Name | Text | Yes | Company-determined. **No validation checks required** |
| Portfolio Type | Select-search dropdown | Yes | e.g. Fixed Income |
| From Date | Date picker | Yes | **Rename to "Portfolio Start Date" or "Fee Start Date."** Date the first asset enters the portfolio. After creation, auto-populates when the portfolio ID is selected elsewhere |
| Portfolio Manager ID | Select-search dropdown | Yes | **= Investment Advisor Code.** Tags the PM who will approve and manage. Sample `RPFI1234` |

**Actions**

| Button | Behaviour |
|---|---|
| Create | Dialogue: *"Do you want to Create the 'Portfolio ID'?"* [Yes/No] → approval routed to the **assigned Portfolio Manager's dashboard**. Duplicate: *"This portfolio is already available. Do you need to re-create?"* [Yes/No] |
| View History | Per-client list of previously created portfolios |
| View | List of already-added portfolios |
| Clear | Erases all fields |

**Rules**
- Maker-checker: portfolio creator ≠ portfolio approver.
- The PM dashboard needs a **dedicated screen listing clients mapped to that PM**, with approve/manage actions.
- **Portfolio start date and Fee start date must align.**

### 7.8 Screen — CDS Account

**Purpose:** Central Depository System account for equity settlement.
**Timing:** optional, creatable at any time.

| Field | Type | Mandatory | Rules |
|---|---|---|---|
| Client Code | Select-search dropdown | Yes | |
| CDS Account Number | Text | Yes | Manual entry |
| Entity Code | Select-search dropdown | **No** | Entity code of securities/banks. Type 1–2 letters to search |
| Status | Toggle | Yes | Active / Inactive. **A default CDS account must be maintained** |
| Account Opening Confirmation | File upload | No | |
| Account Deactivation Confirmation | File upload | No | |

**Actions**

| Button | Behaviour |
|---|---|
| Add | Dialogue: *"Do you want to Add this CDS Account?"* [Yes/No] → approval request to approver's dashboard → on approval, CDS account created. Duplicate: *"This CDS Account is already available."* |
| Update | Editable fields per Lynear |
| **Archive** | If a new CDS account is created later, archive the existing one |
| Clear | Erases all fields |

**Rules — these carry real weight downstream**
- *"If there is a custody account change, then the CDS account needs to be updated, hence **multiple CDS account recording facility is required**."*
- **One CDS account can have only one custodian.**
- **One CDS account can serve multiple equity portfolios.** Worked example from the BRD: Client A has one CDS account and two equity portfolios `E1` and `E2`. TTR association back to the right portfolio is by **CDS account number plus a mapping of the client's share preferences to portfolios**. This mapping is a required data structure — see §9.2.
- From the same CDS account, buy and sell orders may be placed on **different** shares but **not on the same share** on the same day.

### 7.9 Screen — GS Account (CBSL)

**New feature.** The Government Securities account is not currently managed in the system.

| Field | Type | Mandatory | Rules |
|---|---|---|---|
| Client Code | Select-search dropdown | Yes | |
| CBSL Account Number | Text | Yes | Used for T-bills, T-bonds and Repos |
| Security Specification | Dropdown | Yes | Which security the account is for: Repo / Treasury Bonds / Treasury Bills |
| Status | Toggle | Yes | Active / Inactive. **A default GSEC account must be maintained** |
| Account Opening Confirmation | File upload | No | |
| Account Deactivation Confirmation | File upload | No | |

**Actions:** Add → *"Do you want to Add this CBSL Account?"* [Yes/No] → approval. Duplicate: *"This GSEC Account is already available."* Update, Clear.

**Rule:** as with CDS — custody account change requires GS account update, so **multiple GS account recording is required**.

### 7.10 Screen — Security Valuation Method

| Field | Type | Mandatory | Rules |
|---|---|---|---|
| Portfolio ID | Select-search dropdown | Yes | Portfolio must already exist |
| Valuation Method | Dropdown | Yes | e.g. Mark to Market (M2M) |

**Actions:** Add → *"Do you want to Add this valuation method to 'Portfolio ID'?"* [Yes/No]. If already applied: *"The security valuation method is already applied to this Portfolio."* Clear.

**Hard validation:** *"Multiple securities within a single portfolio cannot have different valuation methods; instead, they must share the same valuation method."* One valuation method per portfolio, enforced.

Security valuation specifically applies to **Treasury Bonds**. Debenture valuation may be M2M (last traded price) or interest-accrued basis.

### 7.11 Screen — Client Registration (Individual)

Data is **initially mapped from Client Creation**; the user fills the remainder.

| Field | Type | Rules |
|---|---|---|
| Select Client Type | Dropdown | Individual / Joint / Corporate |
| Client Creation Date | Date picker | Default date |
| Investment Start Date | Date picker | Default date |
| Client Code | Select-search dropdown | |
| Client Status | Text | *Currently not entered — Lynear to confirm if required* |
| Prefix | Text | **Required field** — currently not entered |
| First Name | Text | |
| Middle Name | Text | |
| Last Name | Text | |
| Full Name | Text | |
| Date of Birth | Date picker | Currently not entered — Lynear to confirm. **Required for FD senior-citizen rate logic** (§10.4) |
| Place of Birth | Text | Currently not entered — Lynear to confirm |
| Occupation | Text | |
| Company | Text | Current workplace |
| Email | Text, **repeatable** | Multiple emails supported |
| NIC | Text | |
| Passport | Text | **Must support updating after expiry, with history of previous passport details** |
| Passport Validity | Date range / Expiry date | |
| Address | Text | Permanent address |
| Correspondence Address | Text | Communication address |
| Citizenship | Text | Only if specified in KYC |
| Country of Residence | Text | Only if specified in KYC |
| Mother's Maiden Name | Text | Individual and Joint only |
| Tax Registration (TIN) | Text | Only if specified in KYC |
| FATCA | Checkbox | Marks the client as liable under FATCA |
| KYC Signed Date | Date picker | |
| Source of Wealth | Checkbox, multi-select | Sample: Personal Savings |
| Politically Exposed | Checkbox | |
| Telephone Number(s) | Text, repeatable | |
| Fax | Text | If available |
| Nominees | Link → §7.15 | |

**Actions:** Create → *"Do you want to Create the 'Client in the system?'"* [Yes/No] → approval. Duplicate: *"This client is already in the system."* Update, Clear.

**Also captured at this stage** (from the process table): Source of Wealth, Client Creation Date, Investment Date, From Date. Terms and conditions are acknowledged to complete registration.

### 7.12 Screen — Client Registration (Corporate)

All individual fields apply, **plus**:

| Field | Type | Rules |
|---|---|---|
| Company Name | Text | |
| Registration Number | Text | Serves as Client ID |
| Registered Address | Text | |
| Director Details | Repeatable table | **Lynear to share a sample KYC** — open item |
| Ultimate Beneficial Ownership (UBO) | Repeatable table | |
| Telephone Numbers | Repeatable | Multiple entries |
| Email Addresses | Repeatable | Multiple entries |
| Source of Wealth | — | **REMOVED from corporate registration.** Corporate source-of-wealth options differ and this section is dropped for corporates |

**Actions:** Create (with approval), Update, Clear.

### 7.13 Screen — Client Registration (Joint)

Same changes as Individual and Corporate, **plus**:

- Support for **multiple joint holders**. The BRD is internally inconsistent here: the process table says *"up to 5 clients"*, §2.2.10 says *"up to 4 joint accounts."* **Resolve with Lynear** — see §17.
- **The primary account holder's NIC** is used for Client ID and Strategy ID.

### 7.14 Screen — Fees

Added **after** portfolio creation. Three sub-tabs by asset class: **Equity**, **Fixed Income**, **Unit Trust**.

| Field | Type | Rules |
|---|---|---|
| Client Code | Select-search dropdown | |
| Portfolio ID | Select-search dropdown | |
| From Date | Date picker | **Auto-populates from Portfolio Start Date**, amendable |
| To Date | Date picker | Validity period of the fee (default date) |
| Minimum Portfolio | Numeric | Default `0.00` |
| Maximum Portfolio | Numeric | Sample `1,000,000,000,000.00` |
| Instrument Type | Dropdown | e.g. `T BOND` |
| Fee Rate | Numeric | Sample `0.00500`. Default rates accessible and amendable |

Flow: select Instrument Type → enter Fee Rate → click **Add** → row appears in the grid.

**Actions:** Add/Save → *"Do you want to Save this Fee Rates to the 'Portfolio ID'?"* [Yes/No] → approval. Duplicate: *"Fees are already applied to this Portfolio."* Update, Clear.

**Rules**
- **Tiered fee management** — *"the first 20 million at 15%, the second 20 million at 20%, and so on."* This is a banded rate table, not a flat rate.
- Fees must account for **other taxes: VAT and SSCL**.
- **When a portfolio ID is added, the system must auto-identify the corresponding asset class** — the user should not have to select the asset class again.
- Fee start date and portfolio start date must align.

### 7.15 Screen — Withholding Tax (WHT)

| Field | Type | Rules |
|---|---|---|
| Client Code | Select-search dropdown | |
| Client ID | Text | **Auto-populated** once client code is entered |
| Tax Type | Dropdown | From tax type register. Sample `WHT-BC` |
| WHT Rate | Numeric | Default `0.05%`, amendable |
| From Date | Date picker | Date taxation started. Sample 15/04/2020 |
| To Date | Date picker | Validity period (default date) |

Flow: select Tax Type → enter WHT Rate → **Add** → row appears in grid.

**Actions:** Save → *"Do you want to Save this WHT Rates to the 'Portfolio ID'?"* [Yes/No] → approval. Duplicate: *"WHT Rates are already applied to this Portfolio."* Update, Clear.

**Rules — note the level mismatch, it matters**
- **WHT operates at CLIENT level, not portfolio level.** *"Need to add Client Code and Client ID for Withholding Tax (WHT) calculations, which operate at the client level rather than the portfolio level."* Yet the confirmation dialogue text references Portfolio ID. Flag to Lynear.
- WHT is also managed as a **global-level setting**; changes in WHT rates for products apply uniformly to all clients.
- Each Portfolio ID is associated with a specific asset class (FI / Equity / Unit Trust).
- The system must allow **selecting which clients WHT applies to** — different client types have different treatment. **Currently, equity dividends are exempt from WHT for foreign clients.**
- Duplicate checks required on both client code and portfolio ID.
- **Full historical record of WHT rates required** for tracking and auditing.

### 7.16 Screen — Nominee

| Field | Type | Rules |
|---|---|---|
| Nominee Name | Text | Sample: Nimesh Perera |
| Nominee Contact Number | Text | |
| Nominee NIC No | Text | |
| Nominee Address | Text | |
| Nomination | Text | Percentage. Sample `40%` |
| POA Allows Nomination | Radio | Yes / No |
| Nominee Documents | Upload | |

**Actions:** Add → *"Do you want to Add this Nominee?"* [Yes/No] → approval. Duplicate: *"This nominee is already in the profile."* Update, Clear.

**Rule:** multiple nominees per client; nomination percentages should be validated (sum ≤ 100% — **confirm with Lynear**).

### 7.17 Screen — Counterparty Checks

Three tabs:

| Tab | Purpose | Fields |
|---|---|---|
| **Tab 1** | Repo / T-Bill / T-Bond counterparty accounts | Client Code, Client ID (auto), Counterparty Name (select-search) |
| **Tab 2** | Unit Trust | `Identification Number` and `Account Number` — **either one** may be entered if a counterparty account exists for the unit trust |
| **Tab 3** | Savings accounts (**new tab**) | Client Code, Client Name, Client ID, Bank, Branch, Account Number, Currency, **Approval Level** |

**Actions:** Save, Update, Clear. (No create-approval dialogue specified; Tab 3 carries an explicit Approval Level field.)

**Why this screen exists:** the FI front office needs to know, at deal-entry time, *"a list of clients who have existing Repo accounts at the selected counterparty."* This screen is the source of that data.

### 7.18 Client data export

*"Required to facilitate client information in Excel File according to the filtration provided in the viewing."*

- Download client details to Excel
- **Advanced filtering** — filter clients by **investment strategy** and **available liquidity in their portfolio**
- Retrieval must support extracting **all client FMA dates, POA dates, or custodian details**, filterable

---

## 8. M5 — Document Management

### 8.1 Document types

| Category | Documents |
|---|---|
| **Agreements** | KYC Forms, Fund Management Agreement (FMA), Fee Annexure, Power of Attorney (POA), Email Indemnity, Fax Indemnity, Authorized Signatory Letter (corporates), Fund Transfer Account Authorization Forms |
| **Identity** | Copy of NIC, Passport, Address Proof (utility bill, bank letter) |
| **Corporate** | Certificate of Incorporation, Annual Returns, Company Registration documents |
| **Investment** | Investment Plans |
| **Account** | Account Opening Confirmation, Account Deactivation Confirmation (per custodian/CDS/GSEC account) |
| **Nominee** | Nominee documents |
| **Other** | Client-specific additional documents |

### 8.2 File Upload screen

| Capability | Requirement |
|---|---|
| Upload | Per document type, per client |
| Date management | From/To dates or validity period, **particularly for KYC agreements** |
| Versioning | *"When updating the documents with new documents, the old documents (previous version) need to be managed as archives"* |
| Access control | *"some documents should be accessible to Operations, Compliance, or Portfolio Management, while others are exclusive to Compliance and Portfolio Managers"* — per-document-type role ACL |
| Maker-checker | Uploaded documents are part of inserting/editing client information → subject to approval. A person may act in multiple roles but maker ≠ approver |

### 8.3 Checklist screen

Displays, per client, which required documents are **present (signed and scanned)** and which are **missing**. *"Possibly in Portfolio, manage all the documents prepared for the client and display a checklist of available documents."*

The checklist replaces the current practice of the operations team keeping documents on a separate shared drive.

### 8.4 View Files screen

| Column | Behaviour |
|---|---|
| Latest | Most recent uploaded version |
| Archived | Previous versions |
| Delete icon | **Does not delete.** Archives the latest file, which then appears under "Archived File" |

Full **version history** with multiple archived versions per document.

### 8.5 Document dates

*"All document dates (from/to dates) should be accessible in the system for informational purposes."* Includes FMA Date, POA Date, KYC Signed Date, Name of Custodian Bank — all extractable and filterable (§7.18).

---

## 9. M6/M7 — Equity

### 9.1 Front Office process

```mermaid
graph TD
    A["Client expresses interest in equity"] --> B["PM discusses sectors,<br/>restrictions, allocation %"]
    B --> C["Asset Allocation Data Entry<br/>FI % vs Equity %"]
    C --> D["Target Allocation Screen<br/>per share, per client"]
    D --> E["Allocation Summary<br/>system calculates buy/sell quantities"]
    E --> F{"Pre-Trade<br/>Compliance"}
    F -->|Breach| G["REJECT — PM cannot override"]
    F -->|Pass| H["Deal Entry<br/>single / bulk / pro-rated"]
    H --> I{"Liquidity<br/>check"}
    I -->|Exceeds available| J["Reject in sequence"]
    I -->|OK| K["Generate order email per broker per stock"]
    K --> L["View Trade Execution"]
```

### 9.2 Asset & target allocation

**Asset Allocation Data Entry screen** — two calculation directions:

| Scenario | Input | Output |
|---|---|---|
| 1 | Total portfolio value (LKR), % to equity, % to fixed income | Equity Allocation (LKR), FI Allocation (LKR) |
| 2 | Equity Allocation (LKR), FI Allocation (LKR) | — direct entry |

**Critical storage rule:** *"calculated rupee value will be saved to the system and there will be a percentage calculator but percentage value will not be saved."* Store LKR. Percentages are transient.

**Target Allocation** must be settable three ways:
1. Each client separately
2. All clients in one go
3. All clients in a **pre-determined group** in one go

**Per-share, per-client calculation the system must perform:**

| Step | Calculation |
|---|---|
| 1 | Target amount = Rupee allocation to equities × Target allocation % to the share |
| 2 | Retrieve **last closing price** automatically |
| 3 | Determine current invested amount in that share for the client |
| 4 | Compare current vs target allocation (e.g. 10% target vs 8% current) |
| 5 | Express deviation as a percentage |
| 6 | Calculate rupee value of the deviation |
| 7 | Compute deviation in **quantity** using last closing price |
| 8 | Auto-calculate quantity to **buy** per client |
| 9 | Auto-calculate quantity to **sell** per client |

**Hard rules**
- **No netting off** of buy quantities against sell quantities across clients.
- Buys and sells aggregate **separately**.
- **Separate order emails** for buys and for sells.
- User inputs total order size and transaction price → system generates a Buy order across all clients and a Sell order across all clients **by pro-rating**.
- **Cannot sell more than the client holds** of a share.
- **Target allocation = 0 or empty → all other cells remain empty.** No funds invested for that client that day. This is a deliberate Lynear allocation guideline, not a bug.
- Users must see **current portfolio weight and target portfolio weight for all clients in one window, for one stock**.

**Pro-rating worked example from the BRD:** if client A's equity portfolio is worth 100 thousand with 10% in Commercial Bank — market value above 10 million signals a sell opportunity, below signals a buy. Sell orders apply to all clients with a sell opportunity; buy orders to all with a buy opportunity.

**Liquidity rejection sequence:** if the portfolio shows 100 million available but actual liquidity is 50 million, and a 70 million order is placed, orders are rejected once the 50 million threshold is surpassed — 20 million rejected. **Orders are rejected in sequence**, with the ability to amend after checking with the broker. The PM may allow later orders (6th, 7th) to proceed while cancelling earlier ones (1st, 2nd).

### 9.3 Pre-Trade Compliance

**Separate screen.** Fund and portfolio managers **must not** be able to modify or breach pre-trade compliance validations.

| Validation type | Behaviour |
|---|---|
| **Excluded stocks** (by name) | System auto-rejects investment attempts |
| **Excluded sectors** | e.g. alcohol-based companies — auto-reject |
| **Maximum shareholding** | e.g. client limited to 5% of a company's shares — block further acquisition once reached |
| **Comment-based compliance** | Additional compliance detail displayed in the window for user reference only |

**Rules**
- Validations are **associated with the ticker**.
- The system must accept **additional restrictions** beyond the above — design for extensibility.
- Separate interfaces for (a) amending pre-trade compliance and (b) **viewing change history**.
- Only Compliance may add/change validations.

### 9.4 Deal Entry — Equity

| Capability | Detail |
|---|---|
| Single client entry | One deal, one client |
| Bulk entry | All clients or selected clients |
| Amend deal | Before execution only |
| View trade executions | See below |
| Automatic email generation | On deal creation |

**Order email content per broker (one email per stock per broker):**

- CDS Account Number
- CDS Account Name
- Stock (Company)
- Stock Quantity
- Buy / Sell
- Price — **price amendments required after sending orders to the broker**

**View Trade Execution grid:** Account Name, CDS Account, Ticker, Buy/Sell, Quantity, Price, Remarks, Broker. Filters: **client-wise** and **company-wise**. Includes an **additional comment field** versus the current "Lynear Order Execution" format.

**Order identity:** *"Each order should be assigned a unique ID for tracking purposes"* — essential for deal cancellations and trade cancellations after execution.

### 9.5 Amendment and cancellation rules

| Timing | Permitted action |
|---|---|
| **Before execution** | Amend order. Generates an amendment email |
| **After execution** | **Amendment not permitted.** It becomes an exception; the only actions are **approve** or **reject** |

**Order Amendment email template:**
```
Subject: Lynear Order Amendment - <Order ID>

The previous order has been amended as follows:
  Price:    <old> → <new>
  Quantity: <old> → <new>
  Comments: <user comment>
```

**Cancellation:** in a stock trade, one specific order must be cancellable without affecting other orders on the same stock. PM or front/back office ticks and selects orders to reject; rejection displays transaction details in an expanded view. Cancellation generates an email notification.

> **Open item.** *"Lynear is to decide on what department (front office/back office) to perform the trade rejection."* BA suggestion: back office identifies problem orders, front office rejects.

### 9.6 Equity Back Office process

```mermaid
graph TD
    A["Receive TTR files by email"] --> B["Upload TTR to system<br/>naming convention enforced"]
    B --> C["Convert TTR to Excel"]
    C --> D["Verify trade date, settlement date,<br/>cancelled trades — highlight discrepancies"]
    D --> E["Automated cost verification<br/>brokerage + fees"]
    E --> F["Reconciliation on TTR<br/>instruction vs execution"]
    F --> G["Exception detection<br/>variance narrative"]
    G --> H{"PM review<br/>on dashboard"}
    H -->|Approve| I["Proceed"]
    H -->|Reject| J["Notify back office →<br/>BO informs custodian"]
    I --> K["Custodian reconciliation<br/>may be next day"]
    K --> L["Update market price<br/>+ corporate actions"]
    L --> M["ROLL PORTFOLIOS + M2M"]
    M --> N["Update portfolio values and fees"]
    N --> O["Reports available to PM"]
```

### 9.7 TTR upload

| Requirement | Detail |
|---|---|
| Naming convention | `TTR YYYY-MM-DD-Broker-UI/HY-2`. **Must be enforced on upload** |
| Two formats | **Old format (from JKCS)** and **new format** — both must be supported concurrently |
| Two TTRs expected | One for clients with specific requirements, one for normal clients |
| Per-broker upload | Individual upload per broker |
| **Bulk upload** | **New feature:** bulk upload all TTR files from a designated folder |
| Trade validity flag | `1` = valid trade, `2` = cancelled trade. **Both are uploaded.** System must recognise `2` and **prevent portfolio updates**. Cancelled trades incur **no fees** but details are **retained for tracking** |
| Settlement date | Picked **from the TTR**, because trades settle T+1 or T+3 and the system has no indicator to calculate it. **The old format TTR does not include a settlement date** — handle the gap |
| Date basis | For equity transaction upload files, input date is the **traded date** (the equity transaction template is reused for TTR uploads) |

**Portfolio attribution:** a client may have multiple equity portfolios traded through **one CDS account**. Attribution requires **mapping the client's specific share preferences to their respective portfolios**, keyed on CDS account number. Build this mapping table.

### 9.8 Reconciliation & variance narrative

Reconciliation compares **PM instruction** against **broker execution** (and, separately, executed trades against **custodian reports**).

**Required variance narrative strings:**

| Condition | Narrative |
|---|---|
| Traded quantity > instructed | `"Traded 1111 more than instructed"` |
| Traded quantity = instructed | `"OK"` |
| Traded quantity < instructed | `"Traded -2222 less than instruction"` |
| Not executed | `"Did not execute the trade"` |
| Price mismatch | `"Price violation"` |
| Price match | `"OK"` |
| Price, not executed | `"Did not execute"` |

**Rules**
- For a single stock, **two sets of instructions** may exist → trade-by-trade reconciliation per instruction set.
- **If the broker is the same, take the average price and consolidate the quantity.**
- Cross-verify all instructions against trades.
- **Trades executed without instructions** are possible; they are not in deal entry and go to a **separate report organised by counterparty**.
- Custodian reconciliation may occur the **following day** — the system must allow proceeding with a pending custodian reconciliation.
- If custodian total quantity differs, **highlight the specific deal/trade causing the discrepancy**.
- Where a broker fails to send a TTR, allow reconciliation from **custodian reports** instead (formats vary; some custodians send nothing and require manual portal checks).
- On completion: a **notification indicating reconciliation completion**, plus information on any pending transactions.

### 9.9 Exception handling

**Price violation definition:** compare the **average price** — computed from the broker's average price for split shares — against the price specified in the PM order.

Worked example from the BRD: same broker, same share, total 1,000 shares executed as 500 at one price and 250 at another → average the prices to determine violation. **In a price violation, all prices associated with the split shares are highlighted as violations. Currently, rejection applies to the entire transaction.**

**Quantity violation rules:**

| Broker execution | Status |
|---|---|
| Exactly the instructed quantity | OK |
| Less than instructed | OK |
| **More than instructed** | **Exception** |

Price: the average price **or better** must be achieved.

**PM dashboard requirements**
- New column for PM to **approve or reject** orders — **even after execution**
- **Bulk approve / bulk reject** (multi-select then submit collectively)
- **Comment column** for reasons
- Notifications for exceptions: price violations, quantity violations, pending orders

**Rejection routing:** rejected order → notification to back office → **BO communicates to the custodian** that Lynear is rejecting the trade. *"There's no need for direct automation to send the rejected trade to the custodian."*

### 9.10 Corporate actions

Supported types, per BRD:

| Action | Requirements |
|---|---|
| **Cash Dividend** | Input data; system calculates expected share. Calculation varies due to tax. Expected share quantity cross-checked against receivables at end of each day |
| **Scrip Dividend** | **Calculation differs from cash dividend.** Lynear to provide the calculation |
| **Rights** | Stock-by-stock issuance; individual updates when rights are issued |
| **Splits** | |

Corporate actions do not occur daily — they are added only when applicable, **after reconciliation and before rolling**.

From `businessFlow.docx`, three dates govern entitlement and must be stored:

| Date | Meaning |
|---|---|
| Announcement date | Company declares |
| **Ex-date** | From this date, buyers have no entitlement |
| **Record date** | Holders on the register this date are entitled |

The register position at **record date** must be snapshotted. Trades between ex-date and record date do not transfer entitlement.

### 9.11 Rolling & valuation

**Standard daily workflow order:**

```
1. Upload TTR
2. Reconciliation  (custodian recon may lag to next day — allow pending)
3. Update market price and corporate actions
4. ROLL  ← immediately, without waiting for PM approval
5. Update values and fees
```

**Roll process:**
- Take previous day's balance
- Incorporate all of the day's transactions
- Integrate corporate actions
- Update **total cost and average cost/price** of each position
- Determine closing balance from buys and sells against previous day's balance
- Adjust for relevant corporate actions
- Update values and fees, particularly for CDS stocks

**Scope control:** if **no portfolio ID** is entered, rolling applies to **all clients**. If a specific portfolio ID is given, rolling is limited to that portfolio.

**Three button actions:**

| Button | Effect |
|---|---|
| **Roll Portfolios and Mark-to-Market** | Considers previous day's balance, current market prices, today's transactions; calculates closing balance and security value |
| **Update Portfolio Value and Fees** | Per portfolio, calculates fees based on daily portfolio values |
| **Update Fees Only** | Applies updated rates to the portfolio when fee rates change |

**Fee table structure** — the backbone of portfolio valuation:

```
fee_table: (client, date, portfolio) → fee amount for that day
```

One row per client per day per portfolio. Reports compute fee values across the running period from this table.

### 9.12 Settlement & cash

| Requirement | Detail |
|---|---|
| Settlement cycle amendment | Per client's **GSEC settlement cycle** and **Equity settlement cycle** independently |
| Cycle variance | Deutsche Bank T+1, HNB T+3; varies by client |
| Holiday calendar | Maintained to identify trade days |
| Day-end cash | Net settlement **automatically incorporated**; **next day's beginning cash balance automatically calculated**. Replaces the current manual adjustment |
| Cross-asset transfer | **Users may transfer funds from Fixed Income to Equity** |
| Buying power screen | Interface showing target equity portfolio value and liquid cash (buying power) per client |

### 9.13 History

*"From ATrad Wealth solution a history option will be provided to view all the order creations and amendments."* — View History screen, front office.

---

## 10. M8–M13 — Fixed Income

### 10.1 Common pattern across all FI instruments

Every FI instrument type follows the same skeleton. Build the skeleton once; specialise per instrument.

```mermaid
graph LR
    A["Counterparty<br/>Selection"] --> B["Existing account<br/>identification"]
    B --> C{"Client has<br/>account?"}
    C -->|No| D["FO requests BO<br/>to open account"]
    C -->|Yes| E["Client & Portfolio<br/>selection"]
    D --> E
    E --> F["Deal detail entry"]
    F --> G["PM authorisation"]
    G --> H["Email to counterparty<br/>To: CP, CC: PM + Ops"]
    H --> I["BO notified<br/>on dashboard"]
    I --> J["Letter generation<br/>+ signature"]
    J --> K["Confirmation received<br/>& uploaded"]
    K --> L["Reconciliation<br/>vs deal record"]
    L --> M{"Match?"}
    M -->|Yes| N["Status: Matched<br/>→ Settlement"]
    M -->|No| O["Unmatched trade report<br/>→ authorised exception"]
```

**Universal FI rules**
- *"PM (only) should be able to then authorize deals which will then be emailed out to counterparty."*
- **One counterparty → one email**, containing all instructions specific to that counterparty.
- Email routing: **To** = counterparty, **CC** = Portfolio Manager, Operations.
- Back-office users are **notified on their dashboard** when a deal is sent.
- **Confirmations must link to the deal.**
- **Log maintenance is required** throughout.
- BO operations begin with *"a comprehensive log containing all deals created for operational follow-up… organized first by security and then by the institution."*
- Where a required confirmation field is missing, authorisation happens at **Head of Operations** level.
- *"If a security certificate is sold, there should be a mechanism to remove it from the database. Additionally, if an instrument is returned to a client or the client exits, there should also be a process to facilitate this action. **This is applicable for all securities.**"*

### 10.2 Universal Maturity Handling screen

Shared across Repo, FD, and other maturing instruments.

**View controls**

| Control | Behaviour |
|---|---|
| Current date holdings | View all securities maturing as of today |
| Date range | View securities maturing within a specified period |
| Sort | By client, security type, maturity date |
| Filter | By security type and date range |

**Grid columns:** Client Code, Portfolio ID, Security ID, Security Type, Issuer, Maturity Date, Maturity Value, Status.

**Status values:** `Instructed`, `Pending Instructions`, `NR` (not required — for Debentures and Treasury Securities, where instructions are not needed).

**Instruction process**
1. Select security type
2. Select institution — **only institutions with maturing securities in the period are shown**
3. Listing displayed with current instruction status visible per security
4. Click each security to instruct
5. Confirmation step before submission
6. Review all details before final submission
7. Validation: required fields filled, values within acceptable ranges; errors/warnings displayed

**Rollover fields** (in addition to base fields): Addition or Redemption Amount, New Amount (**auto-populated** = maturity amount + addition), New Tenure Type (weekdays or months), Tenure, New Rate.

**Fresh investment fields** (not a rollover): Client Code, Portfolio ID, Amount.

### 10.3 Universal Premature (Pre-Maturing) screen

1. View outstanding instruments; filter by **client, date range, counterparty**
2. Select a Security ID from the filtered list
3. Display: Client Code, Portfolio ID, Security ID, Security Type, Issuer, Maturity Date, Maturity Value
4. Enter **premature date** and **premature rate** → **system calculates the premature amount**
5. Allow reinvestment details input
6. Final display: Client Code, Security ID, Maturity Date, Maturity Amount, Pre-maturity Date, Pre-maturity Rate, **Pre-maturity Amount (system-calculated)**, Redemption Amount, New Investment details

**Premature letter generation:** BO generates a prematurity letter → authorised signatories sign off → send to counterparty. If digital, send directly from the interface; if physical, print, sign, and upload the signed copy. Received amounts undergo cash reconciliation.

### 10.4 Repurchase Agreements (Repo)

**Front office — new investment deal entry**

| Step | Requirement |
|---|---|
| Counterparty selection | All banks and Primary Dealers. Created by Admin (§5.5) |
| Existing account identification | Display **clients who have existing Repo accounts at the selected counterparty** (sourced from Counterparty Checks, §7.17) |
| Request new account | FO can request BO to open an account at the selected counterparty |
| Client & portfolio selection | Window showing clients and portfolio IDs with accounts at that counterparty; multi-select |
| Deal fields | Client Code and Portfolio ID pre-loaded; enter **Amount, Tenure, Rate** |
| Add New Transaction | Button next to each portfolio ID to add further transactions for the same client |

**Back office**

| Function | Requirement |
|---|---|
| **Repo letter generation** | Auto-generated from deal entry details. Individually or for all counterparties. Sent for **digital signature** to authorised signatories; also handle the case where a counterparty requires a **scan of a physically signed document** |
| **Letter consolidation** | If one client has multiple deals of the same amount across different portfolios (e.g. two 5m deals), offer to **consolidate into a single instruction letter** showing the combined total (10m). **Within portfolios, deals remain divided** |
| Repo letter contents | Client Name, Custody Bank, Custody Account, GSEC Account, Repo Type, Securities–Action, Maturity Instruction–Action, Investment Amount, Investment Date, Maturity Date, Maturity Amount |

**RVP — Receive vs Payment**

| Requirement | Detail |
|---|---|
| Collateral entry | Counterparty-provided: **ISIN, Face Value, Price, Investment Value, Maturity Value** (only some counterparties give maturity value) |
| Market valuation | System retrieves market prices and calculates market value to validate required excess |
| **Margin rule** | Market value must exceed **`(100 + X)%`** of maturity value. `X` is per-counterparty (e.g. 4% for bills). **Only Compliance or PM may enter/change `X`** |
| Breach | If the margin requirement is not met → **approval from PM or Head of Operations** required |
| Multiple collateral | Multiple collaterals per transaction supported |
| ISIN validation | Alert if the entered ISIN is not in the weekly-updated outstanding-GSEC database |
| Pre-trade compliance | Pop-up confirmation when a **T-bond** is selected |
| Under-reporting report | Per repo: investment value, maturity value, current collateral, and valuation based on market value at a specified date |

**DVP — Delivery vs Payment**
- Select collateral from existing assets linked to the transaction
- **Separated by custodian**
- Also applies at repo maturity — system creates the DVP based on the security maturing that date
- System **automatically values collateral at market price on the DVP date**

**Collateral changes with counterparties**
- Access outstanding repos **grouped by counterparty**
- Select counterparty → select Security ID → select collateral, input **recall or additional amounts**
- Generates **DVF** (Delivery for Free — security exchange only, no cash movement) and **RVF** (Receive for Free)
- Add new collateral if needed
- System prompts for **new haircut calculation**
- Pop-up for pre-trade compliance verification if LKB is added

**Repo reconciliation fields:** Client Name, Address, Investment Amount, Maturity Amount, Rate, Transaction/Investment Date, Maturity Date, ISIN, Face Value, Day Basis.

*Day Basis note:* some confirmations omit day count. If the system maturity value and the confirmation maturity value match, the day count is the same on both sides.

**Confirmation & error handling:** on comparison, error → pop-up *"unmatched trade"*; success → status `matched`. Generate a **status report of unmatched trades**.

**Placement sheet:** repo inflows and outflows must be incorporated into the Placement Sheet, which drives settlement operations.

### 10.5 Treasury Bills

**Purchase — front office**

| Step | Requirement |
|---|---|
| Market selection | **Primary market (auction)** or **secondary market**. If primary, PM must also indicate **which phase** of the auction — default phase, or second phase if the first bids were unsuccessful |
| Counterparty | Primary Dealers and banks. PM can review clients associated with a specific PD, **with opened accounts highlighted**; can request BO to open one |
| ISIN selection | Display all currently available market ISINs. Static data requiring **weekly updates** to include auction notices and matured ISINs |
| Client tagging | After ISIN selection, display portfolio IDs for selection. **For multiple ISINs, select the appropriate portfolio ID per ISIN.** Each ISIN gets a table of associated portfolio IDs, with pre-trade compliance considerations |
| Preliminary deal table | **Highlight any selected client without an existing account at the chosen PD.** PM may request BO to initiate account opening |
| Settlement value | Input **Face Value** and **Purchase Yield** → **settlement value auto-calculated**. Multiple bids per portfolio supported. Columns: ISIN, Portfolio ID, Client Code, Face Value, Purchase Yield, Settlement Date, Settlement Value. **"Add further bids"** button |
| Final deal table | Enriched with client name, government securities account, custody account details |
| Email | Sending gated by access level. **Format varies between auction orders and secondary market orders**, and for the second auction phase only the email format differs. Email sorted by **ISIN, then yield, then client** |

**File upload alternative:** downloadable standardised Excel template with fields **ISIN, Client Code, Portfolio ID, Amount, Yield, Settlement Date**. Invalid ISINs highlighted **both at the Excel stage and upon upload**. *(Template format to be provided by Lynear.)*

**Deal consolidation:** if the same ISIN is purchased for two internal portfolio IDs within the same client portfolio **at the same yield**, merge both deals in the generated email.

**Deal amendment:** amendable up to the transaction date. Once the email is generated, amendments require authorisation. **After the transaction date, amendments must be processed by the Back Office at the reconciliation phase.** Deals already authorised by the PM must be **visibly marked** as such.

**Purchase — back office**

| Function | Detail |
|---|---|
| Notification | BO notified of pending deals in the T-bill module after deal approval |
| Instruction letters | Generated from deals, extracting relevant information. **Deals may be entered as two internally but represent one instruction externally — generate ONE letter** |
| Deal verification | List of deals awaiting verification; each selected individually. Verify: Client Name, Address, Traded Date, Settlement Date, Settlement Value, Face Value, Price, ISIN, Maturity Date, Yield. **BO can cancel deals that are not accepted** |
| Confirmation handling | Upload counterparty confirmations, or manually input key information. System matches **Dates, Face Value, ISIN, Counterparty, Yield** against the original deal, and **calculates the price** for comparison |
| Discrepancies | Highlighted and approved by **Head of Operations** or **Portfolio Manager** depending on nature and magnitude. Partially executed / failed trades → **PM**. Clean-price deviations → **Head of Operations** |
| Settlements | Status `matched`. Settlement dates occur after transaction date → **system generates payables**. Both FO and BO can generate a **list of unsettled trades** the following day. Valuation method may vary by portfolio |
| RVP | BO generates the RVP document. **Placement sheet shows the settlement value** |

**Sale — front office:** counterparty selection → select **by ISIN or by client**.

| Selection | Display |
|---|---|
| By ISIN | Subset of clients holding those ISINs, with Security ID. Table: Portfolio ID, Purchase Yield, Security ID, Face Value |
| By client | Subset of T-bill Security IDs. Table: Portfolio ID, Purchase Yield, Security ID, Face Value |

Enter **Sale Face Value** and **Sale Yield** → settlement value auto-calculated. Final deal table enriched with client name, GS account, settlement date, custody account.

**Sale — back office:** as purchase, plus — **if a deal has not been executed (e.g. not successful at auction), BO must be able to set that status.** Confirmation matching adds **Transaction Date and Settlement Date, Settlement Value**. **DVP** generated instead of RVP.

### 10.6 Treasury Bonds

Process is *"very similar"* to T-bills but **must be presented in separate interfaces**.

**Key differences to build:**

| Aspect | T-Bill | T-Bond |
|---|---|---|
| Instrument nature | **Discount security** — purchased below face value | **Coupon-bearing** |
| Return mechanism | Discount determined by purchase yield; maturity value = face value | **Interest (coupons) every six months on fixed dates** |
| System obligation | — | **Track expected coupons, showing them as receivable until received** |
| Partial sale | — | **Recalculate the receivable coupon on the remaining quantity** |
| Floating rates | — | **Accommodate floating rates** with adjustment based on market conditions, and **alerts when rate adjustments are due** |

### 10.7 Fixed Deposits

**Two types:**

| Type | Interest |
|---|---|
| Interest at Maturity | Paid at maturity |
| **Regular Interest Deposit (RID)** | Coupon-based: monthly, quarterly, semi-annually, or annually, as agreed at commencement |

**Senior citizen logic:** the system must track client **birthdates**. On birthdate input, automatically verify whether the client meets the senior age criterion. **Pop-up asks the PM whether the rate differs because the client is a senior citizen.** (This makes Date of Birth mandatory in Client Registration — see §7.11.)

**Deal fields (new FD, not a rollover):** Investment Date, Investment Amount, Interest Rate, Interest Frequency, Tenure — after selecting portfolio.

**Rollover fields:** Rollover Amount, Tenure Type, Tenure, Interest Frequency, Rate, plus a **"Click if to Split"** button. *(Requires clarification — see §17.)*

**Maturity grid adds:** FD Number, and "Select to Instruct" options.

**Back office — RID reconciliation fields:** Client Name, Address, Investment Amount, Rate, Investment Date, Maturity Date, **FD Number** (record purposes), **Interest Payment Frequency**, Counterparty, **Interest Calculation** (day or month basis and day-count convention — actual/actual, actual/365).

**Maturity date calculation varies by counterparty — three distinct methods must be supported:**

| Method | Description |
|---|---|
| Day count from start | Counts days from investment start, accounting for leap years and exact days per month |
| **Interest by years** | A 5-year FD at 10% yields 10% annually for five years |
| **Interest by days** | Interest accrues per day the FD is active, **including additional days from leap years** |

*"It's crucial to understand the specific methodology used by each counterparty"* — store the method **per counterparty** (§5.5).

**Reports/letters:** FD submission letter (report), FD request letter to custodian, maturity letters (individually or all counterparties), sent for **physical signature**. Status tracking: *"certificate signed and sent to cp."*

**Placement sheet:** FD maturity → placement sheet. FD investment → placement sheet **and DFT**.

**Static data:** must be regularly updated; discrepancies rectified by BO **with Head of Operations approval**.

### 10.8 Unit Trust Investment

**Front office**

| Step | Requirement |
|---|---|
| Counterparty selection | All UT counterparties and funds, **sourced from UTASL**. Visibility of clients with accounts at the selected counterparty. FO can request BO to open a new account |
| Client selection | Clients and portfolio IDs with accounts at the selected counterparty |
| Investment amount | Per client. **"Add Another Investment"** to invest in another fund for the same portfolio ID |
| Redemption | **"Add a Redemption"** within the same deal |

**Redemption grid:** Client Code, Portfolio ID, Fund, Current Units, Current Value, Redemption Unit, Redemption Value, and a **"Full"** redemption option.

**Redemption validations — build these exactly:**
- User may enter **either** Redemption Units **or** Redemption Value — **never both simultaneously**
- Amount redeemed must be **less than the holding**
- If the LKR value entered is greater than the current value → **popup advising the user to opt for full redemption**

**Deal creation:** if multiple redemptions exist for the same client on the same fund, **consolidate the deal** — group them into one email to the counterparty.

**Deal email contents:** Date, Client Name, Custody Bank, Custody Account, Fund, Transaction (Redemption/Investment), Units (for redemption), Value (for investment).

**Back office**

| Function | Detail |
|---|---|
| **Client creation request** | All existing account information stored in the database. Requests logged in the system. **BO users see pending requests and receive email notifications for new requests.** System should **auto-populate forms** for BO review and approval; manual entry if auto-population is not feasible. On approval, BO opens the account and **the database is updated with the new client details** |
| Deal processing | Investment/redemption requests generate deals appearing in the BO module |
| Documentation | BO prepares letters/forms per transaction requirement; filled electronically or manually; sent to counterparty **from the system's interface** subject to access level |
| **Reconciliation** | Upload confirmation. Enrich deal with **Number of Units, Value, Fund, Date, Type (subscription/redemption)**. **Match confirmation dates against transaction dates.** Update status |
| **Unit unclearing** | *"For investment transactions, units created will remain uncleared until reconciled."* — build an uncleared-units state |
| Custodian submission | System updated to reflect submission and transaction status |
| Holdings update | Automatic holdings update following investment or redemption |

### 10.9 Securitizations

| Step | Requirement |
|---|---|
| Request for securitization | **FO initiates a request for Security Creation via email**, including: Issuer, Trust Name, Trustee, Tenures, Rates |
| Deal entry | FO accesses a list of available securities; **selects multiple clients per security** |
| Investment amounts | Specified per selected client |
| Letter generation | System generates the letter → **printed and sent for authorised signatory signature** |
| Settlement | On settlement date, cash transferred to the **Trust account**, linked to the placement sheet. **Certificates may arrive up to a week after the transaction date** and must be reconciled |
| Reconciliation fields | Maturity Date, Maturity Amount, Rate, Trust Name, Client Name. **Not all fields are always present — support null values, authorised by Head of Operations** |
| Maturity handling | **No separate deal order.** A letter is generated addressed to **trustees**, instructing fund transfer. Maturity → placement sheet. Investment → placement sheet **and DFT** |

### 10.10 Commercial Papers

*"Commercial paper investment type works as the same as securitization process. The only difference is commercial papers don't maintain any trustee details."*

Build as securitization minus the trustee entity and trustee letter.

### 10.11 Debentures

**Primary market / IPO**

| Step | Requirement |
|---|---|
| Security creation & issuance | Create the security at issuance — **currently securities are not created until allotted**. Specify start date (issuer date), and **whether interest is payable** with an associated **threshold amount**. Support **zero-coupon and coupon-paying** debentures |
| IPO applications | PM sends an email. **Interest calculations are deferred until debentures are received** — only on receipt are debentures considered for interest calculation |
| Fund transfer | Executed on notification of opening dates |
| Receivables | Rupee-value receivables (interest) maintained based on the IPO. **RTGS payments facilitate transfers exceeding 100 million** |
| **Allotment** | Until the allotment date, debentures remain **receivables**. On allotment, positions update and **coupons are generated**. **Partial allotments must be accommodated**, with adjustments during reconciliation |
| Reconciliation | Verify receipt of allotment letters; complete all fields: **Received Face Value, Received Number of Debentures, Category/Type, Issuer, Rate, Maturity Date**. *"The process is not considered fully reconciled until all fields are appropriately filled"* — **requires clarification from Lynear** |
| Refunds | **Separate window** for recording refund cash transactions |
| Valuation | **M2M** (last traded price) **or interest-accrued basis**. Some cases spread over a specific T-Bond — *"Need to incorporate"* |

**Secondary market**

| Office | Requirement |
|---|---|
| Front office | Deal entry: Security Selection (**if the security does not exist, FO requests BO to add it — unless all listed securities can be downloaded to static data**), Multi-Client Selection, Quantity, Yield or Price. On obtaining **physical director signatures**, instruction letters dispatched to brokers |
| Back office | On receiving broker trade confirmations, reconcile deal entries against confirmations. **Generate coupons** for available securities. **If a client already holds a position in the debenture being acquired, adjust the position and recalculate coupons** |

### 10.12 Savings Deposits & Sweeping Accounts

**Savings deposit — front office**
1. PM selects counterparty and client
2. PM verifies whether the client already has an account at the counterparty
3. If not, PM requests BO to open a new account
4. Multiple portfolio IDs selectable for investment
5. **Tenure and rates are NOT entered — only the investment amount**

**Savings deposit — back office**

| Function | Detail |
|---|---|
| Rate entry | BO enters investment rates, which **vary month to month** and are managed within **thresholds** |
| Threshold management | Issuer ID (counterparty), **From Date** (date the rate changes), account types |
| Slabs | Each counterparty has slabs for savings deposits; rates selected based on thresholds |
| Floating rates | Updated; **default interest dates added** |
| Security ID composition | Savings deposits get **separate Security IDs** comprising: **Account Number / Client Code / Strategy ID / Counterparty** (also described as account number, client ID, issuer, issuer date, portfolio ID, account name, account type) |

**The sweeping account model — this is a distinctive requirement**

A money market / sweeping account is maintained at the custodian (e.g. HNB) as a **single cash account**.

- Lynear does **not** keep cash in the custodian/cash account because it earns **0% interest**
- **Minimum balance of 5,000 is kept**; excess funds transfer to the savings (money market) account to earn interest
- When cash is needed for investment, funds transfer **automatically** from savings deposit back to the cash/custodian account, **tagged to the respective client portfolio**

**Portfolio attribution of cash movements:**

- On credit or debit to the custodian/cash account, the transaction must be **allocated to the appropriate portfolio**
- Attribution is determined **by Security ID** — hence the separate Security ID generation per portfolio
- **But** when the PM requests cash transactions (e.g. fund transfers to clients), the PM must be able to **specify which portfolio** it comes from

**Structure — one counterparty account, many internal securities:**

| Client Code | Portfolio IDs | Lynear Saving Deposit Securities | Account at Counterparty |
|---|---|---|---|
| Client 001 | FI-INV | `SD FI INV 001` | `SD 001` |
| | FI-Cash | `SD FI CASH 001` | |
| | FI-CORE | `SD FI Core 001` | |

*"Although the counterparty maintains a single account, Lynear manages multiple saving deposit securities corresponding to different portfolios."*

**Day-end control:** *"At the end of the day, all portfolio values and savings account values are matched to ensure accuracy and consistency."*

**Reports:** Portfolio summaries and settlement diary reports provide PMs with cash details for purchasing and settlements.

---

## 11. M15 — Reporting

### 11.1 Universal report capabilities

Every report must support, unless stated otherwise:

| Capability | Detail |
|---|---|
| Client filter | **"All" clients** and **client-wise** |
| Date filter | Date range (From/To) or single date, per report |
| Download | **Excel and PDF** |
| Email | Send through the system |
| Grouping | View/download in **one sheet**, or **section-wise in multiple sheets** (currently sections are separate Excel sheets) |

> **Note.** The BRD presents these as questions to Lynear ("Yes/No", "please mention the download options require"). **The per-report answers have not been received** — see §17. Build the capability generically; configure per report once answers arrive.

### 11.2 Report inventory

| # | Report | Filters | Purpose |
|---|---|---|---|
| R1 | **Transaction Report** | Client Code, Date Range, **Asset Class** (Equity / Fixed Income / Cash / All) | Transaction detail per asset class |
| R2 | **Transaction Summary Report** | Client Code, Date Range | **Sent to clients.** 5 sections |
| R3 | **Equity Settlement Report** | Client Code, Date Range | Daily operations. 3 sections |
| R4 | **Lynear Maturity Report** | Client Code, Date Range | FI maturities in a period |
| R5 | **Cash Report** | Client Code, Date Range | Cash balance incl. receivable/payable. 3 sections |
| R6 | **Portfolio Summary Report** | Client Code, **Show Portfolio Breakdown** (radio), **Include Return**, **Date (single, not range)** | Holdings for a given day |
| R7 | **Equity Deal Entry Report** | Client Code, Date Range | **May be obsolete** — see note below |
| R8 | **Receivable Report (Interest/Coupons)** | Client Code, Date Range | Expected and received coupons |
| R9 | **Dividend Receivable Summary** | Client Code, Date Range | Expected vs actual dividends |
| R10 | **Asset Receivables Report** | — | Pending asset receivables |
| R11 | **Custodian upload reports** | — | Files shared with custodians — **samples needed** |
| R12 | **Settlement Diary** | — | **Details needed** |
| R13 | **Balance Sheet / NAV Report** | — | Currently UT format; **to be extended to all asset types per client** — samples needed |
| R14 | **Monthly Portfolio Report** | Client Code, Strategy Code, Date Range, Report Type, Value Type, GSEC Positions, Since-Inception, benchmark checkboxes | **PDF, sent to client monthly** |
| R15 | **Annual Tax Information Report** | Per client | **Quarterly**, 3 sections |

**R7 note:** *"Lynear is currently using this report because deal entries are maintained manually. However, since ATrad Wealth has implemented the Deal Entries feature, this report might no longer be needed. A confirmation is required."*

### 11.3 Report field specifications

**R1 — Transaction Report, Equity:** Transaction Date, Transaction ID, Portfolio ID, Security ID, Transaction Type (`B`/`S`), Quantity, Price, Amount, Broker Code, Contract ID, Brokerage, Govt_Cess, CSE_Fee, SEC_CESS, BTT, Settlement Date.

**R1 — Fixed Income:** Transaction Date, Transaction ID, Portfolio ID, Security ID, Maturity Date, Price, Tax, Investment Amount, Maturity Amount, YTM, Broker, Settlement Date.

**R1 — Unit Trust:** Transaction Date, Transaction ID, Portfolio ID, Security ID, Type (`R` = Redemption), Number of Units, Unit Price, Amount.

**R1 — Cash:** Transaction Date, Transaction ID, Client Code, Type, Value, Description.
Cash types: `W` (Withdrawal), `BC` (Bank Charges), Direct Cash In, Dividends, Interest Income, Management Fee, Custodian Fee, *and others*.

**Two rules on cash:**
- *"Repo investment/maturities will **not** be maintained in cash transactions as inflows or outflows."*
- *"When inputting FI transactions it will be taken as receivable and payable… receivable and payable will only be updated in FI."*

**R2 — Transaction Summary sections:**

| Section | Contents |
|---|---|
| 1 — Cash Transactions with Custodian Account | Transaction Date, In/Out, Amount, Daily Cash Balance, Description |
| 2 — Custody Balance at month end | **Payable:** Lynear Management Fee (Unit Trust / Equity / FI), SSC, NBT, VAT. **Receivable.** Lynear Balance at month end |
| 3 — Unit Trust Transactions | Transaction Date, UT, S/R, No. of Units, Price, Amount |
| 4 — Equity Transactions | Transaction Date, Buy/Sell, Ticker, Quantity, Price, Transaction Amount, Settlement Amount, Broker |
| 5 — Fixed Income Transactions | Split into: **Interest-at-Maturity Instruments**, **Savings Account**, **Deferred Transactions**, **Scrip Dividend Transactions**, **Rights Transactions**, **Shares Transfers** |

**R3 — Equity Settlement:** three sections — Net Settlements, Buy Settlements, Sell Settlements. Each: Client Code, Portfolio ID, Date, Amount.
- Net Settlement = net of buy and sell settlements
- **Date range considers trades only, not settlement dates**
- **Required change:** add a **Settlement Date** column and **rename "Date" to "Trade Date"**
- **Required change:** currently generated for all clients; must be runnable for a **particular client**

**R5 — Cash Report:** Section 1 Cash Balance (Client Code, Date, In, Out, Account Balance); Section 2 Cash In; Section 3 Cash Out (Client Code, Portfolio ID, Transaction ID, Type, Date, Amount).
- **Off-boarded clients must be excluded**
- Buy/Sell types are split: Sell (Equity) / Sell (FI); Buy (Equity) / Buy (FI); Bank Charges

**R6 — Portfolio Summary:** **Valuation Date must be displayed.**

| Section | Fields |
|---|---|
| 1 — Summary | Asset Class (Equity, Fixed Income, Unit Trust, Cash, Cash Receivable/(Payable), Total), Value, Allocation % |
| 2 — Fixed Income Portfolio | Portfolio ID, Client Code, Security ID, Issuer, **Rating**, **Rating Agent** (e.g. Fitch), Type, Rate, Issue Date, Maturity Date, Investment Amount, Current Value, Investment Date, Settlement Date, **Quantity** (debentures, T-bills, T-bonds only) |
| 3 — Unit Trust Portfolio | Portfolio ID, Client Code, Fund, No. of Units, Unit Price, Value, Pricing Date. **Headings:** Client Code, Portfolio Value, MTD Return, YTD Return |
| 4 — Equity Portfolio | Portfolio ID, Client Code, Ticker, Quantity, Avg. Price, Cost, Market Price, MtM Value, Pricing Date, Weight %, Allocation %, Final Allocation %, Amount to Buy, Amount to Sell, Price, Quantity, Broker, Pending Buy, Pending Sell, **CDS Quantity**. **Headings:** Client Code, Portfolio Value, MTD Return, YTD Return, Cash Available, Buy Amount, Sell Amount, Balance |

**CDS Quantity = the settlement quantity.** Used by the PM for decision-making.

**Additional PM analysis sections** exist in the current report: Equity PM screen, Asset Allocation, BBG, Aurora Restrictions, Equity Sector, Equity Settlement, FI Settlement, Fee. **Lynear must decide whether these stay in the Portfolio Summary Report or move to a separate report**, and must supply calculation formulas and sample details — see §17.

**R14 — Monthly Portfolio Report filters:**

| Type | Filter | Options |
|---|---|---|
| Dropdown | Client Code | **Client-wise only** — no "All" |
| Dropdown | Strategy Code | |
| Date Picker | Date Range | |
| Dropdown | Report Type | Monthly / Quarterly / Custom |
| Dropdown | Value Type | **Net / Gross (after WHT reduction)** |
| Dropdown | GSEC Positions | Individual Holdings with purchase yield |
| Dropdown | Since Inception Calculations | Include |
| Checkboxes | Benchmarks | SnP20, One Year T-bill, Repo, Five Year T-bond, Three Month T-bill, AWDR, AWFDR, Other *(currently not used)* |
| Text | Other String | |
| Checkbox | Cumulative Return Included | |

**Headings:** Client Name, Report Date, **Inception Date** (client's portfolio start / cash-in date), Portfolio Value.

Section 1 — performance summary: Portfolio / Equity / Fixed Income → Portfolio Value, Weight, Monthly Return, YTD Return, **Return since Inception (annualised)** — each shown as Portfolio vs Benchmark. Plus Cash Receivable/(Payable) and Asset Receivable with value and weight.

Section 2 — detailed performance including Repo Return %, AWDR Return %, security-wise government securities with Purchase_Yield and Maturity_Date, Repos/Deposits/Corporate Debt with Rate and Maturity Date, Unit Trust, Equity with S&P 20 Return %, and a Cash Receivable/(Payable) block covering Custody Cash Balance at month end, **Fee Payable inclusive of VAT and SSCL**, Withholding Tax Payable, Net Investment receivable/(payable), Equity Settlements, FI Settlements, Dividend Receivables, Interest Receivables, Net Cash.

**R15 — Annual Tax Information Report** (quarterly, per client, headings Start Date / End Date / Client Name):

| Section | Contents |
|---|---|
| 1 — Summary Income | **Interest Income** by instrument type (Deposits, Debentures, Securitizations, Repos, Treasury Bonds, Treasury Bills); **Unit Trust Income** by fund; **Dividend Income**; **Brokerage**; **Profit from T-Bond Transactions** (net profit/loss) |
| 2 — Balances | Fixed Deposits, Saving Deposits, Custody Account, Debentures (incl. Coupon Frequency), Commercial Papers, Repos |
| 3 — Interest Income | Deposits (incl. **WHT Deduction**), Listed Debentures, Securitizations, Government Securities → Repos, Treasury Bonds, Treasury Bills |

**Document Ref** field on FD balances: *"Proof documents that will be sent to the client as a hard copy."*

---

## 12. What carries across from `businessFlow.docx`

That document describes the LIV unit-trust platform (out of ATrad Wealth scope per §0.2). These principles and mechanics **do** apply to ATrad Wealth and are already reflected above:

| Principle | Where applied |
|---|---|
| Immutable ledger — add, never mutate | §3.1; cancelled TTR trades; reversal principle |
| Effective dating on all rates and static data | §3.2; fees, WHT, savings rates, haircuts |
| Maker-checker on critical actions | §4; every create/update in M4–M7 |
| Daily accrual, never monthly booking | §3.5; fee table per client per day per portfolio |
| DECIMAL only, never FLOAT | §3.3 |
| Fees included in cost basis | Equity avg cost must include brokerage, CSE, CDS, SEC cess |
| Corporate actions need a dedicated module with announcement/ex/record dates | §9.10 |
| Bonus and split change quantity, **not total cost** | §9.11 rolling — average cost recalculation |
| Client money segregation | Custodian/CDS/CBSL account model |
| Event-driven design for replayability | Recommended architecture |

**Explicitly NOT in ATrad Wealth scope** (LIV platform): NAV calculation engine, unit register, subscription/redemption unit allocation, forward pricing and cut-off enforcement, unitholder distributions, SIP/SWP, fund switches, client portal.

**Reconciliation set** (from `businessFlow.docx` §4.5) — what must be reconciled daily, mapped to ATrad Wealth:

| Reconciliation | Source 1 | Source 2 |
|---|---|---|
| Cash | Bank/custodian statement | System cash ledger |
| Securities | Custodian statement | Internal holdings |
| Trades | Broker TTR / contract notes | Internal orders (deal entry) |
| CDS balance | CDS statement | Custodian records |
| Savings | Counterparty account | Sum of per-portfolio SD securities |

---

## 13. Core data model

Entities implied by the BRDs. Relationships shown are the ones the requirements force.

```mermaid
erDiagram
    CLIENT ||--o{ CLIENT_REGISTRATION : "detailed by"
    CLIENT ||--o{ NOMINEE : has
    CLIENT ||--o{ CUSTODIAN_ACCOUNT : holds
    CLIENT ||--o{ CDS_ACCOUNT : holds
    CLIENT ||--o{ GS_ACCOUNT : holds
    CLIENT ||--o{ COUNTERPARTY_ACCOUNT : holds
    CLIENT ||--o{ STRATEGY : has
    CLIENT ||--o{ WHT_RATE : "taxed at"
    CLIENT ||--o{ DOCUMENT : "evidenced by"
    STRATEGY ||--o{ PORTFOLIO : "realised as"
    PORTFOLIO ||--|| VALUATION_METHOD : "valued by"
    PORTFOLIO ||--o{ FEE_RATE : "charged"
    PORTFOLIO ||--o{ POSITION : holds
    PORTFOLIO ||--o{ TRANSACTION : records
    PORTFOLIO }o--|| USER : "managed by PM"
    CDS_ACCOUNT ||--|| CUSTODIAN : "held at"
    CDS_ACCOUNT ||--o{ PORTFOLIO_SHARE_MAP : "attributes to"
    SECURITY ||--o{ POSITION : "held as"
    SECURITY ||--o{ CORPORATE_ACTION : "subject to"
    ORDER ||--o{ DEAL : "split into"
    DEAL ||--o{ EXECUTION : "filled by"
    EXECUTION }o--|| BROKER : via
    DEAL ||--o| CONFIRMATION : "confirmed by"
    COUNTERPARTY ||--o{ COUNTERPARTY_ACCOUNT : provides
    COUNTERPARTY ||--o{ FI_INSTRUMENT : issues
    APPROVAL_REQUEST }o--|| USER : maker
    APPROVAL_REQUEST }o--o| USER : approver
```

### 13.1 Key entity notes

| Entity | Critical attributes |
|---|---|
| `CLIENT` | client_id, client_code, name, status (Pending/Confirmed), client_creation_date, investment_date, client_type (Individual/Joint/Corporate) |
| `CLIENT_REGISTRATION` | Effective-dated. Passport history as child rows. Multiple emails/telephones as child rows |
| `STRATEGY` | strategy_id, strategy_code, from_date, archived_flag, archived_by, archive_approved_by |
| `PORTFOLIO` | portfolio_id, strategy_id, portfolio_type, start_date, portfolio_manager_id (= advisor code), asset_class (derived) |
| `CDS_ACCOUNT` | One custodian only. Archivable. Multiple per client |
| `PORTFOLIO_SHARE_MAP` | **The TTR attribution table.** (cds_account, ticker) → portfolio_id |
| `FEE_RATE` | portfolio_id, instrument_type, tier_min, tier_max, rate, from_date, to_date |
| `WHT_RATE` | **client_id** (not portfolio), tax_type, rate, from_date, to_date. Full history |
| `TRANSACTION` | Immutable. `reverses_txn_id` for corrections. trade_date, settlement_date, entry_timestamp, created_by, approved_by |
| `FEE_LEDGER` | (client, date, portfolio) → fee amount. One row per day |
| `APPROVAL_REQUEST` | object_type, object_key, payload_before, payload_after, maker_id, approver_id, status, decided_at, comment |
| `DOCUMENT` | client_id, doc_type, version, is_archived, valid_from, valid_to, uploaded_by, role_acl |
| `FI_INSTRUMENT` | Polymorphic across Repo/T-Bill/T-Bond/FD/RID/UT/Securitization/CP/Debenture/SD. security_id, counterparty, issuer, rates, dates, status |

---

## 14. Permission matrix (to be confirmed with Lynear)

Legend: **C** create · **R** read · **U** update · **A** approve · **X** none

| Function | ATrad Admin | Lynear Admin | CEO/Dir | Compliance | PM | Head of Ops | FO User | BO User |
|---|---|---|---|---|---|---|---|---|
| Role & permission definition | C R U | X | R | X | X | X | X | X |
| User create/update/deactivate | R | C R U | R | X | X | X | X | X |
| Investment Advisor Code | R | C R U | **R only** | X | X | X | X | X |
| Master data (broker/custodian/security/counterparty) | R | C R U | R | R | R | R | R | R |
| Client create / register | X | X | R | C R U | R | R | X | C R U |
| Client document upload | X | X | R | C R U | R | X | X | R |
| Custodian / CDS / GS account | X | X | R | R | R | R | R | C R U |
| Account approval | X | X | A | A | A | A | X | X |
| Strategy create | X | X | R | R | R A | R | X | C R U |
| Strategy archive | X | X | R | R | **A** | R | X | C R |
| Portfolio create | X | X | R | R | **A** | R | X | C R U |
| Fees / WHT | X | R U (dropdowns) | R | C R U | R | R | X | C R |
| Pre-trade compliance | X | X | R | **C R U** | R | R | R | R |
| Equity deal entry | X | X | R | X | C R U | R | C R U | R |
| Order authorisation / email dispatch | X | X | R | X | **A** | R | X | X |
| FI deal entry | X | X | R | X | C R U | R | C R U | R |
| FI deal authorisation | X | X | R | X | **A only** | X | X | X |
| TTR upload / reconciliation | X | X | R | X | R | R U | X | C R U |
| Exception approve/reject | X | X | R | X | **A** | **A** (clean price) | X | R |
| Corporate actions | X | X | R | X | R | R | X | C R U |
| Rolling & valuation | X | X | R | X | R | R U | X | C R U |
| Repo margin `X` value | X | X | R | **C R U** | **C R U** | R | X | R |
| Regulatory haircuts | X | X | R | **C R U** | R | R | X | R |
| Reports | R | R | R | R | R | R | R | R |
| Activity log | R | R | R | X | X | X | X | X |

---

## 15. Validation catalogue

Every validation the BRDs state, consolidated.

### 15.1 Uniqueness & duplicates

| Check | Message |
|---|---|
| Client already exists | *"This client is already available."* / *"This client is already in the system"* |
| Custody account exists | *"This custody account is already available."* |
| CDS account exists | *"This CDS Account is already available."* |
| GSEC account exists | *"This GSEC Account is already available."* |
| Strategy exists | *"This strategy is already available. Do you need to re-create?"* [Yes/No] |
| Portfolio exists | *"This portfolio is already available. Do you need to re-create?"* [Yes/No] |
| Valuation method applied | *"The security valuation method is already applied to this Portfolio"* |
| Fees applied | *"Fees are already applied to this Portfolio"* |
| WHT applied | *"WHT Rates are already applied to this Portfolio"* |
| Nominee exists | *"This nominee is already in the profile"* |
| Duplicate client code / portfolio ID on WHT | Required |

### 15.2 Business rule validations

| Rule | Enforcement |
|---|---|
| One valuation method per portfolio | Block second method |
| Maker ≠ Checker | Disable approve when identities match |
| Portfolio creator ≠ approver | Disable approve |
| Cannot sell more than the client holds | Block order |
| No netting of buys against sells across clients | Structural |
| Same CDS account: buy and sell on different shares OK, **same share NOT** | Block |
| Order value exceeding portfolio liquidity | Reject in sequence, from the point the threshold is passed |
| Target allocation 0 or empty → no investment for that client that day | All downstream cells empty |
| Pre-trade compliance breach | Hard reject. **PM/FM cannot override** |
| Excluded stock / excluded sector | Auto-reject |
| Maximum shareholding % reached | Block further acquisition |
| UT redemption: units **or** value, never both | Mutually exclusive inputs |
| UT redemption amount < holding | Block; popup advising full redemption if LKR value exceeds current value |
| Repo collateral market value ≥ (100+X)% of maturity value | Warn + require PM/Head of Ops approval |
| ISIN not in outstanding GSEC database | Pop-up alert |
| ISIN invalid / matured / missing | Alert |
| T-bond selected in repo collateral | Pre-trade compliance confirmation pop-up |
| LKB added to collateral | Pre-trade compliance pop-up |
| TTR flag `2` (cancelled) | Retain record, **do not update portfolio**, no fees |
| Client is senior citizen (from DOB) | Pop-up asking PM whether the rate differs |
| Equity deal amendment after execution | Block — becomes an exception (approve/reject only) |
| FI deal amendment after transaction date | Block FO; route to BO at reconciliation |
| Off-boarded clients in Cash Report | Exclude |
| ID/code field length | ≤ 100 characters |
| Required fields on maturity instruction | Block submission, display error |
| Values within acceptable ranges | Display warning |

---

## 16. Integrations

| System | Direction | Purpose | Frequency | Method |
|---|---|---|---|---|
| **CBSL site** | Inbound | ISIN register, outstanding government securities, auction notices | **Weekly** | **Automated vs manual — open item** |
| **CSE** | Inbound | Market capitalisation, turnover, closing prices | Daily (prices) / **Quarterly** (cap & turnover) | Feed + manual entry |
| **Bloomberg** | Inbound | Initial public floating, CSE Freefloat % | **Quarterly** | **Manual extraction** |
| **UTASL** | Inbound | Unit trust counterparties and funds database | Periodic | Database sourced |
| **Brokers** | Inbound | TTR files (two formats: old JKCS, new) | Daily | Email → file upload; **bulk folder upload required** |
| **Brokers** | Outbound | Order emails, amendment emails, cancellation emails, instruction letters | Per deal | System email |
| **Custodians** | Inbound | Custodian reports (TTR / Excel / **none — manual portal check**) | Daily | File upload |
| **Custodians** | Outbound | Instruction letters, FD request letters, reports uploaded to custodian systems | Per event | **Samples needed** |
| **Counterparties** | Outbound | Repo letters, T-bill/bond instruction letters, premature letters, maturity letters, UT forms | Per deal | Email, with digital or scanned physical signature |
| **Counterparties** | Inbound | Confirmation documents (**varying formats**) | Per deal | Upload or manual key-in |
| **Digital signature** | Bidirectional | Authorised signatory sign-off on letters | Per letter | Must also support print → wet sign → upload |
| **Email/SMS** | Outbound | Approval notifications, user change notifications | Continuous | |

---

## 17. Open items — what must be obtained before or during build

These are the explicit "Lynear to provide" statements in the BRDs, plus contradictions found during consolidation. **This list is a build dependency, not a nicety.**

### 17.1 Blocking — cannot build the affected screen without these

| # | Item | Blocks | Source |
|---|---|---|---|
| B1 | **Exact roles and role permissions** to be created | M2, and the approval routing of every module | Part II |
| B2 | **Editable vs non-editable fields** on every Update button (Client, Custodian, CDS, GS, Registration, Fees, WHT, Nominee, Strategy) | Every update flow | Part I, all tables |
| B3 | **Mandatory vs non-mandatory fields** for update options | Validation layer | Part I |
| B4 | **Password policy document** | M2 security | Part II |
| B5 | **Password expiration interval**, and **`n` days for auto-inactivity** | M2 security | Part II |
| B6 | **All email templates** — order, amendment, cancellation, auction vs secondary market, repo letter, instruction letter, premature letter, maturity letter, counterparty and custodian letters | M6–M13 | Parts III, IV, V |
| B7 | **T-bill file upload Excel template format** | M9 | Part V |
| B8 | **Sample corporate KYC** (for Director Details structure) | §7.12 | Part I |
| B9 | **Sample report formats and calculations** for all 15 reports | M15 | Part VI |
| B10 | **Scrip dividend vs cash dividend calculation** | §9.10 | Part IV |
| B11 | **Segregation of duties / distinct user categories** — to be addressed by Lynear after modules are finalised | M2 | Part II |

### 17.2 Contradictions and ambiguities to resolve

| # | Issue | Detail |
|---|---|---|
| A1 | **Joint account holder count** | Process table says *"up to 5 clients"*; §2.2.10 says *"up to 4 joint accounts"* |
| A2 | **WHT level** | Stated as **client level**, but the confirmation dialogue references *"this Portfolio ID"*, and duplicate checks are required on both client code and portfolio ID |
| A3 | **"Click if to Split" button** on FD rollover | BRD says *"(require information on this)"* |
| A4 | **Debenture reconciliation completeness rule** | BRD says *"(Require to Clarify this point from Lynear)"* |
| A5 | **Trade rejection department** | *"Lynear is to decide on what department (front office/back office) to perform the trade rejection."* BA suggestion: BO identifies, FO rejects |
| A6 | **Portfolio Summary analysis sections** | Equity PM screen, Asset Allocation, BBG, Aurora Restrictions, Equity Sector, Equity Settlement, FI Settlement, Fee — same report or separate? Formulas needed |
| A7 | **Equity Deal Entry Report (R7)** | Still needed now that deal entry is systemised? |
| A8 | **ISIN/CBSL update automation** | *"will have to check with the technical team to decide whether it's an automated or manual update"* |
| A9 | **Client Status / Prefix / Date of Birth / Place of Birth** | *"Currently not entered — Lynear to confirm whether these fields are required."* **Note: DOB is required by the FD senior-citizen rule**, so this cannot stay optional |
| A10 | **Nominee percentage validation** | Should nomination percentages be validated to sum ≤ 100%? |
| A11 | **Counterparty Checks approval** | Tab 3 has an "Approval Level" field but no approval flow is specified for the screen |
| A12 | **Client Code standard** | *"There is currently no standardized code in place."* Will a format be defined, or remain free text? |

### 17.3 Samples and data to be supplied

| # | Item |
|---|---|
| S1 | Files/reports Lynear currently shares with custodians (samples + calculations) |
| S2 | Settlement Diary report details (samples + calculations) |
| S3 | Balance sheet / income statement (NAV format) sample, to be extended from UT to all asset types |
| S4 | Instruction letter templates, counterparty email templates, custodian letter templates *(explicitly: "Lynear is responsible for providing ATrad with all necessary… templates")* |
| S5 | Document templates: KYC, FMA, Fee Annexure, POA, indemnities — *"can be changed time to time and might differ from client to client. Hence, need to update new templates when necessary"* |
| S6 | Price violation scenarios — *"The possible scenarios for price violations should be derived from Lynear's guidelines"* |
| S7 | Additional fields for Transaction Report (Equity, FI), Asset Receivables Report, Equity Transactions section |
| S8 | Instrument types beyond `R` (Redemption) for the Maturity Report |
| S9 | Portfolio Manager ID / Investment Advisor Code format — *"(To be decided) E.g. – RPFI1234"* |

---

## 18. Recommended build sequence

| Phase | Contents | Rationale |
|---|---|---|
| **Phase 0** | Approval Engine, Audit Log, Document Store, numeric/effective-dating foundations | Everything else depends on these. Retrofitting is impractical (§3) |
| **Phase 1** | M1 Master Data + M2 User Management | Nothing can be created without brokers, custodians, counterparties, securities, users, and roles |
| **Phase 2** | M4 Client Onboarding (the 10-step sequence) + M5 Documents | The core client record; everything downstream keys off Client Code / Portfolio ID |
| **Phase 3** | M6 Equity FO + M7 Equity BO + M14 Rolling/Valuation | Highest-volume daily operation; delivers the daily cycle end-to-end |
| **Phase 4** | M8 Repo + M9 T-Bill/T-Bond | Largest FI exposure; shares the universal FI skeleton (§10.1) |
| **Phase 5** | M10 FD + M13 Savings/Sweeping + M11 UT + M12 Securitization/CP/Debentures | Remaining FI instruments on the established skeleton |
| **Phase 6** | M15 Reporting | Reports draw on data produced by all prior phases; also the phase most blocked on open items (§17) |

Within each phase, build in this order: **master data → screen → validation → approval routing → notification → report/export**.

---

## Appendix A — Confirmation dialogue strings

Verbatim from the BRDs. These are requirements.

| Screen | String |
|---|---|
| Client | *"Do you want to create the Client?"* |
| Custodian Account | *"Do you want to Add the Custodian Bank Details?"* |
| Strategy | *"Do you want to Create the 'Strategy Code'?"* |
| Portfolio | *"Do you want to Create the 'Portfolio ID'?"* |
| CDS Account | *"Do you want to Add this CDS Account?"* |
| GS Account | *"Do you want to Add this CBSL Account?"* |
| Security Valuation | *"Do you want to Add this valuation method to 'Portfolio ID'?"* |
| Client Registration | *"Do you want to Create the 'Client in the system?'"* |
| Fees | *"Do you want to Save this Fee Rates to the 'Portfolio ID'?"* |
| WHT | *"Do you want to Save this WHT Rates to the 'Portfolio ID'?"* |
| Nominee | *"Do you want to Add this Nominee?"* |
| Edit User | *"Do you want to update this User?"* |
| Deactivate user | *"Do you want to deactivate this user"* |
| Activate user | *"Do you want to activate this user"* |

All carry **[Yes] [No]** options.

## Appendix B — Abbreviations

| Abbr | Meaning |
|---|---|
| AWDR / AWFDR | Average Weighted Deposit Rate / Average Weighted Fixed Deposit Rate |
| BTT | Broker Transaction Tax |
| CBSL | Central Bank of Sri Lanka |
| CDS | Central Depository System |
| CM / PM | Compliance Manager / Portfolio Manager |
| CP | Commercial Paper |
| CSE | Colombo Stock Exchange |
| DFT | Daily Fund Transfer (placement) |
| DVF / RVF | Delivery for Free / Receive for Free (security exchange, no cash) |
| DVP / RVP | Delivery vs Payment / Receive vs Payment |
| FATCA | Foreign Account Tax Compliance Act |
| FD / RID | Fixed Deposit / Regular Interest Deposit |
| FI / FO / BO | Fixed Income / Front Office / Back Office |
| FMA | Fund Management Agreement |
| GSEC / GS | Government Securities |
| ISIN | International Securities Identification Number |
| KYC | Know Your Customer |
| M2M | Mark to Market |
| MTD / YTD | Month to Date / Year to Date |
| NAV | Net Asset Value |
| NIC | National Identity Card |
| PD | Primary Dealer |
| POA | Power of Attorney |
| Repo | Repurchase Agreement |
| SD | Savings Deposit |
| SSCL | Social Security Contribution Levy |
| TERP | Theoretical Ex-Rights Price |
| TIN | Tax Identification Number |
| TTR | Trade Transaction Report |
| UBO | Ultimate Beneficial Owner |
| UT / UTI | Unit Trust / Unit Trust Investment |
| UTASL | Unit Trust Association of Sri Lanka |
| WHT | Withholding Tax |
| YTM | Yield to Maturity |
