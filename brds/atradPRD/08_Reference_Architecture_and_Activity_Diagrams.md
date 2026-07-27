# Lynear Wealth Platform Estate — Reference Architecture & Full Activity Diagrams
## Benchmarked against comparable wealth-management systems worldwide

> **Purpose:** Provide (1) a survey of how systems of this class are built elsewhere in the world, (2) a target reference architecture for the Lynear estate — **ATrad**, **LIV**, and the Sassianet placeholder — derived from those patterns, and (3) **complete activity diagrams** for every major business flow, drawn from the as-built code and configs rather than from aspiration.
>
> **Companion documents:** `01`–`06` (ATrad BRD-derived requirements, Parts I–VI) · `07` (ATrad↔LIV Unit Trust integration architecture) · `../LIVprd/` (20 as-built LIV PRDs).
>
> **Evidence basis:** LIV behaviour from the 20 PRDs in `LIVprd/`. ATrad behaviour from **direct inspection of the `ATradWeathSource` repository** — 1,549 Java files, 120 REST controllers, and the enum/entity definitions cited inline. Peer-system characterisations are **public-domain capability positioning**, accurate at the level of architectural pattern; they are *not* a procurement evaluation and vendor specifics should be re-verified before any commercial decision.
>
> **Prepared:** 2026-07-24

---

## 0. Correction carried forward from doc `07`

Document `07` §1 records ATrad as "🔧 To be built (this project)". **This is no longer accurate and should be read as superseded by this document.** ATrad is substantially built:

| Module | Java files | Contents |
|---|---|---|
| `common` | 473 | DTOs, enums, utilities, S3, schedulers |
| `repository` | 428 | JPA entities, Panache repositories, transformers |
| `event` | 154 | `@ConsumeEvent` Vert.x EventBus handlers |
| `logic` | 146 | Domain service interfaces + implementations |
| `resource` | 122 | JAX-RS controllers (**120 REST controllers**) |
| `query` | 112 | Read-side query services |
| `command` | 108 | Write-side command services |
| `tools` | 6 | Email, PDF (iText), WebSocket |

Two consequences that reshape doc `07`'s plan:

1. **ATrad already owns a full Unit Trust domain** — `UnitTrust`, `UnitTrustFund`, `UnitSwitch`, `UnitTrustPriceFile`, `UnitTrustPriceHistory`, `UnitTrustReconciliation` entities, plus `UnitTrustController`, `UnitSwitchController`, `UnitTrustFundController`, `UnitTrustReconciliationController`, `UnitTrustPriceFileController`, `UnitTrustEmailController`, and `UNIT_TRUST` as a first-class member of the `FixedIncomeType` enum. Doc `07` designs a gateway to route UT into LIV without acknowledging that ATrad has its own UT implementation. **Which system owns Unit Trust is therefore an open, unmade decision** — see §7 D-1.
2. **No LIV integration exists.** A repository-wide search returns no `tpip`, no `Lnr*` workflow keys, and no LIV endpoint references. The "UT Gateway" of doc `07` is genuinely unbuilt greenfield.

---

## 1. The peer landscape — systems like this in the world

Platforms of this class cluster into four segments. Lynear's estate spans three of them, which is why it is two systems rather than one.

| Segment | What it does | Representative systems |
|---|---|---|
| **A — Front-to-back institutional asset management** | Order management, execution, compliance, portfolio accounting, position keeping, valuation, across all asset classes in one data model | SimCorp Dimension / SimCorp One · Charles River IMS (State Street Alpha) · BlackRock Aladdin · Enfusion · Eze Investment Suite · Bloomberg AIM · SS&C Advent Geneva |
| **B — Private wealth / advisor & client servicing** | Client onboarding, KYC, advisory, proposals, client portals, statements, digital signing | Temenos WealthSuite · Avaloq · FNZ · InvestCloud · Objectway · Croesus · Addepar · Orion / Envestnet |
| **C — Fund administration, transfer agency & unit trust servicing** | Investor registry, subscriptions/redemptions/switches, NAV, unit pricing, distributions, investor statements | Temenos Multifonds · Bravura Sonata · GBST Composer · Milestone Group pControl · Calastone (order routing network) |
| **D — Post-trade utilities: reconciliation, settlement, regulatory** | Multi-way matching, exception management, settlement instruction generation, regulatory files | SmartStream TLM · Duco · Gresham Clareti · AutoRek · FIS IntelliMatch · Broadridge |

**Where the Lynear estate sits:**

```mermaid
flowchart LR
    subgraph SegA["Segment A — Front-to-back asset management"]
        A1["ATrad<br/>Equity FO/BO + Fixed Income<br/>9 instrument types"]
    end
    subgraph SegB["Segment B — Wealth / client servicing"]
        B1["ATrad<br/>Client Onboarding + User Mgmt"]
        B2["LIV<br/>Investor-facing UT servicing<br/>web + mobile"]
    end
    subgraph SegC["Segment C — Fund admin / transfer agency"]
        C1["LIV<br/>UT subscribe / redeem / switch<br/>+ analytics engine"]
        C2["ATrad<br/>own UT module<br/>OVERLAP — see D-1"]
    end
    subgraph SegD["Segment D — Post-trade"]
        D1["ATrad<br/>TTR / custody reconciliation<br/>RVP-DVP, CBSL files"]
    end
    subgraph Gap["Not covered by either system"]
        G1["Sassianet<br/>no requirements exist"]
    end

    C1 -.->|"overlap to resolve"| C2

    style C2 fill:#ffe6e6,stroke:#cc0000,color:#660000
    style G1 fill:#eeeeee,stroke:#999999,color:#666666,stroke-dasharray: 5 5
```

**The read:** ATrad is a Segment A+B+D platform for the Sri Lankan market — a scope comparable to SimCorp Dimension or Avaloq, built in-house. LIV is a Segment B+C investor-servicing and unit-trust operations platform with an unusually strong analytics tier. **The overlap in Segment C is the estate's single biggest architectural question**, and it is currently unresolved rather than deliberately designed.

---

## 2. Eight patterns every peer converges on — and where the estate stands

Every system in §1, regardless of vendor or vintage, converges on the same eight structural patterns. Assessing the estate against them is the fastest way to find real gaps.

### P1 — An IBOR spine: one position book, all asset classes

