# ATrad AWS Implementation Plan

## Purpose
This document defines the revised architecture, technology stack, and implementation plan for the ATrad front-to-back wealth management application on AWS. The application must serve roughly 50 users, support client onboarding, user management, equity and fixed income workflows, reporting, and UT onboarding capture only.

## Scope
- Build a modern AWS-native ATrad application.
- Support Client Onboarding, User Management, Equity Front Office, Equity Back Office, Fixed Income, and Reporting.
- Capture Unit Trust onboarding details only; send UT onboarding payloads to Lynear Wealth application.
- Do not implement actual Unit Trust execution or account servicing in ATrad.
- Integrate with Lynear Wealth as the UT execution system.
- Use AWS for infrastructure, data storage, compute, and security.
- Support ~50 active users with audit, approval workflows, and dashboards.

## High-Level Architecture

### Core components
- Web UI: React SPA hosted on Amazon S3 + CloudFront.
- API layer: AWS Lambda with Java/Kotlin or Node.js (serverless) behind API Gateway.
- Application services: microservices or modular backend on AWS Fargate/ECS or AWS Lambda.
- Data storage: Amazon Aurora PostgreSQL for transactional data; Amazon DynamoDB for high-throughput status/lookup if needed.
- File storage: Amazon S3 for document uploads, TTR files, report exports, and audit trails.
- Event bus: Amazon EventBridge for domain events and asynchronous workflows.
- Search and analytics: Amazon OpenSearch for fast dashboards and document search.
- Reporting: Amazon Athena / QuickSight for ad-hoc reporting, plus API-driven report endpoints.

### Integration points
- Lynear Wealth UT endpoint: outbound HTTP API from ATrad.
- Market data or custodial feeds: S3 ingestion or API integration.
- Document generation: PDF/Excel generation in Lambda or Fargate.
- Notifications: Amazon SES for email, Amazon SNS for alerts.

## Technology Stack

### Frontend
- React + TypeScript for a workflow-driven SPA
- React Router for navigation between workflow stages
- Zustand or Redux Toolkit for shared workflow state and approval queues
- Material UI or Chakra UI for consistent form, table, and chart components
- Recharts / ECharts for dashboards and KPI visualizations
- Axios or Fetch for API calls
- S3 + CloudFront hosting with versioned deployments
- Amazon Cognito integration for auth and role-based access

### Backend
- Node.js + TypeScript
- Express or NestJS for HTTP REST APIs
- API Gateway + Lambda for lightweight request paths
- AWS Fargate/ECS for long-running services and workflow processors
- TypeORM or Prisma with Aurora PostgreSQL for the relational domain model
- EventBridge + SQS for workflow events, handoff, and retryable tasks
- AWS Step Functions for orchestrating approval workflows and daily reconciliation pipelines (UT handoff needs only EventBridge + SQS, not a state machine)
- Lambda functions for document generation, file ingestion, and small transformation jobs
- Python services for data analytics, reporting pipelines, and complex numeric calculations

### Data
- Amazon Aurora PostgreSQL for core relational data (clients, portfolios, deals, approvals, workflows)
- Amazon S3 for documents, TTR file uploads, audit artifacts, export files, and ETL landing zones
- Amazon DynamoDB for workflow runtime state, audit cache, and metadata lookup if low latency is required
- Amazon OpenSearch for dashboards, records search, and application-wide metadata queries
- AWS Glue / Athena for reporting and analytics pipelines with Python jobs
- Amazon RDS read replicas if query volume increases

### Security & Identity
- Amazon Cognito for authentication, user pools, MFA, and federated identity support
- AWS IAM for service permissions, least privilege, and Lambda/ECS execution roles
- AWS Secrets Manager or Parameter Store for database, API, and third-party credentials
- AWS KMS for encryption of database credentials and S3 objects at rest
- HTTPS everywhere via API Gateway and CloudFront
- CloudTrail for API auditing, CloudWatch Logs for application telemetry, and AWS Config for compliance drift
- AWS WAF for API protection and IP rules
- Amazon GuardDuty for threat detection

### Analytics & Reporting
- Python-based ETL and analytics service in AWS Fargate or Lambda
- Pandas, SQLAlchemy, and PyArrow for data transformation and export
- Amazon Athena for SQL queries over S3 data lake tables
- Amazon QuickSight for internal dashboards if visual self-service is needed
- Scheduled AWS Glue jobs for daily metric generation and reporting table refreshes
- Python Lambda to generate Excel/PDF reports with openpyxl, pandas, and ReportLab

## Core Functional Architecture

### 1. Client Onboarding
- Client profile, KYC, documents, strategy, portfolio, fees, WHT, security valuation.
- Document checklist and maker-checker approval workflow.
- Validations for unique Client Code / Client ID / Strategy ID / Portfolio ID.
- Support corporate, individual, and joint clients.
- Optional capture of UT interest intent and onboarding details.

