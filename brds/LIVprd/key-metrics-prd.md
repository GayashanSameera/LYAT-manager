# PRD — Key Metrics (Accounts & Strategies Grid)

| | |
|---|---|
| **Feature** | Key Metrics — the filterable/sortable accounts + strategies data grid (the `/scheme` page) |
| **Status** | ✅ Shipped (as-built PRD, authored 2026-07-23) |
| **Product area** | LYNEAR admin → accounts overview / key metrics ("Key Matrix") |
| **Primary services** | `scheme-service` (owns key-metrics config, queries, views), `web` |
| **Backend** | `scheme-service/src/handlers/keyMetrics*.js` (Handler, Config, View, AppliedView, Filter, Shared, Stream); `src/models/keyMetricsQueries.js` + `keyMetrics*Model.js` |
| **Frontend** | `web/src/containers/scheme/` + `web/src/containers/scheme/keyMetrics/` (actions/reducers/sagas/selectors); `web/src/helpers/keyMetricsHelper.js`; `web/src/components/scheme/SchemeTable.js` + `filter/` |
| **Reconciliation doc** | [web/.../scheme/keyMetrics/implement-guide.md](../../web/src/containers/scheme/keyMetrics/implement-guide.md) (✅ v2 migration implemented) |

> **Documentation note (reconciliation):** the co-located guide was a **frontend v2 gap-analysis** that flagged server-side `sort` as "not implemented" in the backend. Reconciled against code: the v2 migration shipped (`filter-account` live, `filterSchemes` deprecated alias, `buildFilterAccountPayload` added) **and** server-side sort is now implemented in `keyMetricsQueries.js` (ORDER BY + favourites-first). I added an as-built status banner to the guide.

---

## 1. Summary

Key Metrics is the primary LYNEAR admin grid listing every account with its strategies as expandable child rows, showing configurable financial/operational columns (values, dates, statuses, subscription/redemption totals). It supports **server-side** projection (which columns), filtering (text/checkbox/range/date-range), sorting, and pagination; **valuation-date pinning** (all rows valued as of one date); **saved views** (per-user and global column/filter presets) with a remembered "current applied view"; **favourites-first** ordering; a domain-classification platform filter; and **Excel export** of the filtered result set.

---

## 2. Background & context

- Data comes from the Aurora `scheme` DB via `keyMetricsQueries.js`, which builds parameterized SQL with account rows and strategy `children[]`, an ORDER BY that wraps sort columns to compare by real value (dates via `STR_TO_DATE`), and favourites applied at the DB level before LIMIT/OFFSET.
- The API contract is **v2** (`POST /tpip/v2/scheme/filter-account`): `columns` = projection (+ view pre-filters), `filters[]` = user conditions (AND-combined), `sort`, `hiddenColumns`, `domainClassification`, `valuationDate` (`YYYYMMDD` in body). Page/pageSize on the query string.
- A DynamoDB/stream handler (`keyMetricsStreamHandler`) keeps key-metrics data current as underlying scheme data changes.

---

## 3. Goals & non-goals

### Goals
- G1 — Present accounts + strategies in one configurable grid with server-side filter/sort/paginate.
- G2 — Let users pin all rows to a chosen valuation date.
- G3 — Let users save, apply, update, and remove column/filter **views** (personal and global), remembering the last applied view.
- G4 — Surface favourite accounts first.
- G5 — Export the filtered result to Excel.
- G6 — Drive all column definitions, filter types, and value maps from a server-provided config.

### Non-goals
- NG1 — Editing account/strategy data (this is a read/analytics grid).
- NG2 — Per-strategy charts (see the Fund/Performance dashboard PRDs).

---

## 4. Personas & roles

| Persona | Interest |
|---|---|
| **LYNEAR admin** | Monitors the full book of accounts/strategies; filters/sorts/exports; builds saved views. |
| **Advisory / ops** | Uses shared global views and favourites to focus on relevant accounts. |

---

## 5. User stories

