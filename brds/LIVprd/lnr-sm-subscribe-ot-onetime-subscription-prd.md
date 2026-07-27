# PRD — One-Time Subscription Workflow (`LnrSmSubscribeOt`)

| | |
|---|---|
| **Workflow key** | `LnrSmSubscribeOt` |
| **Title** | Subscription |
| **Workflow type** | `SCHEME` · product `LYNEAR_SM` |
| **Status** | ✅ Shipped (as-built PRD, authored 2026-07-23) |
| **Product area** | Strategy transactions → one-time (ad-hoc) subscription into funds |
| **Primary services** | `workflow-management`, `scheme-service`, `file-manager`, `notification`, `auditTrail`, `web` |
| **Config (source of truth)** | `micro-services/workflow-management/src/assets/workflowConfigs/LYNEAR/LnrSmSubscribeOt.yml` |
| **Reconciliation docs** | [SUBSCRIPTION-IMPLEMENTATION-SUMMARY.md](../implementation/SUBSCRIPTION-IMPLEMENTATION-SUMMARY.md), [subscription-redemption-flow-implementation-plan.md](../implementation/subscription-redemption-flow-implementation-plan.md), [onetime-request-expiry-implementation-plan.md](../implementation/onetime-request-expiry-implementation-plan.md) |
| **Sibling** | [lnr-sm-subscribe-recurring-subscription-prd.md](./lnr-sm-subscribe-recurring-subscription-prd.md) (recurring variant) |

> **Documentation note (reconciliation):** identical two-step structure to the recurring variant, differing only in that it is **one-time** (no scheduler occurrences), it declares an **abortable section**, and it uses the non-`REGULAR` audit actions. The one-time-request-expiry doc is a proposed enhancement (request expiry) layered on top. YAML is authoritative.

---

## 1. Summary

`LnrSmSubscribeOt` is the strategy-level workflow for a **single, ad-hoc subscription** into a strategy's funds. Like the recurring variant it is a two-step flow — client/admin request, then LYNEAR admin confirmation/authorization — but it applies once (no recurring mandate/scheduler) and can be **aborted** back to the request step.

---

## 2. Background & context

- `SCHEME`-type, product `LYNEAR_SM`, gated by `!isAccountOpenActive`.
- Confirmation authorizes via `SA_AUTHORIZE_MANDATE` (formType `SUBSCRIPTION`) and records transfer slips — same document machinery as the recurring variant.
- A separate proposed enhancement adds **request expiry** for one-time requests (see the onetime-request-expiry doc).

---

## 3. Goals & non-goals

### Goals
- G1 — Let a client make a one-time subscription into their strategy's funds.
- G2 — Require LYNEAR admin authorization before it takes effect.
- G3 — Record transfer slips on confirmation.
- G4 — Support aborting the request cleanly.

### Non-goals
- NG1 — Recurring subscription (see `LnrSmSubscribe`).
- NG2 — Redemption / switch / transfer.

---

## 4. Personas & roles

Same as the recurring variant: **client** requests (`reqSubscribeOt`, `cl-8`); **admin** confirms (`confmSubscribeOt`, `cl-9`, `SA_AUTHORIZE_MANDATE`).

---

## 5. User stories

- **US1** — *As a client*, I want to make a one-time subscription into my funds.
- **US2** — *As a LYNEAR admin*, I want to authorize the one-time subscription before it applies.
- **US3** — *As a client*, I want to abort a pending one-time subscription and keep my entered details for editing.

---

## 6. Workflow steps (as-built from `LnrSmSubscribeOt.yml`)

| Sort | Step | Title | Role | Key actions |
|---|---|---|---|---|
| 1 | `reqSubscribeOt` | Subscribe | client, admin | `SA_ASSIGNEE`, `SA_DATA_CHANGE`, `SA_PROCEED` |
| 2 | `confmSubscribeOt` | Confirmation | admin | `SA_ASSIGNEE`, `SA_COMMENT`, `SA_AUTHORIZE_MANDATE` (formType `SUBSCRIPTION`, 1/1) |

