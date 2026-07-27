# PRD — Investor Performance Dashboard

| | |
|---|---|
| **Feature** | Investor Performance Dashboard — performance charts for a selected account or strategy |
| **Status** | ✅ Shipped (as-built PRD, authored 2026-07-23) |
| **Product area** | Investor experience → account/strategy performance analytics |
| **Primary services** | `dashboard` (chart config/data), `analyticMonitor` + analytics pipeline (compute), IoT (real-time push), `web` |
| **Frontend** | `web/src/containers/schemeOptions/charts/fm/` (chartingComponents, dashboard, rearrange, sagas) + `web/src/containers/dashboard/` |
| **Backend** | `dashboard/src/handlers/chartHandler.js`, `dashboard/src/assets/chartConfigs.yml`; investor-analytics Lambdas + Step Functions |
| **Reconciliation docs** | [investor-performance-dashboard.md](../requirements/investor-performance-dashboard.md) (Draft req; feature shipped) + [-user-stories](../requirements/investor-performance-dashboard-user-stories.md); [investor-analytics-charts.md](../requirements/investor-analytics-charts.md); [investor-analytics-code-implementation-overview/-backend/-frontend.md](../implementation/investor-analytics-code-implementation-overview.md); [dashboard-changes.md](../implementation/dashboard-changes.md) |

> **Documentation note (reconciliation):** the requirements doc is marked "Draft" but the feature **shipped** — the chart components (`LKRPortfolioGrowthLine`, `CumulativeInvestmentActions`, `PortfolioAllocation`, …) exist and are powered by the investor-analytics backend (Lambdas + Step Functions) with IoT real-time updates, documented in the `investor-analytics-code-implementation-*` docs. I added an as-built pointer to the requirements doc. Those implementation docs are the authoritative as-built reference; this PRD consolidates the product view.

---

## 1. Summary

The Investor Performance Dashboard is the screen where an investor (or a Lynear user on their behalf) views performance charts for a selected **account** (aggregated across its strategies) or a single **strategy**. It presents multiple chart sections (paged grids) — portfolio growth over time, cumulative investment actions between two periods, portfolio allocation, and a tabular performance summary — over a user-chosen date range/valuation date. Users can rearrange chart order, download charts and underlying data, and pin up to two charts to their Investor Dashboard home view. Chart data is produced by the analytics pipeline and pushed to the UI in real time via IoT.

---

## 2. Background & context

- Charts are config-driven (`dashboard/src/assets/chartConfigs.yml`, `getChartConfig`) and rendered by shared FM charting components; data comes from `getChartData` per template, produced by the investor-analytics Step Functions/Lambdas from uploaded data (see the Analytic File Upload PRD).
- Real-time refresh: when analytics step functions complete, the frontend receives IoT Pub/Sub updates and re-renders (per `investor-analytics-code-implementation-frontend.md`).
- Shares the dashboard/chart/rearrange infrastructure with the Fund Dashboard (which uses the synthetic `FUND_DASHBOARD` scheme id; this one uses the real `schemeId`).

---

## 3. Goals & non-goals

### Goals
- G1 — Show performance charts for a selected account (aggregated) or single strategy.
- G2 — Let users set a date range / valuation date that refreshes all charts.
- G3 — Provide paged chart sections (grids) with navigation.
- G4 — Let users rearrange chart order and download charts + underlying data.
- G5 — Let users pin up to two charts to the Investor Dashboard home view.
- G6 — Update charts in real time when analytics finish (IoT).

### Non-goals
- NG1 — Performance/return/allocation calculation formulas (owned by the analytics pipeline/Excel models).
- NG2 — Back-office valuation/data updates.
- NG3 — Global fund performance (see the Fund Dashboard PRD).

---

## 4. Personas & roles

| Persona | Involvement |
|---|---|
| **Investor** | Views performance charts for their own accounts/strategies; rearranges, downloads, pins home charts. |
| **Lynear user** | Views performance dashboards for any account/strategy (subject to permissions); same charts/behaviour. |