### 2. User Management
- Role-based access control with 7+ roles: Admin, Lynear Admin, CEO/Director, PM, Compliance, Front Office, Back Office.
- Permissions and role definitions stored in Aurora and enforced in API middleware.
- Investment Advisor Code grouping for multiple clients and coverage handover.
- Password policy, MFA, lockout, first-login reset, and session expiration.
- User lifecycle screens: create, edit, deactivate/reactivate, reset password, and role assignment.
- Activity log, audit trail, and admin event history for every user action.
- Delegated approval and maker-checker roles tailored to compliance and operations.
- Support for user-group management, team membership, and fallback coverage assignment.

### 3. Equity Front Office
- Investment allocation and target-build workflow.
- Pre-trade compliance enforcement.
- Order email generation for brokers.
- Separate buy/sell aggregation with no cross-client netting.
- Liquidity and settlement checks.

### 4. Equity Back Office
- TTR file upload and reconciliation.
- Support for old/new broker formats.
- Exception dashboard with PM approval/rejection.
- Portfolio rolling, corporate actions, daily valuations.

### 5. Fixed Income
- Deal entry for Repo, T-Bills, T-Bonds, FD, CP, Debentures, Savings, Securitizations.
- Maturity and pre-maturity workflows.
- Custody settlement via placement sheet.
- Back-office confirmation and reconciliation.

### 6. Reporting
- Transaction reports, portfolio snapshots, cash reports, monthly client summary, tax reports.
- Export to Excel/PDF.
- Email delivery option.
- Dashboard charts for onboarding, portfolio allocation, settlement, exceptions, and performance.

### 7. Unit Trust Onboarding Capture
- Capture UT intent, client UT enrollment details, and related KYC fields.
- Build UT onboarding payload and send to Lynear Wealth application.
- Maintain a lightweight UT onboarding record in ATrad for visibility.
- After handoff, Lynear Wealth manages the full UT workflow.

## AWS Implementation Details

### Deployment model
- CI/CD with AWS CodePipeline / GitHub Actions.
- Infrastructure as code with AWS CloudFormation or Terraform.
- Canary deployments with Lambda aliases or ECS rolling updates.
- Staging and production environments.

### Recommended AWS services
- API: API Gateway + Lambda / Fargate
- Compute: AWS Lambda for lightweight APIs and event handlers; AWS Fargate for stateful or long-running processing.
- DB: Amazon Aurora PostgreSQL
- Object store: Amazon S3
- Events: Amazon EventBridge + SQS
- Search: Amazon OpenSearch
- Auth: Amazon Cognito
- Monitoring: CloudWatch metrics, logs, alarms
- Reporting: AWS Glue / Athena for long-term reporting, QuickSight for dashboards if needed

## Architecture Principles
- Keep UT execution out of ATrad; only capture and export UT onboarding data.
- Use AWS-managed services for security and operational simplicity.
- Keep user count small and scale primarily for reliability and low latency.
- Build reusable workflows and approval orchestration, not point-to-point hardcoding.
- Separate OLTP and reporting data models.
- Enforce strong audit, document history, and maker-checker segregation.
- Treat the application as a workflow engine with discrete stages and state transitions.
- Keep business logic in Node.js services and analytics/reporting logic in Python services.

## Workflow-Based Implementation Guide

### What is a workflow, what is a screen, what is a backend process
Not everything in the system is a workflow. Classify each capability before building it, because the classification decides the routing, the state storage, and the UI.

| Type | Test it must pass | Where state lives | UI shape |
| --- | --- | --- | --- |
| **Workflow** | Spans multiple steps *and* usually multiple roles or sessions; can be paused and resumed; the whole run is audited as one unit | `workflow_instance` + stage rows in Aurora | Multi-route wizard with a Process Navigator, progress %, resume-later |
| **Screen** | One role, one sitting; save = done; no intermediate stages to resume | The entity's own table | Single CRUD form/list, no stepper |
| **Backend process** | No user drives the steps; triggered by an event or schedule; the user only sees a status | Event log + status column | Status badge / retry button only |

A screen can still require approval. **Approval is not what makes something a workflow** — that is the single most common mix-up in this design. A one-screen form that needs a checker is still a screen; it just emits an approval request.

Applying the test:

- **Workflows (5):** Client Onboarding, Approval (cross-cutting engine), Equity Trade Preparation, Equity Reconciliation, Fixed Income Deal Lifecycle.
- **Screens (not workflows):** Strategy, Custodian Account, CDS Account, GSEC/CBSL Account, Counterparty, Fee & WHT, Market Data, Document Checklist, Approval Queue.
- **Backend processes (no user workflow):** UT handoff to Lynear Wealth, reporting/ETL pipelines, daily valuation and snapshot jobs.

### Workflow names and step descriptions
Use explicit workflow names to keep the app structured and traceable. Each workflow is a named process with discrete stages and supporting screens.

#### Client Onboarding Workflow
Description: End-to-end client onboarding from prospect to confirmed investment-ready status.
Steps:
1. Prospect Intake — create preliminary client record, capture basic details and client type.
2. KYC Collection — collect personal/corporate documents, proof of address, tax and regulatory details.
3. Document Upload — upload KYC, FMA, POA, agreements, and compliance attachments.
4. Compliance Review — validate completeness, check document validity, resolve missing items.
5. Account Creation — generate Client Code, Client ID, bank account, CDS account, optional GSEC/CBSL account.
6. Strategy Link — open the Strategy screen, create or select a strategy, and link it to the client.
7. Portfolio Setup — create portfolios under the strategy with type and valuation rules.
8. Fees & WHT — enter fee schedules and withholding tax rates.
9. Final Approval — maker-checker approval, workflow completion, and client activation.

