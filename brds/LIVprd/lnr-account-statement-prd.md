# PRD — Account Statement Workflow (`LnrAccountStatement`)

| | |
|---|---|
| **Workflow key** | `LnrAccountStatement` |
| **Title** | Account Statement |
| **Workflow type** | `ACCOUNT` · product `LYNEAR_AM` |
| **Status** | ✅ Shipped (as-built PRD, authored 2026-07-23) |
| **Product area** | Account lifecycle → Requesting statements & reports |
| **DRS reference** | 1.2 Statements & Reports |
| **Primary services** | `workflow-management`, `generate`, `reports`, `artifact-name-service`, `file-manager`, `notification`, `auditTrail`, `user-service` (claims), `analyticMonitor` (fund data), `web` |
| **Config (source of truth)** | `micro-services/workflow-management/src/assets/workflowConfigs/LYNEAR/LnrAccountStatement.yml` |
| **Reconciliation docs** | [lnr-account-statement-final-implementation-plan.md](../implementation/lnr-account-statement-final-implementation-plan.md) (⚠️ superseded), [unit-price-report-account-statement-implementation-plan.md](../implementation/unit-price-report-account-statement-implementation-plan.md) (§12 authoritative) |

> **Documentation note (reconciliation):** the "final implementation plan" doc was **stale** — it described a 4-step, `SA_PUBLISH_DOCUMENT`, `cl-1` model with no client self-service path, marked "Planned." The shipped workflow is a **5-step, two-path, config-driven** design. I added an as-built correction banner to that doc pointing here and to the YAML/unit-price §12 (which the YAML header itself designates as verified-on-dev). The unit-price doc's own status banner already flags its older sections as predating current mechanics.

---

## 1. Summary

