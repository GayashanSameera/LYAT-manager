# PRD — Account Opening Workflow (`LnrActOpn`)

| | |
|---|---|
| **Workflow key** | `LnrActOpn` |
| **Title** | Account Opening |
| **Workflow type** | `ACCOUNT` · product `LYNEAR_AM` |
| **Status** | ✅ Shipped (as-built PRD, authored 2026-07-23) |
| **Product area** | Account lifecycle → Opening a new investment account |
| **Primary services** | `workflow-management`, `scheme-service`, `scheme-features`, `file-manager`, `generate`, `notification`, `auditTrail`, `web`, `mobile` |
| **Config (source of truth)** | `micro-services/workflow-management/src/assets/workflowConfigs/LYNEAR/LnrActOpn.yml` |
| **Frontend** | `web/src/containers/account/updates/LnrActOpn/` (8 step folders), registered in `stepConfig.js` |
| **Related requirements** | [investor-authentication.md](../requirements/investor-authentication.md), [lynear-user-management.md](../requirements/lynear-user-management.md), [Lynear-workflow-management.md](../requirements/Lynear-workflow-management.md) |
| **Related implementation docs** | [account-user-kyc-comparison-implementation.md](../implementation/account-user-kyc-comparison-implementation.md), [workflow-configuration-guide.md](../implementation/workflow-configuration-guide.md), [account-details-update-dev-plans/00-shared-architecture.md](../account-details-update-dev-plans/00-shared-architecture.md) (LnrActOpn is the template that `LnrAccountDetails` clones) |
| **Sibling PRD** | [account-user-kyc-update-workflow-prd.md](./account-user-kyc-update-workflow-prd.md) |

> **Documentation note (reconciliation):** LnrActOpn had no single authoritative spec — its behaviour was spread across the workflow YAML, the KYC-comparison implementation doc, the generic workflow-config guide, and the account-details-update shared-architecture doc (which describes LnrActOpn only as the clone source). This PRD consolidates the **as-built** behaviour from those sources plus direct code verification. The referenced implementation docs were checked and found accurate as-built; no corrective edits were required (unlike the KYC-update guide, which was stale).

---

## 1. Summary

`LnrActOpn` is the end-to-end workflow by which a client opens a new Lynear investment account. It captures the account and KYC details, routes them through Lynear verification, generates and executes the account contract via the client's chosen signing method, and finally activates the account. The workflow is **account-type aware** (individual, joint, corporate, trust) and **signing-method aware** (in-app OTP approval, wet-ink, or electronic signature / DocuSign), branching its steps accordingly. Throughout, it drives notifications, audit-trail entries, document-directory state, and the `isAccountOpenActive` entity flag that gates the sibling account-update workflow.

---

## 2. Background & context

- An account is modelled in the workflow engine as an **entity** with a workflow-data record (`WORKFLOW_DATA`, DynamoDB) holding the step datasets, signatories, and documents. Enable/visible rules are evaluated against a **state registry** (DynamoDB) keyed `{entityId}_{attribute}`.
- KYC for each holder is stored in `ACCOUNT_USER_KYC` (`scheme-features`) — one record per (`AccountId`, `UserEmail`), `Status` `P`→`A`. See the KYC sibling PRD for the full data model.
- The account record itself (name, service level, relationship managers, status) lives in Aurora, owned by `scheme-service`.
- `LnrActOpn` is the **template** the account-update workflow (`LnrAccountDetails`) was cloned from; the two share step shape, step-action hooks (via shared named functions), and templates. Changes here ripple to that clone.

---

## 3. Goals & non-goals

### Goals
- G1 — Let a client submit a complete, account-type-correct account-opening request (account details, KYC, strategy, signatories).
- G2 — For corporate/trust accounts, require authorised-signatory approval before Lynear verification.
- G3 — Give Lynear a verification step with a field-level KYC change comparison and approve/reject control.
- G4 — Generate the account contract and execute it through the client's selected signing method (in-app OTP / wet-ink / DocuSign).
- G5 — Activate the account on completion: set status active, approve KYC/verification documents in the document directory, and flip `isAccountOpenActive` to false.
- G6 — Emit the correct notifications and audit-trail actions at every step; support save-as-draft and abort/rollback.