Example — "Perera Holdings (Pvt) Ltd", corporate client, LKR 50M mandate:
- Mon 09:00, Front Office user Nimal starts intake, enters company name, BR number, and directors, saves as draft at stage 2. Workflow instance `ONB-2041` is created with status `In Progress`.
- Mon 14:00, Nimal uploads BR certificate, Form 20, director NICs, and the signed FMA. Stage 3 completes; the checklist still shows "Proof of address" missing, so the stage shows 85%.
- Tue, Compliance user Ayesha opens `ONB-2041` from her queue, rejects the address proof as expired, and comments. The workflow **stays at stage 4** and reappears in Nimal's queue — this is why onboarding is a workflow: it survived an overnight pause and bounced between two roles.
- Wed, fresh utility bill uploaded, Ayesha clears stage 4. The system generates Client Code `PER0007` at stage 5, and Operations creates the bank and CDS accounts.
- Thu, PM Rohan opens the **Strategy screen** (not a workflow) and creates "Balanced Growth LKR", then returns to `ONB-2041` and links it at stage 6.
- Thu, portfolio `PER0007-P1` is created at stage 7, fees (1.5% AUM) and WHT (5%) at stage 8.
- Fri, CEO approves at stage 9 → client status `Active`, workflow `ONB-2041` status `Completed`, full 5-day trail retained.

#### Approval Workflow
Description: Centralized maker-checker engine for all data changes. This one is different from the others: **nobody ever opens it directly.** It has no "New Approval" button. Every other workflow and every screen calls into it when a rule says a change needs a second pair of eyes. Think of it as a service with one queue screen on top, not as a journey a user walks through.

Steps:
1. Request Submission — a user submits a create/update action. The change is written to `approval_request.payload`, **not** to the live entity.
2. Rule Evaluation — system evaluates approval requirements based on entity type, action type, role, and thresholds.
3. Approval Assignment — route request to one or more approvers; if no rule matches, auto-approve and skip to step 6.
4. Approver Review — approver views a before/after diff, comments, and supporting documents.
5. Approve/Reject — approver decision drives next state. Reject returns the request to the maker as `Changes Requested`.
6. Post-Approval Processing — apply the payload to the live entity, notify originator, log audit trail, emit a domain event.

Entity state during approval: `Draft → Pending Approval → Approved → Active`, or `Pending Approval → Changes Requested → Draft`. The live record never shows half-approved data.

Approval matrix (indicative — confirm with compliance):

| Trigger | Maker | Rule | Checker | Effect on approval |
| --- | --- | --- | --- | --- |
| New strategy created on the Strategy screen | PM | Always | Compliance | Strategy stays `Pending Approval`; cannot be attached to a portfolio |
| Custodian account edited on the Custodian screen | Ops | Only if account number or bank changes | Ops Manager | Old account stays active until approved |
| Custodian contact phone edited | Ops | No rule matches | — | Auto-approved, applied immediately, still audited |
| Equity order released, value > LKR 25M | Front Office | Threshold | PM, then Compliance (2 levels, sequential) | Broker email is not generated until both approve |
| Reconciliation exception accepted | Back Office | Always | PM | Holdings not rolled until approved |
| Portfolio activation | Ops | Always | Compliance | Portfolio cannot receive trades until approved |

Worked example A — approval raised *from a screen*:
PM Rohan saves "Balanced Growth LKR" on the Strategy screen at 10:02. The screen closes and shows the strategy as `Pending Approval`. Behind it, `APR-8817` was created with entity `Strategy`, action `CREATE`, checker role `Compliance`. Ayesha sees it in the Approval Queue at 10:05, opens the diff, approves at 10:20. The strategy flips to `Active` and is now selectable in portfolio creation. Rohan never left the Strategy screen; there was no wizard.

Worked example B — approval raised *from inside a workflow*:
Onboarding `ONB-2041` reaches stage 9. The stage does not itself decide anything — it creates `APR-9002` and parks the workflow in `Waiting for Approval`. The CEO approves; the approval service emits `approval.approved`, the onboarding Step Function resumes at stage 9's completion handler and activates the client. The approval and the workflow are separate objects with separate audit trails, joined by `correlation_id`.

Worked example C — rejection:
Front Office releases a LKR 40M order. `APR-9110` routes to PM Rohan, who rejects with "reduce ASPI exposure, sector cap breached". The order returns to `Draft`, the broker email is never generated, and the equity workflow reopens at the Allocation Build stage. The rejection comment is permanent on `APR-9110`.

Worked example D — no approval needed:
Ops corrects a typo in a custodian's contact name. Rule evaluation matches nothing, so the change applies instantly. There is still an audit row — auto-approval is a decision, not an absence of one.

