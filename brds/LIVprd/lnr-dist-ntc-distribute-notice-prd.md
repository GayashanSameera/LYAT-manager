# PRD — Distribute Notice Workflow (`LnrDistNtc`)

| | |
|---|---|
| **Workflow key** | `LnrDistNtc` |
| **Title** | Distribute Notice |
| **Workflow type** | `MULTICLIENT` · product `MULTICLIENT` |
| **Status** | ✅ Shipped (as-built PRD, authored 2026-07-23) |
| **Product area** | Publications → distributing notices to multiple client accounts |
| **DRS reference** | "Clients receive an email notification with an attached notice document in PDF format, if notifications are enabled." |
| **Primary services** | `workflow-management`, `notification`, `scheme-service`, `scheme-features`, `user-service`, `file-manager`/S3, SQS, SES, `auditTrail` |
| **Config (source of truth)** | `micro-services/workflow-management/src/assets/workflowConfigs/LYNEAR/LnrDistNtc.yml` |
| **Reconciliation doc** | [LnrDistNtc_MultiClient_Workflow.md](../implementation/LnrDistNtc_MultiClient_Workflow.md) (accurate as-built) |

> **Documentation note (reconciliation):** the implementation doc is a complete, verified-on-dev as-built reference (it even records the four defensive fixes applied and the dev cloud resource IDs). It matches the shipped YAML. **No corrective edits were needed.**

---

## 1. Summary