*Peer practice:* SimCorp's and Enfusion's entire market positioning is "one ledger, one position, one truth" — an Investment Book of Record that every function (trading, compliance, valuation, reporting) reads from, updated intraday. Fragmented per-asset-class position stores are the defect these products were built to eliminate.

*Estate today:* ATrad holds positions via `Portfolio` + `ClientHoldingStock` + per-instrument holding tables, rolled forward by `PORTFOLIO_ROLLING` in the EOD cycle. But `EodMainProcess` has only **two** members — `EQUITY, FIXED_DEPOSIT` — so the day cycle does not yet roll the other seven FI types uniformly. UT positions may live in LIV, ATrad, or both depending on D-1.

*Gap:* **High.** No single position spine. This is the root cause behind several downstream gaps (P6, P8).

### P2 — One explicit order/deal lifecycle state machine

*Peer practice:* Charles River, Bloomberg AIM, and Murex all model one canonical order state machine, with instrument-specific behaviour as configuration on top, not as a parallel implementation.

*Estate today:* ATrad has **two divergent state machines for the same concept**:

```mermaid
stateDiagram-v2
    direction LR
    state "DealApprovalStatus (Equity)" as Eq {
        [*] --> INITIAL
        INITIAL --> PENDING
        PENDING --> APPROVED
        PENDING --> REJECTED
        PENDING --> AUTO_APPROVED
        APPROVED --> EMAIL_SENDING
        EMAIL_SENDING --> INSTRUCTION_SENT
        APPROVED --> CANCELLED
    }
    state "FixedIncomeApprovalState (FI)" as FI {
        [*] --> INITIAL2
        INITIAL2 --> PENDING2
        PENDING2 --> APPROVED2
        PENDING2 --> REJECTED2
        APPROVED2 --> DEAL_SENT
        APPROVED2 --> EMAIL_SENDING2
        DEAL_SENT --> PENDING_INSTRUCTION
        PENDING_INSTRUCTION --> INSTRUCTION_SENT2
        INSTRUCTION_SENT2 --> LETTER_SENDING
        APPROVED2 --> PENDING_CANCELLATION
        PENDING_CANCELLATION --> CANCELLED2
    }
```

*Gap:* **Medium.** Not broken, but the FI machine has states the equity machine lacks (`PENDING_INSTRUCTION`, `LETTER_SENDING`, `PENDING_CANCELLATION`) with no principled reason. Reconciling them to one machine + per-instrument config is the peer pattern.

### P3 — A golden-source security & counterparty master

*Peer practice:* One instrument master keyed on ISIN, with corporate actions, pricing, and classification hanging off it. Counterparty/broker master with settlement instructions (SSI).

*Estate today:* ATrad has `Counterparty` centrally (good), but instruments are fragmented across `EquitySecurity`, `TBillSecurity`, `TBondSecurity`, `DebentureSecurity`, `CommercialPaperSecurity`, `UnitTrustFund` — separate tables with separate controllers.

*Gap:* **Medium.** Defensible given instrument mechanics genuinely differ, but a thin unifying `Instrument` supertype keyed on ISIN would remove duplicated pricing/valuation/reporting logic.

### P4 — Four-eyes / maker-checker on every mutating action

*Peer practice:* Universal in Segment A/B/D. Avaloq and Temenos both implement it as a generic framework parameterised by entity type + action, not per-screen.

*Estate today:* **This is ATrad's strongest architectural asset and is genuinely peer-grade.** A single generic framework: `ApprovalRequest` + `ApprovalRequestResponse`, parameterised by `FeatureType` (50+ members: `CLIENT`, `CLIENT_CDS_ACCOUNT`, `CLIENT_STRATEGY`, `CLIENT_PORTFOLIO`, `EQUITY_ASSET_ALLOCATION`, `USER`, `STOCK`, …) × `DBAction` (`ADD, UPDATE, ACTIVE_INACTIVE, UPLOAD, DOWNLOAD, DELETE`), with `ApprovalState` (`INITIAL, PENDING, APPROVED, REJECTED, PENDING_CANCELLATION, CANCELLED`) and role-scoped queues (`/approval/approvedOrRejected` filters by the caller's roles). LIV achieves the same control through workflow-config `approveCriteria`/`rejectCriteria`.

*Gap:* **None structurally.** See P5 for the one refinement.

### P5 — Workflow as configuration, not as code

*Peer practice:* Avaloq, Temenos, and FNZ all drive process variation through configuration so that a new product or jurisdiction is a config change, not a release.

*Estate today:* **LIV is best-in-class here and should be studied by the ATrad team.** 13 workflows, 2 step shapes, ~12 generic step actions, all variation expressed in versioned YAML seeded to S3+DynamoDB, with branching driven by a state registry (`{entityId}_{attribute}`). The account-statement workflow goes further: adding a new document type is *config-only* because the path-selection expression reads the config itself rather than naming document types. ATrad by contrast codes approval routing per feature.

*Gap:* **Medium — but resist over-correcting.** ATrad should **not** graft LIV's YAML engine onto a CQRS monolith. The targeted move is to externalise ATrad's *approval routing rules* (which roles approve which `FeatureType`×`DBAction`, at which threshold) into configuration, keeping the executing code as-is.

### P6 — An orchestrated, restartable, dependency-aware day cycle

*Peer practice:* SimCorp/Geneva-class systems run a batch orchestrator with an explicit step dependency graph, per-step status, idempotent reruns, and a distributed lock so only one node runs the cycle.

*Estate today:* ATrad has real EOD scaffolding — `EndOfDay` + `EndOfDayApproval`, `EodMainProcess` (`EQUITY, FIXED_DEPOSIT`), `EodProcess` (`TTR_FEE, TAX, MANAGEMENT_FEE, CORPORATE_ACTIONS, PORTFOLIO_ROLLING`), `EodStatus` (`PENDING, RUNNING, SUCCESS, FAILED, INVALID`), and an `EndOfDayPreconditionDTO` implying precondition checks.

*Gap:* **High.** Only 2 of 10 asset-class families are in the cycle; the repo's own README flags "No HA scheduler (multi-pod) — add distributed lock" as a known gap, which for a batch that moves money is a correctness issue, not just an ops one.

### P7 — Reconciliation as a first-class engine, not per-instrument code

*Peer practice:* SmartStream TLM and Duco exist *solely* to provide one engine: normalise both sides → apply configurable match rules → route unmatched to an exception queue → workflow the exception → age it against an SLA. One engine, N feeds.

