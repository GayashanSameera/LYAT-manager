# PRD — Fund Switch Workflow (`LnrSmFundSwitch`)

| | |
|---|---|
| **Workflow key** | `LnrSmFundSwitch` |
| **Title** | Fund Switch |
| **Workflow type** | `SCHEME` · product `LYNEAR_SM` |
| **Status** | ✅ Shipped (as-built PRD, authored 2026-07-23) |
| **Product area** | Strategy transactions → switching between funds within a strategy |
| **Primary services** | `workflow-management`, `scheme-service`, `file-manager`, `generate`, DocuSign, `notification`, `auditTrail`, `web` |
| **Config (source of truth)** | `micro-services/workflow-management/src/assets/workflowConfigs/LYNEAR/LnrSmFundSwitch.yml` |
| **Reconciliation docs** | [fund-switch-implementation-plan.md](../implementation/fund-switch-implementation-plan.md), [amount-in-lkr-calculation-implementation-plan.md](../implementation/amount-in-lkr-calculation-implementation-plan.md), [transaction-status-wf-completed-implementation-plan.md](../implementation/transaction-status-wf-completed-implementation-plan.md) |

> **Documentation note (reconciliation):** the fund-switch flow mirrors the redemption signing pattern (6 steps, account-type-driven signing branch) but against a `SwitchingContract`. The YAML is authoritative and was read directly.

---

## 1. Summary

`LnrSmFundSwitch` lets a client switch holdings between funds within a strategy. Individual accounts go from an OTP-verified request straight to LYNEAR confirmation; non-individual accounts (corporate/trust/joint) must generate and sign a switching contract (wet-ink / in-app OTP / DocuSign) and have it reviewed before confirmation. The request and downstream steps are abortable.

---

## 2. Background & context

- `SCHEME`-type, product `LYNEAR_SM`, gated `!isAccountOpenActive`.
- Reuses the shared contract/signing/DocuSign machinery (same as redemption) for a `SwitchingContract`, driven by `is_in_app`/`is_wet_ink`/`is_docusign` and account-type flags.
- LKR amount derivation for the switch is covered by the amount-in-lkr doc; fund-level transactions tracked in Aurora `transaction_status` (`wf_completed` lifecycle).

---

## 3. Goals & non-goals

### Goals
- G1 — Let a client switch between funds in a strategy, OTP-verified.
- G2 — Require contract + signing for non-individual accounts; skip for individual.
- G3 — Support wet-ink / in-app OTP / DocuSign; require LYNEAR confirmation; support abort.

### Non-goals
- NG1 — Subscription / redemption / transfer (separate workflows).

---

## 4. Personas & roles

| Role | Involvement |
|---|---|
| **client** | Requests switch (`reqFundSwitch`, `cl-SW-1`, OTP), signs (`cl-SW-3`), reviews (`cl-SW-4`). |
| **admin** (LYNEAR) | Generates contract (`genFundSwitch`, `cl-SW-2`), reviews (`cl-SW-4`), confirms (`confmFundSwitch`, `cl-SW-5`, `SA_AUTHORIZE_MANDATE`). |

---

## 5. User stories

- **US1** — *As an individual client*, I want a quick fund switch (OTP + confirmation).
- **US2** — *As a corporate/trust/joint client*, I want to sign a switching contract before it's confirmed.
- **US3** — *As a LYNEAR admin*, I want to generate the contract, track signatures, and confirm.
- **US4** — *As a client*, I want to abort a pending switch.

---

## 6. Workflow steps (as-built from `LnrSmFundSwitch.yml`)

| Sort | Step | Title | Role | Applies to |
|---|---|---|---|---|
| 1 | `reqFundSwitch` | Fund Switch | client, admin | all (OTP-gated) |
| 2 | `genFundSwitch` | Generate Contract | client, admin | non-individual |
| 3 | `signFundSwitch` | Signature(s) | client | non-individual, wet-ink |
| 4 | `signFundSwitchInApp` | Signature(s) | client | non-individual, in-app OTP |
| 5 | `signReviewFundSwitch` | Review | client, admin | non-individual, not in-app |
| 6 | `confmFundSwitch` | Confirmation (LYNEAR) | admin | all (mandate) |

- **Individual** → `reqFundSwitch` → `confmFundSwitch`. **Non-individual** → generate → sign (wet-ink/in-app) → review → confirm.
- **Abortable section** `reqFundSwitch` rolls back the full chain (`genFundSwitch`, `signFundSwitch`, `signFundSwitchInApp`, `signReviewFundSwitch`, `confmFundSwitch`).
- `genFundSwitch` `SA_UPDATE` generates `SwitchingContract` (directory `Pending`) + DocuSign envelope (`signStep: signReviewFundSwitch`); `signFundSwitch` wet-ink; `signFundSwitchInApp` in-app OTP + mandatory-approver; `signReviewFundSwitch` `SIGN_COMPLETE`.
- `confmFundSwitch` `SA_AUTHORIZE_MANDATE` (formType `FUND_SWITCH`, 1/1) sets `SwitchingContract` directory status `Processed` (approve) / `Rejected` (reject).