---

## 5. User stories

- **US1** — *As an investor*, I want to see my portfolio growth and allocation for an account or strategy over a chosen period.
- **US2** — *As an investor*, I want to change the date range and have all charts refresh.
- **US3** — *As an investor*, I want to rearrange the charts and download them (with data).
- **US4** — *As an investor*, I want to choose up to two charts to appear on my dashboard home.
- **US5** — *As an investor viewing an account*, I want aggregated data across strategies; viewing a strategy, just that strategy.
- **US6** — *As an investor*, I want charts to update automatically when new analytics are ready.

---

## 6. Functional requirements

- **FR1** — Accessed via Account → (Account > Strategy) → Dashboard tab → Performance Dashboard.
- **FR2** — Header controls: Start Date, End Date (valuation date), Download Charts, Rearrange toggle. Changing dates refreshes all visible charts.
- **FR3** — Chart sections rendered as paged grids (e.g. 2×2) with page indicator dots and left/right navigation.
- **FR4** — Charts include the **six investor analytics charts** detailed in §6A (Portfolio Growth, Cumulative Investment Actions, Portfolio Allocation, Credit Profile, Value of LKR 100, Table of Returns).
- **FR5** — Data scope switches by view: strategy view shows that strategy; account view aggregates across all strategies under the account.
- **FR6** — Rearrange mode reorders charts within a section; order persists per user.
- **FR7** — Download produces a bundle (PDF/ZIP) of charts and/or underlying data for the current page + date range.
- **FR8** — Users can select up to **two** charts to appear on the Investor Dashboard home view.
- **FR9** — Charts refresh in real time via IoT when analytics complete.
- **FR10** — Chart set/config comes from `getChartConfig` (`chartConfigs.yml`); data from `getChartData` per template; valuation dates from `getDateList` (dummy fallback when empty).

---

## 6A. Chart catalogue (detailed, as-built)

The dashboard renders **six** investor analytics charts. Full pipelines, storage, and formulas are in the [Analytics Data Pipelines & Calculations Guide](../implementation/analytics-data-pipelines-and-calculations-guide.md); calculation spec in [investor-analytics-charts.md](../requirements/investor-analytics-charts.md). Charts 1 & 4 read source data directly; Charts 2, 3, 5, 6 read pre-computed step-function result tables.

### Chart 1 — LKR Portfolio Growth (line)
- **Purpose:** total LKR value of the strategy over time.
- **Source:** `TX_PTPC_LYNEAR` (`lyn-daily-balances`, Upload 01) — direct read.
- **Calc:** strategy view = daily `total_strategy_value` in `[startDate,endDate]`; account view = Σ strategies' `total_strategy_value` per date.
- **API:** `GET /tpip/v1/lyn/portfolio-growth?strategyId&startDate&endDate` → `{ data:[{date,value}] }`.
- **Render:** line; X=date, Y=LKR; empty state "No balance data available…".

### Chart 2 — Cumulative Investment Actions (waterfall bar)
- **Purpose:** decompose value change between two dates into cash flows vs. market return.
- **Bars:** V(0) opening · +S subscriptions · −R redemptions · UG unrealised gain · V(T) closing.
- **Source:** `lyn-daily-balances` (V0,VT) + `lyn-daily-transactions` (S,R); result cached in `LYN_CUMULATIVE_ACTIONS_RESULTS` (30-day TTL).
- **Calc:** `S = Σ SUBSCRIPTION amount_lkr`; `R = Σ REDEMPTION amount_lkr`; **`UG = V(T) − V(0) − S + R`** (identity `V(T)=V(0)+S−R+UG`).
- **Trigger:** on-demand step function `lynCumulativeActions` (dashboard open / date change); poll status; IoT push on completion.
- **API:** `POST /tpip/v1/lyn/execute-dashboard-analytics` then `GET /tpip/v1/lyn/cumulative-actions?strategyId&startDate&endDate` → `{ V0,VT,S,R,UG }`.