*Estate today:* ATrad has **nine parallel reconciliation implementations** — equity, T-Bill, T-Bond, debenture, commercial paper, FD, securitization, unit trust, and custody — each with its own controller, command service, event, DTO, and repository. Statuses are binary: `FIReconciliationStatus{ERROR, MATCHED}`, `CustodyReconciliationStatus{OK, ERROR}`.

*Gap:* **High, and the largest single source of duplicated code in the repo.** No shared matching engine, no tolerance configuration, no exception aging/SLA, no partial-match state between MATCHED and ERROR.

### P8 — Reporting from a read model, never the OLTP tables

*Peer practice:* A reporting data mart or read replica, plus a **declarative report descriptor** framework — filter, export (Excel/PDF), schedule, email, group — so a new report is a descriptor, not a service.

*Estate today:* ATrad has per-report controllers and queries (`TransactionReportController`, `CashReportController`, `DealEntryReportController`, `FIMaturityReportController`, `PortfolioValuationSummaryController`) reading the transactional database directly. Part VI's BRD repeats an identical four-question table after *every* report — *more filters? Excel/PDF? email it? grouped sheets?* — which is itself the requirement for one reusable framework.

*Gap:* **High.** And LIV already ships a proven implementation of exactly this contract: Key Metrics' server-side `columns`/`filters[]`/`sort`/`hiddenColumns`/`valuationDate` API with saved views, plus the S3 + short-lived pre-signed URL export pattern reused by the Pending Transactions table.

### Scorecard

| Pattern | ATrad | LIV | Priority |
|---|---|---|---|
| P1 IBOR spine | ⚠️ partial | ⚠️ UT only | **High** |
| P2 One order state machine | ⚠️ two machines | ✅ two shapes, deliberate | Medium |
| P3 Instrument master | ⚠️ fragmented | n/a | Medium |
| P4 Maker-checker | ✅ **peer-grade** | ✅ | — |
| P5 Config-driven workflow | ❌ coded | ✅ **best-in-class** | Medium |
| P6 Day cycle | ⚠️ 2 of 10 families | n/a | **High** |
| P7 Reconciliation engine | ❌ 9 copies | n/a | **High** |
| P8 Reporting read model | ❌ OLTP-direct | ✅ Key Metrics | **High** |

---

## 3. Target reference architecture

### 3.1 L0 — System context

```mermaid
flowchart TB
    subgraph People["Internal users"]
        PM["Portfolio Manager"]
        CM["Compliance Manager"]
        FO["Front Office Ops"]
        BO["Back Office Ops"]
        ADM["Lynear Admin / CEO"]
    end
    subgraph Ext["External actors"]
        CL["Client / Investor"]
        BR["Broker"]
        CU["Custodian Bank"]
        CP["Counterparty / Primary Dealer"]
    end
    subgraph Core["Lynear platform estate"]
        AT["ATrad Wealth<br/>Quarkus modular monolith<br/>onboarding · equity · fixed income<br/>recon · fees · reporting"]
        LV["LIV<br/>Node.js microservices<br/>YAML workflow engine<br/>UT servicing + analytics"]
        SN["Sassianet<br/>no requirements yet"]
    end
    subgraph Feeds["Market & regulatory"]
        CSE["CSE — prices, freefloat, TTR"]
        CBSL["CBSL — auctions, gov securities"]
        MD["Market data / ratings"]
    end

    PM --> AT
    CM --> AT
    FO --> AT
    BO --> AT
    ADM --> AT
    CL -->|"UT servicing today"| LV
    CL -.->|"target: single surface — D-2"| AT

    AT <-->|"deal instructions, TTR, confirmations"| BR
    AT <-->|"custody files, settlement"| CU
    AT <-->|"FI deal confirmations"| CP
    CSE --> AT
    CBSL --> AT
    MD --> AT

    AT <-.->|"UT Gateway — unbuilt<br/>direction depends on D-1"| LV
    SN -.-> AT

    style SN fill:#eeeeee,stroke:#999999,color:#666666,stroke-dasharray: 5 5
    style AT fill:#e8f0fe,stroke:#1a56b8,color:#0b2e6b
    style LV fill:#e6f6ea,stroke:#2e9c4d,color:#0c3d1a
```

### 3.2 L1 — Container view

```mermaid
flowchart TB
    subgraph Client["Client tier"]
        WEB["ATrad Web UI"]
        LIVWEB["LIV web + mobile"]
    end
    subgraph ATradC["ATrad — Quarkus modular monolith on EKS"]
        RES["resource/ — 120 JAX-RS controllers"]
        QRY["query/ — read side"]
        CMD["command/ — write side"]
        EVT["event/ — @ConsumeEvent handlers"]
        LOG["logic/ — domain services"]
        REP["repository/ — Panache entities"]
        TLS["tools/ — email · iText PDF · WebSocket"]
        SCH["schedulers — agreement expiry · coupons · log shipping"]
    end
    subgraph ATradData["ATrad data"]
        PG[("PostgreSQL — AWS RDS")]
        RS[("Reporting read model<br/>PROPOSED — P8")]
        S3A[("S3 — files, TTR, exports")]
    end
    subgraph LIVC["LIV — Node.js serverless microservices"]
        WFM["workflow-management<br/>YAML configs"]
        SCS["scheme-service · scheme-features"]
        FMG["file-manager · generate · reports"]
        NTF["notification · auditTrail"]
        ANM["analyticMonitor"]
    end
    subgraph LIVData["LIV data"]
        DDB[("DynamoDB<br/>WORKFLOW_DATA · state registry<br/>ACCOUNT_USER_KYC")]
        AUR[("Aurora scheme DB<br/>transaction_status")]
        S3L[("S3 — configs, docs, analytics")]
    end
    KC["Keycloak OIDC"]
    GW["UT Gateway<br/>PROPOSED — the only<br/>component aware of both"]

    WEB --> RES
    LIVWEB --> WFM
    RES --> QRY
    RES --> CMD
    CMD -->|"Vert.x EventBus"| EVT
    EVT --> LOG
    QRY --> REP
    LOG --> REP
    REP --> PG
    QRY -.-> RS
    EVT --> TLS
    TLS --> S3A
    SCH --> LOG
    RES --> KC

    WFM --> SCS
    WFM --> FMG
    WFM --> NTF
    SCS --> AUR
    WFM --> DDB
    ANM --> S3L

    EVT -.->|"domain events"| GW
    GW <-.->|"B2B service credential"| WFM
    AUR -.->|"nightly pull"| GW
    GW -.-> RS

    style GW fill:#fff4e0,stroke:#cc7700,color:#663d00
    style RS fill:#fff4e0,stroke:#cc7700,color:#663d00
```