#### Equity Trade Preparation Workflow
Description: Prepare buy/sell instructions for equity portfolios with compliance checks.
Steps:
1. Allocation Build — capture target allocation and investment objectives.
2. Deviation Analysis — calculate buy/sell quantities by client and stock.
3. Compliance Validation — enforce sector, counterparty, ownership, and restricted security rules.
4. Order Consolidation — aggregate separate client instructions by broker/stock.
5. Approval & Release — submit order for approval and generate broker instruction.
6. Email Export — create export file or email payload for the broker.

Example — PM decides to add JKH to 12 balanced portfolios:
- 08:40 Allocation Build: PM sets target JKH weight to 4% across the "Balanced Growth LKR" strategy.
- 08:45 Deviation Analysis: system computes per-client gaps — 9 clients need to buy, 2 are already at weight, 1 must sell 3,000 shares.
- 08:50 Compliance Validation: client Perera Holdings breaches the 5% single-stock cap because of an existing holding; the system blocks that line and lets the other 11 proceed.
- 09:05 Order Consolidation: 9 buy lines aggregate into one 145,000-share buy for broker CT CLSA; the sell stays separate (no cross-client netting).
- 09:10 Approval & Release: order value LKR 41M crosses the threshold → `APR-9110` to PM then Compliance. The workflow waits here; the run is resumable if approval lands after lunch.
- 09:35 Email Export: on approval, the broker instruction file is written to S3 and emailed. Stage complete.

#### Equity Reconciliation Workflow
Description: Reconcile broker execution reports against instruction records.
Steps:
1. TTR Upload — upload broker transaction reports to S3.
2. Format Validation — validate old/new TTR formats.
3. Parse & Match — normalize records and match against instruction history.
4. Exception Creation — flag quantity, price, and missing trade exceptions.
5. PM Review — approve or reject exceptions.
6. Portfolio Roll — update holdings and valuations for matched trades.

Example — end-of-day reconciliation for the JKH order above:
- 16:10 TTR Upload: Back Office uploads `CTCLSA_TTR_20260726.csv` to S3.
- 16:11 Format Validation: file is detected as the new TTR format; one row has a missing settlement date and is quarantined.
- 16:12 Parse & Match: 144,000 of 145,000 shares match the released instruction; 8 of 9 client allocations tie out.
- 16:13 Exception Creation: two exceptions raised — a 1,000-share short fill and a price difference of LKR 0.25 on one line.
- Next morning, PM Review: PM accepts the partial fill (routes through the approval engine) and rejects the price break for broker follow-up. The workflow sat overnight in `Pending Exception Review` — again, a genuine multi-session workflow.
- 09:30 Portfolio Roll: matched trades post to holdings; the unresolved price break stays open and blocks the affected portfolio's valuation sign-off.

#### Fixed Income Deal Lifecycle Workflow
Description: Manage the lifecycle of fixed income deals across asset types.
Steps:
1. Deal Entry — capture deal details by instrument type.
2. Counterparty/Custodian Assignment — attach counterparty, bank, and custodian references.
3. Confirmation — generate letters and collect counterparty confirmations.
4. Settlement Setup — create placement sheet entries and settlement dates.
5. Pre-maturity / Roll — support early exit and rollover flows.
6. Reconciliation — compare confirmed terms with system records and resolve differences.

Example — 91-day T-Bill, LKR 20M, for portfolio PER0007-P1:
- Day 0 Deal Entry: dealer captures instrument type T-Bill, face value, discount rate 9.15%, trade date, maturity date.
- Day 0 Counterparty/Custodian Assignment: counterparty = Primary Dealer NSB Fund Management; custodian = Bank of Ceylon; settlement account selected from the portfolio's linked accounts.
- Day 0 Confirmation: system generates the deal confirmation letter; the workflow waits in `Awaiting Counterparty Confirmation` — possibly for a day or two.
- Day 1 Settlement Setup: confirmation received, the deal is added to the placement sheet with a T+1 settlement date.
- Day 45 Pre-maturity: client needs cash; the dealer opens the same deal instance and takes the Pre-maturity branch, capturing the early-exit yield. The deal record keeps its full history rather than becoming a new deal.
- Day 45 Reconciliation: custodian statement is compared against the recorded proceeds; a 2-day interest difference is raised and resolved.

This one is a workflow because a single deal instance stays open for weeks and moves between dealer, back office, and custodian.

#### Reporting & Analytics Workflow
Description: Build operational and client-facing reporting from transactional data.
Steps:
1. Data Ingestion — capture OLTP changes and file-based inputs.
2. ETL Processing — transform transactional data into reporting tables.
3. Metric Computation — calculate performance, cash, settlement, and exception metrics.
4. Report Generation — produce recurring and ad-hoc exports.
5. Dashboard Refresh — update visualizations and KPI widgets.
6. Distribution — send reports via email or make them available for download.

Example — monthly client statement run for July 2026:
- 01 Aug 02:00, the scheduled Glue job ingests July's portfolio transactions and closing snapshots.
- 02:20 ETL and metric computation produce TWR, cash movement, and fee accrual tables per portfolio.
- 03:00 statements render to PDF in S3; 340 files for 210 clients.
- 08:00 the Ops user opens the Reporting screen, spot-checks three statements, and triggers distribution.

