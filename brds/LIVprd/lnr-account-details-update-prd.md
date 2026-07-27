# PRD — Account Details Update Workflow (`LnrAccountDetails`)

| | |
|---|---|
| **Workflow key** | `LnrAccountDetails` |
| **Title** | Account Details |
| **Workflow type** | `ACCOUNT` · product `LYNEAR_AM` |
| **Status** | ✅ Shipped (as-built PRD, authored 2026-07-23) |
| **Product area** | Account lifecycle → Updating an existing account's details |
| **DRS reference** | 2.0 Investor Account Details Update · Navigation: **Accounts → Updates → Account Details** |
| **Primary services** | `workflow-management`, `scheme-service`, `scheme-features`, `file-manager`, `generate`, `notification`, `auditTrail`, `user-service`, `web`, `mobile` |
| **Config (source of truth)** | `micro-services/workflow-management/src/assets/workflowConfigs/LYNEAR/LnrAccountDetails.yml` |
| **Frontend** | `web/src/containers/account/updates/LnrAccountDetails/` (8 steps), registered in `stepConfig.js` |
| **Reconciliation docs** | [00-shared-architecture.md](../account-details-update-dev-plans/00-shared-architecture.md), [01–04 per-type plans](../account-details-update-dev-plans/), [05-step1-request-step-implementation.md](../account-details-update-dev-plans/05-step1-request-step-implementation.md), [06-activeAccActUpd-strategy-sync-plan.md](../account-details-update-dev-plans/06-activeAccActUpd-strategy-sync-plan.md) |
| **Parent template** | [lnr-act-opn-account-opening-prd.md](./lnr-act-opn-account-opening-prd.md) (this workflow is a clone of `LnrActOpn`) |
| **Sub-feature PRD** | [account-user-kyc-update-workflow-prd.md](./account-user-kyc-update-workflow-prd.md) (KYC staging/compare/promote) |

> **Documentation note (reconciliation):** the account-details-update dev plans were checked against the shipped code and found accurate as-built, **except** stale notification codes — the docs cited `N-R-11`/`N-R-2`/`N-R-3` for the request step while the shipped `LnrAccountDetails.yml` uses its own `N-R-30`…`N-R-40` series. Those references were corrected in `00-shared-architecture.md` (§5.4) and `05-step1-request-step-implementation.md` (§7.6, §8, and the §4.2 note). No other corrective edits were required.

---

## 1. Summary

`LnrAccountDetails` lets an **existing, active** account update its details (account info, KYC, signatories, bank details, relationship managers, service level) through the same 8-step, verified, signed, and activated flow as account opening — but with three critical differences: (1) the update is **staged** and does **not** alter the account's live/active data until the final mandate step, (2) the request form is **pre-populated** from the account's current active data, and (3) the client picks an **approval method for this update** independent of the method used at opening. It is available only when the account is no longer in opening (`!isAccountOpenActive`).

It was built by cloning `LnrActOpn` (frontend step components, backend step-action hooks via shared named functions, and the YAML shape), then applying the update-specific behaviour. Because the hooks are shared, correctness of both workflows is coupled.

---

## 2. Background & context

- The account-open workflow (`LnrActOpn`) preserves its final snapshot into `scheme.ActivatedSchemeDataset` and sets `isAccountOpenActive = false` on activation. That flag is the gate that makes `LnrAccountDetails` visible.
- The workflow engine natively keeps step data in `WORKFLOW_DATA` (`PrimaryKey = {entityId}-{workflowId}-{stepId}`) and only writes the account's **active** dataset at the mandate step via declarative `preserve` blocks executed by `stepActionHelper.preserveData()`. This is what makes "temporary until mandate" hold — the step-1 work was mainly **removing** opening-only active-data writes that the update flow must not do.
- KYC uses the dual-payload model (`PendingKycData` staged at request, promoted at mandate) — see the sub-feature PRD.

---

## 3. Goals & non-goals

