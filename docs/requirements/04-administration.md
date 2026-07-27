# Administration Module — Detailed Requirements & Wireframes

Components: **AD-1 User** (User, Agent-RM, Client Group Code), **AD-2 Counterparty**
(+Services, Branches), **AD-3 Strategy** (+History), **AD-4 Asset Configurations** (Equity,
FI, UT, Risk Rating), **AD-5 Instruments**, **AD-6 Fee** (Equity/FI/UT), **AD-7 Tax**
(Tax Config, WHT), **AD-8 Security Valuation**, **AD-9 General Settings** (Management,
Country, Email, Calendar, Time), **AD-10 Logs** (Activity, Email).

Story source: `User Stories/Administration.xlsx` (511 stories — largest workbook).
Test source: `ATrad_Administration_Full_Test_Cases.xlsx` (725 TCs) + `Admin - User - Test
Cases.xlsx` (139 TCs, partially executed — the *only* executed suite in the whole project).
Screens: `Existing Screens/ADMINISTRATION/**`.
**Release status:** entire module marked Released.

---

## AD-1 User

### AD-1a User List

```
+------------------------------------------------------------------------------------------+
| User                                                                    Row Count: 47     |
|                                                                          [ Add User ]     |
| Username         | First Name | Last Name  | Email                       | Action        |
| inoshika         | Inoshika   | Herath     | inoshikah@irononetech.com   | [✏][🔓]      |
| inoshikaapprover | Inoshika   | Approver   | inoshiherath@gmail.com      | [✏][🔓]      |
| hashviniexcube    | Hashvini   | Veerabahu  | hashvini@excubed.co.uk      | [✏][🔓]      |
+------------------------------------------------------------------------------------------+
```
*No search box or pagination is visible in the screenshot despite stories ADM-USER-004/005*
*("search"), 003 ("pagination") — Admin-User test suite explicitly marks these `N/A – No
search` / `N/A – No pagination concept is here`* — **confirmed spec/build mismatch, ISS-A-01.**

### AD-1b Add / Edit User

```
+------------------------------------------------------------------------------------------+
|  (avatar)         | Username *        [ hashviniexcube                           ]       |
|  [Upload Profile]  | First Name *      [ First name                              ]       |
|                    | Last Name *       [ Last name                               ]       |
|--------------------------------------------------------------------------------------------
| Client Group Codes                                                          [ + ]         |
| [ Select...                                                              v ]              |
| Email Address *        [ Email                                              ]             |
| Mobile Number *        [ Mobile number                                      ]             |
| Roles *                 [ Select a role                                  v ]             |
| Password *              [ ●●●●●●●●●●●●●●●●●●●●●●●●●●● ]                                   |
| Confirm Password *      [ Confirm password                                  ]             |
|                                                              [ Clear ]  [ Add ]           |
+------------------------------------------------------------------------------------------+
```

Fields: Username*, Profile Image (upload), First Name*, Last Name*, Client Group Codes
(multi-select, inline "+" creates a new code without leaving the form), Email*, Mobile
Number*, Roles* (multi-select), Password* (masked), Confirm Password* (masked).

