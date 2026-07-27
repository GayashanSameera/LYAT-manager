# PRD — Cancel Recurring Subscription Workflow (`LnrRemoveRecSubscription`)

| | |
|---|---|
| **Workflow key** | `LnrRemoveRecSubscription` |
| **Title** | Recurring Subscription (cancellation) |
| **Workflow type** | `ACCOUNT` · product `LYNEAR_AM` |
| **Status** | ✅ Shipped (as-built PRD, authored 2026-07-23) |
| **Product area** | Strategy transactions → cancelling an existing recurring subscription |
| **Primary services** | `workflow-management`, `scheme-service`, `notification`, `auditTrail`, `web` (+ scheduler) |
| **Config (source of truth)** | `micro-services/workflow-management/src/assets/workflowConfigs/LYNEAR/LnrRemoveRecSubscription.yml` |
| **Reconciliation docs** | [lnr-recurring-cancel-implementation.md](../implementation/lnr-recurring-cancel-implementation.md), [lnr-recurring-cancel-drs-implementation-plan.md](../implementation/lnr-recurring-cancel-drs-implementation-plan.md) |
| **Sibling** | [lnr-remove-rec-redemption-prd.md](./lnr-remove-rec-redemption-prd.md) |

> **Documentation note (reconciliation):** two-step request→confirm cancellation workflow, structurally identical to the recurring-redemption cancellation but for subscriptions (distinct claims/codes/audit actions). YAML is authoritative.

---

## 1. Summary

`LnrRemoveRecSubscription` lets a client cancel an existing **recurring subscription** mandate (set up via `LnrSmSubscribe`) with LYNEAR admin authorization. Two-step flow (request → confirmation); once confirmed, the recurring subscription stops producing future occurrences.

---

## 2. Background & context

- `ACCOUNT`-type, product `LYNEAR_AM`, gated `!isAccountOpenActive`.
- Confirmation authorizes via `SA_AUTHORIZE_MANDATE` (formType `TRUSTEE`); the cancellation halts the recurring subscription mandate the scheduler was driving.

---

## 3. Goals & non-goals

### Goals
- G1 — Let a client request cancellation of a recurring subscription.
- G2 — Require LYNEAR admin authorization before it takes effect.

### Non-goals
- NG1 — Cancelling a recurring **redemption** (see `LnrRemoveRecRedemption`).
- NG2 — Creating or editing a recurring subscription (see `LnrSmSubscribe`).

---

## 4. Personas & roles

| Role | Involvement |
|---|---|
| **client** | Requests cancellation (`reqRemoveRecSubscription`, `cl-rec-sub-1`). |
| **admin** (LYNEAR) | Confirms/authorizes (`confmRemoveRecSubscription`, `cl-rec-sub-2`, `SA_AUTHORIZE_MANDATE`). |

---

## 5. User stories

- **US1** — *As a client*, I want to cancel my recurring subscription so it stops running.
- **US2** — *As a LYNEAR admin*, I want to authorize the cancellation before it takes effect.

---

## 6. Workflow steps (as-built from `LnrRemoveRecSubscription.yml`)

| Sort | Step | Title | Role | Key actions |
|---|---|---|---|---|
| 1 | `reqRemoveRecSubscription` | Recurring Subscription | client, admin | `SA_ASSIGNEE`, `SA_DATA_CHANGE`, `SA_PROCEED` |
| 2 | `confmRemoveRecSubscription` | Confirmation (LYNEAR) | admin | `SA_ASSIGNEE`, `SA_COMMENT`, `SA_AUTHORIZE_MANDATE` (formType `TRUSTEE`, 1/1) |

- `reqRemoveRecSubscription` proceed → `N-R-20`; audit `ATA_REQUEST_RECURRING_SUBSCRIPTION_CANCEL`; copies `formData` to confirmation.
- `confmRemoveRecSubscription` authorizes → `N-R-21`; audit `ATA_CONFIRM_RECURRING_SUBSCRIPTION_CANCEL`.

---

## 7. Functional requirements

- **FR1** — Capture which recurring subscription to cancel in `formData`; support draft.
- **FR2** — Require one admin authorization (1/1) to confirm.
- **FR3** — On confirmation, the recurring subscription stops producing future occurrences.
- **FR4** — Available only when `isAccountOpenActive == false`.

---

## 8. Business rules & invariants

| ID | Rule |
|---|---|
| INV1 | Cancellation is not effective until admin authorization approves. |
| INV2 | Only affects the targeted recurring subscription mandate. |
| INV3 | Runs at the account level on a non-opening account. |

---

## 9. Notifications & audit

- `reqRemoveRecSubscription` → `N-R-20`; audit `ATA_REQUEST_RECURRING_SUBSCRIPTION_CANCEL`.
- `confmRemoveRecSubscription` → `N-R-21`; audit `ATA_CONFIRM_RECURRING_SUBSCRIPTION_CANCEL`. Comment → `N178`.
- Assignment → `N34`/`N53`.

---

## 10. Data model & state

- **`WORKFLOW_DATA`** — cancellation `formData` (target recurring subscription).
- **State** — ENTITY `isAccountOpenActive`.
- **Recurring mandate** — the `LnrSmSubscribe` recurring mandate the scheduler drives; halted on confirmation.

---

## 11. UX requirements

- **UX1** — Cancellation request (select the recurring subscription to stop).
- **UX2** — Admin confirmation with approve/reject and comment.

---

## 12. Non-functional requirements

- **NFR1** — Reuses generic step actions + mandate machinery.
- **NFR2 (Auditability)** — Auditable at request/confirmation.

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| Reject at confirmation | Recurring subscription continues (not cancelled). |
| Account still opening | Not available. |
| Draft saved then resumed | `SA_DATA_CHANGE` persists partial request. |

---

## 14. Acceptance criteria

- [ ] AC1 — Client can request cancellation; draft round-trips.
- [ ] AC2 — Admin authorization stops the recurring subscription; `N-R-21` on confirm.
- [ ] AC3 — Audit entries at request/confirmation.

---

## 15. Rollout / operations

- Seed claims `cl-rec-sub-1`/`cl-rec-sub-2` and codes `N-R-20`/`N-R-21`.
- Seed config; verify availability on non-opening accounts; ensure the scheduler honours the cancellation.

---

## 16. Open items & future considerations

- **O1** — DRS/rename plan proposed workflow/step renames not applied to the shipped keys.

---

## 17. Traceability (as-built)

| Area | Implementation |
|---|---|
| Workflow definition | `workflowConfigs/LYNEAR/LnrRemoveRecSubscription.yml` |
| Mandate confirmation | `confmRemoveRecSubscription` `SA_AUTHORIZE_MANDATE` (formType `TRUSTEE`) |
| Recurring mandate halt | scheduler stops the `LnrSmSubscribe` recurring occurrences |