Note: steps 1–5 have no user in them. Only step 6 is a screen action. If this stays a "workflow" it is a *scheduled pipeline*, not a user journey — consider renaming it "Reporting Pipeline" for consistency with the classification above.

### Screens that are not workflows
These are single-purpose CRUD screens. They may raise approval requests, but they have no stages, no resume, and no Process Navigator. Build them as ordinary list + form screens under Master Data / Client Profile.

#### Strategy Screen
A strategy is a mandate definition — one PM fills one form in one sitting.
- Fields: strategy name, code, mandate, investment objective, risk profile, benchmark, asset-class universe, permitted instruments, target allocation bands, sector limits, restrictions, compliance rules, liquidity constraints, strategy-level fee and WHT assumptions, coverage owner.
- Actions: create, edit, clone from existing strategy, deactivate, view version history.
- Approval: `CREATE` and material `UPDATE` raise an approval request to Compliance. The strategy sits at `Pending Approval` and cannot be attached to a portfolio until approved. This is the approval *engine* being called from a screen — it does not make strategy creation a workflow.
- Reached from: Master Data → Strategies, or the Strategies tab on a client profile, or step 6 of Client Onboarding.
- Example: PM clones "Balanced Growth LKR" into "Balanced Growth USD", changes the currency and benchmark, saves. One screen, one save, one approval request. Total elapsed time: four minutes.

#### Custodian Account Screen
Custodian, bank, CDS, and GSEC/CBSL account records are reference data.
- Fields: custodian bank, branch, account number, account name, currency, account type, status, default flag, supporting documents.
- Actions: create, edit, activate/deactivate, set default, view change history.
- Validation runs inline on save (uniqueness, required documents) rather than as a separate stage.
- Approval: changes to account number, bank, or status raise an approval request; cosmetic edits auto-approve.
- Example: Ops adds a new BOC custody account for a client, uploads the mandate letter, saves. The account is `Pending Approval` until the Ops Manager clears it; the previously active account keeps handling settlement in the meantime.

The same pattern applies to CDS Account, GSEC/CBSL Account, Counterparty, Fee & WHT, Document Checklist, and Market Data screens — see *Supporting screens and capture areas* below.

### Backend processes (no user workflow)

#### UT handoff to Lynear Wealth
UT handoff is **not** a user-facing workflow and has no screens of its own. UT fields are captured inside Client Onboarding; everything after that is backend and event-driven.
- Trigger: `client.activated` or `ut.interest.captured` domain event on EventBridge.
- Processing: the UT service builds the Lynear Wealth payload from existing client, strategy, portfolio, and account data, posts it over HTTP, and retries via SQS with exponential backoff. A DLQ catches permanent failures.
- User-visible surface: a single status field on the client profile — `Not Applicable`, `Queued`, `Sent`, `Acknowledged`, `Failed` — plus a manual **Retry** button for Ops when status is `Failed`, and the correlation ID for support.
- No stages, no approval queue, no wizard. If Lynear Wealth is down for two hours, nobody in ATrad sees a stuck workflow; the queue drains on its own.
- Example: Perera Holdings is activated at 16:04 Friday. The UT payload is queued at 16:04, the first attempt fails on a Lynear Wealth timeout, the second attempt at 16:06 succeeds, and the client profile shows `Acknowledged — LW ref UT-55231`. Nobody in Ops did anything.

Daily valuation, snapshot, and reporting jobs follow the same pattern: scheduled or event-triggered, status-only UI.

### UX and workflow model
- Each workflow stage is a dedicated React route and state slice.
- Use a central workflow store for draft state, stage metadata, and resuming paused work.
- Provide a Process Navigator component that maps the user’s current stage and next required steps.
- Show completion percentages, pending approvals, and outstanding documents on each workflow screen.
- Persist workflow state in Aurora and optionally cache runtime state in DynamoDB for fast retrieval.
- Implement form-driven transitions with validation, maker-checker gating, and document-level approvals.
- Provide a dashboard per role showing pending actions, assigned approvals, and workflow progress.

### Supporting screens and capture areas
- Custodian Account Screen — capture custodian bank, branch, account number, currency, status, and supporting documents.
- CDS Account Screen — capture CDS account numbers and entity codes, active/inactive status, and custody change history.
- GSEC/CBSL Account Screen — capture government securities account details and instrument-specific account status.
- Counterparty Management Screen — maintain brokers, custodians, primary dealers, and other counterparties.
- Document Checklist Screen — define required documents, upload files, track missing items, and record valid-from/to dates.
- Fee and WHT Maintenance Screen — maintain fee rules, tax rates, and tiered charge schedules.
- Market Data Master Screen — capture security market prices, freefloat, ratings, and instrument attributes.
- Approval Queue Screen — list pending approvals by role, request details, and decision actions.
- Strategy Screen — create, clone, and version investment mandates; raises a compliance approval on save.

