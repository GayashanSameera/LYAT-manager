# PRD — Analytic File Upload & Ingestion (Full As-Built Process)

| | |
|---|---|
| **Feature** | Getting data files into the analytics compute pipeline and surfacing results — every implemented path |
| **Status** | ✅ Shipped (as-built PRD, authored 2026-07-23; expanded to full process detail) |
| **Product area** | Analytics → data ingestion, evaluation, and result delivery |
| **Repos** | **lynear-wealth** (`analyticMonitor` + `web`) · **analytics** (Excubed Analytics Module, `~/Documents/projects/analytics`) · **analytics-config** (tenant config, GitHub `tpip-developer/analytics-config`, not cloned locally) |
| **Reconciliation docs** | [analytical-file-management-upload.md](../requirements/analytical-file-management-upload.md), [automated-analytics-file-ingestion-implementation-plan.md](../implementation/automated-analytics-file-ingestion-implementation-plan.md) (now as-built), analytics repo `PROJECT_OVERVIEW.md` + `system_documentation.md` + `LambdaReference.md` |
| **Companion guide** | [analytics-data-pipelines-and-calculations-guide.md](../implementation/analytics-data-pipelines-and-calculations-guide.md) — what happens to the data **after** ingestion: the 6-upload taxonomy, the `lynPortfolioAllocation` / `lynCumulativeActions` calculation pipelines, per-chart formulas, and data retrieval to the Fund & Performance dashboards. This PRD covers ingestion; that guide covers computation → charts. |

> **Documentation note (reconciliation):** the first version of this PRD was high-level. This revision captures the **complete implemented process** verified directly against code in both repos — every `analyticMonitor` handler, the two S3-trigger copy bridges, the automated ingest bucket design, the Excubed file-uploader/step-function/mapper internals, the LYNEAR-specific direct-execution branch, and the notification bridge that reports results back to lynear-wealth. Two as-built nuances are flagged: (a) the automated ingest bucket's `incoming/`→pipeline **forwarder is not yet built** (`processed/`/`quarantine/` prefixes are reserved for a future ingestion-processor); (b) the manual path invokes the analytics module's **own** uploader Lambdas cross-account ("YAALA"/"YALA" F2 invokes).

---

## 1. Summary

Data files (CSV/Excel/ZIP) enter the platform through **two lynear-wealth entry points** — a manual admin UI and an automated x-api-key API — and are processed by the separate **Excubed Analytics Module**: parsed by tenant rules into DynamoDB, injected into Excel model templates, recalculated on real MS Excel on Windows EC2, extracted back to DynamoDB, and turned into chart data and PDF/Docx reports. Results and failures are reported back to lynear-wealth (email summaries, in-app report notices), and the dashboards read the computed chart data. This PRD documents the full as-built path end to end.

---

## 2. Actors & systems

| Actor / system | Role |
|---|---|
| **LYNEAR admin** | Manually uploads/downloads files and monitors processing via the Analytics Management UI. |
| **External file-generating app (B2B)** | Calls the automated ingest API with an x-api-key to push files. |
| **lynear-wealth `analyticMonitor`** | Platform edge: accepts uploads, bridges files into the analytics buckets, browses step-function executions/outputs, serves composite report docs, issues ingest presigned URLs. |
| **Excubed Analytics Module** (`analytics` repo) | Compute engine: file parse → Excel populate → Windows-EC2 recalc → extract → chart/report generation; notifies lynear-wealth of results. |
| **analytics-config** repo | Per-tenant configuration (FU defs, mappers, chart templates, step functions) applied via `cfgutil`/`tblutil`. |
| **`notification` service** | Sends analytics upload-summary emails and report notices. |

---

## 3. Entry point A — Manual upload UI (lynear-wealth)

### 3.1 Frontend
- `web/src/containers/dashboard/analyticsManagement/` renders the **`@excubed/analytics-gui` `FileUploader`** with three tabs: **Upload Files**, **Processed Files**, **Error Log**. It wires `uploadFiles` → `api.uploadFiles`, `getProcessedFiles` → `api.getProcessedFiles`.
- Uploads are at **Account / Strategy / Platform** level; supported formats **Excel, CSV, ZIP**. The file-uploader category (`fu_name`) and `scheme` (account/policy code, or empty for non-scheme categories) are derived and sent with `{ tenant: 'LYNEAR', scheme, file_name, fu_name, … }`.

