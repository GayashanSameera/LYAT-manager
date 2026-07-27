# Client Management Module — Detailed Requirements & Wireframes

Components: **CM-1 Client List**, **CM-2 Client Onboarding (13-step stepper)**,
**CM-3 Approval Workflow (Requested / Pending / Completed + Decision Modal)**.

Story source: `User Stories/Client Management.xlsx` (US-CLM-001…014, US-APR-001…020).
Test source: `ATrad_Client_Management_Full_Test_Cases.xlsx` (46 TCs, all Not Executed).
Screens: `Existing Screens/CLIENT MANAGEMENT/**`.

---

## CM-1 Client List

**Purpose:** operational register of all clients — search, inspect onboarding/approval state,
enter creation or edit. A client is an operational investment entity (legal identity +
investment classification + onboarding state + approval state), not a CRM contact.

**Actors:** back-office user, RM. **Entry:** Client Management → Client.

### Wireframe

```
+----------------------------------------------------------------------------------------+
| Client                                                                                  |
+----------------------------------------------------------------------------------------+
| [ Search by client name or client code                                   ] [ Search ]  |
+----------------------------------------------------------------------------------------+
|                                                                          [ Add Client ] |
| ID           | Client Name        | Client Code | Client Type | Investment | Approval    | Status | Action |
|              |                    |             |             | Type       |             |        |        |
|--------------|--------------------|-------------|-------------|------------|-------------|--------|--------|
| 58963214     | Garments Apparel L.| GASLtd      | Corporate   | [Pwm]      | [Qualified] |[Active]|  [✏]   |
| 200100400513 | Sydney Sweeny      | SWN         | Individual  | [Pwm]      | [Qualified] |[Active]|  [✏]   |
| 806882670V   | Sun Planet         | BUS         | Joint       | [Pwm]      | [Qualified] |[Active]|  [✏]   |
| 947111071V   | Shanelle Fernando  | AEI         | Individual  | [PwmAndUt] | [Qualified] |[Active]|  [✏]   |
| fbn89555     | TS COP LTd         | TSCOP       | Corporate   | [Pwm]      | [Initialized]|[Active]| [✏]   |
+----------------------------------------------------------------------------------------+
```

### Field / column spec

| Column | Type | Notes |
|---|---|---|
| ID | text | Client ID value (NIC / passport / BRN / other) — format varies with Client ID Type |
| Client Name | text | |
| Client Code | text | Business identifier. **No visible max-length enforcement — see issue ISS-C-02** |
| Client Type | enum | Individual / Corporate / Joint |
| Investment Type | chip | e.g. PWM, PWM And UT |
| Approval | chip | Onboarding/approval state: `Initialized` (saved WIP) / `Qualified` (approved) |
| Status | chip | Operational state: Active / Inactive |
| Action | icon | ✏ opens the client in the onboarding flow, prefilled (edit mode) |

### Behaviors & rules

- R1. Search accepts client name **or** client code; Search filters the table; no-match → empty
  state; no error (US-CLM-002).
- R2. `Add Client` visible to authorized users only; opens onboarding at step 1 (US-CLM-003).
- R3. Edit (✏) opens client in edit mode with values prefilled; saving is subject to validation
  and approval rules (US-CLM-013).
- R4. Approval + operational status badges always reflect latest saved values (US-CLM-014).
- R5. Default load may be restricted to active records if configured (US-CLM-001).

---

## CM-2 Client Onboarding — 13-step stepper

**Purpose:** staged, legally significant onboarding that produces a fully investable, governed,
fee-bearing, operationally settled portfolio client.

**Actors:** back-office user / RM (maker), approver (checker, via CM-3).

### Steps (right-rail stepper; * = mandatory as observed on screenshot)