### Portfolio setup workflow
Description: Link client investment mandates to portfolio structures so all trades and transactions are routed through portfolios. Step 2 below is a **screen**, not a stage — the strategy is created or selected on the Strategy screen and the portfolio workflow only consumes the result.
User journey steps:
1. Select client record and confirm onboarding status.
2. Create or select a strategy on the Strategy screen:
   - Give the strategy a name, mandate, investment objective, risk profile, asset-class universe, benchmark, and restrictions.
   - Link the strategy to the client and capture coverage owner / adviser.
   - Set allowed instruments, target allocation bands, sector limits, and compliance rules.
   - Add strategy-level fees, WHT assumptions, asset allocation bands, and liquidity constraints.
3. Create investment portfolio(s):
   - Create one or more portfolios under the client and attach them to a strategy.
   - Capture portfolio attributes: portfolio name, portfolio code, currency, account type, custodian, initial cash or commitment amount, valuation frequency, and reporting preferences.
   - Select the associated strategy so the portfolio inherits the strategy mandate and compliance rules.
   - Choose portfolio legal entity, tax residence, and ownership structure when relevant for reporting and tax treatment.
4. Assign accounts and assets:
   - Attach required accounts to the portfolio: bank account, CDS account, GSEC/CBSL account, settlement account, and custodian account.
   - Link the portfolio to a custodian and counterparty profiles for trading and settlement.
   - Optionally connect client operating/cash account and exposure accounts for cash sweeps.
5. Open investment:
   - Capture initial cash deposit instructions or inbound settlement details (e.g. subscription, transfer-in, or internal cash allocation).
   - Create the portfolio opening transaction record(s) and document the effective start date.
   - If the client already has existing holdings, capture opening balances or transfer-in details as a portfolio opening event.
   - Record opening cash position, initial asset holdings, and any pending settlement items.
6. Validate portfolio setup:
   - Run duplicate checks for portfolio name/code and validate account uniqueness.
   - Execute strategy-rule validation and ensure required documents are present.
   - Confirm custodian account, CDS account, and settlement instructions are complete.
   - Verify fee and WHT settings are assigned to the portfolio.
7. Activate portfolio:
   - Submit the portfolio for approval if required by user role.
   - Once approved, mark the portfolio active and ready for trade capture.
   - Create an opening portfolio snapshot and assign the portfolio to the front-office dashboard.

Key principles:
- Always treat investments as portfolios. Every order, transaction, cash movement, and reconciliation entry is associated with a portfolio.
- Strategy is the mandate; portfolio is the execution container.
- Portfolios can share strategy definitions, but each portfolio retains its own account references, cash state, and reporting identifiers.
- Client onboarding finishes when at least one portfolio is active and investment-ready.
- Any transaction outside an active portfolio must be captured as a portfolio setup exception or pre-opening event.
- Portfolio status should be tracked as: Draft, Pending Approval, Active, Suspended, Closed.

### Portfolio and strategy data model
Define the core entities that power the investment lifecycle.
- Client
  - client_id, client_code, legal_name, client_type, tax_id, status, onboarding_status, created_by, created_at.
  - relationships: strategies, portfolios, documents, accounts.
- Strategy
  - strategy_id, strategy_code, name, mandate, risk_profile, benchmark, asset_universe, target_allocations, restrictions, compliance_rules, owner_id, client_id, status.
  - relationships: portfolios, rules, approvals.
- Portfolio
  - portfolio_id, portfolio_code, name, client_id, strategy_id, currency, account_type, custodian_id, status, activation_date, opening_cash, reporting_group, valuation_frequency.
  - relationships: portfolio_accounts, opening_transactions, trade_instructions, positions, snapshots.
- PortfolioAccount
  - portfolio_account_id, portfolio_id, account_type, account_number, account_name, custodian_id, bank_id, cds_account_id, gsec_account_id, settlement_account_id, status.
- PortfolioOpening
  - opening_id, portfolio_id, source_type (cash, transfer, in-kind), amount, currency, effective_date, status, document_reference.
- PortfolioTransaction
  - transaction_id, portfolio_id, transaction_type, instrument_id, quantity, price, cash_amount, transaction_date, settlement_date, status, source_reference.
- ComplianceRule
  - rule_id, strategy_id, portfolio_id, rule_type, description, threshold, target, active.
- FeeSchedule
  - fee_schedule_id, portfolio_id, strategy_id, fee_type, rate, basis, effective_date, expiry_date.

### Portfolio transaction handling
Ensure all client trades and cash movements flow through portfolio records.
- All equity and fixed income orders must include portfolio_id and strategy_id.
- Cash movements are recorded as PortfolioTransactions with transaction_type values: OpeningCash, Subscription, Redemption, Dividend, Interest, Expense, Fee, Settlement, Transfer.
- Trade instructions are created as PortfolioTransaction records with pre-trade compliance validation.
- Settlement and paydown instructions reference the portfolio account and cash ledger.
- Daily portfolio snapshots capture holdings, cash balance, market value, and P&L for each portfolio.
- Reconciliation compares broker/settlement records against portfolio transaction history.
- Closed portfolios remain in the system for audit and reporting; transactions continue to be stored for closed or legacy portfolios.