`LnrDistNtc` is a LYNEAR admin-only, **multi-client** workflow for publishing a notice document (PDF) to many client accounts at once. An admin uploads the notice, a second admin approves it, and a third publishes it to a selected set of `LYNEAR_AM` accounts. Publishing writes a per-account document-directory entry (so the notice appears in each client's Documents), fires in-app notifications, and — for accounts whose users have opted in to the "Notices" feature — sends a templated email with the PDF attached via an SQS→SES pipeline. It is the LYNEAR analogue of the LGIM `distntc` workflow.

---

## 2. Background & context

- "Multi-client" means the workflow is not tied to a single scheme/account: its `workflowId` acts as the scheme key, and downstream services skip per-scheme group lookups (it is registered in `actionManager` `MULTI_CLIENT_WF_IDS`).
- The notice PDF lives only in S3 (never in a DB); databases store the S3 key + metadata. It moves from an **entity uploads** prefix (during upload/approve) to a **multi-client distribution** prefix (at publish).
- Email delivery is gated by two opt-in layers: the platform `PLATFORM_SCHEME_FEATURE` flag and per-user `scheme_user_features` opt-in for the `Notices` feature (featureId 1).

---

## 3. Goals & non-goals

### Goals
- G1 — Let LYNEAR upload, approve, and publish a notice to many accounts in one workflow.
- G2 — Show the published notice in each selected account's document directory ("My Documents" / Notices).
- G3 — Notify recipients in-app and (for opted-in users) by email with the PDF attached.
- G4 — Restrict the target account picker to `LYNEAR_AM` accounts, with search/filter.
- G5 — Enforce an upload → approve → publish separation of duties via distinct claims.

### Non-goals
- NG1 — Client-side actions (this is admin-only; clients are recipients).
- NG2 — Notice content authoring/generation (the PDF is uploaded, not generated).
- NG3 — Managing the per-user feature opt-in itself (owned by `scheme-features`).

---

## 4. Personas & roles

| Persona | Involvement |
|---|---|
| **LYNEAR admin — uploader** (`cl-lyr-mlc-1`) | Uploads the notice PDF and proceeds. |
| **LYNEAR admin — approver** (`cl-lyr-mlc-2`) | Approves or rejects the notice. |
| **LYNEAR admin — publisher** (`cl-lyr-mlc-3`) | Selects target accounts and publishes. |
| **Client users** (recipients) | Receive the in-app notification, the document-directory entry, and (if opted in) the email with attachment. |

---

## 5. User stories

- **US1** — *As a LYNEAR admin*, I want to upload a notice PDF and route it for approval before it goes out.
- **US2** — *As a LYNEAR approver*, I want to review and approve/reject a notice, forcing re-upload on rejection.
- **US3** — *As a LYNEAR publisher*, I want to pick which `LYNEAR_AM` accounts receive the notice and publish to all of them at once.
- **US4** — *As a client user*, I want the notice to appear in my Documents and to receive an email with the PDF if I've enabled Notices.
- **US5** — *As compliance*, I want upload/approve/publish handled by separate authorised roles with an audit trail.

---

## 6. Workflow steps (as-built from `LnrDistNtc.yml`)

| Sort | Step | Title | Claim | Key actions |
|---|---|---|---|---|
| 1 | `genrNtc` | Upload Notice | `cl-lyr-mlc-1` | `SA_ASSIGNEE`, `SA_DOC_UPLOAD` (`Notices`), `SA_PROCEED`, `SA_DATA_CHANGE` |
| 2 | `aprvNtc` | Approve Notice | `cl-lyr-mlc-2` | `SA_ASSIGNEE`, `SA_COMMENT`, `SA_AUTHORIZE_MULTICLIENT` (approve/reject 1/1) |
| 3 | `publNtc` | Publish to Accounts | `cl-lyr-mlc-3` | `SA_ASSIGNEE`, `SA_PUBLISH_DOCUMENT_MULTI_CLIENT` |

- **genrNtc** copies `formData` / `documents` / `approvers` forward to `aprvNtc` on proceed.
- **aprvNtc** is enabled only when `genrNtc` is COMPLETED; going **back** deletes `documents.Notices` and `formData.uploadNotice` (forcing a re-upload). Copies forward to `publNtc`.
- **publNtc** is enabled only when `aprvNtc` is COMPLETED. Its `schemeConfig` drives the account picker: `displayColumns` = Account Name (`schemeName`) + Account Category (`schemeClassification`), both filterable; `dataFilterConfig` restricts to `schemeClassification = LYNEAR_AM`.

### 6.1 Publish → email bridge (post-hook + SQS + SES)

On `SA_PUBLISH_DOCUMENT_MULTI_CLIENT` completing for `publNtc`, `saDocPublishMultiClient/postHook.js`:
1. Reads platform feature flag `PLATFORM_SCHEME_FEATURE` (if disabled, no email queued).
2. Pushes `{ datasetMap, workflowKey: 'LnrDistNtc' }` to FIFO queue `notice-email-queue.fifo` (MessageGroupId `published-notice-email`).
3. `datasetMap` carries `selectedNotifyUserSchemes` (schemes ticked, each with `notifySchemeUsers`) and `documents.Notices.url` (published S3 key).

`notification.sendPublishedNoticeEmail` (SQS trigger) then filters to schemes with `notifySchemeUsers: true`, resolves recipients (scheme contributors whose `scheme_user_features` opt-in for `Notices` is enabled, plus optional client reps as CC), and R2-invokes `sendSchemeFeatureEmail`, which streams the PDF from S3 and sends via SES template `MultiClientDistributeNotice` with the PDF attached.

---

## 7. Functional requirements

- **FR1** — Upload step accepts a `Notices` PDF, tracked under `documents.Notices` with `documentId`, `threadId`, `path`, `documentStatus: INITIATED`, `adminStatus: A`; audit `ATA_LYR_ON_UPLOAD_NOTICE`.
- **FR2** — Approve step requires one approval (`approveCriteria: 1`, `rejectCriteria: 1`); on approve fires `N-LYR-NTC-2`, audit `ATA_LYR_ON_APPROVE_NOTICE`; rejection returns to upload and clears the uploaded doc.
- **FR3** — Publish step lets the publisher select target `LYNEAR_AM` accounts (searchable by name/category) and tick which to notify.
- **FR4** — Publish copies the approved PDF to `multiclient/notice/LnrDistNtc/<publishId>/<file>`, updates `documents.Notices.url`, writes a per-scheme document-directory entry (`documentDirectoryConfig.shouldUpdate: true`), updates `documentStatus` to published, audit `MLC_ON_LYNEAR_NOTICE_PUBLISHED`, in-app `N-LYR-NTC-3`.
- **FR5** — For opted-in users of ticked schemes, an email with the PDF attached is sent (subject "LYNEAR has published a Notice for your account").
- **FR6** — Email sending is gated by the platform feature flag and per-user `Notices` opt-in; non-opted-in users are filtered out.

---

## 8. Business rules & invariants

| ID | Rule |
|---|---|
| INV1 | Separation of duties: upload, approve, publish require distinct claims (`cl-lyr-mlc-1/2/3`). |
| INV2 | Publish is reachable only after approval; approval only after upload. |
| INV3 | Rejection forces re-upload (approved doc deleted from the upload step). |
| INV4 | Only `LYNEAR_AM` accounts are selectable as targets. |
| INV5 | The PDF binary is never stored in a DB — only its S3 key + metadata; email attachments are streamed from S3 at send time. |
| INV6 | Emails go only to users who (a) belong to a ticked scheme and (b) have opted into the `Notices` feature; the platform flag can disable all email. |

---

## 9. Notifications & audit

- **In-app:** `N-LYR-NTC-1` (proceed after upload), `N-LYR-NTC-2` (approve), `N-LYR-NTC-3` (publish, per scheme). Assignment: `N182`/`N183`. Comments: `N178`/`N174`.
- **Email:** SES template `MultiClientDistributeNotice` with PDF attachment (opted-in recipients).
- **Audit (`mlcworkflow` domain):** `ATA_ON_ASSIGN_USER_TO_STEP`, `ATA_LYR_ON_UPLOAD_NOTICE`, `ATA_LYR_ON_APPROVE_NOTICE`, `MLC_ON_LYNEAR_NOTICE_PUBLISHED`, `onAddNewComments`.

---

## 10. Data model & storage

| Concern | Store |
|---|---|
| Workflow dataset (steps, formData, documents, approvers) | DynamoDB (workflow-management) |
| Notice PDF | S3: entity prefix during upload/approve → `multiclient/notice/LnrDistNtc/<publishId>/<file>` at publish |
| Per-scheme published-document directory | Aurora MySQL (`scheme` DB) via `tpip-ms-scheme-*` |
| Per-user feature opt-in | `scheme.scheme_user_features (schemeId, userId, featureId)` |
| Available features | `scheme.scheme_features` (`Notices=1`, `Quarterly Reports=2`, `Ad hoc Reports=3`, `Long form Reports=4`) |
| Scheme reps (CC list) | `scheme.user_scheme_representative` |
| Audit / in-app notifications | DynamoDB (audit-trail / notification, delivered via IoT) |

---

## 11. UX requirements

- **UX1** — Admin multi-client publish UI (`MultiClientPublish`), 3 steps with assignee/upload/approve/publish actions.
- **UX2** — Publish step account picker: columns Account Name + Account Category, both searchable; list limited to `LYNEAR_AM`; per-account "notify users" toggle.
- **UX3** — Rejection at approve visibly requires re-upload.
- **UX4** — Client-side: the notice appears in the client's Documents/Notices section (from the directory entry) and, if opted in, as an email with the PDF.

---

## 12. Non-functional requirements

- **NFR1 (Reliability)** — The publish→email pipeline is resilient: client-rep lookup failures default to `[]` (still emails users); S3 body is materialised to a Buffer before attaching (SDK v3 `ChecksumStream` fix).
- **NFR2 (Idempotency/ordering)** — FIFO queue with dedup id per publish.
- **NFR3 (Access)** — Claims `cl-lyr-mlc-1/2/3` must be seeded/granted; multi-client group lookups short-circuit (fix: `getSchemeGroups` returns `[]` for multi-client ids instead of 500).
- **NFR4 (Privacy)** — Recipients are limited to opted-in users; the platform flag can suppress all email.
- **NFR5 (Auditability)** — Every step action audited in the `mlcworkflow` domain.

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| `PLATFORM_SCHEME_FEATURE` disabled | No email queued; in-app + directory still occur. |
| `scheme_features` / `scheme_user_features` not seeded | Recipients filtered to zero; handler logs success with zero emails (seed prerequisite). |
| Client-rep lookup fails | Reps default to `[]`; user emails still sent. |
| Reject at approve | Upload doc cleared; must re-upload. |
| Multi-client workflow has no scheme row | Group lookup returns `[]` (not 500). |
| Non-`LYNEAR_AM` accounts | Not selectable as targets. |

---

## 14. Acceptance criteria

- [ ] AC1 — Upload → approve → publish completes with distinct claims enforced.
- [ ] AC2 — Only `LYNEAR_AM` accounts appear in the publish picker; search/filter works.
- [ ] AC3 — Publish creates a per-scheme document-directory entry and moves the PDF to the multiclient path.
- [ ] AC4 — `N-LYR-NTC-1/2/3` fire at proceed/approve/publish.
- [ ] AC5 — Opted-in users receive the email with the PDF attached; non-opted-in users do not.
- [ ] AC6 — Rejection at approve clears the uploaded doc and forces re-upload.
- [ ] AC7 — Audit entries exist for upload/approve/publish.

---

## 15. Rollout / operations

- Seed `cl-lyr-mlc-1/2/3` claims and grant to LYNEAR groups; seed `N-LYR-NTC-1/2/3` templates and the SES `MultiClientDistributeNotice` template.
- Seed `scheme_features` (`seedSchemeFeatures`) and `scheme_user_features` (`POST /tpip/v2/scheme-features/seed-all`) — **required** or no emails send.
- Register `LnrDistNtc` in `actionManager` `MULTI_CLIENT_WF_IDS`.
- Ensure the `notice-email-queue.fifo` SQS + `sendPublishedNoticeEmail`/`sendSchemeFeatureEmail` Lambdas + SES sender are configured per environment.

---

## 16. Open items & future considerations

- **O1** — Notice authoring/generation (currently upload-only).
- **O2** — Extending distribution to other feature types (`Quarterly Reports`, `Ad hoc Reports`, `Long form Reports` exist as features).

---

## 17. Traceability (as-built)

| Area | Implementation |
|---|---|
| Workflow definition | `workflowConfigs/LYNEAR/LnrDistNtc.yml` |
| Publish post-hook / SQS bridge | `workflow-management/src/handlers/stepActions/saDocPublishMultiClient/postHook.js` → `notice-email-queue.fifo` |
| Email pipeline | `notification/src/handlers/emailHandler.js` (`sendPublishedNoticeEmail`, `sendSchemeFeatureEmail`) → SES `MultiClientDistributeNotice` |
| Recipient resolution | `scheme-features` (`getSchemeFeaturesIdByFeaturename`, `isSchemeFeatureEnabledForUser`), `user-service` (`getSchemeContributors`, `getUserByEmail`), `scheme-service` (`getClientRepsOfScheme`) |
| Claims / notifications / audit | `user-service/claims.yml` (`cl-lyr-mlc-*`), `notification/notificationTemplates.yml` (`N-LYR-NTC-*`), `auditTrail/auditTrailTemplates.yml`; registry `actionManager/constants.js` |
| Storage | S3 `UPLOAD_BUCKET` (entity → multiclient prefixes); Aurora `scheme` document directory + `scheme_user_features` |
