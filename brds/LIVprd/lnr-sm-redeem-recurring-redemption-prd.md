# PRD — Recurring Redemption Workflow (`LnrSmRedeem`)

| | |
|---|---|
| **Workflow key** | `LnrSmRedeem` |
| **Title** | Recurring Redemption |
| **Workflow type** | `SCHEME` · product `LYNEAR_SM` |
| **Status** | ✅ Shipped (as-built PRD, authored 2026-07-23) |
| **Product area** | Strategy transactions → recurring (regular) redemption from funds |
| **Primary services** | `workflow-management`, `scheme-service`, `file-manager`, `generate`, DocuSign, `notification`, `auditTrail`, `web` (+ scheduler for recurring occurrences) |
| **Config (source of truth)** | `micro-services/workflow-management/src/assets/workflowConfigs/LYNEAR/LnrSmRedeem.yml` |
| **Reconciliation docs** | [recurring-subscription-redemption-implementation-plan.md](../implementation/recurring-subscription-redemption-implementation-plan.md) (draft), [subscription-redemption-flow-implementation-plan.md](../implementation/subscription-redemption-flow-implementation-plan.md), [TRANSACTION-STATUS-IMPLEMENTATION-PLAN.md](../implementation/TRANSACTION-STATUS-IMPLEMENTATION-PLAN.md) (implemented) |
| **Sibling** | [lnr-sm-redeem-ot-onetime-redemption-prd.md](./lnr-sm-redeem-ot-onetime-redemption-prd.md) (one-time variant) |

> **Documentation note (reconciliation):** the recurring-subscription-redemption doc is a **draft** ("no code changes yet"); the shipped YAML is authoritative and considerably more detailed (6 steps with an account-type-driven signing branch and recurring-occurrence logic). This PRD is written from the YAML directly.

---

## 1. Summary

`LnrSmRedeem` is the strategy-level workflow for a **recurring (regular) redemption** — periodically redeeming from a strategy's funds. It is a 6-step flow whose shape depends on the account type: **individual** accounts go straight from request to LYNEAR confirmation (no contract signing), while **non-individual** accounts (corporate/trust/joint) must generate and sign a redemption contract (wet-ink, in-app OTP, or DocuSign) before confirmation. The request step is **OTP-gated**. For scheduler-generated recurring occurrences (`!isRecRedemptionRegular`), signing is skipped because the contract was signed once with the parent mandate.

---

## 2. Background & context

- `SCHEME`-type, product `LYNEAR_SM`, gated by `!isAccountOpenActive`.
- The signing branch reuses the same signing-method state (`is_in_app` / `is_wet_ink` / `is_docusign`) and contract/DocuSign machinery as account opening, applied to a `RedemptionContract`.
- Fund-level redemption transactions are tracked in Aurora `transaction_status` (see `TRANSACTION-STATUS-IMPLEMENTATION-PLAN`), including the `wf_completed` lifecycle.
- `isRecRedemptionRegular` distinguishes the **parent mandate** submission (requires signing for non-individual) from **scheduler-generated occurrences** (contract already signed once → skip signing).

---

## 3. Goals & non-goals

### Goals
- G1 — Let a client set up a recurring redemption from their strategy's funds, OTP-verified.
- G2 — Require contract generation + signing for non-individual accounts; skip for individual.
- G3 — Support all three signing methods (wet-ink, in-app OTP, DocuSign).
- G4 — Require LYNEAR confirmation (mandate) to finalize.
- G5 — Let the scheduler generate recurring occurrences without re-signing.

### Non-goals
- NG1 — One-time redemption (see `LnrSmRedeemOt`).
- NG2 — Cancelling a recurring redemption (see `LnrRemoveRecRedemption`).
- NG3 — Subscription / switch / transfer.

---

## 4. Personas & roles

| Role | Involvement |
|---|---|
| **client** | Requests redemption (`reqRedeem`, `cl-10`, OTP); signs the contract (`signRedeem` wet-ink / `signRedeemInApp` OTP, `cl-12`); participates in review (`cl-13`). |
| **admin** (LYNEAR) | Generates contract (`genContrctRedeem`, `cl-11`), reviews (`signReviewRedeem`, `cl-13`), confirms (`confmRedeem`, `cl-14`, `SA_AUTHORIZE_MANDATE`). |

---

## 5. User stories