### Detailed user journeys for a new client investment
#### Scenario: Onboard new client and open first portfolio
1. Front-office user starts a new client intake.
   - Opens the New Client workflow from the dashboard.
   - Enters client details, addresses, tax attributes, adviser coverage, and investment mandate summary.
   - Saves a draft if information is incomplete.
2. Operations user completes account capture.
   - Navigates to the Client Accounts screen.
   - Creates bank, CDS, and GSEC/CBSL accounts and links them to the client.
   - Uploads supporting documents for each account.
   - Marks accounts as verified or pending verification.
3. Portfolio manager defines strategy.
   - Opens the Strategy Setup screen for the client.
   - Enters strategy name, objective, permitted instruments, allocation ranges, risk and compliance filters.
   - Attaches documents such as investment mandate or signed mandate.
   - Submits the strategy for compliance approval.
4. Portfolio setup and opening.
   - Opens the Portfolio Creation screen under the client.
   - Selects the approved strategy and enters portfolio-specific details.
   - Attaches the portfolio to custodian accounts and selects the bank/CDS/GSEC accounts.
   - Enters opening cash amount or transfer-in instrument details.
   - Saves the portfolio draft and reviews derived rules.
5. Approval and activation.
   - Submits the portfolio for approval.
   - Compliance or operations approver reviews the portfolio record, linked accounts, and documents.
   - Approver optionally requests changes through comments.
   - Approver approves, moving the portfolio to Active.
6. Trade capture begins.
   - Active portfolio appears in the Trade & Allocation screen.
   - The user builds buy/sell instructions referencing the portfolio.
   - The system enforces strategy compliance, portfolio limits, and account-level constraints.
   - Trade instructions are routed to broker order creation and reconciliation.

#### Scenario: Add a second portfolio under the same client
1. Navigate to the existing client profile.
2. Create a new portfolio and choose the same or a different strategy.
3. Link a distinct set of accounts if the second portfolio has a separate custody structure.
4. Capture opening cash or transfer amount for the second portfolio.
5. Submit the portfolio for approval and activate it separately.
6. The client now has multiple portfolios for reporting, accounting, or strategy layering.

#### Scenario: Amend portfolio strategy or switch strategy
1. Create a strategy-change request on the portfolio.
2. Capture the existing strategy, new strategy, and business rationale.
3. Run validation to confirm the portfolio can migrate based on existing holdings and compliance.
4. Submit for approval; if approved, the portfolio’s strategy_id updates and the new mandate applies to future trades.
5. Keep a strategy-change history for audit and reporting.

### UI/UX implications
- Add pipeline tabs on the client profile for: Onboarding, Accounts, Strategies, Portfolios, Documents, Approvals, Activity.
- Use a strategy snapshot card showing mandate, target allocations, and active portfolios.
- Use portfolio tiles/cards showing status, currency, custodian, and ready-for-trade indicator.
- Provide an account mapping step during portfolio creation to ensure all required accounts are linked.
- Provide a portfolio opening wizard for initial cash, transfer-in, and in-kind holdings.
- Surface validation warnings before save and require issue resolution before activation.
- Show portfolio-level compliance highlights and exposure summaries on creation and trade screens.

### System behavior
- Draft portfolios remain editable until submitted for approval.
- Portfolio activation triggers a workflow event and begins pre-trade compliance enforcement.
- Strategy changes are staged as approvals and do not affect historic trades.
- Portfolio closure is a separate workflow that captures final liquidation, cash sweep, and account de-linking.
- Portfolio snapshots and reporting tables are triggered on status changes and daily batch jobs.

### Relationship to UT onboarding
- When UT interest exists, the onboarding and portfolio setup screens optionally collect the extra UT fields. That is the only UT-related user interaction.
- The UT payload is built in the backend from client, strategy, portfolio, and account metadata — the user never sees or assembles it.
- A portfolio created for UT onboarding remains active only after the UT handoff status is confirmed or tracked, which is a status check, not a workflow stage.

### Onboarding workflow
1. Client intake form and KYC capture.
2. Document upload and checklist tracking.
3. Compliance review and direct approvals.
4. Client code generation and duplicate validation.
5. Bank/CDS/CBSL account setup (Custodian/CDS/GSEC screens, launched from the workflow).
6. Strategy link (Strategy screen) and portfolio creation.
7. Fee and WHT entry.
8. Final validation and workflow completion.
- Use Node.js API endpoints for each stage and store stage metadata in Aurora.
- Emit domain events via EventBridge when a stage completes.
- Use Step Functions for long-running approvals requiring maker-checker handoff.

