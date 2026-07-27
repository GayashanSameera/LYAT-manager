# PRD — Strategy Update Workflow (`LnrStrategyUpdate`)

| | |
|---|---|
| **Workflow key** | `LnrStrategyUpdate` |
| **Title** | Strategies |
| **Workflow type** | `ACCOUNT` · product `LYNEAR_AM` |
| **Status** | ✅ Shipped (as-built PRD, authored 2026-07-23) |
| **Product area** | Account lifecycle → adding/removing investment strategies |
| **Primary services** | `workflow-management`, `scheme-service`, `notification`, `auditTrail`, `web` |
| **Config (source of truth)** | `micro-services/workflow-management/src/assets/workflowConfigs/LYNEAR/LnrStrategyUpdate.yml` |
| **Reconciliation doc** | [lnr-strategy-update-implementation.md](../implementation/lnr-strategy-update-implementation.md) |

> **Documentation note (reconciliation):** two-step request→confirm workflow with add/delete strategy request flags. YAML is authoritative; the account-details-update workflow (`LnrAccountDetails`) re-syncs strategy activated datasets, but strategy add/remove itself is this workflow.

---

## 1. Summary

`LnrStrategyUpdate` lets a client request changes to the set of investment strategies on their account — adding new strategies and/or removing existing ones — and have those changes authorized by a LYNEAR admin. It is a two-step flow (request → confirmation) that branches its notifications on whether the request contains additions, deletions, or both.

---

## 2. Background & context

- `ACCOUNT`-type, product `LYNEAR_AM`, gated `!isAccountOpenActive`.
- The request carries flags `hasStrategyAddRequests` / `hasStrategyDeleteRequests` that drive the notification triggers at both steps.
- Confirmation authorizes via `SA_AUTHORIZE_MANDATE` (formType `TRUSTEE`). Strategy schemes created/removed here are the same schemes whose activated datasets `LnrAccountDetails` later re-syncs on account updates.

---

## 3. Goals & non-goals

### Goals
- G1 — Let a client request adding and/or removing strategies on their account.
- G2 — Require LYNEAR admin authorization before the change takes effect.
- G3 — Notify appropriately depending on whether the request adds, deletes, or both.

### Non-goals
- NG1 — Transactions within a strategy (subscribe/redeem/switch — separate workflows).
- NG2 — Editing account details (see `LnrAccountDetails`).

---

## 4. Personas & roles

| Role | Involvement |
|---|---|
| **client** | Requests the strategy update (`reqStrategyUpdate`, `cl-str-1`). |
| **admin** (LYNEAR) | Confirms/authorizes (`confmStrategyUpdate`, `cl-str-2`, `SA_AUTHORIZE_MANDATE`). |

---

## 5. User stories

- **US1** — *As a client*, I want to add a new strategy to my account.
- **US2** — *As a client*, I want to remove a strategy I no longer want.
- **US3** — *As a LYNEAR admin*, I want to authorize strategy additions/removals before they apply.

---

## 6. Workflow steps (as-built from `LnrStrategyUpdate.yml`)

| Sort | Step | Title | Role | Key actions |
|---|---|---|---|---|
| 1 | `reqStrategyUpdate` | Strategies | client, admin | `SA_ASSIGNEE`, `SA_DATA_CHANGE`, `SA_PROCEED` |
| 2 | `confmStrategyUpdate` | Confirmation (LYNEAR) | admin | `SA_ASSIGNEE`, `SA_AUTHORIZE_MANDATE` (formType `TRUSTEE`, 1/1), `SA_COMMENT` |

- `reqStrategyUpdate` proceed → `N-R-24` (`hasStrategyAddRequests`), `N-R-25` (`hasStrategyDeleteRequests`); audit `ATA_REQUEST_STRATEGY_UPDATE`; copies `formData` to confirmation.
- `confmStrategyUpdate` authorizes → `N-R-26` (add), `N-R-27` (delete); audit `ATA_CONFIRM_STRATEGY_UPDATE`. Rejection rolls the request back (`datasetStatus 'P'`).

---

## 7. Functional requirements

- **FR1** — Capture add/remove strategy requests in `formData` with `hasStrategyAddRequests` / `hasStrategyDeleteRequests` flags; support draft.
- **FR2** — Require one admin authorization (1/1) to confirm.
- **FR3** — Notifications branch on add vs delete at both steps.
- **FR4** — Rejection at confirmation rolls the request back.
- **FR5** — Available only when `isAccountOpenActive == false`.

---

## 8. Business rules & invariants

| ID | Rule |
|---|---|
| INV1 | Strategy changes are not effective until admin authorization approves. |
| INV2 | Add and delete requests are tracked independently and drive separate notifications. |
| INV3 | Runs at the account level on a non-opening account. |
| INV4 | Strategies added/removed here are the schemes `LnrAccountDetails` re-syncs on account updates. |

---

## 9. Notifications & audit

- `reqStrategyUpdate` → `N-R-24` (add), `N-R-25` (delete); audit `ATA_REQUEST_STRATEGY_UPDATE`.
- `confmStrategyUpdate` → `N-R-26` (add), `N-R-27` (delete); audit `ATA_CONFIRM_STRATEGY_UPDATE`.
- Assignment → `N34`/`N53`.

---

## 10. Data model & state

- **`WORKFLOW_DATA`** — strategy add/remove `formData`.
- **State** — ENTITY `isAccountOpenActive`; request flags `hasStrategyAddRequests` / `hasStrategyDeleteRequests`.
- **Strategy schemes** — created/removed in `scheme-service`.

---

## 11. UX requirements

- **UX1** — Strategy management form (add/remove) under Account → Updates.
- **UX2** — Admin confirmation with approve/reject and comment.

---

## 12. Non-functional requirements

- **NFR1** — Reuses generic step actions + mandate machinery.
- **NFR2 (Auditability)** — Auditable at request/confirmation.

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| Add only / delete only / both | Notifications fire per the relevant flags. |
| Reject at confirmation | Request rolled back to `P`. |
| Account still opening | Not available. |

---

## 14. Acceptance criteria

- [ ] AC1 — Client can request adding and/or removing strategies; draft round-trips.
- [ ] AC2 — Admin authorization applies the change; add/delete notifications fire correctly.
- [ ] AC3 — Rejection rolls the request back.
- [ ] AC4 — Audit entries at request/confirmation.

---

## 15. Rollout / operations

- Seed claims `cl-str-1`/`cl-str-2` and codes `N-R-24`…`N-R-27`.
- Seed config; verify availability on non-opening accounts.

---

## 16. Open items & future considerations

- **O1** — Strategy-level activated data is re-synced by `LnrAccountDetails` after account updates (`06-activeAccActUpd-strategy-sync-plan`).

---

## 17. Traceability (as-built)

| Area | Implementation |
|---|---|
| Workflow definition | `workflowConfigs/LYNEAR/LnrStrategyUpdate.yml` |
| Mandate confirmation | `confmStrategyUpdate` `SA_AUTHORIZE_MANDATE` (formType `TRUSTEE`) |
| Strategy scheme create/remove | `scheme-service` |
