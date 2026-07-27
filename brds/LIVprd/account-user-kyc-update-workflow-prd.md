# PRD — Account User KYC in the Account **Update** Workflow (`LnrAccountDetails`)

| | |
|---|---|
| **Feature** | KYC comparison & staged approval during account-detail updates |
| **Status** | ✅ Shipped (as-built PRD, authored 2026-07-23) |
| **Product area** | Account lifecycle → Account Details Update |
| **Primary services** | `scheme-features`, `workflow-management`, `web` |
| **Related requirements** | [lynear-user-management.md](../requirements/lynear-user-management.md), [Lynear-workflow-management.md](../requirements/Lynear-workflow-management.md) |
| **Implementation guide** | [account-user-kyc-update-workflow-implementation-plan.md](../implementation/account-user-kyc-update-workflow-implementation-plan.md) |
| **Companion feature** | [account-user-kyc-comparison-implementation.md](../implementation/account-user-kyc-comparison-implementation.md) (account **opening** comparison) |

---

## 1. Summary

When an existing account's holders update their KYC details, Lynear reviewers must see **what changed** before approving, and the account must keep its **currently-valid KYC** in force until the entire update workflow completes. This feature adds a *staged* KYC submission to the account-update workflow (`LnrAccountDetails`) that is captured at request time, shown as a "new vs. currently approved" diff at the verification step, and only promoted to become the effective, approved KYC when the workflow reaches its final activation step. If the workflow is abandoned, the staged data is discarded and the previously approved KYC is untouched throughout.

The design deliberately avoids a new table or a data migration: the staged submission lives as an extra attribute (`PendingKycData`) on the same single record that already holds the effective KYC — so every existing invariant, index, and reader continues to work unchanged.

---

## 2. Background & context

### 2.1 What existed before (account opening)

KYC for account holders is stored in DynamoDB table `ACCOUNT_USER_KYC`:

- **Partition key** `AccountId`, **Sort key** `UserEmail` (normalized lowercase) → **exactly one record per (account, user)**.
- **GSI** `ACCOUNT_USER_KYC_EMAIL_INDEX`: HASH `UserEmail`, RANGE `UpdatedTime`, projection ALL — lets us find a user's KYC across every account.
- Attributes: `Status` (`P` pending / `A` approved), `KycData` (the KYC form payload), `CreatedTime`, `UpdatedTime`.

During account **opening** (`LnrActOpn`), holders' KYC is upserted with `Status: 'P'` at request time and flipped to `Status: 'A'` at Lynear verification. A comparison screen at the verification step diffs each pending record against the user's most recent **approved** KYC on **any** account. It has to look cross-account because opening upserts overwrite `KycData` in place — a resubmission destroys the same account's own prior approved snapshot.

### 2.2 Why the update workflow broke that model

The account **update** workflow `LnrAccountDetails` re-captures the same KYC forms. Two hard constraints collide with the single-record-per-user model:

1. **The updated KYC is not valid until the workflow completes.** The currently-approved KYC must remain the effective record for the entire duration of the update.
2. **The comparison must be shown inside the update workflow** (at the `vrfyActUpd` verification step) as *new submission vs. currently approved*.

Storing the update the way opening does (`upsert` with `Status: 'P'`) would overwrite the approved `KycData` — the account would instantly lose its valid KYC and the comparison baseline would be destroyed. A true "multiple records per user per account" model would need a new table (DynamoDB key schemas are immutable) plus a migration.

### 2.3 Chosen approach (dual-payload item)

The staged update is **not a second record with a status** — it is a **second attribute on the existing record**. `Status`/`KycData` continue to describe the *effective* KYC and are never touched by the update workflow until promotion. The staged submission lives in `PendingKycData` (+ `PendingWorkflowKey`, `PendingUpdatedTime`).

---

## 3. Goals & non-goals

### 3.1 Goals

- G1 — Preserve the account's currently-approved KYC as the single effective record throughout an active update workflow.
- G2 — Show reviewers a precise field-level diff of the staged submission vs. the currently-approved KYC at the `vrfyActUpd` step.
- G3 — Promote the staged submission to become the new effective, approved KYC **only** when the update workflow fully completes (`activeAccActUpd` / `SA_ACTIVE_MANDATE`).
- G4 — Discard staged data cleanly if the workflow is aborted, leaving the effective KYC untouched.
- G5 — Introduce **zero** schema changes, data migration, or regressions to the account-opening KYC flow.
- G6 — Reuse the existing comparison UI component and comparison endpoint (one component, one endpoint, mode-switched).