### Chart 3 — Portfolio Allocation (donut + sector bars)
- **Purpose:** four progressive views — by fund, then Equity/FI/Cash asset classes, then Equity/FI/Cash **sector** breakdowns.
- **Source:** `lyn-daily-balances` (end-date fund values) + `lyn-monthly-fund-data` (latest month fund %s); result in `LYN_PORTFOLIO_ALLOCATION_RESULTS`.
- **Calc:** by-fund `%F = V(T,F)/V(T)`; asset class `Strategy% in Ai = Σ_F [ V(T,F)/V(T) × F{Ai%} ]`; sectors same weighting on each fund's sector %.
- **Staleness:** fund %s are monthly (Upload 03) — `fundDataMonth` returned + shown ("Fund allocations as at {month}").
- **API:** `GET /tpip/v1/lyn/portfolio-allocation?strategyId&date` → `{ allocationByFund[], allocationByAsset[], allocationByEquity/FI/CashSectors[], fundDataMonth }`.
- **Render:** donut (by fund, centre = total LKR) + tabs for Equity/FI/Cash sector bars; staleness badge.

### Chart 4 — Credit Profile of Holdings (bar)
- **Purpose:** credit-quality composition per fund held.
- **Source:** `TX_PTPC_LYNEAR` (`lyn-monthly-fund-alloc`, Upload 04) — direct read, **no calc**.
- **Buckets:** Fitch/LRA (`Treasuries, AA-, A+, A, A-, BBB+, BBB, BBB-`), transitioning to Equity/FI/Cash view (both stored; UI toggle).
- **API:** `GET /tpip/v1/lyn/credit-profile?fundCode&reportMonth` → `{ allocations:[{assetClass,creditRating,allocationPct}] }`.
- **Render:** horizontal/stacked bar; fund selector (LLMF/LDOF/LIF); "As at {reportMonth}".

### Chart 5 — Value of LKR 100 Invested (line)
- **Purpose:** normalised growth index (base 100) for easy comparison.
- **Source:** `lyn-daily-balances`; result in `LYN_LKR100_RESULTS` (computed as an extension of `lynPortfolioAllocation`).
- **Calc:** `V(100)(t) = total_strategy_value(t) / total_strategy_value(t0) × 100` for t from inception to latest; `t0` = user's start date (normalisation base).
- **API:** `GET /tpip/v1/lyn/lkr100?strategyId&startDate&endDate` → `{ inceptionDate, normalisationDate, data:[{date,lkr100}] }`.
- **Render:** line; reference line at y=100; label "LKR 100 invested on {normalisationDate}".

### Chart 6 — Table of Returns (table)
- **Purpose:** standardised return horizons (3M/6M/12M cumulative; 24M/36M annualised; SI both).
- **Source:** `lyn-daily-balances`; result in `LYN_RETURNS_RESULTS` (extension of `lynPortfolioAllocation`).
- **Calc:** `CumReturn = V(t(T))/V(t(T)−Nm) − 1`; `AnnReturn = (1+CumReturn)^(365/Days) − 1`; SI: `V(t(T))/V(t(I)) − 1` and its annualisation.
- **API:** `GET /tpip/v1/lyn/returns?strategyId` → `{ returns:{ '3M':{cumulative}, …, 'SI':{cumulative,annualised} } }`.
- **Render:** table (Period | Return % | Type); green/red for +/−; "(ann.)" marker; SI shows both.

> **Note:** the requirements doc ([investor-performance-dashboard.md](../requirements/investor-performance-dashboard.md)) frames the visible set as portfolio growth + cumulative actions + allocation + summary; the as-built analytics implementation delivers the full six charts above. Which subset appears in a given dashboard section is driven by `dashboard` chart config.

---

## 7. Business rules & invariants

| ID | Rule |
|---|---|
| INV1 | Account view aggregates across strategies; strategy view is scoped to one strategy. |
| INV2 | Date range/valuation date applies to all charts on the page. |
| INV3 | Chart definitions are config-driven, not hardcoded. |
| INV4 | At most two charts can be pinned to the home view. |
| INV5 | Real-time updates arrive via IoT when the analytics pipeline finishes. |
| INV6 | Calculations are owned by the analytics pipeline; the dashboard only renders. |

