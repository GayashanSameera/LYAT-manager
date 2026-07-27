# PRD — Recurring Subscription Workflow (`LnrSmSubscribe`)

| | |
|---|---|
| **Workflow key** | `LnrSmSubscribe` |
| **Title** | Recurring Subscription |
| **Workflow type** | `SCHEME` · product `LYNEAR_SM` |
| **Status** | ✅ Shipped (as-built PRD, authored 2026-07-23) |
| **Product area** | Strategy transactions → recurring (regular) subscription into funds |
| **Primary services** | `workflow-management`, `scheme-service`, `file-manager`, `notification`, `auditTrail`, `web` (+ scheduler for recurring occurrences) |
| **Config (source of truth)** | `micro-services/workflow-management/src/assets/workflowConfigs/LYNEAR/LnrSmSubscribe.yml` |
| **Reconciliation docs** | [SUBSCRIPTION-IMPLEMENTATION-SUMMARY.md](../implementation/SUBSCRIPTION-IMPLEMENTATION-SUMMARY.md) (✅ Complete), [SUBSCRIPTION-IMPLEMENTATION-UPDATED.md](../implementation/SUBSCRIPTION-IMPLEMENTATION-UPDATED.md), [subscription-redemption-flow-implementation-plan.md](../implementation/subscription-redemption-flow-implementation-plan.md) (planning), [recurring-subscription-redemption-implementation-plan.md](../implementation/recurring-subscription-redemption-implementation-plan.md) (draft) |
| **Sibling** | [lnr-sm-subscribe-ot-onetime-subscription-prd.md](./lnr-sm-subscribe-ot-onetime-subscription-prd.md) (one-time variant) |

> **Documentation note (reconciliation):** several referenced docs are **planning-stage** (subscription-redemption-flow = "Ready for implementation"; recurring-subscription-redemption = "Draft — no code changes yet"; its 2026-06-16 rename note predates the shipped config). The **shipped YAML is authoritative** and was read directly for this PRD. The `SUBSCRIPTION-IMPLEMENTATION-*` docs (marked complete) reflect the built behaviour, notably: the recurring scheduler creates **workflow triggers** (not subscription records directly).

---

## 1. Summary

`LnrSmSubscribe` is the strategy-level workflow for a **recurring (regular) subscription** — a client commits to periodically invest into their strategy's funds. It is a short two-step flow: the client (or admin) requests the recurring subscription, and a LYNEAR admin confirms/authorizes it as a mandate. On confirmation, transfer slips are recorded to the document directory and the recurring mandate is established; a scheduler subsequently generates the periodic subscription occurrences from the authorized mandate.

---

## 2. Background & context

- This is a `SCHEME`-type workflow (product `LYNEAR_SM`) — it runs against a **strategy scheme** under an account, not the account entity itself. It is gated by `!isAccountOpenActive` (the account must be past opening).
- The confirming action is `SA_AUTHORIZE_MANDATE` (formType `SUBSCRIPTION`), which authorizes the recurring mandate. Fund-level transactions are tracked in the Aurora `transaction_status` table by the mandate workflows (shared machinery across all `Sm*` workflows).
- Per the updated implementation, the recurring **scheduler creates workflow triggers** rather than writing subscription records directly, so each occurrence flows through the standard confirmation path.

---

## 3. Goals & non-goals

### Goals
- G1 — Let a client set up a recurring subscription into their strategy's funds.
- G2 — Require LYNEAR admin authorization (mandate) before the recurring subscription takes effect.
- G3 — Record transfer slips (liquid / income / dynamic) to the document directory on confirmation.
- G4 — Establish a recurring mandate that the scheduler uses to generate periodic occurrences.

### Non-goals
- NG1 — One-time subscription (see `LnrSmSubscribeOt`).
- NG2 — Redemption / switch / transfer (separate workflows).
- NG3 — Cancelling a recurring subscription (see `LnrRemoveRecSubscription`).

---

## 4. Personas & roles

| Role | Involvement |
|---|---|
| **client** | Requests the recurring subscription (`reqSubscribe`, claim `cl-8`). |
| **admin** (LYNEAR) | Confirms/authorizes the mandate (`confmSubscribe`, claim `cl-9`, `SA_AUTHORIZE_MANDATE`). |

---

## 5. User stories

- **US1** — *As a client*, I want to set up a recurring subscription into my funds so I invest regularly without re-requesting each time.
- **US2** — *As a LYNEAR admin*, I want to review and authorize the recurring subscription mandate before it activates.
- **US3** — *As a client*, I want my transfer slips recorded against my account so there's a documented trail.
- **US4** — *As operations*, I want each recurring occurrence to run through the same confirmation path via a scheduler-generated trigger.

---

## 6. Workflow steps (as-built from `LnrSmSubscribe.yml`)

| Sort | Step | Title | Role | Key actions |
|---|---|---|---|---|
| 1 | `reqSubscribe` | Subscribe | client, admin | `SA_ASSIGNEE`, `SA_DATA_CHANGE` (draft), `SA_PROCEED` |
| 2 | `confmSubscribe` | Confirmation | admin | `SA_ASSIGNEE`, `SA_COMMENT`, `SA_AUTHORIZE_MANDATE` (formType `SUBSCRIPTION`, approve/reject 1/1) |