| # | Step | Mandatory | What it establishes |
|---|---|---|---|
| 1 | Client Creation | * | Identity, classification, ownership |
| 2 | Agreement Upload | * | Contractual/advisory documents |
| 3 | Client Registration | * | Formal registration data |
| 4 | Fund Transfer Accounts | * | Banking for cash in/out — feeds Cash Transfer & settlement |
| 5 | Nominees | — | Beneficial ownership / nominee structures (repeating records) |
| 6 | Client Risk and Compliance | * | Due-diligence gates that determine investability |
| 7 | Pre-Trade Compliance | * | Trading readiness / policy controls |
| 8 | Custodian Account Creation | * | Custody settlement channel |
| 9 | CDS Account Creation | — | Equity market infrastructure |
| 10 | GSEC Account Creation | — | Government-securities account |
| 11 | Counterparty Creation | — | Client-specific trading relationships |
| 12 | Portfolio Creation | * | The investment container |
| 13 | Portfolio Fee Assignment | * | Attaches fee schedules (from Administration → Fee) |

> **Documentation gap (ISS-G-01):** only Step 1 has field-level stories/AC. Steps 2–13 have no
> field-level specification in any workbook — they must be reverse-engineered or specified.

### Wireframe — Step 1 Client Creation (as built)

```
+---------------------------------------------------------------+  +--------------------------+
| CLIENT CREATION                                               |  | (1) Client Creation *    |
|---------------------------------------------------------------|  |  |                       |
| Client Type *            | Investment type *                  |  | (2) Agreement Upload *   |
| [ Individual        v ]  | [ PWM                     v ]      |  | (3) Client Registration *|
| Client ID Type *         | Client ID *                        |  | (4) Fund Transfer Accts *|
| [ NIC               v ]  | [ Please enter client id     ]     |  | (5) Nominees             |
| Client Code * (?)        | Client Name *                      |  | (6) Client Risk & Comp.* |
| [ enter client code  ]   | [ enter client name          ]     |  | (7) Pre-Trade Compl. *   |
| Referred By              | Relationship Manager               |  | (8) Custodian Acct  *    |
| [ select ref. agent v ]  | [ select relationship mgr  v ]     |  | (9) CDS Account          |
| Referral Source          | Remark                             |  | (10) GSEC Account        |
| [ select source     v ]  | [ View / Add Remark ]              |  | (11) Counterparty        |
| Active Status *          |                                    |  | (12) Portfolio Creation *|
| (o) Active  [toggle]     |                                    |  | (13) Portfolio Fee Asg.* |
|---------------------------------------------------------------|  |                          |
|                     [Back] [Next]   | [Clear] [Save]           |  | [   Send To Approval  ]  |
+---------------------------------------------------------------+  +--------------------------+
```

### Field spec — Step 1

| Field | Type | Req | Source / rule |
|---|---|---|---|
| Client Type | dropdown | Y | Individual / Corporate / Joint |
| Investment Type | dropdown | Y | e.g. PWM, UT combinations |
| Client ID Type | dropdown | Y | NIC / Passport / BRN … |
| Client ID | text | Y | Format should follow ID type (see ISS-C-03) |
| Client Code | text | Y | Unique business code; tooltip (?) explains convention |
| Client Name | text | Y | |
| Referred By | dropdown | N | Referral agent master (Admin → Agent-RM) |
| Relationship Manager | dropdown | N* | Agent-RM master; enables later attribution |
| Referral Source | dropdown | N | |
| Remark | modal | N | View/Add Remark; remarks persist across reopen (US-CLM-010) |
| Active Status | toggle | Y | Default Active; reflected in client list (US-CLM-011) |

### Behaviors & rules

- R1. Required fields validated before progressing; Next blocked until valid (US-CLM-005).
- R2. `Clear` resets current step only; nothing saved unless `Save` (US-CLM-006).
- R3. `Save` = work-in-progress; record appears in Client List as **Initialized**; can be
  reopened and resumed (US-CLM-007).
- R4. Stepper: `Next`/`Back` navigation, current step highlighted, saved data retained across
  navigation (US-CLM-008); all 13 stages visible with mandatory marks (US-CLM-009).
- R5. `Send To Approval` enabled only when all mandatory steps complete; submission sets a
  pending-approval state and creates a request in CM-3 (US-CLM-012, US-APR-018).
- R6. Rejection returns the record for correction; maker fixes and resubmits (journey diagram).
- R7. On approval, client becomes **Qualified / Active / investable** (journey diagram).

---

## CM-3 Approval Workflow (central maker-checker)