### Approval workflow design
- Define approval request entity with: entity type, entity id, action type, payload (the staged change), requester, approver(s), level, status, correlation id, timestamps.
- Support actions: CREATE, UPDATE, ARCHIVE, UPLOAD, SUBMIT, APPROVE, REJECT.
- Store the staged change in `payload` and apply it to the live entity only on approval, so no record is ever half-approved.
- Keep approval rules as data (`approval_rule` table: entity type, action, condition, threshold, approver role, level), not as code branches, so compliance can change them without a release.
- Use Node.js to evaluate approval rules and route approvals to role queues; when no rule matches, auto-approve and still write the audit row.
- Use Step Functions to orchestrate multi-step approvals where workflows pause and resume; the calling workflow waits on a task token and resumes on `approval.approved` / `approval.rejected`.
- Expose the engine to callers as one API — `POST /approvals` from any screen or workflow stage — so screens do not each reinvent maker-checker.
- Display approvals in React by role in a single Approval Queue screen, with before/after diff, comments, attachments, and decision history.

### Equity workflow design
- Implement target allocation and deviation analysis as a Node.js service with API endpoints.
- Store pre-trade compliance rules in PostgreSQL and evaluate them in the allocation engine.
- Create broker order objects and email payloads from API responses.
- Use S3 for raw order exports and Lambda to generate broker emails if needed.
- In back office, upload TTR files to S3, validate file format in Lambda, and process reconciliation jobs in Python or Node.
- Use event-driven reconciliation and exception escalation: file uploaded → parse → match → create exception tasks.

### Fixed Income workflow design
- Represent each FI product as a workflow type with specific form fields and lifecycle states.
- Use a shared deal-entry API for standard fields and product-specific handlers for instrument details.
- Implement maturity and pre-maturity flows as separate transition paths in the workflow state machine.
- Store placement sheet rows in Aurora and generate settlement views via SQL and OpenSearch.
- Use Python analytics for valuation curves, yield calculations, and fees amortization in reporting pipelines.

### Reporting workflow design
- Build a reporting data mart from Aurora transactional data and S3 event logs.
- Use Python ETL jobs to compute daily snapshots, performance metrics, and client-facing report tables.
- Expose reporting APIs for common reports and support ad-hoc queries through Athena if needed.
- Use OpenSearch for fast lookups and email search results.
- Implement export services as Python Lambda/Fargate jobs producing Excel/PDF and storing them in S3.

### UT handoff design (backend only)
- Capture UT intent and onboarding fields inside the Client Onboarding workflow; there is no separate UT workflow or UT wizard.
- Persist a UT onboarding record and validation state in Aurora.
- Trigger the handoff from a domain event, not from a user action.
- Use an asynchronous Node.js service to build the Lynear Wealth payload and send it via HTTP.
- If the handoff fails, retry through SQS with backoff, then a DLQ; keep status fields updated.
- Expose only a status field and a manual retry on the client profile — no approval queue, no stages.

## Implementation Patterns
- Use feature-based folders in React for each workflow area (onboarding, approvals, equity, fixed income, reporting) and a separate `master-data` area for the non-workflow screens (strategy, custodian, CDS, GSEC, counterparty, fees/WHT, market data). UT needs no React feature folder — only a status component on the client profile.
- Use shared component libraries for forms, tables, file upload, and process indicators.
- Use Node.js service modules per domain: onboarding-service, approval-service, equity-service, fixedincome-service, reporting-service, ut-service.
- Keep analytics/reporting code in Python packages separated from backend services.
- Use a shared schema repo or TypeScript types for API contracts and validation.
- Use lightweight workflow status codes in PostgreSQL and keep rich state in event logs.

## Integration with Lynear Wealth
- Define a UT onboarding API contract to send client and UT details.
- Use asynchronous delivery: publish UT onboarding events, retry on failure.
- Store correlation IDs for all UT handoff events.
- Provide a simple status view for UT handoff success/failure.

## Estimation

### Phase 1: Foundation and architecture (3 weeks)
- Requirements validation
- AWS design and security review
- Data model and API design
- UT handoff contract definition

### Phase 2: Core application build (8–10 weeks)
- Authentication and user management
- Client onboarding and approvals
- Document store and checklist
- Portfolio, fees, WHT workflows

### Phase 3: Trading workflows (8–10 weeks)
- Equity FO and BO workflows
- Fixed income workflow implementations
- Reconciliation and exception handling

### Phase 4: Reporting and dashboards (4–6 weeks)
- Reporting read model
- Export/email
- Dashboards and charts

### Phase 5: UT onboarding handoff and integration (2–3 weeks)
- UT payload capture
- Lynear Wealth API integration
- Handoff testing and status monitoring

### Phase 6: Testing and rollout (4–6 weeks)
- End-to-end testing
- Security review
- User acceptance and training
- Production deployment

Total estimated delivery: 6–8 months for full MVP, depending on team and scope decisions.

## Recommended Next Steps
1. Confirm UT onboarding fields and Lynear Wealth API contract.
2. Finalize AWS service choices: Lambda-only vs Fargate for backend.
3. Build the approval/workflow state machine design.
4. Define the reporting data schema and export requirements.
5. Start with a staging prototype of onboarding + UT handoff.

## Notes
- User scale is small; focus on reliability, security, and compliance.
- The AWS stack allows low operational overhead and rapid iteration.
- UT onboarding capture is a handoff: ATrad collects and forwards, Lynear Wealth executes.
- This design removes UT execution from ATrad and keeps ATrad as the single front-office source of truth for onboarding and workflows.