### Non-goals
- NG1 — Account **detail updates** after opening (covered by `LnrAccountDetails`).
- NG2 — Subscriptions/redemptions/switches/transfers (separate `Sm*` / transfer workflows).
- NG3 — The mechanics of KYC comparison internals (see the KYC sibling PRD).

---

## 4. Personas & roles

| Role (YAML `enabledRoles`) | Involvement |
|---|---|
| **client** (investor) | Submits the request (`reqActOpn`), signs/approves the contract (`signActOpn` / `signActOpnInApp`), participates in signature review. Corporate/trust authorised signatories approve at `authSignAprvActOpn`. |
| **admin** (Lynear) | Verifies (`vrfyActOpn`), generates the contract (`genContrctActOpn`), reviews signature status (`signReviewActOpn`), and activates the account (`activeAccActOpn`). |

Claims `cl-1`…`cl-7` scope which role/party can perform each step action.

---

## 5. User stories

- **US1** — *As a client*, I want to open a new account by entering my account, KYC, and strategy details in one guided flow, so I can start investing.
- **US2** — *As a corporate/trust client*, I want authorised signatories to approve the request before Lynear reviews it, so governance requirements are met.
- **US3** — *As a Lynear reviewer*, I want to verify the submission and see exactly what KYC fields changed vs. the applicant's last approved KYC, so I can approve confidently.
- **US4** — *As a client*, I want to choose how I execute the contract (in-app approval with OTP, wet-ink upload, or electronic signature), so I can use whichever method suits me.
- **US5** — *As a Lynear operator*, I want the account to activate automatically once the contract is executed, with all verification documents marked approved, so the account is ready to use.
- **US6** — *As a client*, I want to save my request as a draft and come back later without losing data.
- **US7** — *As either party*, I want a rejection at verification or signature review to roll the workflow back to the right step so the issue can be fixed and resubmitted.

---

## 6. Workflow steps (as-built from `LnrActOpn.yml`)

| Sort | Step key | Title | Role | Enable condition (summary) | Key step actions |
|---|---|---|---|---|---|
| 1 | `reqActOpn` | Request Account | client, admin | always enabled | `SA_ASSIGNEE`, `SA_DATA_CHANGE` (draft), `SA_PROCEED` |
| 2 | `authSignAprvActOpn` | Authorised Signatory Approval | client | `reqActOpn` complete **and** (corporate **or** trust) | `SA_AUTHORIZE` (TRUSTEE form, approve/reject 1), `SA_COMMENT` |
| 3 | `vrfyActOpn` | Verification (Lynear) | admin | request complete (individual/joint) **or** auth-approval complete (corp/trust) | `SA_AUTHORIZE` (approve/reject 1), `SA_COMMENT` |
| 4 | `genContrctActOpn` | Generate Contract (Lynear) | admin | `vrfyActOpn` complete **and not** in-app | `SA_ASSIGNEE`, `SA_UPDATE` (generate contract + DocuSign envelope), `SA_DOC_UPLOAD` |
| 5 | `signActOpn` | Signature(s) | client | `genContrctActOpn` complete **and** wet-ink (`!is_in_app && !is_docusign && is_wet_ink`) | `SA_PROCEED` (WET_INK), `SA_DOC_UPLOAD` |
| 6 | `signActOpnInApp` | Approval | client | in-app (`is_in_app && !is_docusign && !is_wet_ink`) after `vrfyActOpn` | `SA_AUTHORIZE` (signatory-based, **OTP required**), `SA_COMMENT` |
| 7 | `signReviewActOpn` | Signature Status | admin, client | `genContrctActOpn` or `signActOpnInApp` complete, **not** in-app | `SA_ASSIGNEE`, `SA_DOC_SIGN`, `SA_PROCEED` (SIGN_COMPLETE) |
| 8 | `activeAccActOpn` | Activate Account (Lynear) | admin | `signReviewActOpn` or `signActOpnInApp` complete | `SA_ASSIGNEE`, `SA_DATA_CHANGE`, `SA_ACTIVE_MANDATE` |