- **US1** — *As an admin*, I want to see all accounts with expandable strategy rows and the columns I care about.
- **US2** — *As an admin*, I want to filter by text/status/value ranges/date ranges and have the server apply them so large books stay fast.
- **US3** — *As an admin*, I want to sort by any column server-side, with my favourites still shown first.
- **US4** — *As an admin*, I want to value the whole grid as of a chosen valuation date.
- **US5** — *As an admin*, I want to save a set of columns+filters as a view (and use shared global views), and have my last applied view remembered.
- **US6** — *As an admin*, I want to export the current filtered grid to Excel.

---

## 6. Functional requirements

- **FR1** — `POST /scheme/filter-account?page&pageSize` returns account rows with strategy `children[]` and `pagination.totalCount`, applying `columns`/`filters`/`sort`/`hiddenColumns`/`domainClassification`/`valuationDate` server-side.
- **FR2** — Filters by type: `TEXTFIELD` → `{columnName, value}` (LIKE); `CHECKBOX_GROUP` → `{columnName, values[]}` (mapped via `dbValueMap`); `RANGE` → `{columnName, min?, max?}`; `DATETIME_RANGE` → `{columnName, from?, to?}` (`YYYYMMDD`).
- **FR3** — `columns` is projection + view pre-filters (`data`); user filters go in `filters[]`, not `columns[].data`.
- **FR4** — Server-side `sort` (`{columnName, direction ASC|DESC}`); sort column wrapped for correct typed comparison; favourites-first applied before pagination.
- **FR5** — Startup fetches in parallel: `getKeyMetricsConfig`, `getValuationDates`, `getMyViews` (+ current applied view), then an initial `filter-account`.
- **FR6** — Views: `saveView`/`getMyViews`/`updateView`/`removeView` (per-user), `saveGlobalView`/`updateGlobalView`/`removeGlobalView`/`seedGlobalViews` (global), and `saveMyCurrentAppliedView`/`getMyCurrentAppliedView`/`removeMyCurrentAppliedView` (remembered selection).
- **FR7** — Favourites via `updateUserFavoriteSchemes`; favourite accounts sort first.
- **FR8** — `exportAccountKeyMetrics` exports the filtered set to Excel (server-generated, S3, pre-signed URL — the pattern the Pending Transactions export reuses).
- **FR9** — `valuationDate` pins all rows to one date; date list from `getValuationDates`.

---

## 7. Business rules & invariants

| ID | Rule |
|---|---|
| INV1 | All filtering/sorting/pagination happens server-side; the frontend does not filter/sort loaded rows (client-side fallbacks removed post-migration). |
| INV2 | SQL is parameterized; JOIN keys use consistent collation. |
| INV3 | `filters[]` and `columns[].data` are AND-combined; view pre-filters live in `columns[].data`, user filters in `filters[]`. |
| INV4 | Favourites are ordered first at the DB level, before LIMIT/OFFSET. |
| INV5 | `valuationDate` is `YYYYMMDD` in the request body. |
| INV6 | Column set, filter types, and value maps come from the server config, not hardcoded. |

---

## 8. Data model & config

- **Source:** Aurora `scheme` DB (accounts + strategy schemes + valuation data); queries in `keyMetricsQueries.js`.
- **Config:** `getKeyMetricsConfig` (columns, `filterConfig.filterType`, `dbValueMap`, defaults) per `domainClassification`.
- **Views:** per-user views, global views, current-applied-view (persisted via the view models/handlers).
- **Favourites:** user favourite schemes.
- **Export:** Excel artifact in S3 (pre-signed URL).

---

## 9. API surface (scheme-service, v2)

| Endpoint | Handler | Purpose |
|---|---|---|
| `GET /scheme/key-metrics-config` | `getKeyMetricsConfig` | Column/filter config. |
| `POST /scheme/filter-account` | `filterAccount` | Filtered/sorted/paginated grid. |
| `POST /scheme/export-account-key-metrics` | `exportAccountKeyMetrics` | Excel export. |
| `GET /scheme/key-metrics/valuation-dates` | `getValuationDates` | Valuation date list. |
| `saveView`/`getMyViews`/`updateView`/`removeView` | view handler | Per-user views. |
| `saveGlobalView`/`updateGlobalView`/`removeGlobalView`/`seedGlobalViews` | global view handler | Shared views. |
| `saveMyCurrentAppliedView`/`getMyCurrentAppliedView`/`removeMyCurrentAppliedView` | applied-view handler | Remembered selection. |
| `updateUserFavoriteSchemes` | scheme handler | Favourites. |

