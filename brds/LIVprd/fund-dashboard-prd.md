# PRD — Fund Dashboard

| | |
|---|---|
| **Feature** | Global fund performance dashboard for LYNEAR unit trust funds (`/fund-dashboard`) |
| **Status** | ✅ Shipped (Phases 1–2 as-built; some Phase 3 items open) — PRD authored 2026-07-23 |
| **Product area** | Analytics → public/global fund performance (not account-specific) |
| **Primary services** | `dashboard` (chart config/data/date-list), analytics pipeline (chart data source), `web` |
| **Frontend** | `web/src/containers/fundDashboard/` (+ `implement-guide.md`); shared FM rearrange at `web/src/containers/schemeOptions/charts/fm/dashboard/rearrange/` |
| **Backend** | `dashboard/src/handlers/chartHandler.js` (`getChartConfig`, `getChartData`, `getDateList`, chart list) |
| **Reconciliation doc** | [web/.../fundDashboard/implement-guide.md](../../web/src/containers/fundDashboard/implement-guide.md) (accurate as-built) · [dashboard-changes.md](../implementation/dashboard-changes.md) |

> **Documentation note (reconciliation):** the co-located implement-guide is accurate as-built (Phase 1 & 2 checkboxes ticked, revision history present). Component files and the `dashboard` service endpoints (`getChartConfig`, `getDateList`) were verified against code. No corrective edits needed; the guide's Phase 3 items are carried into §15 (Open items).

---

## 1. Summary

The Fund Dashboard is a **global** performance view for LYNEAR's unit trust funds (Income, Liquid Money, Dynamic Opportunities, Optimal Yield). Unlike the account/strategy dashboard, it is **not tied to a user account** — every dashboard API call uses the synthetic scheme id `FUND_DASHBOARD`, and the selected **fund type** (`UTIF`, `UTLMF`, …) is passed as the `scheme` parameter. Users pick a fund, view a carousel of charts (returns table, daily NAV, asset/sector/credit/maturity allocation, general facts), and can rearrange the chart order. Chart configuration and data are API-driven (produced by the analytics pipeline).

---

## 2. Background & context

- The page reuses the FM dashboard chart infrastructure (config-driven charts, rearrange, chart registry) but with `FUND_DASHBOARD` as the scheme id and `fundType` as the `scheme` param.
- Chart definitions come from `GET /dashboard/getChartConfig/FUND_DASHBOARD` (a per-fund list with `chartConfigs[]`); data from `getChartData` per `templateName`+`fundType`; valuation dates from `getDateList` (with a dummy fallback when empty).
- Legacy URLs (`/knowledge-centre`, the old FM rearrange path) redirect here.

---

## 3. Goals & non-goals

### Goals
- G1 — Present a global, fund-type-selectable performance dashboard independent of any account.
- G2 — Drive the fund list and per-fund chart set entirely from API config.
- G3 — Render the fund's charts (returns, NAV, allocations, facts) with data fetched per template + fund type.
- G4 — Let users rearrange chart order and preserve the selected fund across navigation.

### Non-goals
- NG1 — Account/strategy-specific performance (see the Performance Dashboard PRD).
- NG2 — Producing the analytics/chart data (owned by the analytics pipeline).
- NG3 — Editing fund data.

---

## 4. Personas & roles

| Persona | Interest |
|---|---|
| **Investor / prospect** | Views global fund performance and characteristics. |
| **LYNEAR admin** | Reviews fund dashboards; arranges chart order. |

---

## 5. User stories

- **US1** — *As a user*, I want to select a fund and see its performance charts, so I can assess it.
- **US2** — *As a user*, I want the charts to reflect the latest available data by fund type.
- **US3** — *As a user*, I want to rearrange the chart order and have my selected fund preserved when I navigate.
- **US4** — *As a product owner*, I want the fund list and chart set to be config-driven so changes don't need a code release.

---

## 6. Functional requirements