### 6.1 Branching logic

- **Account-type branch** — `authSignAprvActOpn` is enabled/visible only for corporate/trust (`isCorporateAccount || isTrustAccount`). Individual/joint skip straight from request to verification.
- **Signing-method branch** — driven by state-registry booleans `is_in_app`, `is_wet_ink`, `is_docusign` (exactly one true):
  - **In-app** → `signActOpnInApp` (OTP-gated authorize); `genContrctActOpn`/`signActOpn`/`signReviewActOpn` are hidden.
  - **Wet-ink** → `genContrctActOpn` → `signActOpn` (upload signed contract) → `signReviewActOpn`.
  - **DocuSign / electronic** → `genContrctActOpn` sends the envelope; `signReviewActOpn` tracks execution; `signActOpn` (wet-ink) is skipped.

### 6.2 Data flow (`shScript.next.cp` copies)

- `reqActOpn` copies `formData` forward to `authSignAprvActOpn`, `vrfyActOpn`, `activeAccActOpn`, `signActOpnInApp`, and `signatories` to `vrfyActOpn`.
- `vrfyActOpn` copies `signatories` forward to all signing/activation steps.
- `genContrctActOpn` copies `documents` to `signActOpn` and `signReviewActOpn`.
- `signActOpn` / `signActOpnInApp` copy `signatories` to `signReviewActOpn`.

### 6.3 Backend hook points (as-built)

| Moment | File | Behaviour |
|---|---|---|
| `reqActOpn` `SA_PROCEED` preHook | `stepActions/saProceed/preHook.js:1396` (shared, branches on `isAccountUpdate=false`) | Provision new signatory users + Trustee-group claims; **stage KYC** via `syncAccountUserKycPendingAsync` (`Status P`). |
| `reqActOpn` `SA_PROCEED` postHook | `stepActions/saProceed/postHook.js` | Write signing-state registry (`{entityId}_is_in_app`/`_is_wet_ink`/`_is_docusign`) via `setSigningState`; set notification flags (`isAuthSignAprvActOpnEnabled`, `isVrfyActOpnEnabled`). |
| `vrfyActOpn` `SA_AUTHORIZE` preHook | `stepActions/saAuthorize/preHook.js:161` | On approve, **approve KYC** via `approveAccountUserKycAsync` (`Status A`). |
| `genContrctActOpn` `SA_UPDATE` | contract generation + `file-manager`/DocuSign | Generate `AccountContract`, send DocuSign envelope (`signStep: signReviewActOpn`, client signOrder 1). |
| `activeAccActOpn` `SA_ACTIVE_MANDATE` | `stepActions/saActiveMandate/*` | Set entity `status: A`; write `activationCode` from `activationForm.accountId`; set `isAccountOpenActive=false`; mark KYC/verification documents **Approved** in the document directory. |

---

## 7. Functional requirements

### 7.1 Request (`reqActOpn`)
- **FR1** — The request form is account-type specific: individual/joint capture holders under `kyc_details_form.accountHolders[]`; corporate/trust capture under `kyc_details_form.individualKyc[]` plus `corporate_kyc_details_form` / `trust_kyc_details_form`, and resolution/board documents (`trust_resolution_form`, `board_resolution_form`).
- **FR2** — On proceed, each holder's KYC is staged into `ACCOUNT_USER_KYC` with `Status P`; new signatory users are provisioned (user record + Trustee-group claims) so they can act on later steps.
- **FR3** — The client's signing method (in-app / wet-ink / DocuSign) is captured and written to the state registry, determining the downstream branch.
- **FR4** — Save-as-draft (`SA_DATA_CHANGE`) persists partial data keyed by entity+step and supports resume.
- **FR5** — Proceed emits request notifications (`N-R-1`; `N-R-2` when auth-approval required; `N-R-3` when verification enabled) and audit `ATA_REQUEST_ACCOUNT_OPENING`.

