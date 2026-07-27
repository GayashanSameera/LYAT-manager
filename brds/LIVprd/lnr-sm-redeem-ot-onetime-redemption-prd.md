# PRD — One-Time Redemption Workflow (`LnrSmRedeemOt`)

| | |
|---|---|
| **Workflow key** | `LnrSmRedeemOt` |
| **Title** | Redemption |
| **Workflow type** | `SCHEME` · product `LYNEAR_SM` |
| **Status** | ✅ Shipped (as-built PRD, authored 2026-07-23) |
| **Product area** | Strategy transactions → one-time (ad-hoc) redemption from funds |
| **Primary services** | `workflow-management`, `scheme-service`, `file-manager`, `generate`, DocuSign, `notification`, `auditTrail`, `web` |
| **Config (source of truth)** | `micro-services/workflow-management/src/assets/workflowConfigs/LYNEAR/LnrSmRedeemOt.yml` |
| **Reconciliation docs** | [subscription-redemption-flow-implementation-plan.md](../implementation/subscription-redemption-flow-implementation-plan.md), [amount-in-lkr-calculation-implementation-plan.md](../implementation/amount-in-lkr-calculation-implementation-plan.md), [onetime-request-expiry-implementation-plan.md](../implementation/onetime-request-expiry-implementation-plan.md), [TRANSACTION-STATUS-IMPLEMENTATION-PLAN.md](../implementation/TRANSACTION-STATUS-IMPLEMENTATION-PLAN.md) |
| **Sibling** | [lnr-sm-redeem-recurring-redemption-prd.md](./lnr-sm-redeem-recurring-redemption-prd.md) (recurring variant) |

> **Documentation note (reconciliation):** same 6-step shape as the recurring variant, but keyed off account type directly (not `isRecRedemptionRegular`), with an **abortable section** covering the full downstream chain, and non-`REGULAR` audit actions. YAML is authoritative.

---

## 1. Summary

`LnrSmRedeemOt` is the strategy-level workflow for a **single, ad-hoc redemption** from a strategy's funds. Individual accounts go straight from an OTP-verified request to LYNEAR confirmation; corporate/trust/joint accounts must generate and sign a redemption contract (wet-ink / in-app OTP / DocuSign), then have it reviewed, before LYNEAR confirmation. The request and its downstream steps are **abortable**.

---

## 2. Background & context

- `SCHEME`-type, product `LYNEAR_SM`, gated `!isAccountOpenActive`.
- The signing branch keys on the account-type flags directly (`isCorporateAccount || isTrustAccount || isJointAccount`) rather than `isRecRedemptionRegular` — there are no recurring occurrences here.
- Fund-level transactions tracked in Aurora `transaction_status`. The `amount-in-lkr-calculation` doc covers LKR amount derivation used in redemption/switch.

---

## 3. Goals & non-goals

### Goals
- G1 — Let a client make a one-time redemption from their strategy's funds, OTP-verified.
- G2 — Require contract generation + signing for non-individual accounts; skip for individual.
- G3 — Support wet-ink / in-app OTP / DocuSign signing.
- G4 — Require LYNEAR confirmation to finalize; support aborting.

### Non-goals
- NG1 — Recurring redemption (see `LnrSmRedeem`).
- NG2 — Subscription / switch / transfer.

---

## 4. Personas & roles

Same role/claim model as the recurring variant: **client** requests (`cl-10`, OTP), signs (`cl-12`), reviews (`cl-13`); **admin** generates contract (`cl-11`), reviews (`cl-13`), confirms (`cl-14`, `SA_AUTHORIZE_MANDATE`).

---

## 5. User stories

- **US1** — *As an individual client*, I want a quick one-time redemption (OTP + confirmation).
- **US2** — *As a corporate/trust/joint client*, I want to sign a redemption contract before it's confirmed.
- **US3** — *As a LYNEAR admin*, I want to generate the contract, track signatures, and confirm.
- **US4** — *As a client*, I want to abort a pending one-time redemption.

---

## 6. Workflow steps (as-built from `LnrSmRedeemOt.yml`)

| Sort | Step | Title | Role | Applies to |
|---|---|---|---|---|
| 1 | `reqRedeemOt` | Redeem | client, admin | all (OTP-gated) |
| 2 | `genContrctRedeemOt` | Generate Contract | client, admin | corporate/trust/joint |
| 3 | `signRedeemOt` | Signature(s) | client | non-individual, wet-ink |
| 4 | `signRedeemInAppOt` | Signature(s) | client | non-individual, in-app OTP |
| 5 | `signReviewRedeemOt` | Review | admin, client | non-individual, not in-app |
| 6 | `confmRedeemOt` | Confirmation (LYNEAR) | admin | all (mandate) |

### 6.1 Branching & abort

- **Individual** → `reqRedeemOt` → `confmRedeemOt` (confirmation enabled directly for non-corporate/trust/joint accounts).
- **Non-individual** → `reqRedeemOt` → `genContrctRedeemOt` → sign (`signRedeemOt` wet-ink / `signRedeemInAppOt` in-app) → `signReviewRedeemOt` → `confmRedeemOt`.
- **Abortable section** `reqRedeemOt` — abort rolls back the whole chain (`confmRedeemOt`, `genContrctRedeemOt`, `signRedeemOt`, `signRedeemInAppOt`, `signReviewRedeemOt`) to the start of the Redeem step; `allowVersionUpgrade: true`.