- **FR1** — `/fund-dashboard` (auth-protected); optional `?fund=UTIF` preserves the selected fund. `/fund-dashboard/rearrange/:fundType` for drag-and-drop ordering; legacy URLs redirect in.
- **FR2** — Fund selector + per-fund `chartConfigs` from `GET /tpip/v1/dashboard/getChartConfig/FUND_DASHBOARD` (parsed by `parseFundDashboardConfig`).
- **FR3** — Chart data via `GET /tpip/v1/dashboard/getChartData` with `schemeId=FUND_DASHBOARD`, `scheme=<fundType>`, `name/templateName`, `tenant=LYNEAR`, `startDate/endDate` (`YYYYMMDD`); fetched by `createFundChartFetcher`.
- **FR4** — Valuation dates via `getDateList` (`activationCode=<fundType>`, `schemeClassification=FUND_DASHBOARD`); dummy fallback when empty.
- **FR5** — Chart types are resolved via `fundChartRegistry` and detailed in §6A (returns table, daily NAV, security/sector allocation + historical variants, maturity profile, credit profile, general facts).
- **FR6** — Carousel shows 4 charts per slide (react-slick) with arrow navigation.
- **FR7** — Rearrange uses the shared FM Rearrange with `fundType` in the saga; Redux `chartList` order takes priority over static API configs on the main page.
- **FR8** — Fund types & names: `UTDOF` (Dynamic Opportunities), `UTIF` (Income, default), `UTLMF` (Liquid Money), `UTOYF` (Optimal Yield).

---

## 6A. Chart catalogue (detailed, as-built)

All fund charts are config-driven: each has a `type` (→ React component via `fundChartRegistry`) and a `templateName` (→ analytics chart-data template). Data is fetched by `getChartData` with `schemeId=FUND_DASHBOARD`, `scheme=<fundType>`, `name=<templateName>`, `tenant=LYNEAR`, and a date range. Charts are scoped to the whole **fund** (not a client strategy). Registry: `web/src/containers/fundDashboard/fundChartRegistry.js`; fallback list: `constants.js` `FUND_DASHBOARD_CHART_LIST`.

| Title | `type` | `templateName` | Component | What it shows |
|---|---|---|---|---|
| Performance Summary | `FundTableOfReturns` (alias `FundPerformanceReturns`) | `fund_table_of_returns` | `FundTableOfReturnsChart` | Table of the fund's returns across standard horizons (3M/6M/12M/… / SI), cumulative & annualised. |
| Daily NAV | `FundDailyNav` | `fund_daily_nav` | `FundDailyNavChart` | Line of the fund's daily unit NAV over the selected period. |
| Security Allocation | `FundAssetAllocation` | `fund_asset_allocation` | `FundAssetAllocationChart` | Current asset/security-class allocation of the fund (donut/bar). |
| Security Allocation — Historical | `FundAssetAllocationHistorical` | `fund_asset_allocation_historical` | `FundAssetAllocationHistoricalChart` | Asset/security allocation over time (stacked area/bar). |
| Equity Sector Allocation | `FundSectorAllocation` | `fund_sector_allocation` | `FundSectorAllocationChart` | Current equity sector breakdown of the fund. |
| Equity Sector Allocation — Historical | `FundSectorAllocationHistorical` | `fund_sector_allocation_historical` | `FundSectorAllocationHistoricalChart` | Equity sector breakdown over time. |
| Maturity Profile | `FundMaturityProfile` | `fund_maturity_profile` | `FundMaturityProfileChart` | Fixed-income maturity buckets of the fund's holdings (bar). |
| Credit Profile | `FundCreditProfile` | `fund_credit_profile` | `FundCreditProfileChart` | Credit-rating composition of the fund's holdings (bar). |
| General Facts | `FundGeneralFacts` | `fund_general_facts` | `FundGeneralFactsChart` | Static fund facts (AUM, benchmark, risk level, TER, inception, etc.). |

Notes:
- Each chart config carries `fundTypes[]` (which funds it applies to), `nullCheck` (fields that must be present to render), `sortOrder`, and `show` — so the per-fund set and order are fully data-driven.
- Shared building blocks: `FundApiChart` (generic API-backed chart wrapper), `FundDonutChart`, `FundChartCard` (card shell with title + download).
- Data originates from the analytics engine's fund-level outputs (Uploads 03/04/05 fund data → chart-data templates), served via the `dashboard` service; demo fallbacks (`fundDemoData.js`) render when a template returns empty.

---

## 7. Business rules & invariants