### 3.3 L2 — ATrad request-processing path (the pattern every feature follows)

```mermaid
flowchart LR
    HTTP["HTTP request"] --> KCF["Keycloak OIDC<br/>+ Policy Enforcer"]
    KCF --> CTRL["resource/<br/>Controller"]
    CTRL -->|"read"| Q["query/<br/>Query service"]
    Q --> R1["repository/<br/>Panache"]
    R1 --> DB[("PostgreSQL")]
    CTRL -->|"write"| C["command/<br/>Command service"]
    C -->|"publish"| EB{{"Vert.x EventBus"}}
    EB --> E["event/<br/>@ConsumeEvent"]
    E --> AP{"Requires<br/>maker-checker?"}
    AP -->|"yes"| AR["Create ApprovalRequest<br/>FeatureType x DBAction<br/>state = PENDING"]
    AP -->|"no"| W["Apply write"]
    AR --> NQ["Notify approver queue<br/>WebSocket + email"]
    W --> R2["repository/"]
    R2 --> DB
    E --> T["tools/<br/>email · PDF · WebSocket"]

    style AP fill:#e8f0fe,stroke:#1a56b8,color:#0b2e6b
```

**Every operation returns `Uni<T>`** — the stack is fully non-blocking end to end (RESTEasy Reactive → Mutiny → Hibernate Reactive Panache). Any new feature is six artefacts along this path: entity + repository, DTO + transformer, command service, event handler, query service, controller.

### 3.4 Data architecture — the proposed IBOR spine (P1)

```mermaid
erDiagram
    CLIENT ||--o{ STRATEGY : "has"
    STRATEGY ||--o{ PORTFOLIO : "has"
    PORTFOLIO ||--o{ POSITION : "holds"
    PORTFOLIO ||--o{ CASH_BALANCE : "holds"
    POSITION }o--|| INSTRUMENT : "of"
    TRANSACTION }o--|| PORTFOLIO : "affects"
    TRANSACTION }o--|| INSTRUMENT : "in"
    TRANSACTION ||--o| SETTLEMENT : "settles via"
    INSTRUMENT ||--o{ PRICE : "valued by"
    INSTRUMENT ||--o{ CORPORATE_ACTION : "subject to"
    PORTFOLIO ||--o{ VALUATION_SNAPSHOT : "rolled to"
    COUNTERPARTY ||--o{ TRANSACTION : "executed with"

    CLIENT {
        string clientCode
        enum clientType "INDIVIDUAL JOINT CORPORATE"
        enum status "INITIALIZING PENDING CONFIRMED REJECTED"
        enum approvalLevel "INITIALIZED VERIFIED QUALIFIED"
    }
    INSTRUMENT {
        string isin PK
        enum assetClass "EQUITY DEBT"
        enum instrumentType "EQUITY REPO T_BILL T_BOND FIXED_DEPOSIT DEBENTURE COMMERCIAL_PAPER SECURITIZATION SAVINGS UNIT_TRUST"
        string valuationMethod "M2M or INTEREST_ACCRUED"
    }
    POSITION {
        date asOfDate
        decimal quantity
        decimal cdsQuantity
        decimal costValue
        decimal marketValue
        enum holdingState "ACTIVE FREEZE"
    }
    VALUATION_SNAPSHOT {
        date valuationDate
        decimal nav
        decimal accruedInterest
        decimal feesAccrued
    }
```

**Design rule:** `INSTRUMENT` is a thin supertype keyed on ISIN; the existing per-instrument tables (`EquitySecurity`, `TBillSecurity`, `TBondSecurity`, `DebentureSecurity`, `CommercialPaperSecurity`, `UnitTrustFund`) remain as subtype detail. This closes P3 without a rewrite. `POSITION` + `VALUATION_SNAPSHOT` become the single spine that `PORTFOLIO_ROLLING` writes and that all reporting reads — closing P1 and, downstream, P8.

---

## 4. Full activity diagrams

Lanes are shown as subgraphs. All state names are the **actual enum members** from the ATrad codebase or the LIV workflow YAMLs.

### A1 — Client onboarding (ATrad Part I)

```mermaid
flowchart TD
    Start(["Client expresses interest"]) --> L1

    subgraph Maker["Lane: Onboarding officer — MAKER"]
        L1["Capture basic information<br/>client type: Individual / Joint / Corporate"]
        L2["Capture KYC: NIC or passport,<br/>address, tax residency, source of funds"]
        L3{"Client type?"}
        L4["Individual: personal + nominee details"]
        L5["Joint: up to N holders<br/>OPEN: BRD says 5 in one place, 4 in another"]
        L6["Corporate: directors, ownership,<br/>board resolution, entity documents"]
        L7["Register custodian account,<br/>CDS account, GSEC/CBSL account"]
        L8["Define Strategy — risk profile,<br/>benchmark, asset allocation"]
        L9["Create Portfolio per strategy<br/>and asset class"]
        L10["Configure Fee schedule,<br/>WHT rate, valuation method"]
        L11["Upload FMA, POA, Fee Annexure"]
        L12["Submit — status PENDING"]
    end

    subgraph Checker["Lane: Compliance Manager — CHECKER"]
        C1["ApprovalRequest raised<br/>FeatureType.CLIENT + DBAction.ADD"]
        C2{"Review outcome?"}
        C3["Approve → approvalLevel VERIFIED"]
        C4["Reject → status REJECTED,<br/>reason returned to maker"]
    end

    subgraph Auth["Lane: CEO / Director — final authority"]
        D1{"Qualify client for dealing?"}
        D2["approvalLevel QUALIFIED<br/>status CONFIRMED"]
    end

    subgraph Sys["Lane: System"]
        S1["Generate client code"]
        S2["Provision portfolios,<br/>fee tables, tax config"]
        S3["Emit ClientOnboarded event"]
        S4{"Any portfolio of<br/>type Unit Trust?"}
        S5["UT Gateway — depends on D-1<br/>see A6"]
        S6["Agreement expiry scheduler<br/>arms FMA/POA renewal alerts"]
    end

    L1 --> L2 --> L3
    L3 -->|"Individual"| L4
    L3 -->|"Joint"| L5
    L3 -->|"Corporate"| L6
    L4 --> L7
    L5 --> L7
    L6 --> L7
    L7 --> L8 --> L9 --> L10 --> L11 --> L12
    L12 --> C1 --> C2
    C2 -->|"reject"| C4 --> L1
    C2 -->|"approve"| C3 --> D1
    D1 -->|"no — more info"| L1
    D1 -->|"yes"| D2 --> S1 --> S2 --> S3 --> S4
    S4 -->|"yes"| S5
    S4 -->|"no"| S6
    S5 --> S6
    S6 --> End(["Client ready to trade"])

    style C2 fill:#e8f0fe,stroke:#1a56b8,color:#0b2e6b
    style D1 fill:#e8f0fe,stroke:#1a56b8,color:#0b2e6b
    style S5 fill:#fff4e0,stroke:#cc7700,color:#663d00
```