### 3.2 Backend handlers (`analyticMonitor/src/handlers/analyticFileHandler.js`)
All manual actions **delegate to the analytics module's own Lambdas** via cross-account `lambdaHelper.invokeF2` (the "YAALA"/"YALA" functions):

| Handler | Route / auth | Delegates to | Purpose |
|---|---|---|---|
| `uploadAnalyticFiles` | `POST /tpip/v1/upload`, Cognito + validator | `TPIP_FN_UPLOAD_ANALYTIC_FILES_YAALA_FUNCTION` | Upload the file into the analytics pipeline. |
| `getProcessedAnalyticFiles` | Cognito + super-admin | `TPIP_FN_UPLOAD_ANALYTIC_FILES_STATUS_YAALA_FUNCTION` | Upload history/status (Processed Files tab). |
| `downloadAnalyticFiles` | Cognito + validator | `TPIP_FN_DOWNLOAD_ANALYTIC_FILES_YAALA_FUNCTION` | Download a previously uploaded file by `systemFileName`. |

### 3.3 Execution & output browsing (dashboards / ops)
- `getStepFunctionDetails` (super-admin) → `TPIP_FN_YALA_GET_STATE_MACHINE_DETAILS_FUNCTION` + `..._GET_EXECUTIONS_FUNCTION`; lists executions for a chosen state machine (`maxResults` 800, paginated via `nextToken`) and decodes each execution/job name into `{ scheme, valDate, workFlow }` (new format `scheme_workflow_valDate`; legacy dash-formats handled/deprecated).
- `getOutputFiles` (path params `schemeId/step/functionName/workflow/executionArn/jobName/stateMachine`) → resolves the S3 output prefix `outputs/<workflow-or-statemachine>/<jobName|execution>` in the tenant bucket `${STAGE}-fu-lgim-${REGION}` and lists the files (name, lastModified, size, key). Handles many state machines (adhoc_docGen, adopt_buyout, buyout_*, bsp_*, adhoc_pa, asset_valuation_charting_and_risk, triggers/performance/risk/charting, liability_and_liability_valuation, etc.), and the scheme/step/function case (resolves `executionARN` via `statusModel.getFunctionStatus`, skips aborted workflows).
- `getFilesRelatedToExecution` (token auth) → `invokeR2` to `getOutputFiles`.

### 3.4 Composite report documents
- `getCompositeDocuments` / `getCompositeFormData` / `saveCompositeDocuments` → read/write **master data** in `scheme-service` (`TPIP_FN_GET_MASTER_DATA_BY_ID` / `TPIP_FN_UPDATE_MASTER_DATA`). `saveCompositeDocuments` diffs old vs new document URLs and deletes removed files from `FRONTEND_BUCKET` before updating.

### 3.5 S3-trigger copy bridges (into the analytics drop zone)
Two Lambdas move files into the analytics tenant bucket's `parameterFiles/` drop zone (which triggers the Excubed pipeline):
- **`copyAnalyticFile`** — an S3 `ObjectCreated` trigger handler (no HTTP event; S3 notification-driven). For each record it copies the source object to `parameterFiles/<filename>` in `${STAGE}-fu-lng-${REGION}` (LYNEAR tenant), or `${STAGE}-fu-lgim-${REGION}` when the trigger is `L3TemplateTrigger`. Errors are logged per-file, never fail the batch.
- **`copyFileFromAnalytic`** — copies a file from `tpip-venus-${STAGE}-upload` into `${STAGE}-fu-lgim-${REGION}/parameterFiles/`, rewriting the filename tokens (`scheme`, `valuationDate`, `isLiveData`) into the `_`-delimited name the pipeline expects.

---

## 4. Entry point B — Automated direct-upload API (lynear-wealth)