---

## 8. Data model & config

- **Chart config:** `dashboard/src/assets/chartConfigs.yml` → `getChartConfig` (per scheme classification).
- **Chart data:** `getChartData` per `templateName` + `schemeId` (+ date range), sourced from analytics outputs.
- **User layout:** per-user chart order + pinned home charts (dashboard store).
- **Real-time:** IoT Pub/Sub topic delivering completion/refresh events.

---

## 9. UX requirements

- **UX1** — Date controls header (Start/End, Download, Rearrange).
- **UX2** — Paged 2×2 chart grid with dot indicators + edge arrows.
- **UX3** — Rearrange mode (drag-and-drop) with persistence.
- **UX4** — Download bundle action.
- **UX5** — "Pin to home" selection (max two).
- **UX6** — Loading/empty states; dummy date fallback.

---

## 10. Non-functional requirements

- **NFR1 (Real-time)** — IoT push refresh on analytics completion.
- **NFR2 (Config-driven)** — New charts are configuration + a charting component.
- **NFR3 (Reuse)** — Shares FM charting/rearrange infrastructure with the Fund Dashboard.
- **NFR4 (Auth/permissions)** — Investors see their own; Lynear users see any (permission-gated).
- **NFR5 (Performance)** — Charts fetch per template; date changes batch a refresh.

---

## 11. Edge cases

| Case | Behaviour |
|---|---|
| Account with multiple strategies | Aggregated across strategies. |
| Single strategy view | Scoped to that strategy. |
| Empty valuation dates | Dummy date fallback. |
| No data for period | Chart shows empty/placeholder. |
| More than two home-pin attempts | Blocked at two. |
| Analytics completes while viewing | IoT push refreshes charts. |

---

## 12. Acceptance criteria

- [ ] AC1 — Performance Dashboard opens under the account Dashboard tab for account and strategy views.
- [ ] AC2 — Date range changes refresh all charts; account view aggregates, strategy view scopes.
- [ ] AC3 — Portfolio growth, cumulative actions, allocation, and summary charts render from config/data.
- [ ] AC4 — Rearrange persists; download produces charts + data bundle.
- [ ] AC5 — Up to two charts can be pinned to the home view.
- [ ] AC6 — IoT push updates charts when analytics finish.

---

## 13. Rollout / operations

- Deploy `web` + `dashboard` service; seed `chartConfigs.yml` per classification.
- Ensure the investor-analytics Lambdas/Step Functions + IoT topic are provisioned (see investor-analytics implementation docs) and fed by the analytics file-upload pipeline.

---

## 14. Open items & future considerations

- **O1** — Requirements doc still "Draft" — align it with the shipped implementation if it will be maintained.
- **O2** — Real valuation dates vs dummy fallback (shared with the Fund Dashboard).
- **O3** — Download bundle format (PDF/ZIP) confirmation per product.

---

## 15. Traceability (as-built)

| Area | Implementation |
|---|---|
| Chart components | `web/src/containers/schemeOptions/charts/fm/chartingComponents/` (`LKRPortfolioGrowthLine`, `CumulativeInvestmentActions`, `PortfolioAllocation`, `PortfolioAllocationByMaturity`, …) |
| Chart config/data | `dashboard/src/handlers/chartHandler.js` (`getChartConfig`, `getChartData`, `getDateList`); `dashboard/src/assets/chartConfigs.yml` |
| Compute pipeline | investor-analytics Lambdas + Step Functions (`investor-analytics-code-implementation-backend.md`) |
| Real-time updates | IoT Pub/Sub (`investor-analytics-code-implementation-frontend.md`) |
| Rearrange / home-pin | `schemeOptions/charts/fm/dashboard/` + sagas; investor dashboard home wiring |
| Requirements | `investor-performance-dashboard.md` (+ user stories), `investor-analytics-charts.md` |