**Invariant:** no deal of any asset class may reference a client whose `approvalLevel` is below `QUALIFIED`. This single gate is what makes maker-checker meaningful rather than decorative.

### A2 — Maker-checker, the cross-cutting state machine (ATrad P4)

```mermaid
stateDiagram-v2
    [*] --> INITIAL : maker drafts
    INITIAL --> PENDING : maker submits<br/>ApprovalRequest created<br/>FeatureType x DBAction
    PENDING --> APPROVED : checker approves<br/>checker != maker
    PENDING --> REJECTED : checker rejects with reason
    REJECTED --> INITIAL : maker amends and resubmits
    APPROVED --> PENDING_CANCELLATION : cancellation requested
    PENDING_CANCELLATION --> CANCELLED : cancellation approved
    PENDING_CANCELLATION --> APPROVED : cancellation rejected
    APPROVED --> [*] : write applied,<br/>domain event emitted
    CANCELLED --> [*]

    note right of PENDING
        Queue is role-scoped:
        /approval/approvedOrRejected
        filters by the caller's roles,
        DBAction, FeatureType, user, date range
    end note
```

Applies uniformly across 50+ `FeatureType` values. **This is the pattern to preserve unchanged** — it is the part of ATrad that matches what Avaloq and Temenos ship.

### A3 — Equity front office: allocation → order → compliance → broker (Part III)

```mermaid
flowchart TD
    subgraph PMLane["Lane: Portfolio Manager"]
        P1["Agree preferences and restrictions<br/>with client"]
        P2["Set asset allocation FI vs Equity<br/>by percentage or by LKR amount"]
        P3["Review computed target allocations"]
        P8["Authorise final order"]
    end
    subgraph SysLane["Lane: System"]
        S1["Compute target allocation per stock<br/>per client — single, all, or client group"]
        S2["Compute deviation<br/>= target minus current allocation"]
        S3["Check liquidity / buying power"]
        S4["Run PRE-TRADE COMPLIANCE"]
        S5{"All rules pass?"}
        S6["Generate deal table<br/>DealEntry: INITIAL"]
        S7["Pro-rate aggregated order<br/>across clients by target amount"]
        S8["NEVER net off buys against sells<br/>across clients — BRD hard rule"]
        S9["DealApprovalStatus: PENDING"]
        S12["EMAIL_SENDING → compose broker order"]
        S13["INSTRUCTION_SENT"]
    end
    subgraph CMLane["Lane: Compliance Manager"]
        C1["Maintain restriction rules:<br/>sector exclusions, max % holding,<br/>CSE freefloat limits"]
        C2{"Override breach?"}
        C3["Record documented override"]
    end
    subgraph BRLane["Lane: Broker — external"]
        B1["Receive order email"]
        B2["Execute on CSE"]
        B3["Return fills → feeds A4"]
    end

    P1 --> P2 --> S1 --> S2 --> S3 --> S4
    C1 -.->|"rules"| S4
    S4 --> S5
    S5 -->|"fail"| C2
    C2 -->|"no"| P3
    C2 -->|"yes"| C3 --> S6
    S5 -->|"pass"| S6
    S6 --> S7 --> S8 --> P3 --> P8
    P8 --> S9
    S9 -->|"approved"| S12 --> S13 --> B1 --> B2 --> B3
    S9 -->|"rejected"| P3

    style S4 fill:#ffe6e6,stroke:#cc0000,color:#660000
    style S8 fill:#ffe6e6,stroke:#cc0000,color:#660000
```

### A4 — Equity back office: TTR ingest → 3-way reconciliation → rolling (Part IV)

```mermaid
flowchart TD
    subgraph BOLane["Lane: Back Office Ops"]
        B1["Receive TTR files from brokers<br/>naming: TTR YYYY-MM-DD-Broker-UI/HY-2"]
        B2["Upload TTR — FileStatus UPLOADING"]
        B7["Review exception queue"]
        B8["Investigate and resolve<br/>or escalate to PM"]
        B12["Trigger End of Day — see A7"]
    end
    subgraph SysLane["Lane: System"]
        S1["FileStatus UPLOADED → PROCESSING"]
        S2{"TTR format?"}
        S3["Parse legacy JKCS format<br/>no settlement date present"]
        S4["Parse current format<br/>settlement date from file"]
        S5["Flag cancelled trades: value 2<br/>valid = 1 — retain, charge no fee"]
        S6["Normalise into common trade records<br/>FileStatus PROCESSED"]
        S7["3-WAY MATCH<br/>instructed vs executed vs custodian"]
        S8{"Match result?"}
        S9["Status MATCHED"]
        S10["Status ERROR<br/>classify: price violation,<br/>quantity violation, missing, extra"]
        S11["Verify brokerage and costs<br/>automatically"]
        S13["Update positions and cash"]
    end
    subgraph CULane["Lane: Custodian"]
        U1["Custodian report<br/>fallback source when no TTR"]
    end
    subgraph PMLane["Lane: Portfolio Manager"]
        P1["Exception dashboard"]
        P2{"Accept the executed terms?"}
        P3["Approve → treat as matched"]
        P4["Reject → amend or cancel deal,<br/>notify broker"]
    end

    B1 --> B2 --> S1 --> S2
    S2 -->|"legacy JKCS"| S3
    S2 -->|"current"| S4
    S3 --> S5
    S4 --> S5
    S5 --> S6 --> S7
    U1 -.->|"third leg"| S7
    S7 --> S8
    S8 -->|"matched"| S9 --> S11 --> S13 --> B12
    S8 -->|"mismatch"| S10 --> B7 --> B8 --> P1 --> P2
    P2 -->|"accept"| P3 --> S11
    P2 -->|"reject"| P4 --> S10

    style S7 fill:#ffe6e6,stroke:#cc0000,color:#660000
```