Rules:
- R1. Username unique; duplicate blocked with clear error (ADM-USER-013).
- R2. Profile image: supported types only, rejection with clear message for unsupported files
  (ADM-USER-011). **Confirmed bug (Admin Bugs list, Defect #2):** uploading a PDF/Word doc as
  profile image is *accepted* by the system and rendered as a **cracked/broken image** instead
  of being blocked — test case `TC-ADM-USER-011-02` is marked **Fail**. ISS-A-02.
- R3. **Confirmed bug (Admin Bugs list, Defect #3):** after uploading an image and clicking
  Cancel, the system **silently discards the uploaded image with no confirmation/alert** —
  expected behavior is to close without removing the pending upload. ISS-A-03.
- R4. Email format validated; mobile mandatory; password masked with policy enforcement;
  confirm-password mismatch blocks save (ADM-USER-018…021).
- R5. Add disabled/blocked until all mandatory fields valid (ADM-USER-022).
- R6. Success feedback on save; new user appears in list; all create/edit/status-change actions
  audited (ADM-USER-024…026, 034, 036).
- R7. Edit prefilled from existing record; username re-uniqueness re-checked on change
  (ADM-USER-027/028).
- R8. Status: Activate/Inactivate toggles login access without deleting history; status change
  audited (ADM-USER-008/009).

### AD-1c Agent / RM

```
| Agent / RM Management                                                                    |
| ADD AGENT / RM DETAILS                                                                    |
| Role * [ Agent            v ]                                                             |
| Name * [ enter name          ]        | NIC/Passport/BRN * [NIC v][ enter Nic          ]  |
| Telephone Numbers (comma-sep) *       | Email                                             |
| [ enter numbers               ]       | [ enter the email                            ]   |
| Agent / RM Document  [Choose file] No file chosen                                         |
|                                                              [ Clear ]  [ Add ]           |
```
List columns: Role, Name, ID (NIC/Passport/BRN), Telephone Numbers, Email, Action.
Note the hover styling defect flagged in Admin Bugs (Defect #4): edit/delete icons on
Agent/RM list show mismatched **font size**, and hovering the delete icon **paints it red**
covering the icon glyph itself. ISS-A-04.

Rules: multiple telephone numbers accepted comma-separated (ADM-AGT-011); document upload
optional supporting file (ADM-AGT-013); create/edit/remove all audited (ADM-AGT-017/023).

### AD-1d Client Group Code

```
| Client Group Code                                          Row Count: 31                 |
|                                              [ Add Investment Client Group Code ]         |
| Id  | Client Group Code | Active Status | Action                                          |
| 1   | AD1               | Active        | [✏][🔓]                                        |
| 151 | Olivia1pass       | Inactive      | [✏][🔒]                                        |
```
Create form: Code* (unique, rejected if duplicate), Active Status toggle. Also creatable
**inline from Add User** (ADM-USER-016) — modal launch, immediately selectable after creation.
Used for user↔client segmentation.

---

## AD-2 Counterparty (+ Services, Branches)

### AD-2a Counterparty List

```
| Counterparty                                                                              |
| [ Search by counterparty name or counterparty code...                    ] [ Search ]   |
|                                                            Row Count: 40  [Add Counterparty]|
| Counterparty Code | Counterparty Name        | Category            | Status | Action      |
| AAF                | ASIA Asset Finance PLC   | Financial Institute | Active | [✏][🔓][Branches] |
| FINTREX NEW        | Fintrex New Finance PLC  | Financial Institute | Active | [✏][🔓][Branches] |
```

### AD-2b Add Counterparty (with embedded Services)

```
| ADD COUNTERPARTY DETAILS                                                                  |
| Counterparty Code *          | Counterparty Name *                                        |
| [ enter code             ]   | [ enter name                                       ]       |
| Category *                   | Active Status *  (o) Active                                |
| [ select category      v ]   |                                                             |
| Swift Code    [ enter swift code ]                                                        |
|---------------------------------------------------------------------------------------------
| SERVICES                                  | SERVICES LIST                                  |
| Service Type [ Repurchase Agreement  v ]  | Service Name|Email Addresses|Rating Agency|     |
| Email Addresses [+][🗑] [ enter email  ]  |   Agency Rating|Internal Rating|Actions          |
| Rating Agency  [ Select Rating Agency v ] |          (empty until rows added)              |
| Agency Rating  [ Select Agency First v ]  |                                                 |
| Internal Rating [ Select Internal   v ]   |                                                 |
|                          [ Add ] [ Clear ]|                                                 |
```

Rules:
- R1. Counterparty code unique (dup blocked); Category dropdown from master; SWIFT optional.
- R2. **Services** are staged rows added to a Services List before the whole record is saved:
  Service Type, one-or-more Email Addresses (add/remove before save, format-validated),
  Rating Agency → filters Agency Rating options → Internal Rating (ADM-CP-SVC-001…016).
- R3. Row-level edit/remove on Services List (ADM-CP-SVC-013/014); required fields enforced
  before a row can be staged (ADM-CP-SVC-015).
- R4. **Branches**: separate action from the list ("Branches" button) opens branch management
  for the selected counterparty; branches carry their own contact details, active status, and
  always retain the parent counterparty link (ADM-CP-BR-001…008).
- R5. All create/edit/status/service/branch actions audited; downstream modules (FI deal entry)
  consume only **active** counterparties, services and ratings (ADM-CP-X-001…003).

---

## AD-3 Strategy (+ History)

```
| Strategy                                                                                   |
| CREATE STRATEGIES                                                                          |
| Strategy ID *        [ enter strategy id      ]  | Commencement Date * [ 📅 select ]      |
| Strategy Type        [ enter strategy type    ]  | Active Status  (o) Active               |
| Remark                                                                                      |
| [ multiline                                    ]                                           |
|                                                              [ Clear ]  [ Save ]           |
|---------------------------------------------------------------------------------------------
| STRATEGIES                                                                                  |
| Strategy ID  | Type       | Commencement Date | Status   | Actions                         |
| Equ-Risk-1   | Equity     | 07/14/2025         | Active   | [✏][🔒][🕐 History]             |
| Short Term FI| Short-Term | 07/07/2025         | Inactive | [✏][🔓][🕐 History]             |
```

Strategy History modal: search box + table of **all prior versions** (Id, Type, Status,
Commencement Date, Modified By, Last Modified, Remark). Screenshot confirms **every field
change creates a new full history row** (not a diff) — same strategy `Equ-Risk-1` appears
6 times with alternating Active/Inactive states, all by `uatadmin` on the same date.

Rules:
- R1. Strategy ID unique (dup blocked); Strategy Type currently **free text**, not a dropdown
  (screenshot shows plain text input, contradicting the "Strategy Type master" implication
  elsewhere) — ISS-A-05.
- R2. Active/Inactive toggle requires **explicit confirmation dialog** both ways
  (ADM-ST-LC-002/003); Cancel leaves status unchanged (ADM-ST-LC-004); confirmed change is
  audited and immediately reflected in the list (ADM-ST-LC-005/006/007).
- R3. History is append-only, searchable, read-only (Cancel/close only) (ADM-ST-HIS-001…010).
- R4. Downstream: only active strategies selectable for new assignments; inactive strategies
  keep historical references intact (ADM-ST-X-001…004).

---

## AD-4 Asset Configurations

### AD-4a Equity Configuration — Exchange Settings / Sector Settings / Trade Compliance

- **Exchange Settings**: list (Exchange Name, Exchange Code, Active, Action) + Edit Exchange
  Settings form (Name*, Code* unique, Active toggle).
- **Sector Settings**: list (Sector Code, Sector Name, Sector Info, Exchanges, Status, Action)
  + Add Sector (Code* unique, Name*, Exchange* dependent dropdown, Info optional, Active).
- **Trade Compliance – Sector / Stock**: two rule types — sector-level buy restriction and
  stock-level buy restriction (stock list filtered by chosen sector); grid shows sector, stock,
  disable-buy flag; restricted sector/stock is **blocked from downstream buy transactions**
  (ADM-AC-TC-002…009) — this is a live trading control, not just reference data.

### AD-4b FI Configurations

- **Haircut Configuration ("Haircut Configurations – Collateral")**:
  ```
  | From (in Years)*   To (in Years)*   Percentage (%)*         [Add] [Reset]              |
  | From        | To          | Percentage | Action                                        |
  | 0 Year      | 1 Year      | 4%         | [✏][🗑]                                       |
  | 8 Years     | null Years  | 12%        | [✏][🗑]                                       |
  ```
  **Confirmed bug:** the open-ended top band renders the literal string **"null Years"**
  instead of "∞"/"and above"/blank — a raw null value leaking into the UI. ISS-A-06.
  Rule: overlapping ranges must be rejected (ADM-AC-HC-008) — screenshot data (0–1, 1–3, 3–5,
  5–8, 8–null) is contiguous and non-overlapping, consistent with the rule.
- **FD Seniority Configuration**: product-ranking logic for FI instruments (no screenshot
  captured — spec is story-only, ISS-G-13).
- **Savings Threshold Management**: Financial Institution* (Counterparty master) →
  Account Type* (disabled until institution chosen) → grid mapping; "Rates" action opens
  detailed threshold/rate rules per mapping (ADM-AC-ST-001…009).

### AD-4c UT Configuration — UT Fund Creation

Counterparty* → Fund Name* → Identification Number* → Fund Type* → Add. Grid: Counterparty,
Identification Number, Fund Type, Fund, Created Date/Time, Created User, Action.

### AD-4d Risk Rating Configuration

```
| Create Risk Rating Configuration                                                          |
| Rating Agency * [ enter Rating Agency          ]                                          |
| CREATE AGENCY AND INTERNAL RATING              | AGENCY AND INTERNAL RATINGS               |
| Agency Rating * [ enter ]  Internal Rating*[v] | Agency Rating|Internal Rating|Action       |
|                            [Add Rating Agency Details] |   No Agency and Internal Ratings   |
|                                                              [ Clear ] [ Add ]            |
```
Staged agency↔internal rating mappings reviewed before final save (ADM-AC-RR-007/008/010).
Feeds Counterparty Services (Rating Agency / Agency Rating selectors) — cross-module master
data reuse.

---

## AD-5 Instruments (Instrument Master)

```
| Instrument                                            [Equity][T-Bill][T-Bond][Debenture]  |
|                                                        [Securitization][Commercial Paper]   |
| [ Search by Security Name or Security Code ...                          ] [ Search ]      |
|                                                    Row Count: 995   [ Add Equity Security ] |
| Security Code | Security Name                | Exchanges | ISIN | Instrument Status | Status | Action |
| AAF.N0000      | ASIA ASSET FINANCE PLC       | CSE       |      | 1                  | Active | [✏][🔓]|
| AAF.R0000      | ASIA ASSET FINANCE(RIGHTS)   | CSE       |      | 9                  | Active | [✏][🔓]|
```

Rules:
- R1. Six tabs (Equity, T-Bill, T-Bond, Debenture, Securitization, Commercial Paper), each
  loading its own record set independently (ADM-INS-002/003, OT-001).
- R2. **ISIN column is empty for every visible row** in the screenshot despite ISIN being a
  mandatory field on Equity Security Creation (ADM-INS-EQ-007) — either the column isn't
  populated for legacy data or there's a display binding gap — ISS-A-07.
- R3. `Instrument Status` is a numeric code (1, 9, …) shown without a legend — meaning is
  opaque to end users (e.g. is 9 = Rights issue flag?) — ISS-A-08.
- R4. Add Equity Security captures: Security Code* (unique), Exchange*, Board*, Sector*, ISIN*,
  Instrument Status*, Active Status*, plus optional market metadata (Security Name, Previous
  Close Price, Last Trade Price, Market Cap, Foreign %, Currency, Date Issued, Issued Quantity,
  Foreign Holding, Issuer Name, Issue Price) — all numeric fields validated (ADM-INS-EQ-002…020).
- R5. Instrument is the security master consumed by every deal-entry screen across Equity and
  FI — inactive instruments excluded from new selections but historical links preserved
  (ADM-INS-X-001…003).

---

## AD-6 Fee (Equity / Fixed Income / Unit Trust)

**Structure (from Equity Fees screenshot):** Fee Category → Fee Schedule (date-effective) →
Fee Slabs (amount bands with Fix/Rate%).

```
| E5                                                          [ Add New Fee Category ]      |
| E5-ALT                                       [✏]           [ Configure New Fee ]          |
|   ┌──────────────────────────────────────────────────────────────────────────────────┐   |
|   │            No fee is applicable for the current date  ☹                          │   |
|   └──────────────────────────────────────────────────────────────────────────────────┘   |
|                                                                    [View Other Ranges v]   |
| E6                                            [✏]           [ Configure New Fee ]          |
| Start Date: 01/29/2026     End Date: 12/31/2250                                [✏]        |
| Start        | End              | Fix    | Rate (%)                                        |
| 500,000.0001 | 100,000,000,000  | 0.0000 | 1.0000%                                        |
| 0.0000       | 500,000.0000     | 0.0000 | 1.5000%                                        |
```

Rules:
- R1. Same pattern repeats for Equity / Fixed Income / Unit Trust asset classes, scoped per
  selected instrument or fund (ADM-FEE-002…006, EQ/FI/UT-001/002).
- R2. Fee Category is asset/instrument-scoped; created inline via "Add New Fee Category"
  (ADM-FEE-CAT-001/002).
- R3. Fee Schedule is **effective-dated** (Start/End); overlapping schedules for the same
  category rejected; "no fee applicable for the current date" is an explicit, correctly
  surfaced empty state when no schedule covers today (ADM-FEE-DATE-001…008) — confirmed
  working as specified in the E5-ALT example.
- R4. Slabs: Start/End amount bounds + Fix amount + Rate(%); multiple slabs per schedule;
  overlapping slab ranges rejected; Start ≤ End validated; decimal precision supported
  (ADM-FEE-SLAB-001…010).
- R5. Applicable fee for a transaction = schedule valid on transaction date + slab matching
  transaction amount (ADM-FEE-X-002/003); historical transactions must remain explainable
  after later fee changes (ADM-FEE-X-004).
- R6. Portfolio Fee Assignment (Client Onboarding step 13) draws its options from this module.

---

## AD-7 Tax (Tax Configuration / WHT Configuration)

```
| Taxation                                                    [Tax Configuration][WHT Configuration]|
```

- **Tax Configuration tab**: list of tax masters (e.g. VAT, SSCL) with a drill-in
  "Tax Configurations" action per row for detailed setup (ADM-TAX-003…006).
- **WHT Configuration tab** (screenshot confirmed):
  ```
  | Tax Name  | (Apply On) Asset Type   | Action |
  | WHT-R     | Repo                    | [✏]    |
  | WHT-RID   | Regular Interest Deposit| [✏]    |
  | WHT-CP    | Commercial Paper        | [✏]    |
  | WHT-SEC   | Securitization          | [✏]    |
  | WHT-SD    | Saving Deposits         | [✏]    |
  | WHT-FLBC  | Floating Debenture      | [✏]    |
  | WHT-BC    | Debenture               | [✏]    |
  | WHT-FDIS  | Islamic Deposit         | [✏]    |
  | WHT-FD    | Fixed Deposit           | [✏]    |
  ```
  9 asset-type withholding-tax mappings, edit-only (no visible Add — mappings appear
  pre-seeded/fixed) (ADM-TAX-WHT-002…008).

Rules: WHT mapping must reference a valid Tax Name and a valid Asset Type
(ADM-TAX-WHT-005/006); downstream FI transactions resolve applicable WHT by asset type
(ADM-TAX-X-002); historical transactions remain explainable after tax-rule changes
(ADM-TAX-X-004).

---

## AD-8 Security Valuation

```
| Security Valuation                                                                        |
| SECURITY VALUATION METHOD CONFIGURATION                                                    |
| Asset Type [ Please Select asset type v ]  | Method Name [ M2 - MTM based on External... ] |
|                                                              [ Clear ]  [ Add ]           |
| Asset Type | Valuation Method                        | Created Date And Time  | Created User|
| TBOND      | M2 - MTM based on CBSL Price data - M2  | 2026-23-01 : 12:49:19PM| shehranlp  |
| TBOND      | M2 - MTM based on CBSL Price data -     | 2026-23-01 : 06:18:42PM| shehranlp  |
| TBOND      | M2 - MTM based on CBSL Price data -     | 2026-23-01 : 06:18:53PM| shehranlp  |
| TBILL      | M2 - MTM based on CBSL Price data - ff  | 2026-23-01 : 06:19:07PM| shehranlp  |
```

**Confirmed issues, both worth flagging:**
- ISS-A-09: `Created Date And Time` renders as **`2026-23-01`** — "23" cannot be a valid month;
  this is either a `DD-MM-YYYY` field mislabeled as ISO, or a genuine date-parsing bug. Needs
  root-cause before relying on this column for audit purposes.
- ISS-A-10: **Duplicate/near-duplicate valuation-method mappings for TBOND** (three rows,
  suffixes "M2", "", "" — trailing dash with nothing after it) — story ADM-SV-007 says the
  system should "prevent duplicate mappings for the same asset type **where uniqueness is
  required**," implying uniqueness may not currently be enforced. The screenshot data is
  consistent with that gap actually manifesting.
- ISS-A-11: the "Method Name" input in the *Add* row shows a **pre-filled stale value**
  ("M2 - MTM based on External Price data -") rather than the placeholder text used by every
  other empty form on the platform — looks like residual state from a prior action, not a
  fresh add form.

Rules: Asset Type + Method are both master-driven dropdowns (ADM-SV-003/004); mapping cannot
reference invalid asset type or method (ADM-SV-INT-001/002); downstream valuation/pricing
consumes the mapped method automatically by asset type (ADM-SV-X-001/002).

---

## AD-9 General Settings

### AD-9a General Settings Management (key-value registry)

```
| General settings management                                    Row Count: 105             |
| Setting                                                    | Value              | Action    |
| APPROVAL_EMAIL_CC_RECIPIENT_ROLES:COUNTERPARTY_SAVINGS_...  | Back Office User  | [✏]       |
| APPROVAL_EMAIL_RECIPIENT_ROLES:CASH_TRANSFER               | Portfolio Manager | [✏]       |
| APPROVAL_EMAIL_RECIPIENT_ROLES:EQUITY_TRANSFER             | Portfolio Manager | [✏]       |
| APPROVAL_EMAIL_RECIPIENT_ROLES:FIXED_INCOME_CP             | Portfolio Manager | [✏]       |
| APPROVAL_EMAIL_RECIPIENT_ROLES:FIXED_INCOME_REPO           | Portfolio Manager | [✏]       |
```
105 raw system settings surfaced directly as a flat key-value editor (edit-only, no add/delete
visible) — this is effectively **routing configuration for every approval-email notification
in the platform**, expressed as internal enum-style keys with no grouping, search, or
human-readable labels — ISS-A-12 (usability/scale concern given 105 rows and growing).

### AD-9b Country Configuration

List (Country, Country Code, Action) + search by name/code + "View States" drill-in per
country (ADM-GS-CO-005).

### AD-9c Email Settings (screenshot confirmed)

Delay(ms), Retry Count, SMTP Host*, SMTP Port*, Sender Email*, Sender Password* (masked, with
help icon), Start TLS* (True/False), Domain Name, Is Exchange Server*, Is Exchange Server
Domain*, Is Relay Server*, SMTP Auth* (True/False), API Email*, API Password. Conditional
fields follow business rules based on Auth/Relay/Exchange/API selections (ADM-GS-EM-015).
**Note:** SMTP Port defaults to `0` and Delay/Retry default to `0` — these look like unset
placeholders rather than valid operational defaults; worth confirming `0` isn't accidentally
save-able as a "configured" SMTP port — ISS-A-13.

### AD-9d Calendar

Year selector + holiday file upload (mandatory file, downloadable template) + validated import;
month/year calendar navigation with a "Today" shortcut; uploaded holidays render on the
calendar (ADM-GS-CAL-002…013).

### AD-9e Time Settings

No screenshot captured content beyond the file name; presumed system timing/cutoff config
(ADM-GS entries not itemized in story workbook beyond Calendar/Email/Country/Management) —
ISS-G-14.

---

## AD-10 Logs

### AD-10a Activity Logs (screenshot confirmed)

```
| Activity                                                                                   |
| Search by Username   Action[All v]   Feature[All v]   From Date[📅]  To Date[📅] [Filter][Clear]|
| Row Count: 7969                                                                             |
| ID   | Executed By    | Action   | Feature              | Date Time          | Description   |Action|
| 9772 | jinaliw         | Update   | Equity Asset Alloc.  | 08/07/2026 11:14:23| Batch equity...| [👁] |
| 9769 | rohanpn         | Update   | User                 | 08/07/2026 10:31:36| Modified user  | [👁] |
| 9768 | hashviniexcube  | Update   | User                 | 08/07/2026 10:04:13| Modified user: | [👁] |
| 9767 | testpm          | Approved | Equity Transfer      | 07/07/2026 19:02:53| Approval req...| [👁] |
```
- R1. 7,969 rows at time of screenshot — genuinely high-volume; combined filters
  (username + action + feature + date range) must work together (ADM-LOG-ACT-008).
- R2. Read-only, immutable — no edit/delete controls exposed (ADM-LOG-ACT-014).
- R3. Row-level view opens full detail (ADM-LOG-ACT-012).
- R4. Descriptions are genuinely informative in the sample data ("Modified user rohanp: Active
  status changed from Active to Inactive"; "Batch equity asset allocation recalculation: 0 new,
  26 updated, run by jinaliw!") — good precedent to hold future log messages to.
- R5. **No pagination controls visible** despite 7,969 rows — same concern as User List
  (ISS-A-01); at this volume, absence of pagination/virtualization is a performance risk
  — ISS-A-14.

### AD-10b Email Logs

Grid: ID, Type, Subject, Email (recipient/content). Search by type and by email address;
filter by status (success/fail) and date range; combined filters; row count.
**Export variants**: `Export PDF Page`, `Export PDF All`, `Export Excel Page`,
`Export Excel All` — page vs full-filtered-set is a deliberate distinction unique to this
screen (ADM-LOG-EXP-001…006) and should be considered as the pattern for any other
high-volume export screen (e.g. Activity Logs itself, which has no export stories at all —
ISS-G-15).

---

## Cross-Administration notes

- Every sub-module repeats the same shape: List (search/filter, row count, Add) → Create/Edit
  form (mandatory-field validation, duplicate rejection, Clear/Save) → Status toggle
  (audited) → occasional History/Version view. This consistency is a strength; deviations
  (User List missing search/pagination; WHT Config missing visible Add) should be treated as
  bugs against the platform's own established pattern, not accepted as intentional variation
  without confirmation.
- **QA coverage anomaly:** of 725 Administration test cases, only the ~18 in `Admin - User -
  Test Cases.xlsx` (Agent-RM, Client Group Code, User) have been executed at all (18 Pass,
  1 Fail, remainder in that file N/A for missing search/pagination features). The other nine
  sub-modules (Counterparty, Strategy, Asset Configurations, Instruments, Fee, Tax, Security
  Valuation, General Settings, Logs) — **704 test cases — are 100% unexecuted** despite the
  module being marked "Released." See `05-issues-gaps-register.md`.