### 7.2 Authorised signatory approval (`authSignAprvActOpn`, corporate/trust)
- **FR6** — Enabled only for corporate/trust; requires at least one authorised corporate representative to approve (`SA_AUTHORIZE`, TRUSTEE form, approve criteria 1 / reject criteria 1).
- **FR7** — Approval/rejection drives notifications (`N-R-4`; `N-R-3` on approve) and audit `ATA_AUTHORIZED_SIGNATORIES_SINGED_CLIENT`. Comments supported (`SA_COMMENT`, `N174`).
- **FR8** — Rejection rolls `reqActOpn` back (dependencyConfig: `datasetStatus 'P'`).

### 7.3 Verification (`vrfyActOpn`, Lynear)
- **FR9** — Lynear approves or rejects (`SA_AUTHORIZE`, approve/reject criteria 1).
- **FR10** — A **KYC Details Comparison** tab shows, per holder, only fields changed vs. the holder's most recent approved KYC on any account (`GET /tpip/v2/account-user-kyc/{accountId}/changes`). Holders with no prior approved record, or no changes, are omitted.
- **FR11** — On approve, KYC records for the account are set to `Status A`; the approved form/signatories are preserved into `ActivatedSchemeDataset`.
- **FR12** — Notifications: `N-R-5`; `N-R-6` (approve, not in-app); `N-R-7` (approve, in-app). Audit `ATA_AUTHORIZED_SIGNATORIES_APPROVED_LYNEAR`. Rejection rolls back request (and auth-approval for corp/trust).

### 7.4 Contract generation (`genContrctActOpn`, non-in-app)
- **FR13** — Generates the `AccountContract` document, updates the document directory to `Pending`, and (for electronic signing) sends a DocuSign envelope with `signStep: signReviewActOpn` and client sign order 1.
- **FR14** — Supports manual contract upload (`SA_DOC_UPLOAD`). Audit `ATA_GENERATE_CONTRACT_DOCUMENT`; notification `N-R-7`.

### 7.5 Signature — wet-ink (`signActOpn`)
- **FR15** — Client uploads the signed contract and proceeds (`SA_PROCEED`, `proceedType: WET_INK`, signatoryPath `signatories.AccountContract`, signatoryType client). Notification `N96` on upload; audit `ATA_AUTHORIZED_SIGNATORIES_APPROVED_CLIENT`.

### 7.6 Signature — in-app (`signActOpnInApp`)
- **FR16** — Client approves in-app with **mandatory OTP verification** (`requireOTPVerification: true`). Approve/reject criteria are signatory-driven (`signatories.AccountContract.requiredSignatoryCount` / `mandatorySignatoryList.rejectSignatoriesAmount`), with mandatory-approver checking.
- **FR17** — Notification `N254`; audit `ATA_OPENING_DOCUMENT_CLIENT`. Rejection rolls back request/verification/auth-approval.

### 7.7 Signature review / status (`signReviewActOpn`, non-in-app)
- **FR18** — Tracks document signing state (`SA_DOC_SIGN`, preselected client + admin signers); proceeds when signing completes (`SA_PROCEED`, `proceedType: SIGN_COMPLETE`). Notifications `N-R-8`, `N-R-9`; audit `ATA_LU_ON_CONTRACT_DOCUMENT_EXECUTION_STATE_CHANGE`, `ATA_STEP_ACTION_PROCEED_WORKFLOW`.

### 7.8 Activation (`activeAccActOpn`, Lynear)
- **FR19** — `SA_ACTIVE_MANDATE` sets entity `status: A`, writes `activationCode` from `formData.activationForm.accountId`, and sets state `isAccountOpenActive = false` (which makes `LnrAccountDetails` available for the account).
- **FR20** — Marks all KYC/verification documents **Approved** in the document directory: per-holder `identityVerificationDoc`, `bankAccountVerificationDoc`, `addressVerificationDoc` (recursing `accountHolders` and `individualKyc`), plus corporate/trust `sourceOfFunds`, `entityVerificationDoc`, `trustResolutionDoc`, and board-resolution `supportingDoc`.
- **FR21** — Notification `N-R-10`; audit `ATA_ACTIVE_ACCOUNT`.