### 4.1 Endpoint & auth
- `POST /tpip/v1/analytics-ingest/upload-urls` → `getAnalyticsIngestUploadUrls`, guarded by a dedicated **REQUEST-type Lambda authorizer** `analyticsIngestApiKeyAuthorizer` (x-api-key; `AuthorizerResultTtlInSeconds` 300; `IdentitySource $request.header.x-api-key`), wired post-deploy via `set-api-key-authorizer.sh` (HTTP API v2 can't set CUSTOM auth via events config — same pattern as the `generate` service).
- `apiKeyMiddleware.validateApiKey` reads the expected key from **SSM** (`SSM_API_KEY` = `analyticsIngestApiKeySsmParam`), caches it for the container lifetime, and allows a `b2bAuth`-marked internal invoke to bypass; mismatch/missing → `403`.

### 4.2 Request validation (`analyticsIngestHandlerMiddleware.getUploadUrlsValidator`)
- Body: `{ files: [{ fileName, sizeBytes, contentType }] }`, 1–50 files.
- `fileName`: 1–255 chars, must match `^[\w.\- ]+\.(csv|zip)$` (only `.csv`/`.zip`).
- `contentType`: one of `text/csv`, `application/csv`, `application/vnd.ms-excel`, `application/zip`, `application/x-zip-compressed`.
- Size caps: `ANALYTICS_INGEST_MAX_ZIP_MB` (200) for `.zip`, `ANALYTICS_INGEST_MAX_FILE_MB` (15) otherwise.

### 4.3 Handler (`analyticsIngestHandler.getUploadUrls`)
- Generates a fresh `batchId` (uuid v4); for each file issues a **presigned PUT URL** to `s3://<ANALYTICS_INGEST_BUCKET>/incoming/<batchId>/<fileName>` with the pinned `ContentType`, expiry `ANALYTICS_INGEST_PRESIGN_EXPIRY_SECONDS` (900s). Object keys are **server-generated** — the caller can't choose or overwrite an arbitrary key. Returns `{ batchId, urls: [{ fileName, key, url, expiresAt }] }`.
- The S3 client uses `requestChecksumCalculation: 'WHEN_REQUIRED'` so a plain HTTPS PUT (no `x-amz-checksum-*` headers) doesn't fail with a signature mismatch (same fix as `file-manager/signedURLHandler.js`).

### 4.4 Ingest bucket (CloudFormation, `analyticMonitor/serverless.yml`)
- `AnalyticsIngestBucket` (`DeletionPolicy: Retain`, full public-access block, AES256 SSE), used for nothing else.
- Prefixes & lifecycle: **`incoming/`** (only externally-writable prefix, expire 7 days), **`processed/`** (reserve, 30 days), **`quarantine/`** (reserve, 30 days).
- `AnalyticsIngestBucketPolicy` — deny non-TLS (`aws:SecureTransport=false`) and deny any `PutObject` whose key doesn't end in `.csv`/`.zip`. This backs up (doesn't replace) the presigned-URL Content-Type pin + validator, so even a leaked signed URL can't land another file type.

> **As-built gap (flagged):** the forwarder from `incoming/` into the analytics tenant bucket's `parameterFiles/` (and the `processed/`/`quarantine/` handling) is **reserved for a future ingestion-processor Lambda** and not yet implemented. The automated API therefore currently secures + lands files; wiring them onward is the remaining piece. The manual path (§3) is the fully-working ingestion route today.

---

## 5. Downstream — the Excubed Analytics Module (`analytics` repo)

### 5.1 Per-tenant S3 bucket layout (`<account-alias>-fu-<tenant-id>-<region>`, e.g. LYNEAR = `-fu-lng-`, LGIM = `-fu-lgim-`)

| Folder | Purpose |
|---|---|
| `parameterFiles/` | Drop zone for incoming raw files (triggers processing). |
| `loaded/` | Parameter files moved here after successful parse. |
| `templates/` | Master Excel workbook templates per module. |
| `inputs/` | Populated Excel files (data injected, not yet computed). |
| `outputs/` | Computed Excel files after Windows-agent recalculation. |
| `reports/templates/`, `reports/generated/` | Docx templates and generated PDF/Docx. |

### 5.2 File Uploader (`src/file_uploader/`)
1. **`S3EventTrigger` (`s3EventTrigger.js`)** — fires on `ObjectCreated` in `parameterFiles/`. Parses the filename (`<name>_<yyyymmdd-hhmm>_<scheme>_<yyyymmdd>`), finds the matching **FU Def** in `RD_FU_<tenant>`, resolves valuation/business dates, then:
   - **LYNEAR direct-execution branch** (as-built): bypasses scheme discovery / external activation-code lookup ("Direct execution … Used by Lynear pipelines"), starting the step function directly with execution name `${tenant}_${defName}_${triggerDate}_${uuid}` and `scheme = scheme || tenant`.
   - **LGIM multi-scheme branch**: original path that discovers active schemes via external API.
   - Failures → SNS `Excubed-Failures`.