| ID | Rule |
|---|---|
| INV1 | All dashboard APIs use the synthetic `FUND_DASHBOARD` scheme id; fund type is the `scheme` param. |
| INV2 | The page is not tied to any user account/strategy. |
| INV3 | Fund list + chart set are API-config-driven, not hardcoded (static fallback exists for offline/empty). |
| INV4 | Selected fund is preserved via `?fund=` across navigation and rearrange. |
| INV5 | Redux (user-saved) chart order overrides static API order on the main page. |

---

## 8. Data model & config

- **Chart config:** `getChartConfig/FUND_DASHBOARD` → per-fund `{ fundType, fundName, chartConfigs[] }` (`type`, `templateName`, `fundTypes`, `nullCheck`, `sortOrder`, `show`).
- **Chart data:** `getChartData` per `templateName`+`fundType` (from the analytics pipeline outputs).
- **Rearrange:** user chart order in the FM dashboard DynamoDB store, keyed `schemeId=FUND_DASHBOARD` (+ `fundType`).
- **Demo fallback:** `fundDemoData.js` when APIs return empty.

---

## 9. UX requirements

- **UX1** — Fund dropdown; chart carousel (4/slide) with arrows; per-chart download.
- **UX2** — Rearrange route with drag-and-drop; back returns to `?fund=<fundType>`.
- **UX3** — Chart thumbnails from `CHART_IMG_MAP`.
- **UX4** — Graceful empty/loading states (dummy dates / demo data fallback).

---

## 10. Non-functional requirements

- **NFR1 (Config-driven)** — New charts/funds are configuration, not code.
- **NFR2 (Reuse)** — Reuses the FM dashboard chart/rearrange infrastructure.
- **NFR3 (Resilience)** — Dummy date list + demo data fallbacks keep the page usable before all APIs are live.
- **NFR4 (Auth)** — Route and APIs are Cognito-authorized.

---

## 11. Edge cases

| Case | Behaviour |
|---|---|
| Chart data API empty | Demo/fallback data shown (to be gated behind env flag — Phase 3). |
| `getDateList` empty | `buildLynearDummyDateList()` fallback. |
| Fund not in a chart's `fundTypes` | Chart hidden for that fund. |
| Legacy URL | Redirects to `/fund-dashboard` / rearrange. |
| User-saved order exists | Applied over static config. |

---

## 12. Acceptance criteria

- [ ] AC1 — `/fund-dashboard` loads a config-driven fund selector and per-fund charts.
- [ ] AC2 — Selecting a fund fetches chart data with `FUND_DASHBOARD` + `fundType`.
- [ ] AC3 — All 7 chart types render via the registry; carousel paginates 4/slide.
- [ ] AC4 — Rearrange persists and applies on the main page; `?fund=` preserved.
- [ ] AC5 — Empty data/date responses fall back gracefully.

---

## 13. Rollout / operations

- Deploy `web` + ensure `dashboard` service serves `getChartConfig/FUND_DASHBOARD` and fund chart data (fed by the analytics pipeline).
- Seed the `FUND_DASHBOARD` chart config; ensure fund analytics outputs are available.

---

## 14. Traceability (as-built)

| Area | Implementation |
|---|---|
| Page + fund selector | `web/src/containers/fundDashboard/index.js`; `fundDashboardConfig.js` (`parseFundDashboardConfig`) |
| Charts + data fetch | `FundCharts.js`, `chartFetch.js` (`createFundChartFetcher`), `fundChartRegistry.js`, `components/*` |
| Config/data/date APIs | `dashboard/src/handlers/chartHandler.js` (`getChartConfig`, `getChartData`, `getDateList`) |
| Rearrange | `fundDashboard/rearrange/` + shared `schemeOptions/charts/fm/dashboard/rearrange/` (FUND_DASHBOARD branch) |
| Routes/redirects | `web/src/routes/index.js` |

---

## 15. Open items (Phase 3, from the guide)

- **O1** — Real valuation dates from `getDateList` for `FUND_DASHBOARD` (remove dummy fallback).
- **O2** — Date-range pickers if history filtering is required.
- **O3** — IoT push refresh when fund analytics step functions complete.
- **O4** — Gate/remove `fundDemoData.js` behind an env flag once all chart APIs are live.
- **O5** — Per-`fundType` rearrange keys in DynamoDB if separate layouts per fund are needed.
- **O6** — Align mobile `FundDashboardScreen` with the same API contract.