### 7.9 Cross-cutting
- **FR22** — Every step assignable (`SA_ASSIGNEE`) emits `N34` (new assignee) / `N53` (previous assignee) and audit `ATA_ON_ASSIGN_USER_TO_STEP`.
- **FR23** — Rejections roll back per each step's `dependencyConfig` (dataset status `P`/`R`/`C`).

---

## 8. Business rules & invariants

| ID | Rule |
|---|---|
| INV1 | The workflow is visible only while `isAccountOpenActive == true`; activation sets it false, permanently ending opening for that account and enabling `LnrAccountDetails`. |
| INV2 | Exactly one signing-method flag (`is_in_app` / `is_wet_ink` / `is_docusign`) is true; the step branch is deterministic from it. |
| INV3 | `authSignAprvActOpn` exists only for corporate/trust; individual/joint never see it. |
| INV4 | KYC is `P` from request until Lynear verification, then `A`; documents are only marked Approved at activation. |
| INV5 | Signatory provisioning happens at the request step so later approve/sign steps have valid actors. |
| INV6 | Abort from `reqActOpn` rolls back the entire downstream chain (see §10). |

---

## 9. Data model & state

- **`WORKFLOW_DATA` (DynamoDB)** — per-entity workflow record: step datasets (`formData` per step), `signatories`, `documents`; step keys embedded in the primary key.
- **State registry (DynamoDB)** — `{entityId}_isAccountOpenActive`, `{entityId}_is_in_app` / `_is_wet_ink` / `_is_docusign`, plus notification flags (`isAuthSignAprvActOpnEnabled`, `isVrfyActOpnEnabled`).
- **`ACCOUNT_USER_KYC` (DynamoDB, scheme-features)** — one record per (`AccountId`, `UserEmail`); `Status` `P`→`A`; GSI `ACCOUNT_USER_KYC_EMAIL_INDEX` for cross-account approved lookups.
- **Account entity (Aurora, scheme-service)** — `accountName`, service level, relationship managers, `status` (`A` on activation), `activationCode`.
- **`ActivatedSchemeDataset`** — the preserved opening snapshot (`formData` + `signatories`), later read by `LnrAccountDetails` via `initialDataConfig`.
- **Document directory** — contract + verification documents with display status `Pending` → `Approved`.

---

## 10. Abort & rollback

`abortableSections` defines one abortable section anchored on `reqActOpn`:
- **Pending step:** `reqActOpn`.
- **Abort steps (rolled back):** `authSignAprvActOpn`, `vrfyActOpn`, `genContrctActOpn`, `signActOpn`, `signActOpnInApp`, `signReviewActOpn`, `activeAccActOpn`.
- `allowVersionUpgrade: true` — abort supports config version upgrade.
- Aborting returns the request to the start of the "Request a Opening Account" step.

Per-step `dependencyConfig` handles targeted rejections (e.g. reject at verification → request back to `P`; reject at review → prior signing step back).

---

## 11. UX requirements

- **UX1** — The workflow renders as a left-panel step list under **Accounts**, role-filtered (client sees request/sign steps; admin sees verify/generate/review/activate).
- **UX2** — The request step is a tabbed form (account details, KYC, strategy, signatories) whose tabs/fields vary by account type.
- **UX3** — The verification step includes the read-only KYC comparison tab (changed fields only, file values shown via the inline file viewer).
- **UX4** — The signing step shown depends on the chosen method (wet-ink upload / in-app OTP approval / DocuSign status).
- **UX5** — The activation step shows the account summary, service level, and relationship-manager assignment.
- **UX6** — Save-as-draft is available on the request step.

---

## 12. Non-functional requirements