### 3.2 Non-goals

- NG1 — Full KYC version history / audit ledger of every past submission (only the current effective + one in-flight staged submission are retained). Out of scope; would require the versioned-table option.
- NG2 — Concurrent multiple in-flight update workflows for the same account (prevented by workflow-engine rules).
- NG3 — Multi-client / bulk account-update abort handling (single-client only today — see §11 open item O1).
- NG4 — Changing when KYC becomes approved in the **opening** flow (unchanged; still approved at `vrfyActOpn`).

---

## 4. Personas & stakeholders

| Persona | Interest in this feature |
|---|---|
| **Account holder / investor** | Submits updated KYC details as part of an account-details change; expects their existing account to keep working until the change is approved. |
| **Lynear reviewer / verifier** | Reviews the update at `vrfyActUpd`; needs a clear, field-level "what changed" view to approve or reject. |
| **Relationship manager / approver** | Downstream approval/signing steps of the update workflow. |
| **Compliance** | Requires that the *effective* KYC on record is always an approved one, never a half-submitted draft. |
| **Engineering / on-call** | Owns the non-blocking hooks; needs the KYC side-effects to never break the core workflow transition. |

---

## 5. User stories

- **US1** — *As an account holder*, when I update my account details, I want my existing approved KYC to remain valid until the whole change is approved, so my account is never left without valid KYC mid-process.
- **US2** — *As a Lynear reviewer*, at the verification step of an account-details update, I want to see only the KYC fields that changed (old value vs. new value) per holder, so I can approve or reject quickly and accurately.
- **US3** — *As a Lynear reviewer*, I want the "previous" column to reflect the **current account's** approved KYC (not an unrelated account), so the diff is meaningful for an update.
- **US4** — *As a compliance officer*, I want a mid-flight update to be impossible to promote until the workflow completes, so an unapproved submission can never become the effective KYC.
- **US5** — *As an account holder*, if my update is cancelled/aborted, I want my previously approved KYC left exactly as it was, with no residue from the abandoned attempt.
- **US6** — *As a reviewer handling a newly-added holder* during an update (someone with no approved KYC on this account yet), I want the comparison to fall back to their most recent approved KYC on any account, or be omitted if they are brand new, matching the opening-flow behavior.
- **US7** — *As an engineer*, I want the KYC staging/promote/discard side-effects to be non-blocking, so a KYC hiccup never blocks the core account-update workflow transition.

---

## 6. Functional requirements

### 6.1 Staging (request step — `reqActUpd`, `SA_PROCEED`)

- **FR1** — On the account-update request step transition, the submitted KYC forms are extracted (one record per unique holder email) and **staged** into each holder's `ACCOUNT_USER_KYC` record as `PendingKycData`, along with `PendingWorkflowKey = 'LnrAccountDetails'` and `PendingUpdatedTime = now`.
- **FR2** — Staging **must not** modify the effective `Status`, `KycData`, or `UpdatedTime` of an existing (approved) record.
- **FR3** — If the holder has no record on this account yet (newly added during the update), staging **creates** the item with `Status` defaulting to `P` and no `KycData`; `CreatedTime`/`UpdatedTime` are initialized. Promotion later fills `KycData` and sets `A`.
- **FR4** — Re-submitting after a data change within the same workflow **overwrites** the pending slot in place (last submission wins); the comparison always reflects the latest staged data.
- **FR5** — Holder identity is resolved from `kycEmail` → `email` → `emailAddress` (first present), normalized to trimmed lowercase. Duplicate emails within one submission are de-duplicated (first occurrence wins).
- **FR6** — Extraction is account-type aware: individual/joint read `kyc_details_form.accountHolders[]`; corporate/trust read `kyc_details_form.individualKyc[]`.

### 6.2 Comparison (verification step — `vrfyActUpd`)