- `reqSubscribe` copies `formData` forward to `confmSubscribe`; proceed fires `N-R-13` + `N-R-11`; audit `ATA_REQUEST_SM_SUBSCRIBE_REGULAR`.
- `confmSubscribe` authorizes the mandate; on approve fires `N-R-12`; audit `ATA_CONFIRM_SM_SUBSCRIBE_REGULAR`. It writes three transfer-slip document types to the document directory (`transferSlipLiquid`, `transferSlipIncome`, `transferSlipDynamic`) with display status `DRAFT` on approve / `Rejected` on reject (`dataSource: FORM_DATA`).

---

## 7. Functional requirements

- **FR1** — The request captures the recurring subscription details (funds, amounts, schedule) in `formData`; supports save-as-draft (`SA_DATA_CHANGE`).
- **FR2** — Confirmation requires exactly one admin authorization (`approveCriteria: 1`, `rejectCriteria: 1`).
- **FR3** — On approve, the three transfer-slip doc types are written to the document directory with status `DRAFT`; on reject, `Rejected`.
- **FR4** — Confirmation establishes the recurring mandate; the scheduler generates periodic occurrences as workflow triggers running the confirmation path.
- **FR5** — Available only when `isAccountOpenActive == false`.

---

## 8. Business rules & invariants

| ID | Rule |
|---|---|
| INV1 | A recurring subscription is not effective until admin authorization (`SA_AUTHORIZE_MANDATE`) approves. |
| INV2 | Transfer-slip documents reflect the confirmation outcome (`DRAFT` vs `Rejected`). |
| INV3 | Recurring occurrences are generated by the scheduler as workflow triggers (not direct records). |
| INV4 | Runs against a strategy scheme, only when the account is past opening. |

---

## 9. Notifications & audit

- `reqSubscribe` → `N-R-13`, `N-R-11`; audit `ATA_REQUEST_SM_SUBSCRIBE_REGULAR`.
- `confmSubscribe` `SA_AUTHORIZE_MANDATE` (approve) → `N-R-12`; audit `ATA_CONFIRM_SM_SUBSCRIBE_REGULAR`. Comment → `N178`.
- Assignment → `N34`/`N53`; audit `ATA_ON_ASSIGN_USER_TO_STEP`.

---

## 10. Data model & state

- **`WORKFLOW_DATA`** — request `formData` (funds/amounts/schedule), transfer-slip document references.
- **Document directory** — `transferSlipLiquid` / `transferSlipIncome` / `transferSlipDynamic` (status DRAFT/Rejected).
- **`transaction_status` (Aurora)** — fund-level transactions generated by the mandate (shared machinery; see the redemption/transfer PRDs and `TRANSACTION-STATUS-IMPLEMENTATION-PLAN`).
- **State** — ENTITY `isAccountOpenActive`.

---

## 11. UX requirements

- **UX1** — Request form under Account → Updates (strategy context) capturing recurring subscription details and transfer slips.
- **UX2** — Admin confirmation screen with approve/reject and comment.

---

## 12. Non-functional requirements

- **NFR1** — Reuses generic step actions; the confirmation authorizes via the shared mandate machinery.
- **NFR2** — Auditable at request and confirmation.
- **NFR3** — Recurring occurrences are decoupled via scheduler triggers.

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| Admin rejects at confirmation | Transfer slips marked `Rejected`; recurring mandate not established. |
| Account still in opening | Workflow not available (`!isAccountOpenActive`). |
| Draft saved then resumed | `SA_DATA_CHANGE` persists partial request. |

---

## 14. Acceptance criteria

- [ ] AC1 — Client can request a recurring subscription; draft round-trips.
- [ ] AC2 — Admin authorization establishes the recurring mandate; approve fires `N-R-12`.
- [ ] AC3 — Transfer slips recorded with DRAFT (approve) / Rejected (reject).
- [ ] AC4 — Scheduler generates recurring occurrences via workflow triggers.
- [ ] AC5 — Audit entries at request and confirmation.

---

## 15. Rollout / operations

- Seed claims `cl-8`/`cl-9` and notification codes `N-R-11`/`N-R-12`/`N-R-13`.
- Seed the workflow config; verify visibility for a strategy on a non-opening account.
- Ensure the recurring scheduler is configured to emit `LnrSmSubscribe` triggers.

---

## 16. Open items & future considerations

- **O1** — Planning docs (`subscription-redemption-flow`, `recurring-subscription-redemption`) predate the shipped config; treat the YAML + `SUBSCRIPTION-IMPLEMENTATION-*` as authoritative.
- **O2** — Any step/workflow rename proposed in the recurring draft was not applied to the shipped `LnrSmSubscribe` keys.

---

## 17. Traceability (as-built)

| Area | Implementation |
|---|---|
| Workflow definition | `workflowConfigs/LYNEAR/LnrSmSubscribe.yml` |
| Mandate authorization | `SA_AUTHORIZE_MANDATE` (formType `SUBSCRIPTION`) step-action handler |
| Transfer-slip directory writes | `confmSubscribe` `documentDirectoryConfig` (transferSlip{Liquid,Income,Dynamic}) |
| Recurring occurrences | scheduler → workflow triggers (see `SUBSCRIPTION-IMPLEMENTATION-UPDATED.md`) |
| Transaction tracking | Aurora `transaction_status` (shared `Sm*` machinery) |