2. **`FileUploader` (`fuInvoker.js`)** — downloads the file, parses each row per the FU Def column rules, maps columns to field names via the **Data Dictionary** (`RD_DD_<tenant>`), writes rows via the internal `/setFields` API to DynamoDB, updates `AUDIT_TRAIL`, and moves the source file `parameterFiles/` → `loaded/`.
3. **`StepFunctionExecutor` (`stepFunctionExecutor.js`)** — central launcher (from S3EventTrigger, API `/invoke`, CloudWatch cron); for a tenant/stepFunction/(scheme) it runs once per active scheme (`TX_SCHEMES_<tenant>` when no scheme given).
4. **`GetFileStatus` / `GetAllFileStatus`** — check whether a file for a daily/weekly/quarterly date has loaded.

### 5.3 Module Evaluator (`src/module_evaluator/`) — Step Function
Per module (defined in `RD_ME_<tenant>` MEDef: `fileName` template, `inputMapper`, `outputMapper`):
1. **`MapInput`** — pulls data from DynamoDB and pastes it into the Excel template cells per the **Input Mapper** (`RD_IM_<tenant>`: data sources, paste rules, pre-conditions, query filters, JS hooks); saves populated file to `inputs/`.
2. **`EvalExcel`** — calls the **Windows Agent** REST API via ALB; a Windows Server EC2 with MS Excel downloads the file, forces recalculation, and uploads the result to `outputs/`. Memory tiers: `ModuleEvaluator` / `…MediumMem` (4046 MB) / `…HighMem` (8192 MB). Agents auto-scale (low/high-complexity ASGs; `CS_CONFIGS`: min/max/concurrent-jobs); `StopIdleAgents` scales down every 30 min.
3. **`MapOutput`** — extracts computed cell values per the **Output Mapper** (`RD_OM_<tenant>`) back to DynamoDB.

### 5.4 Results — charts, reports, and notification back to lynear-wealth
- **Chart data**: `ChartDataGenerator` builds chart data from the computed DynamoDB values per **Chart Templates** (`RD_CT_<tenant>`) — consumed by the lynear-wealth `dashboard` service (Fund / Performance dashboards).
- **Reports**: `ReportGenerator` (`DocxGenerator` → `DocxToPDFConvertor`) produces PDF/Docx into `reports/generated/`.
- **Upload-result email** (`api/pipeline_notify/notifyUploadResult.js`): reads the `lyn_*` step-function state (defined in `analytics-config/lynear/step_functions`), builds a summary (affected accounts, failures) into a CSV in `tpip-lynear-<alias>-upload`, and invokes lynear-wealth `notification.sendEmailAnalyticsUploadSummary` to email LYNEAR staff.
- **Report notice** (`file_uploader/src/notificationBridge.js`): after the PDF processor writes a row to `LYNEAR_REPORTS`, posts a `PerformanceReport` notice to the lynear-wealth notification service — best-effort (errors logged, not thrown), idempotent server-side.

### 5.5 DynamoDB config/state tables (per-tenant `<PREFIX>_<TENANT>`)
`RD_FU` (file-uploader defs), `RD_DD` (data dictionary), `RD_IM` (input mappers), `RD_OM` (output mappers), `RD_ME` (module-eval defs), `RD_CT` (chart templates), `RD_WD` (watch-dog jobs), `TX_SCHEMES` (active schemes), `AUDIT_TRAIL`, plus shared `CS_CONFIGS` (agent scaling) and `LYNEAR_REPORTS`.

---

## 6. End-to-end flow (as-built)