> **P7 note:** today this diagram is implemented **nine times over** — once each for equity, T-Bill, T-Bond, debenture, commercial paper, FD, securitization, unit trust, and custody. The target is one engine with nine feed configurations. `S7`/`S8` is the block to extract.

### A5 — Fixed income: the generic deal lifecycle across all nine types (Part V)

The BRD's own observation — "most of them are variations on the same basic shape" — is the design instruction. One lifecycle, nine configurations.

```mermaid
flowchart TD
    subgraph PMLane["Lane: Portfolio Manager"]
        P1["SECURITY DETERMINATION<br/>duration, liquidity, interest frequency,<br/>internal risk rating + external e.g. Fitch"]
        P2["Select FixedIncomeType:<br/>REPO · T_BILL · T_BOND · FIXED_DEPOSIT<br/>DEBENTURE · COMMERCIAL_PAPER<br/>SECURITIZATION · SAVINGS · UNIT_TRUST"]
        P3["Select counterparty<br/>+ eligible clients and portfolios"]
        P4["Enter amounts, rate, tenure"]
    end
    subgraph SysLane["Lane: System"]
        S1["Validate against strategy limits,<br/>counterparty exposure, liquidity"]
        S2["Type-specific computation:<br/>REPO haircut by tenor · T_BILL discount<br/>T_BOND coupon + YTM · FD interest-at-maturity<br/>or RID · DEBENTURE zero vs coupon"]
        S3["FixedIncomeApprovalState INITIAL → PENDING"]
        S6["APPROVED"]
        S7["EMAIL_SENDING → DEAL_SENT<br/>deal instruction to counterparty"]
        S8["PENDING_INSTRUCTION<br/>settlement instruction RVP / DVP / DVF / RVF"]
        S9["INSTRUCTION_SENT"]
        S10["LETTER_SENDING<br/>confirmation letter generated"]
        S11["Write to PLACEMENT SHEET<br/>running settlement ledger"]
        S15["Position live in IBOR"]
        S16["Maturity scheduler monitors"]
    end
    subgraph CKLane["Lane: Checker"]
        K1{"Approve deal?"}
        K2["REJECTED → back to maker"]
    end
    subgraph CPLane["Lane: Counterparty / Custodian"]
        X1["Confirm deal"]
        X2["Settle cash and securities"]
    end
    subgraph MatLane["Lane: Maturity handling"]
        M1{"Maturity event?"}
        M2["At maturity: redeem,<br/>pay coupon or interest"]
        M3["Pre-maturity: early exit,<br/>recompute yield and penalty"]
        M4["Rollover into new deal → back to P4"]
    end

    P1 --> P2 --> P3 --> P4 --> S1 --> S2 --> S3 --> K1
    K1 -->|"reject"| K2 --> P4
    K1 -->|"approve"| S6 --> S7 --> X1
    X1 --> S8 --> S9 --> X2 --> S10 --> S11 --> S15 --> S16 --> M1
    M1 -->|"matured"| M2
    M1 -->|"early exit"| M3
    M1 -->|"rollover"| M4
    M2 --> End(["Position closed, cash returned"])
    M3 --> End

    style S2 fill:#e8f0fe,stroke:#1a56b8,color:#0b2e6b
    style S11 fill:#e8f0fe,stroke:#1a56b8,color:#0b2e6b
```

**Reconciliation for each type follows A4** with the counterparty confirmation replacing the TTR as the executed-side feed.

### A6 — Unit Trust: the two options that D-1 chooses between

**Option A — ATrad owns UT** (what the existing ATrad code implies)

```mermaid
flowchart TD
    A1["PM enters UT instruction in ATrad:<br/>subscribe / redeem / switch"] --> A2["Maker-checker approval<br/>FeatureType.CLIENT_COUNTER_PARTY_UNIT_TRUST"]
    A2 --> A3["UnitTrust / UnitSwitch record created"]
    A3 --> A4["UnitTrustPriceFile ingested<br/>→ UnitTrustPriceHistory"]
    A4 --> A5["Units allotted at applicable NAV"]
    A5 --> A6["UnitTrustReconciliation<br/>against fund manager statement"]
    A6 --> A7["Position in ATrad IBOR<br/>UT appears natively in all reports"]
    A7 --> A8{"Consequence"}
    A8 --> A9["LIV retained only as the<br/>investor-facing portal, or retired for UT"]

    style A9 fill:#ffe6e6,stroke:#cc0000,color:#660000
```

