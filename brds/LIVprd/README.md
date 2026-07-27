# Product Requirements Documents (PRDs)

As-built PRDs for the Lynear Wealth platform, authored 2026-07 by reconciling the shipped code and workflow configs against the existing implementation docs. **The workflow YAML configs (`micro-services/workflow-management/src/assets/workflowConfigs/LYNEAR/*.yml`) and the service code are the authoritative source of truth**; where the markdown implementation docs had drifted (stale statuses, old notification codes, superseded step counts), the docs were corrected and this is noted in each PRD's "Documentation note (reconciliation)".

Each PRD follows a consistent 17-section structure: summary, background, goals/non-goals, personas, user stories, workflow steps, functional requirements, business rules & invariants, notifications & audit, data model & state, UX, non-functional requirements, edge cases, acceptance criteria, rollout, open items, and a code traceability table.

## Workflow PRDs (13 workflows)

### Account lifecycle
| Workflow | PRD | Type | Steps |
|---|---|---|---|
| `LnrActOpn` — Account Opening | [lnr-act-opn-account-opening-prd.md](./lnr-act-opn-account-opening-prd.md) | ACCOUNT | 8 |
| `LnrAccountDetails` — Account Details Update | [lnr-account-details-update-prd.md](./lnr-account-details-update-prd.md) | ACCOUNT | 8 |
| `LnrAccountStatement` — Account Statement | [lnr-account-statement-prd.md](./lnr-account-statement-prd.md) | ACCOUNT | 5 (two paths) |
| `LnrStrategyUpdate` — Strategy Update | [lnr-strategy-update-prd.md](./lnr-strategy-update-prd.md) | ACCOUNT | 2 |

### Strategy transactions
| Workflow | PRD | Type | Steps |
|---|---|---|---|
| `LnrSmSubscribe` — Recurring Subscription | [lnr-sm-subscribe-recurring-subscription-prd.md](./lnr-sm-subscribe-recurring-subscription-prd.md) | SCHEME | 2 |
| `LnrSmSubscribeOt` — One-Time Subscription | [lnr-sm-subscribe-ot-onetime-subscription-prd.md](./lnr-sm-subscribe-ot-onetime-subscription-prd.md) | SCHEME | 2 |
| `LnrSmRedeem` — Recurring Redemption | [lnr-sm-redeem-recurring-redemption-prd.md](./lnr-sm-redeem-recurring-redemption-prd.md) | SCHEME | 6 |
| `LnrSmRedeemOt` — One-Time Redemption | [lnr-sm-redeem-ot-onetime-redemption-prd.md](./lnr-sm-redeem-ot-onetime-redemption-prd.md) | SCHEME | 6 |
| `LnrSmFundSwitch` — Fund Switch | [lnr-sm-fund-switch-prd.md](./lnr-sm-fund-switch-prd.md) | SCHEME | 6 |
| `LnrTransferFunds` — Transfer Funds | [lnr-transfer-funds-prd.md](./lnr-transfer-funds-prd.md) | ACCOUNT | 2 |

### Recurring cancellations
| Workflow | PRD | Type | Steps |
|---|---|---|---|
| `LnrRemoveRecSubscription` — Cancel Recurring Subscription | [lnr-remove-rec-subscription-prd.md](./lnr-remove-rec-subscription-prd.md) | ACCOUNT | 2 |
| `LnrRemoveRecRedemption` — Cancel Recurring Redemption | [lnr-remove-rec-redemption-prd.md](./lnr-remove-rec-redemption-prd.md) | ACCOUNT | 2 |

### Publications
| Workflow | PRD | Type | Steps |
|---|---|---|---|
| `LnrDistNtc` — Distribute Notice | [lnr-dist-ntc-distribute-notice-prd.md](./lnr-dist-ntc-distribute-notice-prd.md) | MULTICLIENT | 3 |

## Feature PRDs (non-workflow)
| Feature | PRD | Backend |
|---|---|---|
| Account User KYC in the update workflow (staging/compare/promote) | [account-user-kyc-update-workflow-prd.md](./account-user-kyc-update-workflow-prd.md) | `scheme-features` |
| Key Metrics (accounts/strategies grid, "Key Matrix") | [key-metrics-prd.md](./key-metrics-prd.md) | `scheme-service` |
| Pending Transaction Table | [pending-transaction-table-prd.md](./pending-transaction-table-prd.md) | `scheme-features` |
| Analytic File Upload & Ingestion (cross-repo: analytics + analytics-config) | [analytic-file-upload-prd.md](./analytic-file-upload-prd.md) | `analyticMonitor` + analytics repo |
| Fund Dashboard | [fund-dashboard-prd.md](./fund-dashboard-prd.md) | `dashboard` + analytics |
| Investor Performance Dashboard | [performance-dashboard-prd.md](./performance-dashboard-prd.md) | `dashboard` + investor-analytics |

## Forward-looking scoping documents (not as-built)
| Document | What it covers |
|---|---|
| [unit-trust-back-office-requirements.md](./unit-trust-back-office-requirements.md) | Identification of the **Unit Trust back-office** scope — everything that must happen after `SA_AUTHORIZE_MANDATE` (unit register, NAV engine, allocation, fund accounting, settlement, reconciliation, distributions, fees, compliance, corrections). Derived from `businessFlow.docx` §3.1/§4.4–4.6/§5–10 against the as-built PRDs above. 15 work-streams, build sequence, open decisions. |

## Cross-cutting concepts (shared across workflows)
- **Signing methods** — in-app (OTP), wet-ink, DocuSign/electronic — selected via `is_in_app` / `is_wet_ink` / `is_docusign` state (account-update variants use `is_accountUpdate_*`).
- **Mandate authorization** — `SA_AUTHORIZE_MANDATE` finalizes subscribe/redeem/switch/transfer/strategy/cancellation workflows.
- **Transaction status** — fund-level transactions are tracked in the Aurora `transaction_status` table (`TRANSACTION-STATUS-IMPLEMENTATION-PLAN`), including the `wf_completed` lifecycle.
- **`isAccountOpenActive`** — set false at account activation; gates every non-opening workflow's visibility.
- **Config storage** — workflow YAMLs are seeded to S3 + DynamoDB; `version` is compared with `parseFloat` (see the account-statement PRD's versioning note).