```
Manual UI (Cognito)                         Automated API (x-api-key)
  analyticsManagement FileUploader            external app → getAnalyticsIngestUploadUrls
        │ uploadAnalyticFiles                        │ presigned PUT
        ▼ (F2 invoke)                                ▼
  analytics module uploader Lambdas          s3://ANALYTICS_INGEST_BUCKET/incoming/<batchId>/
        │                                            │  (forwarder = FUTURE — not yet built)
        │            copyAnalyticFile /              ┊
        │            copyFileFromAnalytic  ──────────┘ (S3-trigger copy path, LYNEAR/LGIM)
        ▼
  <alias>-fu-<tenant>-<region>/parameterFiles/
        │ S3EventTrigger  (match RD_FU; LYNEAR direct-exec branch)
        ▼
  FileUploader (parse via RD_FU + RD_DD → /setFields → DynamoDB; AUDIT_TRAIL; → loaded/)
        │ StepFunctionExecutor (per active scheme)
        ▼
  ModuleEvaluator SFN:  MapInput(RD_IM)→ inputs/  →  EvalExcel(Windows EC2 MS Excel)→ outputs/  →  MapOutput(RD_OM)→ DynamoDB
        │
        ├─ ChartDataGenerator (RD_CT) → dashboard service → Fund/Performance dashboards
        ├─ ReportGenerator (Docx→PDF) → reports/generated/ ; LYNEAR_REPORTS
        └─ notifyUploadResult → sendEmailAnalyticsUploadSummary ; notificationBridge → PerformanceReport notice
```

---

## 7. Functional requirements (consolidated)

- **FR1** — Manual UI uploads Excel/CSV/ZIP at Account/Strategy/Platform level and shows Processed Files + Error Log tabs (`@excubed/analytics-gui`).
- **FR2** — Manual upload/status/download delegate to the analytics module Lambdas (F2 invokes).
- **FR3** — Ops can browse step-function executions (decoded scheme/valDate/workflow) and list output files per execution/state machine.
- **FR4** — Composite report documents are read/written via scheme-service master data, with orphan-file cleanup.
- **FR5** — S3-trigger bridges copy files into `parameterFiles/` for the LYNEAR (`-fu-lng-`) or LGIM (`-fu-lgim-`) tenant bucket.
- **FR6** — The automated API issues per-file presigned PUT URLs under a server-generated `incoming/<batchId>/` key after x-api-key auth + strict file-type/size validation; the bucket policy re-enforces TLS + `.csv/.zip`.
- **FR7** — A landed `parameterFiles/` object triggers parse (RD_FU/RD_DD → DynamoDB, AUDIT_TRAIL, `loaded/`) and step-function launch; LYNEAR uses the direct-execution branch.
- **FR8** — ModuleEvaluator runs MapInput → EvalExcel (Windows EC2 Excel) → MapOutput per MEDef/mappers.
- **FR9** — Results produce chart data (RD_CT → dashboards) and PDF/Docx reports; lynear-wealth is notified by email summary and in-app `PerformanceReport` notice (idempotent, best-effort).

---

## 8. Non-functional requirements

- **NFR1 (Security)** — x-api-key (SSM, cached) + REQUEST authorizer for B2B; Cognito (+super-admin for status) for the UI; server-generated keys; TLS-only, extension-restricted ingest bucket; presigned-URL Content-Type pin.
- **NFR2 (Scale/cost)** — Windows agents auto-scale (low/high-complexity ASGs, memory tiers); idle stop every 30 min. Cost driver noted in `AWS_COST_REDUCTION_PLAN.md`.
- **NFR3 (Config-driven)** — Parsing, mapping, module-eval, and chart templates are per-tenant DynamoDB config seeded from analytics-config via `cfgutil`/`tblutil`.
- **NFR4 (Resilience/idempotency)** — Per-file copy errors logged not thrown; notification bridge best-effort + server-side idempotent; failures → SNS `Excubed-Failures`.
- **NFR5 (Lifecycle/retention)** — Ingest `incoming/` 7-day, `processed/`/`quarantine/` 30-day expiry; `loaded/` retains processed parameter files.

---

## 9. Edge cases

| Case | Behaviour |
|---|---|
| Oversized/blocked file type on ingest API | Rejected by validator (400) and bucket deny-policy. |
| Leaked presigned URL | Bucket policy still blocks non-`.csv/.zip` and non-TLS PUTs. |
| Filename doesn't match any FU Def | No parse; failure to SNS `Excubed-Failures`. |
| LYNEAR upload (no multi-scheme lookup) | Direct-execution branch runs the SFN with `scheme || tenant`. |
| No Windows-agent capacity | Auto-scaling starts an instance (to max); jobs retry. |
| Aborted workflow (output browse) | `getOutputFiles` returns empty. |
| Notification back to lynear-wealth fails | Logged, not thrown; report row + PDF still exist. |
| Automated file needs to reach the pipeline | Forwarder from `incoming/` is future work — flagged. |