- **FR7** — A comparison view lists, per holder, only the KYC fields whose value differs between the **currently-approved KycData on this same account** (baseline) and the staged `PendingKycData` (current submission).
- **FR8** — Baseline selection: if the holder's record on this account is `Status = A` with `KycData`, that is the baseline (same-account). Otherwise fall back to the holder's most recent **approved** KYC on **any** account via the email GSI.
- **FR9** — A holder with **no** approved baseline anywhere, or with **no** changed fields, is **omitted** from the comparison entirely.
- **FR10** — Each comparison entry exposes: `userEmail`, `previousApprovedAccountId`, `previousApprovedAccountName` (best-effort lookup; null on failure, never throws), `previousApprovedUpdatedTime`, and `changes[]` (each `{ field, previousValue, currentValue }`).
- **FR11** — The comparison endpoint is the **same** endpoint used by the opening flow, switched by a `mode=update` query parameter. Without the parameter it retains byte-identical account-opening behavior (pending-vs-cross-account-approved).

### 6.3 Promotion (completion — `activeAccActUpd`, `SA_ACTIVE_MANDATE`)

- **FR12** — On workflow completion, every staged record on the account is promoted: `KycData ⇐ PendingKycData`, `Status ⇐ A`, `UpdatedTime ⇐ now`, and `PendingKycData` / `PendingWorkflowKey` / `PendingUpdatedTime` are removed.
- **FR13** — Promotion is **idempotent**: records with no `PendingKycData` are skipped (guarded by `attribute_exists(PendingKycData)`), so an async retry cannot double-apply or clobber.

### 6.4 Discard (abort)

- **FR14** — On workflow abort, all staged attributes (`PendingKycData`, `PendingWorkflowKey`, `PendingUpdatedTime`) are removed from every record on the account. The effective `Status`/`KycData`/`UpdatedTime` are left untouched.
- **FR15** — Discard is idempotent (bare `REMOVE`), safe to re-run.

### 6.5 Cross-cutting

- **FR16** — Staging, promotion, and discard are all invoked as **non-blocking** side-effects of their workflow hooks (`try/catch`, `Promise.allSettled`): a KYC failure is logged and swallowed, never failing the core workflow transition.
- **FR17** — The three write operations are exposed as **Lambda-only** functions (invoked server-to-server with B2B auth); they have **no** public HTTP route. Only the read/comparison endpoint is HTTP-exposed (and it pre-existed).

---

## 7. Business rules & invariants

| ID | Invariant |
|---|---|
| INV1 | Exactly **one** `ACCOUNT_USER_KYC` item per (`AccountId`, `UserEmail`) at all times — unchanged by this feature. |
| INV2 | `Status` describes only the **effective** KYC (`P` during opening, `A` once approved). The update workflow never changes `Status` until promotion. |
| INV3 | The effective `KycData` is always an **approved** payload once the account has been opened; a staged, unapproved submission can never be the effective record. |
| INV4 | At most **one** update workflow per account is active at a time (workflow-engine + `LnrAccountDetails` visibility rule: only enabled when no account-open workflow is active), so the single pending slot never holds two competing submissions. |
| INV5 | `getApprovedAccountUserKycsByEmail` filters `Status = A`; staged pending data carries no `Status` change, so it is invisible to cross-account approved lookups. |
| INV6 | Once updates stop overwriting `KycData`, the account's own approved snapshot survives — so update-flow comparisons use the same-account baseline and only fall back cross-account for genuinely new holders. |

---

## 8. Lifecycle

```
                       reqActUpd (SA_PROCEED preHook, isAccountUpdate=true)
 Status A ───────────────────────────────────────────────► Status A + PendingKycData
 (approved, effective)                                       (approved STILL effective)
        ▲                                                              │
        │  PROMOTE: KycData ⇐ PendingKycData, Status ⇐ A,              │  workflow completes
        │  UpdatedTime ⇐ now, REMOVE Pending*            ◄─────────────┘  (activeAccActUpd / SA_ACTIVE_MANDATE postHook)
        │
        └──────────── DISCARD: REMOVE Pending* ◄────────── workflow aborted (abortWorkflows hook)
```

Workflow step sequence (`LnrAccountDetails`): `reqActUpd` → `vrfyActUpd` → `genContrctActUpd` → `signActUpd` / `signActUpdInApp` → `signReviewActUpd` → `activeAccActUpd`.

- **Stage** at `reqActUpd`.
- **Compare** at `vrfyActUpd`.
- **Promote** at `activeAccActUpd`.
- **Discard** on abort at any point.

> Product decision (flagged deliberately): in the *opening* flow, KYC is approved early, at `vrfyActOpn`. For the *update* flow the requirement is "not valid until the workflow completes," so promotion is placed at the **final** step. If product later wants parity with opening (approve at Lynear verification), move the promote call to the `vrfyActUpd` step — nothing else changes.

