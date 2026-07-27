# PRD — Transfer Funds Workflow (`LnrTransferFunds`)

| | |
|---|---|
| **Workflow key** | `LnrTransferFunds` |
| **Title** | Transfer Funds |
| **Workflow type** | `ACCOUNT` · product `LYNEAR_AM` |
| **Status** | ✅ Shipped (as-built PRD, authored 2026-07-23) |
| **Product area** | Account transactions → transferring funds |
| **Primary services** | `workflow-management`, `scheme-service`, `notification`, `auditTrail`, `web` |
| **Config (source of truth)** | `micro-services/workflow-management/src/assets/workflowConfigs/LYNEAR/LnrTransferFunds.yml` |
| **Reconciliation docs** | [lnr-transfer-funds-implementation.md](../implementation/lnr-transfer-funds-implementation.md), [lnr-transfer-funds-change-implementation-plan.md](../implementation/lnr-transfer-funds-change-implementation-plan.md), [lnr-transfer-funds-current-changes.md](../implementation/lnr-transfer-funds-current-changes.md), [strategy-funds-api-implementation-plan.md](../implementation/strategy-funds-api-implementation-plan.md) |

> **Documentation note (reconciliation):** a simple two-step request→confirm workflow. The YAML has its `abortableSections` **commented out** (transfer funds is not abortable as shipped). YAML is authoritative.

---

## 1. Summary

`LnrTransferFunds` lets a client request a transfer of funds (between strategies/accounts) and have it authorized by a LYNEAR admin. It is a two-step flow: client request, admin confirmation (mandate). It is an `ACCOUNT`-type workflow available once the account is past opening.

---

## 2. Background & context

- `ACCOUNT`-type, product `LYNEAR_AM`, gated `!isAccountOpenActive`.
- The confirming action is `SA_AUTHORIZE_MANDATE` (formType `TRUSTEE`). Fund/strategy data for the transfer is sourced via the strategy-funds API (`getStrategyFunds`).
- Abort is **not** enabled (the `abortableSections` block is commented out in the shipped config).

---

## 3. Goals & non-goals

### Goals
- G1 — Let a client request a funds transfer.
- G2 — Require LYNEAR admin authorization before it takes effect.

### Non-goals
- NG1 — Subscription / redemption / switch (separate workflows).
- NG2 — Abort/rollback (not enabled as shipped).

---

## 4. Personas & roles

| Role | Involvement |
|---|---|
| **client** | Requests the transfer (`reqTransferFunds`, `cl-trf-1`). |
| **admin** (LYNEAR) | Confirms/authorizes (`confmTransferFunds`, `cl-trf-2`, `SA_AUTHORIZE_MANDATE`). |

---

## 5. User stories

- **US1** — *As a client*, I want to request a transfer of funds.
- **US2** — *As a LYNEAR admin*, I want to authorize the transfer before it applies.

---

## 6. Workflow steps (as-built from `LnrTransferFunds.yml`)

| Sort | Step | Title | Role | Key actions |
|---|---|---|---|---|
| 1 | `reqTransferFunds` | Transfer Funds | client, admin | `SA_ASSIGNEE`, `SA_DATA_CHANGE`, `SA_PROCEED` |
| 2 | `confmTransferFunds` | Confirmation (LYNEAR) | admin | `SA_ASSIGNEE`, `SA_AUTHORIZE_MANDATE` (formType `TRUSTEE`, 1/1), `SA_COMMENT` |

- `reqTransferFunds` proceed → `N-R-28`; audit `ATA_REQUEST_TRANSFER_FUNDS`; copies `formData` to confirmation.
- `confmTransferFunds` authorizes the mandate → `N-R-29`; audit `ATA_CONFIRM_TRANSFER_FUNDS`.

---

## 7. Functional requirements

- **FR1** — Capture transfer details in `formData`; support save-as-draft (`SA_DATA_CHANGE`).
- **FR2** — Require exactly one admin authorization (1/1) to confirm.
- **FR3** — Available only when `isAccountOpenActive == false`.

---

## 8. Business rules & invariants

| ID | Rule |
|---|---|
| INV1 | A transfer is not effective until admin authorization approves. |
| INV2 | No abort path as shipped (`abortableSections` commented out). |
| INV3 | Runs at the account level on a non-opening account. |

---

## 9. Notifications & audit

- `reqTransferFunds` → `N-R-28`; audit `ATA_REQUEST_TRANSFER_FUNDS`.
- `confmTransferFunds` → `N-R-29`; audit `ATA_CONFIRM_TRANSFER_FUNDS`. Comment → (audit only).
- Assignment → `N34`/`N53`.

---

## 10. Data model & state

- **`WORKFLOW_DATA`** — transfer `formData`.
- **State** — ENTITY `isAccountOpenActive`.
- **Strategy funds** — sourced via `getStrategyFunds` (see strategy-funds-api doc).

---

## 11. UX requirements

- **UX1** — Transfer request form (fund/strategy selection via strategy-funds data).
- **UX2** — Admin confirmation with approve/reject and comment.

---

## 12. Non-functional requirements

- **NFR1** — Reuses generic step actions + mandate machinery.
- **NFR2 (Auditability)** — Auditable at request/confirmation.

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| Reject at confirmation | Transfer not applied. |
| Account still opening | Not available. |
| Draft saved then resumed | `SA_DATA_CHANGE` persists partial request. |

---

## 14. Acceptance criteria

- [ ] AC1 — Client can request a transfer; draft round-trips.
- [ ] AC2 — Admin authorization applies it; `N-R-29` on confirm.
- [ ] AC3 — Audit entries at request/confirmation.

---

## 15. Rollout / operations

- Seed claims `cl-trf-1`/`cl-trf-2` and codes `N-R-28`/`N-R-29`.
- Seed config; verify availability on non-opening accounts.

---

## 16. Open items & future considerations

- **O1** — Abort is currently disabled (commented `abortableSections`); enable if product requires.
- **O2** — Transfer-funds change plans exist (`lnr-transfer-funds-change-implementation-plan`) — track for future revisions.

---

## 17. Traceability (as-built)

| Area | Implementation |
|---|---|
| Workflow definition | `workflowConfigs/LYNEAR/LnrTransferFunds.yml` |
| Mandate confirmation | `confmTransferFunds` `SA_AUTHORIZE_MANDATE` (formType `TRUSTEE`) |
| Strategy funds data | `getStrategyFunds` (strategy-funds API) |