---

## 10. Acceptance criteria

- [ ] AC1 — Manual UI uploads each format at each level; Processed Files + Error Log populate.
- [ ] AC2 — Automated API returns valid short-lived presigned URLs only with a valid x-api-key; type/size/count enforced; keys server-generated.
- [ ] AC3 — A file in `parameterFiles/` triggers parse → DynamoDB + `AUDIT_TRAIL` + `loaded/`, and a step-function execution (LYNEAR direct branch).
- [ ] AC4 — ModuleEvaluator produces `inputs/` then `outputs/` via the Windows agent, and MapOutput writes results.
- [ ] AC5 — Chart data reaches the dashboards; a report PDF is generated and `LYNEAR_REPORTS` updated.
- [ ] AC6 — LYNEAR staff receive the upload-summary email and the in-app performance-report notice.
- [ ] AC7 — Ingest bucket policy blocks non-TLS and non-`.csv/.zip` PUTs.

---

## 11. Open items & future considerations

- **O1 (flagged)** — Build the ingestion-processor that forwards `ANALYTICS_INGEST_BUCKET/incoming/` into the tenant `parameterFiles/` (and uses `processed/`/`quarantine/`) to complete the automated path.
- **O2** — analytics-config is external/not-cloned — coordinate FU def / mapper / chart-template / step-function changes across teams.
- **O3** — Windows-agent min capacity is a cost lever (`AWS_COST_REDUCTION_PLAN.md`).
- **O4** — Client-transaction sync failure handling tracked separately (`sync-client-transactions-failure-handling-plan.md`).
- **O5** — `set-api-key-authorizer.sh <stage>` must be re-run after any deploy that recreates the ingest route.

---

## 12. Traceability (as-built)

| Area | Implementation |
|---|---|
| Manual UI | `web/src/containers/dashboard/analyticsManagement/` (`@excubed/analytics-gui` `FileUploader`) |
| Manual handlers | `analyticMonitor/src/handlers/analyticFileHandler.js` (`uploadAnalyticFiles`, `getProcessedAnalyticFiles`, `downloadAnalyticFiles`, `getOutputFiles`, `getStepFunctionDetails`, `getFilesRelatedToExecution`, `get/saveCompositeDocuments`, `copyAnalyticFile`, `copyFileFromAnalytic`) |
| Automated ingest | `analyticsIngestHandler.getUploadUrls`; `analyticsIngestHandlerMiddleware.getUploadUrlsValidator`; `libs/middlewares/apiKeyMiddleware.js`; `route.js` (`getAnalyticsIngestUploadUrls`, `analyticsIngestApiKeyAuthorizer`); `serverless.yml` (`AnalyticsIngestBucket`+policy, authorizer, `ANALYTICS_INGEST_*` env); `set-api-key-authorizer.sh` |
| File parse & launch | analytics `src/file_uploader/` (`s3EventTrigger.js` incl. LYNEAR direct-exec branch, `fuInvoker.js`, `stepFunctionExecutor.js`); `RD_FU`/`RD_DD`/`TX_SCHEMES`/`AUDIT_TRAIL` |
| Excel evaluation | analytics `src/module_evaluator/` (`ModuleEvaluator`/`MapInput`/`EvalExcel`/`MapOutput`), `src/windows_agent/`; `RD_ME`/`RD_IM`/`RD_OM`/`CS_CONFIGS` |
| Results | analytics `src/chart_data_generator/` (`RD_CT`), `src/report_generator/`; `LYNEAR_REPORTS` |
| Notify back | analytics `api/pipeline_notify/notifyUploadResult.js` → `notification.sendEmailAnalyticsUploadSummary`; `file_uploader/src/notificationBridge.js` → `PerformanceReport` notice |
| Tenant config | analytics-config repo (`lynear/step_functions`, FU defs, mappers, chart templates) via `cfgutil`/`tblutil` |