---

## 7. Functional requirements

- **FR1** — Request captures switch details (from/to funds, amounts); proceed requires OTP (`DATA_PROCEED`, `requireOTPVerification`).
- **FR2** — Individual accounts skip signing → confirmation; non-individual generate + sign.
- **FR3** — All three signing methods; in-app requires OTP + signatory criteria.
- **FR4** — Confirmation authorizes the mandate and finalizes the switch; contract → `Processed`.
- **FR5** — Abortable; abort retains details.
- **FR6** — Available only when `isAccountOpenActive == false`.

---

## 8. Business rules & invariants

| ID | Rule |
|---|---|
| INV1 | Non-individual switches require a signed contract; individual do not. |
| INV2 | Exactly one signing method drives the sign branch. |
| INV3 | Abort rolls back the full downstream chain to the request step. |
| INV4 | Finalized only by LYNEAR mandate authorization (`SwitchingContract → Processed`). |
| INV5 | Request requires OTP. |

---

## 9. Notifications & audit

- `reqFundSwitch` → `N-SW-1`; `N-SW-2` (`isGenFundSwitchEnabled`); audit `ATA_REQUEST_SWITCH`.
- `genFundSwitch` → `N-SW-3`; audit `ATA_GENERATE_CONTRACT_SWITCH` / `ATA_REVIEW_SIGN_SWITCH`.
- `signFundSwitch` → `N96`; audit `ATA_SWITCH_SIGNED_CLIENT`.
- `signFundSwitchInApp` → `N254`; audit `ATA_SWITCH_APPROVED_CLIENT`.
- `signReviewFundSwitch` → `N-SW-2`, `N-SW-4`; audit `ATA_SIGNED_CONTRACT_SWITCH` / `ATA_REVIEW_SIGN_SWITCH`.
- `confmFundSwitch` (approve) → `N-SW-5`; audit `ATA_CONFIRM_SWITCH`.
- Assignment → `N34`/`N53`; comments → `N178`/`N174`.

---

## 10. Data model & state

- **`WORKFLOW_DATA`** — switch `formData`, `SwitchingContract`, `signatories`, `mandatorySignatoryList`.
- **State** — ENTITY `isAccountOpenActive`, account-type flags, `is_in_app`/`is_wet_ink`/`is_docusign`.
- **`transaction_status` (Aurora)** — fund-level switch transactions + `wf_completed`.

---

## 11. UX requirements

- **UX1** — Fund switch request with OTP and from/to fund selection.
- **UX2** — Signing UI per method for non-individual accounts.
- **UX3** — Review/status; LYNEAR confirmation; abort control; individual short flow.

---

## 12. Non-functional requirements

- **NFR1** — Reuses contract/signing/DocuSign machinery for `SwitchingContract`.
- **NFR2 (Security)** — OTP at request and in-app signing.
- **NFR3 (Auditability)** — Every step audited.

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| Individual account | No signing; request → confirmation. |
| Abort mid-flow | Full chain rolled back; details retained. |
| Reject at in-app/review | Rolls back per `dependencyConfig`. |
| Reject at confirmation | `SwitchingContract → Rejected`. |
| Account still opening | Not available. |

---

## 14. Acceptance criteria

- [ ] AC1 — Individual: request (OTP) → confirmation; no signing.
- [ ] AC2 — Non-individual: contract generated, signed (chosen method), reviewed, confirmed.
- [ ] AC3 — In-app signing requires OTP + signatory criteria.
- [ ] AC4 — Abort rolls back the full chain.
- [ ] AC5 — Confirmation → `Processed`; `N-SW-5` on approve.
- [ ] AC6 — `transaction_status` reflects the switch.

---

## 15. Rollout / operations

- Seed claims `cl-SW-1`…`cl-SW-5` and codes `N-SW-1`…`N-SW-5` (+ `N96`/`N254`).
- Seed config; ensure DocuSign integration.

---

## 16. Open items & future considerations

- **O1** — LKR amount derivation shared with redemption — amount-in-lkr doc.
- **O2** — `transaction_status` `wf_completed` shared across `Sm*`/transfer workflows.

---

## 17. Traceability (as-built)

| Area | Implementation |
|---|---|
| Workflow definition | `workflowConfigs/LYNEAR/LnrSmFundSwitch.yml` |
| Contract / DocuSign | `genFundSwitch` `SA_UPDATE` |
| Signing | `signFundSwitch` (WET_INK), `signFundSwitchInApp` (in-app OTP), `signReviewFundSwitch` (SIGN_COMPLETE) |
| Mandate confirmation | `confmFundSwitch` `SA_AUTHORIZE_MANDATE` (formType `FUND_SWITCH`) |
| Abort | `abortableSections.reqFundSwitch` (full chain) |
| Transaction tracking | Aurora `transaction_status` |