---

## 9. Data model

`ACCOUNT_USER_KYC` item during an active update workflow:

```jsonc
{
  "AccountId": "acc-123",
  "UserEmail": "jane@x.com",         // sort key, normalized lowercase
  "Status": "A",                      // effective record STILL approved & valid
  "KycData": { /* ... */ },           // approved (effective) snapshot — UNTOUCHED
  "CreatedTime": "2026-05-01T...",
  "UpdatedTime": "2026-05-20T...",    // still the last change to the EFFECTIVE data
  "PendingKycData": { /* ... */ },    // the staged update-workflow submission
  "PendingWorkflowKey": "LnrAccountDetails",
  "PendingUpdatedTime": "2026-07-09T..."
}
```

After **promotion**: `KycData` ⇐ `PendingKycData`, `Status = A`, `UpdatedTime` bumped, all `Pending*` removed.
After **discard**: all `Pending*` removed, everything else unchanged.

**No migration required** — new attributes appear organically; existing items are already valid under the readers.

---

## 10. API surface

### 10.1 Read / comparison (HTTP)

`GET /tpip/v2/account-user-kyc/{accountId}/changes[?mode=update]`

- **No `mode`** — account-opening comparison: each `P` record on the account vs. that user's most recent approved KYC on any account.
- **`mode=update`** — account-update comparison: each staged (`PendingKycData`) record vs. this same account's approved `KycData` (cross-account fallback only for a holder with no approved baseline here).
- Response body: `{ accountId, comparisons: [{ userEmail, previousApprovedAccountId, previousApprovedAccountName, previousApprovedUpdatedTime, changes: [{ field, previousValue, currentValue }] }] }`.

### 10.2 Write (Lambda-only, B2B — no public route)

| Function | Payload | Effect |
|---|---|---|
| `upsertAccountUserKycPendingUpdate` | `{ accountId, userEmail, kycData, workflowKey? }` | Stage a submission into `PendingKycData` (FR1–FR5). |
| `promoteAccountUserKycPendingUpdates` | `{ accountId }` | Promote all staged records to effective/approved (FR12–FR13). |
| `discardAccountUserKycPendingUpdates` | `{ accountId }` | Remove all staged attributes on the account (FR14–FR15). |

Validation: `accountId` (and `userEmail` for staging) are required → 400 otherwise; errors → 500 with a message; success envelopes use the standard `sendSuccess` shape.

---

## 11. UX requirements

- **UX1** — The verification step (`vrfyActUpd`) renders a **KYC Details Comparison** tab, one collapsible panel per holder, titled with the holder's display name (resolved from the dataset; falls back to email).
- **UX2** — Each panel is a 3-column table: **Input Fields** | **{previous account name/id}** | **Current Submission**. Only changed fields appear as rows; fields without a human label are skipped.
- **UX3** — File-type KYC values (uploaded documents) render as a read-only inline file viewer (eye icon + filename, click to preview) — not raw JSON.
- **UX4** — Loading, error (with user notification), and empty states are all handled. Empty state message: no changes to review — either no prior approved record or nothing changed.
- **UX5** — The comparison component is **reused verbatim** from the opening flow; the only difference is the `mode="update"` prop passed at `vrfyActUpd`.

---

## 12. Non-functional requirements

- **NFR1 (Reliability)** — All KYC side-effects are non-blocking; failures are logged (`console.error` for catch blocks per repo convention) and never fail the workflow transition.
- **NFR2 (Idempotency)** — Promote and discard are safe under async-invoke retries (conditional promote; bare-REMOVE discard).
- **NFR3 (Backward compatibility)** — Account-opening flow is unaffected: no schema/status changes, default (no-mode) comparison path unchanged, email-GSI approved lookups unaffected.
- **NFR4 (Security)** — Write operations are Lambda-only with B2B auth, not publicly reachable; the read endpoint uses the existing auth middleware.
- **NFR5 (Performance)** — Comparison does at most one GSI lookup per holder without a same-account baseline; per-holder work is bounded by holder count (small).
- **NFR6 (Data safety)** — No migration; the effective record is never at risk during an update.

---

## 13. Edge cases