- **US1** — *As an individual client*, I want to set up a recurring redemption quickly, with just OTP and LYNEAR confirmation.
- **US2** — *As a corporate/trust/joint client*, I want to sign a redemption contract (my chosen method) before it's confirmed.
- **US3** — *As a LYNEAR admin*, I want to generate the contract, track signatures, and confirm the mandate.
- **US4** — *As operations*, I want recurring occurrences to run without re-signing the contract each time.

---

## 6. Workflow steps (as-built from `LnrSmRedeem.yml`)

| Sort | Step | Title | Role | Applies to |
|---|---|---|---|---|
| 1 | `reqRedeem` | Redeem | client, admin | all (OTP-gated; `skipOtpForNonIndividual`, `otpForPrimaryAccountHolder`) |
| 2 | `genContrctRedeem` | Generate Contract | client, admin | non-individual + `isRecRedemptionRegular` |
| 3 | `signRedeem` | Signature(s) | client | non-individual, wet-ink |
| 4 | `signRedeemInApp` | Signature(s) | client | non-individual, in-app OTP |
| 5 | `signReviewRedeem` | Review | admin, client | non-individual, not in-app |
| 6 | `confmRedeem` | Confirmation (LYNEAR) | admin | all (mandate authorization) |

### 6.1 Branching

- **Individual account** → `reqRedeem` → `confmRedeem` (no signing). `confmRedeem.enable` includes `(reqRedeem && isIndividualAccount)`.
- **Non-individual + regular mandate** → `reqRedeem` → `genContrctRedeem` → sign (wet-ink `signRedeem` / in-app `signRedeemInApp`) → `signReviewRedeem` → `confmRedeem`.
- **Scheduler occurrence** (`!isRecRedemptionRegular`) → `reqRedeem` → `confmRedeem` directly (contract signed once with the parent mandate).
- Signing method is driven by `is_in_app` / `is_wet_ink` / `is_docusign`; DocuSign path uses `genContrctRedeem` envelope (`signStep: signReviewRedeem`) + review.

### 6.2 Contract & signing

`genContrctRedeem` `SA_UPDATE` generates the `RedemptionContract` and (for electronic) sends a DocuSign envelope. `signRedeem` is wet-ink upload+proceed (`WET_INK`); `signRedeemInApp` is in-app authorize with **mandatory OTP** and mandatory-approver check (criteria from `signatories.RedemptionContract.requiredSignatoryCount` / `mandatorySignatoryList.rejectSignatoriesAmount`). `signReviewRedeem` tracks signing (`SA_DOC_SIGN`, preselected client+admin) and proceeds on `SIGN_COMPLETE`.

---

## 7. Functional requirements

- **FR1** — Request captures redemption details; proceed requires OTP verification (`DATA_PROCEED`, `requireOTPVerification`), with `skipOtpForNonIndividual` and `otpForPrimaryAccountHolder` rules.
- **FR2** — Individual accounts skip the entire signing branch and go to confirmation.
- **FR3** — Non-individual regular mandates generate a `RedemptionContract` and route through the chosen signing method.
- **FR4** — In-app signing requires OTP and satisfies the signatory approve/reject criteria.
- **FR5** — Review completes on `SIGN_COMPLETE`; confirmation authorizes the mandate (`SA_AUTHORIZE_MANDATE`, formType `REDEMPTION`, 1/1).
- **FR6** — Scheduler occurrences (`!isRecRedemptionRegular`) skip signing.
- **FR7** — Available only when `isAccountOpenActive == false`.

---

## 8. Business rules & invariants

| ID | Rule |
|---|---|
| INV1 | Non-individual regular redemption mandates require a signed contract; individual accounts do not. |
| INV2 | Exactly one signing method (`is_in_app`/`is_wet_ink`/`is_docusign`) drives the sign branch. |
| INV3 | Missing account-type flags fail safe: `!isIndividualAccount` forces the contract path rather than skipping signing. |
| INV4 | Scheduler occurrences never re-sign (parent-mandate contract stands). |
| INV5 | Redemption is finalized only by LYNEAR mandate authorization. |
| INV6 | Request requires OTP (with the non-individual / primary-holder rules). |

---

## 9. Notifications & audit