**Purpose:** centralized approval queues for requests submitted from business modules — client
onboarding, cash/equity transfers, portfolio changes, admin actions. Requests are business
objects with lifecycle: `Requested → Pending → Approved | Rejected → Completed history`.

**Actors:** approver; any module user as requester (read-only on Requested).

### CM-3a Requested / CM-3b Pending / CM-3c Completed — shared list layout

```
+----------------------------------------------------------------------------------------+
| Requested | Pending | Completed                       (three separate menu screens)     |
+----------------------------------------------------------------------------------------+
| By Types      By Status*     By Actions     From Date          To Date                  |
| [Select.. v]  [Select.. v]   [Select.. v]   [from date 📅]     [to date 📅]             |
|                                                            [ Clear ]  [ Filter ]        |
+----------------------------------------------------------------------------------------+
| Row Count: N                                                                            |
| Requested Action        | Type         | Status  | Requested Time      | Requested By | Action |
|-------------------------|--------------|---------|---------------------|--------------|--------|
| Add new Cash Transfer:  | Cash Transfer| PENDING | 7/2/2026 12:15:20AM | backofficeu..| [👁]   |
|  ABLtd                  |              |         |                     |              |        |
|                         No Records Found (empty state)                                  |
+----------------------------------------------------------------------------------------+
  * Requested screen filters: Types / Status / Actions / dates.
    Pending & Completed filter by Requested User instead of Status.
```

| Screen | Columns | Filters |
|---|---|---|
| Requested | Requested Action, Type, Status, Requested Time, Requested By, Action | By Types, By Status, By Actions, From/To Date |
| Pending | Requested Action, Type, Requested Time, Requested By, Action | By Types, By Requested User, By Actions, From/To Date |
| Completed | Requested Action, Type, Status, Requested Time, Requested By, Action | By Types, By Requested User, By Actions, From/To Date |

### CM-3d Decision Modal (from Pending) — wireframe

```
+--------------------------------------------------------------------------+
| Add new Cash Transfer : ABLtd                               [ PENDING ]  |
| Requested By : olivia fernando                                           |
|--------------------------------------------------------------------------|
| Field                        | Request                                   |
|------------------------------|-------------------------------------------|
| Client Id                    | 609                                       |
| Bank Id                      | 819                                       |
| Amount                       | 2,000,000,000                             |
| Payment Type                 | Deposit                                   |
| Fund Transfer Account Id     |                (empty shown consistently) |
| Remark                       |                                           |
| Client Code                  | ABLtd                                     |
| Bank Name                    | Deutsche Bank                             |
| Branch                       | Deutsche Bank Head office                 |
| Account Number               | 0044963200                                |
|--------------------------------------------------------------------------|
| [ Cancel ]                                       [ Approve ]  [ Reject ] |
+--------------------------------------------------------------------------+
```

### Behaviors & rules

- R1. Filters combine; invalid/incomplete date ranges are validated (US-APR-002).
- R2. Row count shown above tables and updates with filters (US-APR-004).
- R3. Opening a pending row shows title, requester, current status, and ALL submitted field
  values in Field/Request layout; empty values rendered consistently (US-APR-007/008).
- R4. Approve: pending → approved; row leaves Pending, appears in Completed; outcome persisted
  (US-APR-009). Reject: pending → rejected, same lifecycle (US-APR-010).
- R5. Cancel closes modal with no decision; request stays pending (US-APR-011).
- R6. Completed detail is **read-only** — no Approve/Reject controls; shows final status,
  approver identity, decision timestamp (US-APR-015/016/017).
- R7. Requests from source modules arrive with request type, action name, requester, timestamp,
  status (US-APR-018); decided items never reappear in Pending (US-APR-019).
- R8. Status badges consistent across list and detail (US-APR-020).
- R9. Decisions are audited (actor, action, target, timestamp) — verified via Activity Logs.

### Known concerns (see issues register)

- Detail modal exposes raw internal IDs (`Client Id 609`, `Bank Id 819`) alongside business
  values — ISS-C-05.
- The cross-module approval engine is scored **VH complexity with zero dedicated screens**;
  in-module approvals (FI/Equity/EOD) coexist with this central queue — the routing rules for
  which request types go where are undocumented — ISS-G-03.
