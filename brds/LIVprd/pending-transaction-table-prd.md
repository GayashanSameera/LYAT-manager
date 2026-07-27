# PRD — Pending Transaction Table

| | |
|---|---|
| **Feature** | Pending Transactions dashboard table (list + filter + Excel export) |
| **Status** | ✅ Shipped (as-built PRD, authored 2026-07-23) |
| **Product area** | Admin dashboard → transaction monitoring |
| **Primary services** | `scheme-features` (owns `transaction_status`), `scheme-service` (account/scheme JOINs, in the same Aurora `scheme` DB), S3, `web` |
| **Backend** | `scheme-features/src/handlers/transactionStatusHandler.js`, `src/models/transactionStatusModel.js`, `src/middlewares/transactionStatus.js`, `transactionStatusExcelHelper` |
| **Frontend** | `web/src/containers/dashboard/PendingTransactions/index.js`; `connectApi.getPendingTransactions` / `exportPendingTransactions` |
| **Reconciliation doc** | [pending-transactions-implementation-plan.md](../implementation/pending-transactions-implementation-plan.md) (✅ implemented as-built) |

> **Documentation note (reconciliation):** the implementation plan shipped as written. I verified the API-backed list + server-side filtering + `.xlsx` export against the code and added an as-built status banner to the plan (it was written in forward-looking "prototype → real feature" tense). No behavioural corrections needed.

---

## 1. Summary

The Pending Transaction Table is an admin dashboard screen that lists fund-level transactions from the `transaction_status` table, joined to account and strategy names/activation codes, with **all filtering and pagination performed server-side** and a **server-generated Excel export** of the full filtered result set. It replaced an earlier prototype that used hard-coded sample data, client-side filtering, and browser-built CSV.

---

## 2. Background & context

- `transaction_status` (Aurora `scheme` DB) is owned by `scheme-features` and records every fund-level transaction produced by the mandate workflows (subscribe/redeem/switch/transfer). `account`, `scheme`, and `transaction_status` share the same DB, so a single SQL JOIN resolves names/codes.
- Each row's `status` maps to a workflow status: `pending` → **"Workflow Action Required"**; `completed`/`workflow_completed` → **"Workflow Completed"**.
- `transaction_status.strategyId` sometimes holds the scheme UUID and sometimes the scheme's activation code, so the scheme JOIN matches on **either** (both unique → 1:1).

---

## 3. Goals & non-goals

### Goals
- G1 — Show real transaction rows from `transaction_status` with human-readable account/strategy context.
- G2 — Filter and paginate entirely server-side (frontend sends filters; SQL applies them).
- G3 — Export the full filtered result set to Excel via a server-generated, S3-hosted, pre-signed download.
- G4 — Hide the `transactionId` while a row is still pending.
- G5 — Default the date range to yesterday → today.

### Non-goals
- NG1 — Editing transactions (this is read/monitor only; create/update/delete endpoints exist separately for internal use).
- NG2 — The transaction lifecycle itself (owned by the `Sm*`/transfer workflows).

---

## 4. Personas & roles

| Persona | Interest |
|---|---|
| **LYNEAR admin / ops** | Monitors pending and completed transactions across accounts/strategies; exports for reconciliation. |

---

## 5. User stories