- `reqRedeem` → `N-R-14`; `N-R-18` (`!isRecRedemptionRegular || (isIndividualAccount && isRecRedemptionRegular)`); `N-R-15` (`!isIndividualAccount && isRecRedemptionRegular`); audit `ATA_REQUEST_SM_REDEEM_REGULAR`.
- `genContrctRedeem` → `N-R-16`; audit `ATA_GENERATE_CONTRACT_SM_REDEEM_REGULAR`.
- `signRedeem` → `N96` (upload); audit `ATA_REDEEM_SIGNED_CLIENT_REGULAR`.
- `signRedeemInApp` → `N254`; audit `ATA_REDEEM_APPROVED_CLIENT_REGULAR`.
- `signReviewRedeem` → `N-R-18`, `N-R-19`; audit `ATA_SIGNED_CONTRACT_SM_REDEEM_REGULAR`, `ATA_REVIEW_SM_REDEEM_REGULAR`.
- `confmRedeem` (approve) → `N-R-17`; audit `ATA_CONFIRM_SM_REDEEM_REGULAR`.
- Assignment → `N34`/`N53`; comments → `N178`/`N174`.

---

## 10. Data model & state

- **`WORKFLOW_DATA`** — redemption `formData`, `RedemptionContract` documents, `signatories`, `mandatorySignatoryList`.
- **State** — ENTITY `isAccountOpenActive`, `isIndividualAccount`/`isCorporateAccount`/`isTrustAccount`/`isJointAccount`, `isRecRedemptionRegular`, `is_in_app`/`is_wet_ink`/`is_docusign`.
- **`transaction_status` (Aurora)** — fund-level redemption transactions + `wf_completed` lifecycle.

---

## 11. UX requirements

- **UX1** — Redemption request with OTP verification.
- **UX2** — Signing UI per method (wet-ink upload / in-app OTP approval / DocuSign) for non-individual accounts.
- **UX3** — Review/signature-status screen; LYNEAR confirmation with approve/reject.
- **UX4** — Individual accounts see a shortened flow (request → confirmation).

---

## 12. Non-functional requirements

- **NFR1** — Reuses the account-opening contract/signing/DocuSign machinery for `RedemptionContract`.
- **NFR2 (Fail-safe)** — Missing type flags force the signing path.
- **NFR3 (Security)** — OTP at request and in-app signing.
- **NFR4 (Auditability)** — Every material step audited (`*_REGULAR` actions).

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| Individual account | No signing; request → confirmation. |
| Scheduler occurrence | Skips signing (parent contract). |
| Missing account-type flags | Forced onto contract/signing path (fail safe). |
| Reject at in-app/review | Rolls back per `dependencyConfig`. |
| Account still opening | Not available. |

---

## 14. Acceptance criteria

- [ ] AC1 — Individual recurring redemption: request (OTP) → confirmation; no signing steps shown.
- [ ] AC2 — Non-individual: contract generated, signed by chosen method, reviewed, confirmed.
- [ ] AC3 — In-app signing requires OTP and honours signatory criteria.
- [ ] AC4 — Scheduler occurrences skip signing.
- [ ] AC5 — Confirmation authorizes the mandate; `N-R-17` fires on approve.
- [ ] AC6 — `transaction_status` rows reflect the redemption lifecycle.

---

## 15. Rollout / operations

- Seed claims `cl-10`…`cl-14` and codes `N-R-14`…`N-R-19` (+ `N96`/`N254`).
- Seed config; ensure DocuSign integration + the recurring scheduler emit `LnrSmRedeem` triggers.

---

## 16. Open items & future considerations

- **O1** — Recurring draft doc predates the shipped config; YAML authoritative.
- **O2** — `transaction_status` `wf_completed` behaviour is shared across `Sm*`/transfer workflows.

---

## 17. Traceability (as-built)

| Area | Implementation |
|---|---|
| Workflow definition | `workflowConfigs/LYNEAR/LnrSmRedeem.yml` |
| Contract generation / DocuSign | `genContrctRedeem` `SA_UPDATE` (generate + envelope) |
| Signing | `signRedeem` (WET_INK), `signRedeemInApp` (in-app OTP), `signReviewRedeem` (SIGN_COMPLETE) |
| Mandate confirmation | `confmRedeem` `SA_AUTHORIZE_MANDATE` (formType `REDEMPTION`) |
| Transaction tracking | Aurora `transaction_status` (see `TRANSACTION-STATUS-IMPLEMENTATION-PLAN`) |
| Recurring occurrences | scheduler → `LnrSmRedeem` triggers (`!isRecRedemptionRegular` skips signing) |