---

## 10. UX requirements

- **UX1** — Accounts grid with expandable strategy child rows; column visibility from config/view.
- **UX2** — Filter panel widgets per type (text/checkbox/range/date-range) + a search box mapped to a `TEXTFIELD` filter.
- **UX3** — Column-header sort triggers a server re-fetch (page resets to 1; sort preserved across pagination).
- **UX4** — Valuation-date picker (display `DD-MM-YYYY`, send `YYYYMMDD`).
- **UX5** — View selector (personal + global), save/update/remove; last applied view restored on load.
- **UX6** — Favourite toggle; download/export control.

---

## 11. Non-functional requirements

- **NFR1 (Performance)** — Server-side everything; lazy JOIN of heavy columns (TSS/recurring) only when a view needs them.
- **NFR2 (Security)** — Authenticated (`bindUser`); parameterized SQL.
- **NFR3 (Consistency)** — Stream handler keeps key-metrics current with scheme changes.
- **NFR4 (Config-driven)** — New columns/filters are configuration, not code.

---

## 12. Edge cases

| Case | Behaviour |
|---|---|
| No view selected | Backend returns `default:true` columns. |
| `strategyId`/scheme resolves by code vs UUID | Handled in the underlying joins. |
| Sort + pagination + filter combined | Sort/filters preserved; page resets to 1 on new filter/sort. |
| Valuation date changed | All rows re-valued to that date. |
| Favourites present | Ordered first regardless of sort. |

---

## 13. Acceptance criteria

- [ ] AC1 — `filter-account` applies columns/filters/sort/pagination server-side; response has account rows + strategy children + total.
- [ ] AC2 — Each filter type maps to the correct `filters[]` shape; user filters not stuffed into `columns[].data`.
- [ ] AC3 — Column-header sort re-fetches server-side; favourites remain first.
- [ ] AC4 — Valuation date pins all rows; date list loads from the endpoint.
- [ ] AC5 — Views (personal + global) save/apply/update/remove; last applied view restored.
- [ ] AC6 — Export produces an Excel of the filtered set via a pre-signed URL.

---

## 14. Rollout / operations

- Deploy `scheme-service` (handlers/models/queries) and `web`.
- Seed global views (`seedGlobalViews`) and key-metrics config per environment.
- Ensure the export S3 bucket + pre-signed URL config exist.

---

## 15. Open items & future considerations

- **O1** — `TEXTFIELD` filter widget parity in the filter component (search box already uses `filters[]`).
- **O2** — Continued lazy-JOIN performance tuning for heavy columns per view.

---

## 16. Traceability (as-built)

| Area | Implementation |
|---|---|
| Grid query (filter/sort/paginate/favourites) | `scheme-service/src/models/keyMetricsQueries.js`; `keyMetricsHandler.filterAccount` |
| Config | `keyMetricsConfigHandler` → `getKeyMetricsConfig` |
| Export | `keyMetricsHandler.exportAccountKeyMetrics` (Excel → S3 pre-signed) |
| Valuation dates | `getValuationDates` |
| Views | `keyMetricsViewHandler`, `keyMetricsGlobalViewModel`, `keyMetricsAppliedViewHandler`, `keyMetricsCurrentAppliedViewModel` |
| Favourites | `updateUserFavoriteSchemes` + favourites-first ORDER BY |
| Stream sync | `keyMetricsStreamHandler` |
| Frontend payload/build | `web/src/helpers/keyMetricsHelper.js` (`buildFilterAccountPayload`, `mapFilterFieldToApiFilter`, `toApiDateYyyyMmDd`); `connectApi.filterAccount` |
| Frontend grid | `web/src/containers/scheme/` + `keyMetrics/` sagas; `components/scheme/SchemeTable.js` + `filter/` |