| Case | Required behavior |
|---|---|
| Holder **added** mid-update | Item created (`Status P`, no `KycData`). Comparison uses cross-account approved baseline, or omits if brand new. Promotion fills `KycData` and sets `A`. |
| Holder **removed** mid-update | Only holders in the latest submission are (re)staged. Optional strictness: discard pending attrs for account records whose email is absent from the latest extracted set. |
| Update workflow **aborted** | Abort hook removes all `Pending*`; approved data was never modified. |
| **Re-submission** within same workflow | Pending slot overwritten in place; comparison reflects the latest values. |
| **Concurrent** opening + update | Impossible by workflow rules (`LnrAccountDetails` enabled only when no open workflow active). |
| **Async retry** of promote/discard | Idempotent (see NFR2). |
| **No KYC records** in submission | Staging is a no-op (logged); nothing staged. |

---

## 14. Acceptance criteria

- [ ] AC1 — Account opening end-to-end still stores `P` → approves `A`; opening comparison (`vrfyActOpn`) is unchanged.
- [ ] AC2 — Submitting `reqActUpd` produces a Dynamo item with `Status A` + intact `KycData` + new `PendingKycData`/`PendingWorkflowKey`/`PendingUpdatedTime`.
- [ ] AC3 — `vrfyActUpd` comparison shows staged-vs-approved diffs against the **same account's** baseline.
- [ ] AC4 — Completing the workflow replaces `KycData`, removes `Pending*`, keeps `Status A`, bumps `UpdatedTime`.
- [ ] AC5 — Aborting mid-workflow removes `Pending*` and leaves `KycData`/`UpdatedTime`/`Status` untouched.
- [ ] AC6 — A holder added mid-update: comparison uses cross-account baseline or is omitted; promotion creates their approved record.
- [ ] AC7 — Re-submission overwrite: change a field, proceed again — comparison reflects the latest values.
- [ ] AC8 — A KYC-hook failure does not block the workflow transition (verify via induced error + log).

---

## 15. Rollout

Backwards-compatible at every step; no data migration.

1. Deploy root `libs` constants + repository invokers, then redeploy `scheme-features` (new model/handlers/functions).
2. Redeploy `workflow-management` (hooks).
3. Deploy `web`.

---

## 16. Open items & future considerations

- **O1 (gap to watch)** — The `abortMulticlientWorkflows` path currently initializes an **empty** `abortWFHooks` and does **not** discard staged KYC. Harmless today (single-client `LnrAccountDetails` never aborts through it), but if multi-client account updates are introduced, wire the same discard hook there or staged `Pending*` will linger.
- **O2** — If full KYC history is later required, migrate to the versioned-table option (out of scope here).
- **O3** — If product wants update-flow approval parity with opening (approve at verification rather than completion), move promotion from `activeAccActUpd` to `vrfyActUpd`.

---

## 17. Traceability (as-built)

| Requirement | Implementation |
|---|---|
| FR1–FR5 (stage) | `scheme-features/src/models/accountUserKycModel.js#upsertPendingAccountUserKycUpdate`; `.../handlers/accountUserKycHandler.js#upsertAccountUserKycPendingUpdate`; `workflow-management/src/helpers/accountUserKycHelper.js#syncAccountUserKycPendingUpdateAsync`; hook at `stepActions/saProceed/preHook.js:1396` (branch on `isAccountUpdate`). |
| FR6 (extraction) | `accountUserKycHelper.js#extractAccountUserKycRecords`. |
| FR7–FR11 (compare) | `accountUserKycHandler.js#getAccountUserKycChangesByAccountId` (`mode=update` branch); `web/.../KycDetailsComparisonTab.js`; `web/src/middlewares/connectApi.js:1760`. |
| FR12–FR13 (promote) | `accountUserKycModel.js#promotePendingAccountUserKycUpdates`; `saActiveMandate/postHook.js:411`. |
| FR14–FR15 (discard) | `accountUserKycModel.js#discardPendingAccountUserKycUpdates`; `workflowHandler.js:816` (`abortWFHooks.LnrAccountDetails`). |
| FR16 (non-blocking) | `invokeKycUpdatesAsync` (`Promise.allSettled`) + `try/catch` at every hook site. |
| FR17 (Lambda-only) | `scheme-features/route.js` + `serverless.yml` (no `httpApi` events for the 3 write functions). |
| UX1–UX5 | `web/.../LnrActOpn/vrfyActOpn/components/KycDetailsComparisonTab.js`; mounted at `web/.../LnrAccountDetails/vrfyActUpd/index.js:41`. |
