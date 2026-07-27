# PRD — Cancel Recurring Redemption Workflow (`LnrRemoveRecRedemption`)

| | |
|---|---|
| **Workflow key** | `LnrRemoveRecRedemption` |
| **Title** | Recurring Redemption (cancellation) |
| **Workflow type** | `ACCOUNT` · product `LYNEAR_AM` |
| **Status** | ✅ Shipped (as-built PRD, authored 2026-07-23) |
| **Product area** | Strategy transactions → cancelling an existing recurring redemption |
| **Primary services** | `workflow-management`, `scheme-service`, `notification`, `auditTrail`, `web` (+ scheduler) |
| **Config (source of truth)** | `micro-services/workflow-management/src/assets/workflowConfigs/LYNEAR/LnrRemoveRecRedemption.yml` |
| **Reconciliation docs** | [lnr-recurring-cancel-implementation.md](../implementation/lnr-recurring-cancel-implementation.md), [lnr-recurring-cancel-drs-implementation-plan.md](../implementation/lnr-recurring-cancel-drs-implementation-plan.md) |
| **Sibling** | [lnr-remove-rec-subscription-prd.md](./lnr-remove-rec-subscription-prd.md) |

> **Documentation note (reconciliation):** two-step request→confirm cancellation workflow. The DRS/rename doc proposed workflow/step renames; the shipped config uses `LnrRemoveRecRedemption` with steps `reqRemoveRecRedemption`/`confmRemoveRecRedemption` — the YAML is authoritative.

---

## 1. Summary

`LnrRemoveRecRedemption` lets a client cancel an existing **recurring redemption** mandate (set up via `LnrSmRedeem`) and have the cancellation authorized by a LYNEAR admin. It is a two-step flow (request → confirmation). Once confirmed, the recurring redemption schedule stops producing future occurrences.

---

## 2. Background & context

- `ACCOUNT`-type, product `LYNEAR_AM`, gated `!isAccountOpenActive`.
- Confirmation authorizes via `SA_AUTHORIZE_MANDATE` (formType `TRUSTEE`); the cancellation halts the recurring redemption mandate the scheduler was driving.

---

## 3. Goals & non-goals

### Goals
- G1 — Let a client request cancellation of a recurring redemption.
- G2 — Require LYNEAR admin authorization before the cancellation takes effect.

### Non-goals
- NG1 — Cancelling a recurring **subscription** (see `LnrRemoveRecSubscription`).
- NG2 — Creating or editing a recurring redemption (see `LnrSmRedeem`).

---

## 4. Personas & roles

| Role | Involvement |
|---|---|
| **client** | Requests cancellation (`reqRemoveRecRedemption`, `cl-rec-red-1`). |
| **admin** (LYNEAR) | Confirms/authorizes (`confmRemoveRecRedemption`, `cl-rec-red-2`, `SA_AUTHORIZE_MANDATE`). |

---

## 5. User stories

- **US1** — *As a client*, I want to cancel my recurring redemption so it stops running.
- **US2** — *As a LYNEAR admin*, I want to authorize the cancellation before it takes effect.

---

## 6. Workflow steps (as-built from `LnrRemoveRecRedemption.yml`)

| Sort | Step | Title | Role | Key actions |
|---|---|---|---|---|
| 1 | `reqRemoveRecRedemption` | Recurring Redemption | client, admin | `SA_ASSIGNEE`, `SA_DATA_CHANGE`, `SA_PROCEED` |
| 2 | `confmRemoveRecRedemption` | Confirmation (LYNEAR) | admin | `SA_ASSIGNEE`, `SA_COMMENT`, `SA_AUTHORIZE_MANDATE` (formType `TRUSTEE`, 1/1) |

- `reqRemoveRecRedemption` proceed → `N-R-22`; audit `ATA_REQUEST_RECURRING_REDEMPTION_CANCEL`; copies `formData` to confirmation.
- `confmRemoveRecRedemption` authorizes → `N-R-23`; audit `ATA_CONFIRM_RECURRING_REDEMPTION_CANCEL`.

---

## 7. Functional requirements

- **FR1** — Capture which recurring redemption to cancel in `formData`; support draft.
- **FR2** — Require one admin authorization (1/1) to confirm.
- **FR3** — On confirmation, the recurring redemption stops producing future occurrences.
- **FR4** — Available only when `isAccountOpenActive == false`.

---

## 8. Business rules & invariants

| ID | Rule |
|---|---|
| INV1 | Cancellation is not effective until admin authorization approves. |
| INV2 | Only affects the targeted recurring redemption mandate. |
| INV3 | Runs at the account level on a non-opening account. |

---

## 9. Notifications & audit

- `reqRemoveRecRedemption` → `N-R-22`; audit `ATA_REQUEST_RECURRING_REDEMPTION_CANCEL`.
- `confmRemoveRecRedemption` → `N-R-23`; audit `ATA_CONFIRM_RECURRING_REDEMPTION_CANCEL`. Comment → `N178`.
- Assignment → `N34`/`N53`.

---

## 10. Data model & state

- **`WORKFLOW_DATA`** — cancellation `formData` (target recurring redemption).
- **State** — ENTITY `isAccountOpenActive`.
- **Recurring mandate** — the `LnrSmRedeem` recurring mandate the scheduler drives; halted on confirmation.

---

## 11. UX requirements

- **UX1** — Cancellation request (select the recurring redemption to stop).
- **UX2** — Admin confirmation with approve/reject and comment.

---

## 12. Non-functional requirements

- **NFR1** — Reuses generic step actions + mandate machinery.
- **NFR2 (Auditability)** — Auditable at request/confirmation.

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| Reject at confirmation | Recurring redemption continues (not cancelled). |
| Account still opening | Not available. |
| Draft saved then resumed | `SA_DATA_CHANGE` persists partial request. |

---

## 14. Acceptance criteria

- [ ] AC1 — Client can request cancellation; draft round-trips.
- [ ] AC2 — Admin authorization stops the recurring redemption; `N-R-23` on confirm.
- [ ] AC3 — Audit entries at request/confirmation.

---

## 15. Rollout / operations

- Seed claims `cl-rec-red-1`/`cl-rec-red-2` and codes `N-R-22`/`N-R-23`.
- Seed config; verify availability on non-opening accounts; ensure the scheduler honours the cancellation.

---

## 16. Open items & future considerations

- **O1** — DRS/rename plan proposed workflow/step renames not applied to the shipped keys.

---

## 17. Traceability (as-built)

| Area | Implementation |
|---|---|
| Workflow definition | `workflowConfigs/LYNEAR/LnrRemoveRecRedemption.yml` |
| Mandate confirmation | `confmRemoveRecRedemption` `SA_AUTHORIZE_MANDATE` (formType `TRUSTEE`) |
| Recurring mandate halt | scheduler stops the `LnrSmRedeem` recurring occurrences |