### Goals
- G1 — Let a client update an active account's details without affecting the live account until the update is fully approved and activated.
- G2 — Pre-populate the update form with the account's current active data (edit-in-place UX).
- G3 — Let the client choose an approval method for this update (same as opening's, or a different one), stored in an update-scoped signing state.
- G4 — Provide Lynear verification with a KYC change comparison (new submission vs. currently-approved).
- G5 — On completion, apply all changes atomically at the mandate step: active dataset, primary holder, KYC promotion, and **strategy-level** dataset/primary-email sync.
- G6 — Provision newly-added signatories immediately (so they can act in this workflow) without revoking anyone's access mid-flight.

### Non-goals
- NG1 — Changing the **account type** (not editable in an update).
- NG2 — Fresh account provisioning / activation-code generation (this reuses the existing account and its activation code).
- NG3 — Strategy-level operations themselves (subscriptions/redemptions/switches are separate workflows; this only re-syncs strategy *activated datasets* after an account update).

---

## 4. Personas & roles

Same role model as opening: **client** submits/updates, signs/approves; **admin** (Lynear) verifies, generates the update document, reviews signatures, and activates. Corporate/trust authorised signatories approve at `authSignAprvActUpd`. Newly-added signatories are provisioned at step 1 (user + Trustee-group claims) so they can participate.

---

## 5. User stories

- **US1** — *As a client*, I want to open the update form already filled with my current account details, so I only change what's different.
- **US2** — *As a client*, my account must keep working normally while my update is being reviewed and signed.
- **US3** — *As a client*, I want to choose whether this update uses my existing approval method or a different one.
- **US4** — *As a Lynear reviewer*, I want to see exactly which KYC fields changed vs. the currently-approved data before I approve.
- **US5** — *As a client adding a new signatory*, I want them to get access immediately so they can approve/sign this update — without disturbing existing users.
- **US6** — *As a Lynear operator*, when the update completes I want every change (account fields, primary holder, KYC, and each strategy's copies) applied consistently.
- **US7** — *As a client*, if I abandon the update, my live account and its approved KYC must be left exactly as they were.

---

## 6. Workflow steps (as-built from `LnrAccountDetails.yml`)

Mirrors `LnrActOpn` step-for-step with `*ActUpd` keys. Enable/visible gate: `!isAccountOpenActive`.

| Sort | Step key | Title | Role | Key difference from opening |
|---|---|---|---|---|
| 1 | `reqActUpd` | Update Details | client, admin | `initialDataConfig` pre-fills from active dataset; approval-method toggle; KYC **staged**; no active-data writes |
| 2 | `authSignAprvActUpd` | Authorised Signatory Approval | client | corporate/trust only — same logic as opening |
| 3 | `vrfyActUpd` | Verification (LYNEAR) | admin | KYC comparison in `mode=update` (staged vs. same-account approved); `preserve` blocks collected for mandate |
| 4 | `genContrctActUpd` | Generate Account Update Document (LYNEAR) | admin | gated on `is_accountUpdate_in_app` (update-scoped signing state) |
| 5 | `signActUpd` | Signature(s) | client | wet-ink branch on `is_accountUpdate_wet_ink` |
| 6 | `signActUpdInApp` | Signature(s) | client | in-app OTP branch on `is_accountUpdate_in_app` |
| 7 | `signReviewActUpd` | Signature Status | admin, client | DocuSign/review branch on `!is_accountUpdate_in_app` |
| 8 | `activeAccActUpd` | Update Details (LYNEAR) | admin | applies all deferred changes: active dataset, primary holder, KYC promote, strategy sync; validates (not generates) activation code |

### 6.1 Three functional differences from opening

1. **Approval-method toggle (step 1)** — a read-only display of the account's current approval method plus *"Would you like to use the same approval method to approve this Account Details Update?"* (Yes/No). "No" reveals an override dropdown (In-app / Electronic Signature / Wet Ink). Persisted as `account_details_form.accountUpdateSameApprovalMethod` / `accountUpdateSigningMethod`.
2. **Update-scoped signing state** — the request step writes `{accountId}_is_accountUpdate_in_app` / `_wet_ink` / `_docusign` (never the opening `is_*` rows), and the signing-branch steps gate on those. An account can hold a historical opening method and a different update method simultaneously.
3. **Trimmed last step** — `activeAccActUpd` removes fresh-provisioning / activation-code-entry components; the Account ID field is read-only (system-provided) and validated (must equal the live activation code), not generated.

### 6.2 Data lifecycle (temporary until mandate)

- Step actions persist only to `WORKFLOW_DATA`; nothing touches the account's active data before the mandate step.
- `reqActUpd` deliberately **skips** the opening-only active-data writes: `PrimaryAccountHolderEmail`, nickname sync, and stale-user removal are all deferred to mandate.
- KYC is **staged** (`syncAccountUserKycPendingUpdateAsync` → `PendingKycData`), leaving the approved record effective.
- New signatories **are** provisioned at step 1 (user + Trustee-group claims, additive) so they can sign later steps; the active signatory record is untouched until mandate.
- At `activeAccActUpd` `SA_ACTIVE_MANDATE`: `preserveData → updateMandateScheme` writes the active dataset; `applyPrimaryAccountHolderUpdate` applies a changed primary; `syncStrategyActivatedDatasets` refreshes each strategy scheme's `ActivatedSchemeDataset` (bankDetails / mandatorySignatoryList / signatories, read-merge-write) and `PrimaryAccountHolderEmail`; `promoteAccountUserKycUpdatesAsync` promotes staged KYC; documents are marked **Approved**.
- On **abort**, workflow data/state is deleted and `abortWFHooks.LnrAccountDetails` discards staged KYC — the active data was never modified.

### 6.3 Shared-hook reuse (no duplication)

Across all nine step-action hook files, each opening step handler is a **shared named function** (e.g. `reqActOpnSharedLogic`) referenced by both `LnrActOpn` and `LnrAccountDetails` in the dispatch object; the update passes `{ isAccountUpdate: true }` and the function branches only where the flows differ. Two historical bugs were fixed: duplicate `LnrAccountDetails` keys in the `saProceed` pre-hook and `saActiveMandate` post-hook dispatch objects (the later key silently shadowed the KYC-staging handler and ran opening logic, corrupting approved KYC).

---

## 7. Functional requirements

- **FR1** — The workflow is available only when `isAccountOpenActive == false`; it appears under Accounts → Updates → Account Details.
- **FR2** — `reqActUpd` pre-populates `formData` from `activatedSchemeDataset.formData` via `initialDataConfig` (`origin: SCHEME`).
- **FR3** — Step 1 makes **no** writes to the live account (nickname, primary holder, group removal all deferred); KYC is staged; new signatories are provisioned (additive).
- **FR4** — The approval-method toggle resolves the update signing method via `resolveSigningMethodValue` and `setSigningState` writes exactly one `{accountId}_is_accountUpdate_*` = true.
- **FR5** — `authSignAprvActUpd` gates verification for corporate/trust (client `SA_AUTHORIZE`, TRUSTEE form, approve/reject 1); individual/joint skip to verification.
- **FR6** — `vrfyActUpd` provides the KYC comparison in update mode (staged `PendingKycData` vs. same-account approved `KycData`; cross-account fallback for brand-new holders) and approve/reject; on approve the form/signatories are preserved for mandate.
- **FR7** — Signing branch routes by `is_accountUpdate_*`: in-app (OTP) → `signActUpdInApp`; wet-ink → `genContrctActUpd` + `signActUpd` + `signReviewActUpd`; DocuSign → `genContrctActUpd` envelope + `signReviewActUpd`.
- **FR8** — `activeAccActUpd` applies deferred live-data changes, promotes staged KYC, syncs strategy-level datasets + primary email, validates the read-only Account ID equals the live activation code (rejecting any other value with 400), and marks documents Approved.
- **FR9** — Save-as-draft works per step (entity+step keyed).
- **FR10** — Notifications use the `N-R-30`…`N-R-40` series (see §9); audit action `ATA_REQUEST_ACCOUNT_DETAILS` for the request.

---

## 8. Business rules & invariants

| ID | Rule |
|---|---|
| INV1 | The account's active data (`ActivatedSchemeDataset`), primary holder, KYC, and strategy copies are unchanged until `activeAccActUpd` completes. |
| INV2 | Exactly one `{accountId}_is_accountUpdate_*` flag is true; the opening `{accountId}_is_*` flags are never modified by this workflow. |
| INV3 | Adding/removing holders in the request does not change live access mid-flight: additions are provisioned (additive), removals are applied only at mandate. |
| INV4 | The Account ID is read-only and must equal the account's live activation code; it is validated, never regenerated. |
| INV5 | Only one update workflow per account is active at a time (workflow rules), so the single KYC pending slot is never contended. |
| INV6 | Strategy-level datasets are kept consistent with the account after an update (read-merge-write; "only if defined" guard prevents blanking existing sections). |

---

## 9. Notifications & audit (as-built)

- **Request (`reqActUpd`)** — `N-R-30` (always), `N-R-31` (corporate/trust, auth step next), `N-R-32` (verification next); audit `ATA_REQUEST_ACCOUNT_DETAILS`.
- **Auth approval (`authSignAprvActUpd`)** — `N-R-33`, `N-R-32` on approve; `N174` (comment); audit `ATA_AUTHORIZED_SIGNATORIES_SINGED_CLIENT`.
- **Verification (`vrfyActUpd`)** — `N-R-34`, `N-R-35` (approve, not in-app), `N-R-36` (approve, in-app); `N178` (comment); audit `ATA_AUTHORIZED_SIGNATORIES_APPROVED_LYNEAR`.
- **Generate doc (`genContrctActUpd`)** — `N-R-36`; audit `ATA_GENERATE_CONTRACT_DOCUMENT`.
- **Wet-ink (`signActUpd`)** — `N96` on upload; audit `ATA_AUTHORIZED_SIGNATORIES_APPROVED_CLIENT`.
- **In-app (`signActUpdInApp`)** — `N254`; `N178`/`N174` (comment); audit `ATA_AUTHORIZED_SIGNATORIES_SINGED_CLIENT`.
- **Signature status (`signReviewActUpd`)** — `N-R-38`, `N-R-39`; audit `ATA_LU_ON_LGIM_EXECUTION_STATE_CHANGE`, `ATA_STEP_ACTION_PROCEED_WORKFLOW`. (`N-R-37` reserved/commented.)
- **Activate (`activeAccActUpd`)** — `N-R-40`; audit `ATA_ACTIVE_ACCOUNT`.
- **Assignment (all steps)** — `N34`/`N53`; audit `ATA_ON_ASSIGN_USER_TO_STEP`.

---

## 10. Data model & state

- **`WORKFLOW_DATA`** — step datasets, signatories, documents (step keys embedded in the key).
- **State registry** — `{entityId}_is_accountUpdate_in_app` / `_wet_ink` / `_docusign`; notification enable flags `isAuthSignAprvActUpdEnabled` / `isVrfyActUpdEnabled`; ENTITY type states `isCorporateAccount` / `isTrustAccount`.
- **`ACCOUNT_USER_KYC`** — dual-payload item (`KycData` + `PendingKycData`); promoted at mandate.
- **Account scheme (Aurora + Dynamo)** — active dataset `ActivatedSchemeDataset`, `PrimaryAccountHolderEmail`, `activationCode`, nickname, service level, relationship managers.
- **Strategy schemes** — each carries its own `ActivatedSchemeDataset` (bankDetails / mandatorySignatoryList / signatories) + `PrimaryAccountHolderEmail`, re-synced at mandate.

---

## 11. Abort & rollback

- Unlike opening, `LnrAccountDetails.yml` has **no `abortableSections`** block; abort is handled via the engine plus `abortWFHooks.LnrAccountDetails` (`workflowHandler.js:816`), which discards staged KYC. Since no active data is written before mandate, abort needs no active-data rollback.
- Per-step `dependencyConfig` handles targeted rejections (reject at verification → request back to `P`; reject at review → prior signing step back).
- **⚠️ As-built gap (carried from the KYC PRD):** `abortMulticlientWorkflows` has an empty hook map and would not discard staged KYC — harmless today (single-client only).

---

## 12. UX requirements

- **UX1** — Left "Updates" panel, role-filtered; step nav titles per wireframe ("Update Details", "Verification (LYNEAR)", "Signature Status", etc.).
- **UX2** — Step 1 tabbed form pre-filled from active data; per-type tabs (individual/joint/corporate/trust); approval-method toggle + conditional override dropdown; Investment Strategies section removed vs. opening.
- **UX3** — Verification includes the KYC comparison tab (`mode="update"`), changed fields only.
- **UX4** — Signing step shown per the update method chosen.
- **UX5** — Last step: Account Summary, **read-only Account ID** (live code), Account Service Level dropdown (pre-selected, edits survive reload), Relationship Manager assignment; provisioning/activation-code entry removed.
- **UX6** — Confirmed read-only fields: Individual DOB, Corporate/Trust Registration Date. Broader edit/disable gating is an open item.

---

## 13. Non-functional requirements

- **NFR1 (Isolation)** — Live account, KYC, and strategy data are untouched until mandate; abort leaves everything intact.
- **NFR2 (Reuse)** — Shared workflow-aware hooks; no logic duplicated between opening and update; each shared function is JSDoc-documented naming both steps it serves.
- **NFR3 (Reliability)** — Mandate side-effects (primary holder, strategy sync, KYC promote) are non-blocking, per-item try/catch, log-and-continue; a partial failure cannot strand a half-applied update.
- **NFR4 (Consistency)** — Strategy sync uses read-merge-write against `updateMandateScheme`'s whole-attribute replacement semantics; "only if defined" guard prevents blanking.
- **NFR5 (Security)** — In-app signing requires OTP; role/claim gating per step; key-personnel mobile/email changes should trigger OTP (open item).
- **NFR6 (Deploy safety)** — Step keys are embedded in `WORKFLOW_DATA` primary keys; in-flight workflows started under old keys won't resume across a key-rename — complete/abort before deploying a key change.

---

## 14. Edge cases

| Case | Behaviour |
|---|---|
| Update with no changes | Proceeds; active data byte-identical; strategy sync idempotent. |
| Add signatory mid-update | User provisioned + Trustee claims; appears in signatory list `P`; active signatory record unchanged until mandate. |
| Remove holder mid-update | No access change at step 1; removal applied at mandate (deferred item). |
| Corporate/trust with `onlineAccess != yes` personnel | Listed but not provisioned (no system access), same as opening. |
| New holder with no approved KYC | KYC comparison falls back cross-account or omits; promotion creates the approved record. |
| Account with no strategies | Strategy sync is a no-op (logged). |
| Abort | Staged KYC discarded; live data intact. |
| Reject at verification/review | Rolls back per `dependencyConfig`; fields remain pre-populated for resubmit. |

---

## 15. Acceptance criteria

- [ ] AC1 — Workflow visible only when `isAccountOpenActive == false`; step 1 opens pre-filled from active data.
- [ ] AC2 — Submitting step 1 with no changes leaves RDS `accounts` + `ActivatedSchemeDataset` byte-identical; step data has `datasetStatus C`.
- [ ] AC3 — Nickname/primary-holder edits at step 1 do **not** change the live account until completion.
- [ ] AC4 — A new signatory is created, invited, added to the Trustee group, and can act on later steps.
- [ ] AC5 — Approval-method toggle writes exactly one `{accountId}_is_accountUpdate_*`; opening `is_*` rows unchanged.
- [ ] AC6 — Verification KYC comparison shows staged-vs-approved diffs against the same account.
- [ ] AC7 — Completion applies primary-holder change, promotes staged KYC (`Pending*` gone, `Status A`), and syncs each strategy's dataset + primary email.
- [ ] AC8 — Account ID field is read-only and equals the live activation code; a different value is rejected with 400.
- [ ] AC9 — Abort removes staged KYC; live data and approved KYC untouched.
- [ ] AC10 — Regression: `LnrActOpn` behaviour unchanged (opening passes no options).

---

## 16. Rollout / operations

- Deploy order: root `libs` (KYC constants/invokers) → `scheme-features` → `workflow-management` (hooks) → `web`/`mobile`.
- Seed `LnrAccountDetails.yml` to S3+DynamoDB per environment with a version bump; verify it surfaces for an account with `isAccountOpenActive=false`.
- Verify the `N-R-30`…`N-R-40` codes and `ATA_REQUEST_ACCOUNT_DETAILS` exist in `notification`/`auditTrail`.
- ⚠️ Step-key renames don't resume in-flight workflows — drain before deploying.

---

## 17. Open items & future considerations

- **O1** — Remaining mandate-step deferred writes: apply nickname → RDS `accounts`, remove dropped holders' access, re-sync account contributors (`05` §7 items 1–3, partially done).
- **O2** — Step-data GET parity for signing steps: `applyIsDocusignFromStateRegistry` still reads the opening `is_docusign` key on the GET side; add a workflow-aware variant for the update DocuSign branch (`05` §7 item 7 — SA_UPDATE side done).
- **O3** — Editable vs. read-only field list not finalized (only Individual DOB and Corporate/Trust Registration Date confirmed read-only).
- **O4** — Key-personnel inline OTP on mobile/email change (confirm reuse of `otpVerificationMiddleware`).
- **O5** — BA confirmation on the reinstated `authSignAprvActUpd` step and the last-step button label ("Update Details" vs "Update Account").
- **O6** — Optional state-stream parity (`LnrAccountDetails.js` in `workflowStateStream/workflows/`).

---

## 18. Traceability (as-built)

| Area | Implementation |
|---|---|
| Workflow definition | `workflowConfigs/LYNEAR/LnrAccountDetails.yml` (mirrors `LnrActOpn`, `is_accountUpdate_*` signing state, `initialDataConfig`) |
| Shared step hooks | 9 hook files in `stepActions/*` + `hooks/stepDataCustomLogicHooks.js`; shared named functions, `{ isAccountUpdate: true }` branch |
| Step-1 update semantics | `saProceed/preHook.js` + `postHook.js` (`reqActOpnSharedLogic`), `saProceed/index.js` (enable flags) |
| Signing state | `helpers/stepActionHelper.js#setSigningState` (workflow-aware prefix), `#resolveSigningMethodValue` |
| KYC staging/promote/discard | `helpers/accountUserKycHelper.js`; `scheme-features` model/handlers (see KYC PRD) |
| Mandate application | `saActiveMandate/postHook.js` (`applyPrimaryAccountHolderUpdate`, `syncStrategyActivatedDatasets`, `promoteAccountUserKycUpdatesAsync`); `saActiveMandate/preHook.js` (`activeAccActUpdPreLogic` — Account ID validation) |
| Final-step data load | `hooks/stepDataCustomLogicHooks.js#LnrAccountDetails.activeAccActUpd` |
| Abort | `workflowHandler.js:816` `abortWFHooks.LnrAccountDetails` (KYC discard) |
| Frontend | `web/src/containers/account/updates/LnrAccountDetails/` (8 steps); `stepConfig.js`; mobile `stepConfigs/LnrActUpdt/*` |