- **NFR1 (Consistency)** — Signing state, notification flags, and KYC status are written via shared, workflow-aware helpers reused by `LnrAccountDetails` (no duplication).
- **NFR2 (Reliability)** — KYC side-effects (stage/approve) are non-blocking (`Promise.allSettled` + try/catch); a KYC hiccup never blocks the workflow transition.
- **NFR3 (Security)** — In-app signing requires OTP; role/claim gating enforced per step action; document access via signed URLs (`file-manager`).
- **NFR4 (Auditability)** — Every material action writes an audit-trail entry (`ATA_*`) in the scheme domain.
- **NFR5 (Config-driven)** — Behaviour is defined in versioned YAML seeded to S3+DynamoDB; changes require a version bump and re-seed.

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| Corporate/trust with no authorised signatory approval | Verification is gated until `authSignAprvActOpn` completes. |
| Returning applicant (KYC previously approved elsewhere) | Verification comparison shows only changed fields vs. their last approved KYC on any account. |
| Signing method changed intent | Not applicable mid-flow — the branch is fixed by the state flag written at request; a change requires abort/restart. |
| Rejection at verification | Rolls the request back to `P`; client edits and resubmits (fields pre-populated). |
| Draft abandoned | Persisted draft can be resumed; no KYC/state side-effects until proceed. |
| Abort after contract generated | Entire downstream chain rolled back to request start. |

---

## 14. Acceptance criteria

- [ ] AC1 — Individual/joint opening skips `authSignAprvActOpn`; corporate/trust requires it before verification.
- [ ] AC2 — KYC is `P` after request, `A` after verification approval; documents `Approved` only after activation.
- [ ] AC3 — Each signing method routes to the correct step(s): in-app→`signActOpnInApp` (OTP), wet-ink→`signActOpn`+`signReviewActOpn`, DocuSign→`genContrctActOpn` envelope + `signReviewActOpn`.
- [ ] AC4 — Verification KYC comparison shows changed fields only and omits holders with no prior approved record.
- [ ] AC5 — Activation sets status `A`, writes activation code, sets `isAccountOpenActive=false`, and marks all verification documents Approved.
- [ ] AC6 — After activation, `LnrAccountDetails` becomes available for the account.
- [ ] AC7 — Notifications and audit actions fire at each step per §7.
- [ ] AC8 — Abort from the request section rolls back all downstream steps.

---

## 15. Rollout / operations

- Config is served from S3 + DynamoDB (`WORKFLOW_CONFIGS_BUCKET`, `workflowConfigModel`); changes need a `version` bump and re-seed per environment.
- Notification codes (`N-R-1`…`N-R-10`, `N34`, `N53`, `N96`, `N174`, `N178`, `N254`) and audit actions (`ATA_*`) must exist in `notification` / `auditTrail`.
- No data migration; entity/state/KYC records are created organically per account.

---

## 16. Open items & future considerations

- **O1** — LnrActOpn shares step-action hooks with `LnrAccountDetails` via shared named functions; any change here must preserve both workflows' behaviour (regression-test the clone).
- **O2** — If additional account types are added, extend the request forms, the `authSignAprv*` gating, and the activation document-approval recursion accordingly.

---

## 17. Traceability (as-built)

| Area | Implementation |
|---|---|
| Workflow definition | `workflowConfigs/LYNEAR/LnrActOpn.yml` |
| Request provisioning + KYC staging | `stepActions/saProceed/preHook.js` (`reqActOpn` shared handler); `workflow-management/src/helpers/accountUserKycHelper.js#syncAccountUserKycPendingAsync` |
| Signing state + notification flags | `stepActions/saProceed/postHook.js`; `helpers/stepActionHelper.js#setSigningState` |
| Verification KYC approve + comparison | `stepActions/saAuthorize/preHook.js:161`; `scheme-features/src/handlers/accountUserKycHandler.js#getAccountUserKycChangesByAccountId`; `web/.../LnrActOpn/vrfyActOpn/components/KycDetailsComparisonTab.js` |
| Contract generation / DocuSign | `genContrctActOpn` `SA_UPDATE` (file-manager + generate services) |
| Activation | `stepActions/saActiveMandate/*` (status `A`, activation code, `isAccountOpenActive=false`, document approval) |
| Frontend steps | `web/src/containers/account/updates/LnrActOpn/` (8 folders); `stepConfig.js` (`LnrActOpn` block) |