### 6.2 Contract & signing

Identical mechanics to the recurring variant but with one-time audit actions: `genContrctRedeemOt` `SA_UPDATE` generates `RedemptionContract` + DocuSign envelope (`signStep: signReviewRedeemOt`); `signRedeemOt` wet-ink; `signRedeemInAppOt` in-app OTP with mandatory-approver criteria; `signReviewRedeemOt` `SIGN_COMPLETE`.

---

## 7. Functional requirements

- **FR1** — Request captures redemption details; proceed requires OTP (`DATA_PROCEED`, `requireOTPVerification`).
- **FR2** — Individual accounts skip signing → confirmation; corporate/trust/joint generate + sign.
- **FR3** — All three signing methods supported; in-app requires OTP + signatory criteria.
- **FR4** — Confirmation authorizes the mandate (`SA_AUTHORIZE_MANDATE`, formType `REDEMPTION`, 1/1).
- **FR5** — The request and downstream steps are abortable, retaining entered details.
- **FR6** — Available only when `isAccountOpenActive == false`.

---

## 8. Business rules & invariants

| ID | Rule |
|---|---|
| INV1 | Non-individual one-time redemptions require a signed contract; individual do not. |
| INV2 | Exactly one signing method drives the sign branch. |
| INV3 | Abort rolls back the full downstream chain to the request step. |
| INV4 | Finalized only by LYNEAR mandate authorization. |
| INV5 | Request requires OTP. |

---

## 9. Notifications & audit

- `reqRedeemOt` → `N-R-14`; `N-R-18` (`isIndividualAccount`); `N-R-15` (`!isIndividualAccount`); audit `ATA_REQUEST_SM_REDEEM`.
- `genContrctRedeemOt` → `N-R-16`; audit `ATA_GENERATE_CONTRACT_SM_REDEEM`.
- `signRedeemOt` → `N96`; audit `ATA_REDEEM_SIGNED_CLIENT`.
- `signRedeemInAppOt` → `N254`; audit `ATA_REDEEM_APPROVED_CLIENT`.
- `signReviewRedeemOt` → `N-R-18`, `N-R-19`; audit `ATA_SIGNED_CONTRACT_SM_REDEEM`, `ATA_REVIEW_SM_REDEEM`.
- `confmRedeemOt` (approve) → `N-R-17`; audit `ATA_CONFIRM_SM_REDEEM`.
- Assignment → `N34`/`N53`; comments → `N178`/`N174`.

---

## 10. Data model & state

- **`WORKFLOW_DATA`** — one-time redemption `formData`, `RedemptionContract`, `signatories`, `mandatorySignatoryList`.
- **State** — ENTITY `isAccountOpenActive`, account-type flags, `is_in_app`/`is_wet_ink`/`is_docusign`.
- **`transaction_status` (Aurora)** — fund-level redemption transaction.

---

## 11. UX requirements

- **UX1** — Redemption request with OTP.
- **UX2** — Signing UI per method for non-individual accounts.
- **UX3** — Review/status; LYNEAR confirmation.
- **UX4** — Abort control; individual accounts see the short flow.

---

## 12. Non-functional requirements

- **NFR1** — Reuses opening contract/signing/DocuSign machinery for `RedemptionContract`.
- **NFR2 (Security)** — OTP at request and in-app signing.
- **NFR3 (Auditability)** — Every step audited.

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| Individual account | No signing; request → confirmation. |
| Abort mid-flow | Full chain rolled back to request; details retained. |
| Reject at in-app/review | Rolls back per `dependencyConfig`. |
| Account still opening | Not available. |
| (Proposed) request expiry | One-time requests may expire — see onetime-request-expiry doc. |

---

## 14. Acceptance criteria

- [ ] AC1 — Individual: request (OTP) → confirmation; no signing.
- [ ] AC2 — Non-individual: contract generated, signed (chosen method), reviewed, confirmed.
- [ ] AC3 — In-app signing requires OTP + signatory criteria.
- [ ] AC4 — Abort rolls back the full chain.
- [ ] AC5 — Confirmation authorizes the mandate; `N-R-17` on approve.
- [ ] AC6 — `transaction_status` reflects the redemption.

---

## 15. Rollout / operations

- Seed claims `cl-10`…`cl-14` and codes `N-R-14`…`N-R-19` (+ `N96`/`N254`).
- Seed config; ensure DocuSign integration.

---

## 16. Open items & future considerations

- **O1** — One-time request expiry (proposed) — onetime-request-expiry doc.
- **O2** — LKR amount derivation shared with switch — amount-in-lkr doc.

---

## 17. Traceability (as-built)

| Area | Implementation |
|---|---|
| Workflow definition | `workflowConfigs/LYNEAR/LnrSmRedeemOt.yml` |
| Contract / DocuSign | `genContrctRedeemOt` `SA_UPDATE` |
| Signing | `signRedeemOt` (WET_INK), `signRedeemInAppOt` (in-app OTP), `signReviewRedeemOt` (SIGN_COMPLETE) |
| Mandate confirmation | `confmRedeemOt` `SA_AUTHORIZE_MANDATE` (formType `REDEMPTION`) |
| Abort | `abortableSections.reqRedeemOt` (full downstream chain) |
| Transaction tracking | Aurora `transaction_status` |