- **Abortable section** `reqSubscribeOt` — aborting rolls the one-time subscription back to the start of the Subscribe step (`allowVersionUpgrade: true`; abort step `confmSubscribeOt`).
- `reqSubscribeOt` proceed → `N-R-13` + `N-R-11`; audit `ATA_REQUEST_SM_SUBSCRIBE`.
- `confmSubscribeOt` approve → `N-R-12`; audit `ATA_CONFIRM_SM_SUBSCRIBE`; writes `transferSlip{Liquid,Income,Dynamic}` (DRAFT/Rejected) to the document directory.

---

## 7. Functional requirements

- **FR1** — Capture one-time subscription details (funds, amount) in `formData`; save-as-draft supported.
- **FR2** — Admin authorization required (1/1) to confirm.
- **FR3** — Transfer slips written to the directory (DRAFT approve / Rejected reject).
- **FR4** — The request is abortable; abort returns to the request step retaining entered details.
- **FR5** — Available only when `isAccountOpenActive == false`.

---

## 8. Business rules & invariants

| ID | Rule |
|---|---|
| INV1 | One-time only — no recurring mandate or scheduler occurrences. |
| INV2 | Not effective until admin authorization approves. |
| INV3 | Abort rolls back to the request step; details retained for editing. |
| INV4 | Runs against a strategy scheme on a non-opening account. |

---

## 9. Notifications & audit

- `reqSubscribeOt` → `N-R-13`, `N-R-11`; audit `ATA_REQUEST_SM_SUBSCRIBE`.
- `confmSubscribeOt` (approve) → `N-R-12`; audit `ATA_CONFIRM_SM_SUBSCRIBE`. Comment → `N178`.
- Assignment → `N34`/`N53`.

---

## 10. Data model & state

- **`WORKFLOW_DATA`** — one-time subscription `formData`, transfer-slip references.
- **Document directory** — transfer slips (DRAFT/Rejected).
- **`transaction_status` (Aurora)** — fund-level transaction generated on confirmation.
- **State** — ENTITY `isAccountOpenActive`.

---

## 11. UX requirements

- **UX1** — One-time subscription request form (strategy context).
- **UX2** — Admin confirmation with approve/reject/comment.
- **UX3** — Abort control on the pending request.

---

## 12. Non-functional requirements

- **NFR1** — Reuses generic step actions + mandate machinery.
- **NFR2** — Auditable at request/confirmation.

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| Abort pending request | Rolls back to request; details retained. |
| Reject at confirmation | Transfer slips `Rejected`; not applied. |
| Account still opening | Not available. |
| (Proposed) request expiry | One-time requests may expire after a configured period — see onetime-request-expiry doc. |

---

## 14. Acceptance criteria

- [ ] AC1 — Client can request a one-time subscription; draft round-trips.
- [ ] AC2 — Admin authorization applies it; approve fires `N-R-12`.
- [ ] AC3 — Transfer slips DRAFT/Rejected per outcome.
- [ ] AC4 — Abort returns to the request step retaining details.
- [ ] AC5 — Audit at request/confirmation.

---

## 15. Rollout / operations

- Seed claims `cl-8`/`cl-9`, codes `N-R-11`/`N-R-12`/`N-R-13`.
- Seed config; verify strategy visibility on non-opening accounts.

---

## 16. Open items & future considerations

- **O1** — One-time request expiry (proposed) — see onetime-request-expiry-implementation-plan.
- **O2** — Planning docs predate the shipped config; YAML is authoritative.

---

## 17. Traceability (as-built)

| Area | Implementation |
|---|---|
| Workflow definition | `workflowConfigs/LYNEAR/LnrSmSubscribeOt.yml` |
| Mandate authorization | `SA_AUTHORIZE_MANDATE` (formType `SUBSCRIPTION`) |
| Transfer-slip directory writes | `confmSubscribeOt` `documentDirectoryConfig` |
| Abort | `abortableSections.reqSubscribeOt` |
| Transaction tracking | Aurora `transaction_status` |