- **US1** — *As an admin*, I want to see all transactions in a date range with account and strategy names, so I can monitor activity.
- **US2** — *As an admin*, I want to filter by account, strategy, transaction id/type/fund, cheque/recurring flags, amount, value, and workflow status, and have the server apply them, so large datasets stay fast.
- **US3** — *As an admin*, I want to export the currently filtered set to Excel, so I can reconcile offline.
- **US4** — *As an admin*, I should not see a transaction id for a row that is still pending (it doesn't exist yet).

---

## 6. Functional requirements

- **FR1** — `GET /tpip/v2/transaction-status/list` returns `{ fromDate, toDate, page, pageSize, total, count, records[] }`, filtered and paginated server-side.
- **FR2** — Filters (all server-side): `fromDate`/`toDate` (range, default yesterday→today), `accountName`/`strategyName`/`transactionId`/`amount`/`unitCount` (LIKE), `transactionType`/`fund`(`fundId`) (exact), `isCheque`/`isRecurring` (yes/no derived), `workflowStatus` (`action_required`/`completed`).
- **FR3** — Pagination: 1-based `page`, `pageSize` clamped to [1, 200] (default 30); `total` from `countTransactions` (`COUNT(DISTINCT ts.id)`).
- **FR4** — Row fields: Account Name, Account Activation Code, Strategy Name, Strategy Activation Code, Transaction ID (**null when pending**), Transaction Type (label from `S`/`R`/`SS`/`SR`), Transaction Date, Amount, Value (`unitCount`), Is Cheque (`paymentMethod === 'cheque'`), Is Recurring (`isRecurring === 1`), Fund (name resolved from `fundId`), Workflow Status.
- **FR5** — `POST /tpip/v2/transaction-status/export` accepts the same filters, builds an `.xlsx` (`exceljs`) for the **full** filtered set, uploads to S3 (`exports/<uuid>-pending-transactions-*.xlsx`), and returns `{ url, expiresIn, count }` (short-lived pre-signed URL). Empty result → 400.
- **FR6** — `fromDate` must be ≤ `toDate` (else 400).
- **FR7** — Fund names are resolved via a fund-name map service and applied to both list and export.

---

## 7. Business rules & invariants

| ID | Rule |
|---|---|
| INV1 | All filtering happens in SQL; the frontend never filters rows. |
| INV2 | The WHERE clause is fully parameterized (RDS Data API named params) — no string interpolation of user input. |
| INV3 | `transactionId` is withheld (null/'') for pending rows in both list and export. |
| INV4 | Scheme JOIN matches on `schemeId` OR `activationCode`; `COLLATE utf8mb4_unicode_ci` on JOIN keys avoids collation mismatch. |
| INV5 | Export reflects exactly the same filters as the list. |

---

## 8. Data model

- **Source:** `transaction_status` (Aurora `scheme` DB) — `transactionId`, `accountId`, `strategyId`, `fundId`, `createdDatetime`, `transactionType`, `status`, `unitCount`, `amount`, `paymentMethod`, `isRecurring`.
- **JOINs:** `LEFT JOIN account` (accountName, activationCode) on `accountId`; `LEFT JOIN scheme` (schemeName, activationCode) on `schemeId` OR `activationCode`.
- **Export artifacts:** S3 `exports/*.xlsx` (pre-signed URL).

---

## 9. API surface

| Endpoint | Handler | Purpose |
|---|---|---|
| `GET /tpip/v2/transaction-status/list` | `listTransactions` | Filtered, paginated list. |
| `POST /tpip/v2/transaction-status/export` | `exportTransactions` | Excel export of full filtered set → `{ url }`. |
| (internal) create/update/delete/get-by-id | `createTransactionStatuses`, `updateTransactionStatuses`, `deleteTransactionStatuses`, `getTransactionStatusById` | Lifecycle management by workflows. |

---

## 10. UX requirements

- **UX1** — A dashboard table with column filters and an advanced-filter panel; default date range yesterday→today.
- **UX2** — Server-side pagination controls (page/pageSize).
- **UX3** — A download icon that triggers the server-side export and opens the returned pre-signed URL; a loading/exporting state.
- **UX4** — Transaction Type shown as a friendly label; Is Cheque / Is Recurring shown as Yes/No; pending rows show no transaction id.

---

## 11. Non-functional requirements

- **NFR1 (Performance)** — Server-side filter + pagination keeps large tables responsive; `pageSize` capped at 200.
- **NFR2 (Security)** — Parameterized SQL; authenticated endpoints (`bindUser`); short-lived pre-signed export URLs.
- **NFR3 (Correctness)** — `COUNT(DISTINCT ts.id)` guards duplicate JOIN matches; date validation.
- **NFR4 (Resilience)** — Export reads legacy field names (`schemeName`, `activationCode`) so it stays populated even before alias-normalised responses deploy.

---

## 12. Edge cases

| Case | Behaviour |
|---|---|
| `fromDate > toDate` | 400. |
| No rows for filters (export) | 400 "No transactions to export…". |
| Pending row | `transactionId` withheld. |
| `strategyId` holds activation code, not UUID | Scheme JOIN still resolves via activationCode. |
| Missing account/scheme match | LEFT JOIN → blank name/code, row still listed. |

---

## 13. Acceptance criteria

- [ ] AC1 — List returns server-filtered, paginated rows with account/strategy names + codes.
- [ ] AC2 — All documented filters apply in SQL; frontend does not filter.
- [ ] AC3 — Pending rows omit `transactionId`.
- [ ] AC4 — Workflow status maps pending→"Action Required", else→"Completed".
- [ ] AC5 — Export produces an `.xlsx` in S3 with the full filtered set and returns a working pre-signed URL.
- [ ] AC6 — Default date range is yesterday→today; `fromDate>toDate` rejected.

---

## 14. Rollout / operations

- Deploy `scheme-features` (handler/model/helper) and `web`.
- Ensure the export S3 bucket + pre-signed URL config exist per environment.
- No migration — reads the existing `transaction_status` table.

---

## 15. Open items & future considerations

- **O1** — Amount/Value mapping (`amount`, `unitCount`) confirmation was flagged in the plan (§9) — verify field semantics per product.
- **O2** — Fund-name resolution depends on the fund-name map service staying current.

---

## 16. Traceability (as-built)

| Area | Implementation |
|---|---|
| List (filter + paginate) | `transactionStatusHandler.listTransactions` + `transactionStatusModel.searchTransactions`/`countTransactions`/`buildSearchClause` |
| Export | `transactionStatusHandler.exportTransactions` + `transactionStatusExcelHelper.generateTransactionsExcel` → S3 pre-signed URL |
| Row mapping | `presentRow` (list), `toExcelRow` (export); `toWorkflowStatus`, `TRANSACTION_TYPE_LABELS`, `WORKFLOW_STATUS_LABELS` |
| Filters/defaults | `resolveFilters` (yesterday→today default) |
| Frontend | `web/src/containers/dashboard/PendingTransactions/index.js`; `connectApi.getPendingTransactions` / `exportPendingTransactions` |
| Source table | `transaction_status` (Aurora `scheme` DB) |