`LnrAccountStatement` lets an account request statements and reports and have them fulfilled and published. It is a **config-driven two-path workflow**: the four DRS document types (Tax Report, Account Statement, Statement to Third Party, Other) follow a **LYNEAR-governed** path (client requests → LYNEAR generates/uploads → LYNEAR reviews → LYNEAR publishes), while the non-DRS **Unit Price Report** follows a **client self-service** path (client requests → client generates → client's download publishes and ends the workflow). Which path a request takes is decided at request time by a single CUSTOM state flag, `isStatementLynearActionEnabled`, whose value is derived from the config itself — so adding a new document type is a config-only change with no code or expression edits.

---

## 2. Background & context

- The workflow reuses the platform's generic step actions (`SA_PROCEED`, `SA_UPDATE`, `SA_DOC_UPLOAD`, `SA_AUTHORIZE`, `SA_PUBLISH_MANDATE`) and the shared Generate/Upload frontend components — **no bespoke step-action hooks** were added (a hard constraint of the design).
- Document generation uses the `generate` service ("Option A"), with template selection in `generate/src/assets/generateDoc.js` under `templateConditions.LnrAccountStatement`.
- Document types, sections, and display are governed by `file-manager` (`documentConfig.yml`), `reports` (`reportConfig.yml`), and `artifact-name-service` (`artifactNameTemplates.yml`).
- Statement claims are **dedicated** (`cl-AS-1..4`) and must be seeded and granted to groups before the config is activated in an environment; notification codes are `N-AS-1..4`.
- The workflow is available only when the account is not mid-opening (`!isAccountOpenActive`).

---

## 3. Goals & non-goals

### Goals
- G1 — Let a client (or admin) request any supported statement/report type with type-specific inputs.
- G2 — Route the four DRS types through LYNEAR generate → review → publish; the investor's role ends at the request.
- G3 — Let Unit Price Report be fully client self-service (request → generate → publish-on-download), with no admin steps.
- G4 — Make document-type routing **config-driven** so new types need no code/expression changes.
- G5 — Publish documents to the account's document directory with the correct status, and notify.
- G6 — Reuse existing generic step actions and Generate/Upload components without new hook logic.

### Non-goals
- NG1 — Bespoke per-type orchestration hooks (explicitly avoided).
- NG2 — Statement content/calculation logic (owned by `generate`/`reports` templates; the DRS 1.1 report-data/Excel/download plan lives in the unit-price doc §12).
- NG3 — Any change to unrelated workflows or the generic step-action handlers.

---

## 4. Personas & roles

| Role | Involvement |
|---|---|
| **client** (investor) | Requests statements (`reqAccountStatement`); for Unit Price Report, also generates and publishes via download (`genClientStatement`). |
| **admin** (LYNEAR ops) | For the four DRS types: generates/uploads (`genAccountStatement`), reviews/authorizes (`revwAccountStatement`), publishes (`publAccountStatement`). |

Claims: `cl-AS-1` (request, client+admin), `cl-AS-2` (generate, client+admin — shared by both generate steps), `cl-AS-3` (review, admin), `cl-AS-4` (publish, admin).

---

## 5. User stories

- **US1** — *As a client*, I want to request a Tax Report / Account Statement / Third-Party Statement / Other with the right inputs for each type, so LYNEAR can produce it.
- **US2** — *As a LYNEAR operator*, I want to generate or upload the requested document, have it reviewed, and publish it to the client, so the client receives an authorized statement.
- **US3** — *As a client*, I want to generate a Unit Price Report myself and download it immediately without waiting for LYNEAR, so I get self-service reports.
- **US4** — *As a product owner*, I want to add a new statement type by editing config only, so we don't ship code for each new document type.
- **US5** — *As a client requesting a Unit Price Report*, I want to pick a date range and one or more of the funds my account is subscribed to.

---

## 6. Workflow steps (as-built from `LnrAccountStatement.yml`)

Gate: `!isAccountOpenActive`.

| Sort | Step key | Title | Role | Path | Enable |
|---|---|---|---|---|---|
| 1 | `reqAccountStatement` | Statement | client, admin | both | always |
| 2 | `genAccountStatement` | Generate / Upload (LYNEAR) | admin | LYNEAR | `reqAccountStatement && isStatementLynearActionEnabled` |
| 3 | `genClientStatement` | Generate | client | self-service | `reqAccountStatement && !isStatementLynearActionEnabled` (terminal) |
| 4 | `revwAccountStatement` | Review (LYNEAR) | admin | LYNEAR | `genAccountStatement && isStatementLynearActionEnabled` |
| 5 | `publAccountStatement` | Publish (LYNEAR) | admin | LYNEAR | `revwAccountStatement && isStatementLynearActionEnabled` |

### 6.1 Path selection (config-driven)

At request, `reqAccountStatement.SA_PROCEED` writes the CUSTOM state:

```
isStatementLynearActionEnabled = not (formData.requestType in stepDocTypes("genClientStatement"))
```

- `stepDocTypes("genClientStatement")` returns the doc types that the client self-service step declares in its `SA_DOC_UPLOAD` slots (today: `UnitPriceReport`).
- So a requested type that the client step claims → `false` → **client self-service path**; any other type (incl. an unclaimed/new type) → `true` → **LYNEAR-governed path** (the safe default).
- The expression never references document types directly, so adding a type requires no expression edit.

### 6.2 The two paths

- **LYNEAR-governed** (`TaxReport`, `AccountStatement`, `ThirdPartyDocument`, `Other`): `reqAccountStatement` → `genAccountStatement` (`SA_UPDATE` generate or `SA_DOC_UPLOAD`) → `revwAccountStatement` (`SA_AUTHORIZE` approve/reject) → `publAccountStatement` (`SA_PUBLISH_MANDATE` → directory status `Published`, notify with attached document).
- **Client self-service** (`UnitPriceReport`): `reqAccountStatement` → `genClientStatement` (`SA_DOC_UPLOAD` to generate, then `SA_PUBLISH_MANDATE` on the client's Download click → directory status `Published`; the step is **terminal** and resets the workflow for the next request). No review/publish-by-admin.

### 6.3 Data movement

`reqAccountStatement` copies `formData` to **both** `genAccountStatement` and `genClientStatement` (only one is ever enabled per request; whichever runs needs `formData.requestType`). Generate steps copy `formData` + `documents` forward to review/publish.

---

## 7. Functional requirements

- **FR1** — The request form renders type-specific fields: Tax Report (`startDate`, `endDate` with `endDate ≥ startDate`), Account Statement (`statementDate`), Third Party (`recipientName`, `recipientOrganization`, `recipientAddress`), Other (`description`), Unit Price Report (`startDate`, `endDate ≥ startDate`, multi-select **Select Fund** of the account's subscribed funds).
- **FR2** — `requestType` is always required; text fields are trimmed/sanitized; payload stays in `datasetMap.formData` so generic actions process it without custom code.
- **FR3** — The path is selected once at request via `isStatementLynearActionEnabled` (CUSTOM state), config-driven per §6.1.
- **FR4** — LYNEAR path: generate (via `generate` service, `flowKey: LNR_ACCOUNT_STATEMENT`, `templateKey: docType`) or upload; review approve/reject; publish sets directory status `Published` and notifies with the attached document.
- **FR5** — Client path: generate the Unit Price Report; the client's Download triggers `SA_PUBLISH_MANDATE`, publishing to the directory and completing/resetting the workflow.
- **FR6** — Unit Price Report's Select Fund options come from the account's subscribed funds (`getStrategyFunds({ accountId })` → normalized fund list, union across strategies).
- **FR7** — Adding a document type is config-only: LYNEAR type → add to `genAccountStatement.SA_DOC_UPLOAD` + `publAccountStatement.SA_PUBLISH_MANDATE`; client type → add to `genClientStatement.SA_DOC_UPLOAD` + its `SA_PUBLISH_MANDATE`; plus register the template in `generate/src/assets/generateDoc.js` and upload the asset.

---

## 8. Business rules & invariants

| ID | Rule |
|---|---|
| INV1 | Available only when `isAccountOpenActive == false`. |
| INV2 | Exactly one generate path runs per request, fixed by `isStatementLynearActionEnabled` at request time. |
| INV3 | The four DRS types are LYNEAR-governed (investor role ends at request); only Unit Price Report is client-publishable. |
| INV4 | An unclaimed/new document type defaults to the LYNEAR-governed path (safe default). |
| INV5 | `genClientStatement` is terminal — it never feeds review/publish; publish-on-download resets the workflow for the next request. |
| INV6 | Claims `cl-AS-*` must be held or every step action 403s; they must be seeded+granted before activation. |

---

## 9. Notifications & audit (as-built)

- `reqAccountStatement` → `N-AS-1`; audit `ATA_REQUEST_ACCOUNT_STATEMENT`.
- `genAccountStatement` `SA_UPDATE` → `N-AS-2`.
- `revwAccountStatement` `SA_AUTHORIZE` → `N-AS-3`; audit `ATA_REQUEST_ACCOUNT_STATEMENT`.
- `publAccountStatement` `SA_PUBLISH_MANDATE` → `N-AS-4` (attachDocuments).
- `genClientStatement` `SA_PUBLISH_MANDATE` → `N-AS-4`.
- Assignment (LYNEAR steps) → `N34`/`N53`; audit `ATA_ON_ASSIGN_USER_TO_STEP`.

---

## 10. Data model & config

- **State registry** — CUSTOM attribute `isStatementLynearActionEnabled` (per request), plus ENTITY `isAccountOpenActive`.
- **`WORKFLOW_DATA`** — request `formData` (requestType + type-specific fields), generated/uploaded `documents`.
- **Document directory** — the published statement documents with display status `Published`.
- **Config assets** — `file-manager/documentConfig.yml` (section `AccountStatement`, four distinct docTypes + `UnitPriceReport`), `reports/reportConfig.yml`, `artifact-name-service/artifactNameTemplates.yml`, `generate/generateDoc.js` (`templateConditions.LnrAccountStatement`: `TaxReport→tax_report_statement`, `AccountStatement→account_statement`, `ThirdPartyDocument→third_party_document`, `Other→other_statement_document`, plus Unit Price Report template).

---

## 11. UX requirements

- **UX1** — Request form shows only the fields relevant to the selected `requestType`; reuses the existing form framework/validation.
- **UX2** — Unit Price Report's Select Fund is an Ant `Select` in `mode: 'multiple'` populated from the account's subscribed funds (no new component).
- **UX3** — Generate step reuses the shared Generate/Upload components (docType resolved from `formData.requestType`).
- **UX4** — Client self-service: a Download action that both delivers and publishes the report.
- **UX5** — LYNEAR review/publish reuse the standard authorize/publish step UI.

---

## 12. Non-functional requirements

- **NFR1 (No hook changes)** — Reuses generic step actions and shared components; no bespoke step-action hook logic (constraint).
- **NFR2 (Config-driven extensibility)** — New document types are config-only; the routing expression is stable.
- **NFR3 (Access safety)** — `cl-AS-*` claims and `N-AS-*` codes seeded/granted before activation, else request/generate/review/publish 403 or fail to notify.
- **NFR4 (Versioning)** — Config `version` is compared with `parseFloat` (1.9 > 1.11) — bump past 1.9 or move to a padded/integer scheme; a naive `1.12` would rank below `1.9` and lose.
- **NFR5 (Auditability)** — Lifecycle milestones (request/generate/review/publish) are audited.

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| New/unclaimed document type requested | Routes to LYNEAR-governed path (safe default). |
| Unit Price Report with no subscribed funds | Select Fund list empty (account must be subscribed to funds to select). |
| Tax Report with `endDate < startDate` | Validation rejects. |
| Client publishes Unit Price Report | Publish-on-download completes and resets the workflow; no admin review. |
| Claims not granted in an environment | Every step action 403s — activation blocked until `cl-AS-*` seeded/granted. |
| Config version mis-numbered (1.1x) | `parseFloat` ranks it below 1.9 and the seeder ignores it — bump correctly. |

---

## 14. Acceptance criteria

- [ ] AC1 — Each request type renders its correct fields and validates per §7.
- [ ] AC2 — The four DRS types run generate → review → publish (LYNEAR); the investor cannot generate/publish them.
- [ ] AC3 — Unit Price Report runs request → client generate → publish-on-download (no admin steps).
- [ ] AC4 — `isStatementLynearActionEnabled` is set correctly at request from the config-driven expression.
- [ ] AC5 — Published documents appear in the document directory with status `Published`.
- [ ] AC6 — Adding a doc type via config only (plus template) routes and publishes correctly with no code change.
- [ ] AC7 — Audit + notification records exist for each lifecycle milestone.
- [ ] AC8 — Claims/notification codes seeded in the target environment before activation.

---

## 15. Rollout / operations

1. Seed `cl-AS-1..4` claims (`user-service` `claims.yml`) and grant to the relevant groups; seed `N-AS-1..4` templates (`notification`).
2. Deploy `workflow-management` (config), `generate` (templates/payload), `web`.
3. Bump the config `version` correctly (past 1.9; `parseFloat` semantics).
4. Post-deploy smoke: all request types, both paths, directory status, audit, notifications.

---

## 16. Open items & future considerations

- **O1** — DRS 1.1 report-data / Excel / download enhancements for Unit Price Report are tracked in the unit-price doc §12.
- **O2** — Future document types are config-only additions (§6.1/§7 FR7).

---

## 17. Traceability (as-built)

| Area | Implementation |
|---|---|
| Workflow definition | `workflowConfigs/LYNEAR/LnrAccountStatement.yml` (5 steps, two paths, `isStatementLynearActionEnabled`) |
| Path routing | `reqAccountStatement.SA_PROCEED.stateRegistry` + `stateConfigProcessor` (`stepDocTypes`) |
| Generate | `generate/src/assets/generateDoc.js` (`templateConditions.LnrAccountStatement`); shared web Generate/Upload components |
| Document config | `file-manager/src/assets/documentConfig.yml` (section `AccountStatement`); `reports/reportConfig.yml`; `artifact-name-service/artifactNameTemplates.yml` |
| Claims / notifications | `cl-AS-1..4` (`user-service` claims); `N-AS-1..4` (`notification` templates) |
| Subscribed funds | `connectApi.getStrategyFunds` → `analyticMonitor` `/v2/strategy/funds`; `fundValidatorHelper.normalizeFunds` |
| Frontend | request/generate step configs under the LYNEAR updates area; reused Generate/Upload/SelectOptions components |