**Option B — LIV remains system-of-record, ATrad routes through the UT Gateway** (doc `07`'s design)

```mermaid
sequenceDiagram
    actor PM as Portfolio Manager
    participant AT as ATrad UT screen
    participant MC as ATrad maker-checker
    participant GW as UT Gateway
    participant LIV as LIV workflow engine
    participant RS as ATrad reporting store

    PM->>AT: Enter UT instruction
    AT->>MC: Route for approval — the ONE real decision
    MC-->>AT: APPROVED
    AT->>GW: UTInstructionApproved<br/>idempotency key + correlation id
    GW->>GW: Resolve ClientCode → LIV AccountId,<br/>PortfolioID → LIV scheme
    rect rgb(216, 238, 254)
    Note over GW,LIV: Automated pass — service credential drives both LIV roles
    GW->>LIV: req* step — formData for the target workflow
    LIV-->>GW: Workflow entity created
    GW->>LIV: confm* — SA_AUTHORIZE_MANDATE, completed immediately
    end
    LIV->>LIV: Mandate authorised<br/>transaction_status row written
    LIV-->>GW: Confirmed
    GW->>AT: Instruction status = Confirmed
    Note over GW,RS: Nightly, separately
    GW->>LIV: Pull transaction_status + Key Metrics
    GW->>RS: Upsert UT holdings tagged asset class = Unit Trust
    AT-->>PM: Dashboard notification
```

**Gateway obligations under Option B** — carried forward from doc `07` §4 and still correct: idempotency keys on every outbound call; correlation IDs bridging ATrad's approval trail to LIV's `ATA_*` audit entries (LIV will only ever see one service actor); a `Pending-Retry` state when `req*` succeeds but `confm*` fails; pinning to a LIV workflow-config `version`, since a LIV YAML bump can rename `formData` fields; and the wet-ink-plus-evidence-document mechanism to satisfy LIV's signing steps, which cannot be given a real OTP by an automated caller.

**Comparative decision frame:**

| | Option A — ATrad owns UT | Option B — LIV owns UT |
|---|---|---|
| Build cost | Low — module largely exists | High — gateway is greenfield |
| Reporting | UT native in the IBOR; P1 closes cleanly | Read replica; two systems can disagree on a balance |
| Investor portal | Must be rebuilt or LIV retained for it | Already shipped, web + mobile |
| Analytics | Would need rebuilding | LIV's analytics pipeline retained |
| Ongoing coupling | None | Permanent — version-pinned to LIV's YAML |
| Peer analogue | SimCorp "one ledger" | Calastone-style order routing to a TA |

### A7 — The end-of-day cycle (P6)

```mermaid
flowchart TD
    T1["Trigger: scheduled or manual"] --> PC{"Preconditions met?<br/>EndOfDayPrecondition"}
    PC -->|"no"| PF["EodStatus INVALID<br/>report blocking items"]
    PC -->|"yes"| LK{"Acquire distributed lock<br/>PROPOSED — README gap"}
    LK -->|"held by another pod"| SK["Skip — already running"]
    LK -->|"acquired"| MP{"EodMainProcess"}

    MP --> EQ["EQUITY"]
    MP --> FD["FIXED_DEPOSIT"]
    MP -.->|"PROPOSED"| OT["REPO · T_BILL · T_BOND<br/>DEBENTURE · COMMERCIAL_PAPER<br/>SECURITIZATION · SAVINGS · UNIT_TRUST"]

    EQ --> P1["TTR_FEE — brokerage and costs"]
    FD --> P1
    OT -.-> P1
    P1 --> P2["TAX — WHT per client and product"]
    P2 --> P3["MANAGEMENT_FEE — accrue per portfolio per day"]
    P3 --> P4["CORPORATE_ACTIONS<br/>cash dividend · scrip dividend<br/>rights issue · stock split"]
    P4 --> P5["PORTFOLIO_ROLLING<br/>opening + transactions + corporate actions<br/>= closing position, then M2M"]
    P5 --> ST{"EodStatus per step"}
    ST -->|"FAILED"| RF["Halt, alert ops,<br/>steps must be idempotent to rerun"]
    ST -->|"SUCCESS"| AP["EndOfDayApproval<br/>ops signs off the day"]
    AP --> VS["Write VALUATION_SNAPSHOT<br/>→ IBOR spine"]
    VS --> RP["Publish to reporting read model → A8"]
    RP --> Done(["Day closed"])

    style LK fill:#fff4e0,stroke:#cc7700,color:#663d00
    style OT fill:#fff4e0,stroke:#cc7700,color:#663d00
    style P5 fill:#e8f0fe,stroke:#1a56b8,color:#0b2e6b
```

**Two corrections this diagram makes visible:** the cycle must cover all ten instrument families, not two; and the distributed lock is a *correctness* requirement, not an optimisation — two pods running `PORTFOLIO_ROLLING` concurrently corrupts positions.

### A8 — The reporting framework (P8)

```mermaid
flowchart TD
    subgraph Def["Design time — once per report"]
        D1["Declare a REPORT DESCRIPTOR:<br/>columns · filter types · groupings<br/>· default date range · permissions"]
    end
    subgraph Run["Run time — generic engine"]
        R1["User opens report"]
        R2["GET descriptor → render filter UI<br/>column config from server, never hardcoded"]
        R3["POST query: columns, filters[], sort,<br/>hiddenColumns, valuationDate, page, pageSize"]
        R4["Engine builds parameterised SQL<br/>against the READ MODEL, not the OLTP"]
        R5["Return rows + pagination.totalCount"]
        R6{"User action?"}
        R7["Export → build XLSX or PDF server-side<br/>for the FULL filtered set"]
        R8["Upload to S3 → return short-lived<br/>pre-signed URL"]
        R9["Email → deliver to recipients<br/>with attachment"]
        R10["Save view → per-user or global,<br/>remember last applied"]
        R11["Schedule → recurring generation"]
    end

    D1 --> R2
    R1 --> R2 --> R3 --> R4 --> R5 --> R6
    R6 -->|"export"| R7 --> R8
    R6 -->|"email"| R9
    R6 -->|"save view"| R10
    R6 -->|"schedule"| R11
    R6 -->|"refine"| R3

    style R4 fill:#e8f0fe,stroke:#1a56b8,color:#0b2e6b
    style D1 fill:#e6f6ea,stroke:#2e9c4d,color:#0c3d1a
```

**This is a direct lift from LIV.** Key Metrics already implements the `columns`/`filters[]`/`sort`/`hiddenColumns`/`valuationDate` contract with per-user and global saved views, server-side filter/sort/paginate, and favourites-first ordering; the Pending Transactions table implements the S3 + pre-signed-URL export against the same shape. Reimplementing this in ATrad from the LIV PRDs is materially cheaper than designing it fresh — and it answers Part VI's repeated four-question table once instead of per report.

### A9 — User management and access (Part II)

```mermaid
flowchart TD
    subgraph AT_ADM["Lane: ATrad Admin — platform level"]
        T1["Create roles"]
        T2["Allocate permissions to roles"]
    end
    subgraph LY_ADM["Lane: Lynear Admin — tenant level"]
        L1["Create user"]
        L2["Assign one or more roles<br/>user gains the union of permissions"]
        L3["Create Investment Advisor Code<br/>groups a client list under staff"]
        L4["Assign advisor code → client visibility"]
        L5["Deactivate user"]
    end
    subgraph Checker["Lane: Checker"]
        C1{"Approve user creation?<br/>FeatureType.USER + DBAction.ADD"}
    end
    subgraph Sys["Lane: System — Keycloak + ATrad"]
        S1["Provision in Keycloak realm"]
        S2["Enforce password policy"]
        S3["Enforce 2FA / MFA"]
        S4["Account lockout after N failures"]
        S5["Policy Enforcer authorises<br/>every request"]
        S6["Write to Activity Log"]
    end
    subgraph CEO["Lane: CEO / Director"]
        E1["Full access; user creation<br/>BYPASSES maker-checker — per BRD"]
    end

    T1 --> T2 --> L1 --> L2 --> L3 --> L4 --> C1
    C1 -->|"approve"| S1
    C1 -->|"reject"| L1
    E1 -.->|"no approval gate"| S1
    S1 --> S2 --> S3 --> S4 --> S5 --> S6
    L5 --> C1

    style E1 fill:#ffe6e6,stroke:#cc0000,color:#660000
```

> **Flagged risk:** the BRD explicitly exempts the CEO/Director role from the user-creation approval gate. That is a documented business decision, but it is the one privilege-escalation path in the system with no second pair of eyes — worth confirming it is still intended, and compensating with mandatory Activity Log alerting on that path.

---

## 5. What the peers do that the estate does not yet

| # | Peer capability | Where it shows up | Estate status | Effort |
|---|---|---|---|---|
| 1 | Single reconciliation engine, N feed configs | SmartStream TLM, Duco | 9 parallel implementations | **L** |
| 2 | Reporting read model + descriptor framework | Every Segment A/B vendor | OLTP-direct, per-report code | **M** — LIV blueprint exists |
| 3 | Full-coverage, restartable, locked day cycle | SimCorp, Geneva | 2 of 10 families, no lock | **M** |
| 4 | Unified IBOR position spine | SimCorp, Enfusion | Fragmented per asset class | **L** |
| 5 | ISIN-keyed instrument master | Universal | 6 parallel security tables | **M** |
| 6 | Exception aging, tolerance bands, SLA | SmartStream, AutoRek | Binary MATCHED/ERROR only | **S** |
| 7 | Config-driven process variation | Avaloq, Temenos, FNZ | Coded per feature | **M**, scoped to approval routing |
| 8 | Automated test suite | Universal baseline | **None** — repo README | **L** |

**Plus the repo's own declared gaps**, which are real and belong in the same backlog: credentials committed in `deployment/qa/be_deployment.yml` (**CRITICAL** — do this first, it is a live secret exposure, not a design issue), Flyway migrations absent from source control, iText AGPL licensing exposure, and non-distributed WebSocket sessions.

**Suggested sequence:** secrets → distributed lock + full EOD coverage (P6) → reporting framework (P8, port the LIV contract) → reconciliation engine (P7) → IBOR spine + instrument master (P1/P3) → test suite in parallel throughout. The UT gateway (D-1 Option B) slots in only after D-1 is decided.

---

## 6. Cross-cutting concerns

| Concern | Position |
|---|---|
| **Authentication** | Keycloak OIDC + Policy Enforcer for all ATrad human users. LIV never authenticates an ATrad user; under Option B it sees only the gateway's service identity. |
| **Authorisation** | Role-based, roles are unions. Client visibility additionally scoped by Investment Advisor Code. |
| **Audit** | ATrad Activity Log + `ApprovalRequest` history. Under Option B, LIV's `ATA_*` trail shows one service actor, so the gateway must persist a correlation table resolving any LIV transaction back to the originating ATrad PM and checker. |
| **Idempotency** | Mandatory on every gateway call and every EOD step — both are retried in anger. |
| **Transactionality** | ATrad's CQRS path is eventually consistent between command and event; anything requiring read-after-write must go through `query/` post-event, not assume immediacy. |
| **Data ownership** | Exactly one system-of-record per asset class. Under Option B, LIV owns UT and ATrad's copy is explicitly a read replica — never reconciled *against* LIV as if it were independent. |
| **Sassianet** | No requirements exist. It stays a landscape placeholder; do not infer capabilities or design integration points for it. |

---

## 7. Decision register

| ID | Decision | Status | Blocks |
|---|---|---|---|
| **D-1** | **Who owns Unit Trust — ATrad's own module, or LIV?** ATrad has a full UT implementation; doc `07` assumes LIV ownership. Options and trade-offs in A6. | 🔴 **Open — highest priority** | UT gateway, IBOR spine, reporting sync, LIV's future |
| **D-2** | Does the client retain any direct LIV channel post-onboarding — statements, notifications — or is ATrad the sole client-facing surface? | 🔴 Open (carried from `07` §10.2) | Notification routing, portal scope |
| **D-3** | Is the CEO/Director maker-checker bypass on user creation still intended? | 🔴 Open — raised here | Access-control policy |
| **D-4** | Joint account holder limit: BRD states 5 in one place, 4 in another. | 🔴 Open (carried from `01` §9) | Client onboarding data model |
| **D-5** | Under Option B, does opening every LIV account as Individual-type have downstream effects on LIV's own fee/tax logic? | 🟡 Open, low risk (carried from `07` §10.2) | Option B only |
| **D-6** | Adopt LIV's Key Metrics API contract as ATrad's reporting framework contract? | 🟢 Recommended — proven, and the alternative is designing it twice | Reporting workstream |
| **D-7** | Extract approval routing to configuration without importing LIV's YAML engine wholesale? | 🟢 Recommended | P5 |

---

## 8. Traceability

| Attribute | Value |
|---|---|
| ATrad requirements basis | Docs `01`–`06` (BRD-derived, Parts I–VI) |
| ATrad as-built basis | Direct inspection of `ATradWeathSource/AtradWealth` — 1,549 Java files, 120 controllers; enums `ApprovalState`, `DBAction`, `FeatureType`, `DealApprovalStatus`, `FixedIncomeApprovalState`, `FixedIncomeType`, `EodMainProcess`, `EodProcess`, `EodStatus`, `FIReconciliationStatus`, `CustodyReconciliationStatus`, `ClientStatus`, `ClientApprovalLevel`, `FileStatus`, `HoldingState`, `AssetClass`; entity `DealEntry`; `ApprovalController`; repo `README.md` and `docs/` |
| LIV as-built basis | 20 PRDs in `LIVprd/` |
| Integration design basis | Doc `07` — §0 above records where it is superseded |
| Peer landscape basis | Public-domain capability positioning; **not** a procurement evaluation — re-verify vendor specifics before any commercial decision |
| Sassianet | No requirements exist (`SassianetPRD/` is empty) — excluded beyond the landscape placeholder |
| Prepared | 2026-07-24 |
