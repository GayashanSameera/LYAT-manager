# ATrad Wealth Management System — Full Architecture View
## Implementing ATrad + Routing Unit Trust Investments Through ATrad (Integration with LIV)

> **Purpose of this document:** Define the end-to-end architecture for (1) ATrad as a standalone system, and (2) how Unit Trust (UT) investing works when a client's UT allocation is initiated inside ATrad but actually executed and held on the existing **LIV** platform (Lynear Wealth) — with the **Portfolio Manager (PM)**, not the client, performing every LIV-side action.
> **Companion documents:** `01`–`06` in this folder (ATrad's own BRD-derived requirements per module). This document assumes you've read `01_Client_Onboarding` and `05_Fixed_Income` for the ATrad-side onboarding/strategy/portfolio model.
> **Research basis:** LIV's actual as-built behavior below is reconstructed directly from the 20 PRD files in `LIVprd/` (workflow YAMLs, DynamoDB/Aurora data models, API surface) — not assumptions. Where ATrad-side design choices are still open, they are explicitly flagged as **[DECISION NEEDED]**.

---

## 1. The Three-System Landscape

| System | Status | Role |
|---|---|---|
| **LIV** (a.k.a. "Lynear Wealth platform") | ✅ Fully built, in production | The existing Unit Trust operations engine: account lifecycle (opening/updates), KYC, and every fund-level transaction (subscribe, redeem, switch, transfer, strategy changes) for Unit Trust holdings. Node.js microservices + a YAML-configured workflow engine + Aurora/DynamoDB. |
| **ATrad** | 🔧 To be built (this project) | The new front-to-back wealth management system: client onboarding, user management, equity (front/back office), fixed income, and reporting — covering **all** asset classes for a client, including Unit Trust as one line of their overall portfolio. |
| **Sassianet** | 🔧 To be built (no PRD yet) | Out of scope for this document — no requirements exist yet to design against. Shown in the landscape diagram only as a parking-lot placeholder; do not infer capabilities for it. |

```mermaid
flowchart LR
    subgraph ATrad["ATrad (new build)"]
        direction TB
        A1[Client Onboarding]
        A2[User Management]
        A3[Equity FO/BO]
        A4[Fixed Income]
        A5[Reporting]
        A6[Unit Trust Gateway\n— NEW integration component]
    end

    subgraph LIV["LIV (existing, production)"]
        direction TB
        L1[Account Opening /\nAccount Details Update]
        L2[KYC]
        L3[Subscribe / Redeem /\nSwitch / Transfer /\nStrategy Update]
        L4[transaction_status\nAurora ledger]
        L5[Key Metrics /\nreporting APIs]
    end

    Sassianet["Sassianet\n(no PRD yet — out of scope)"]

    A6 <-->|B2B API calls| L1
    A6 <-->|B2B API calls| L3
    L4 -->|data pull| A6
    L5 -->|data pull| A6
    A6 --> A5
    A1 --> A6

    style Sassianet fill:#eeeeee,stroke:#999999,color:#666666,stroke-dasharray: 5 5
```

**Key constraint driving this whole design (from your instructions):**
1. LIV's account-opening/KYC workflow must **not** run again for a client who has already been onboarded in ATrad — ATrad's onboarding data (Part I) is reused to create the corresponding LIV account.
2. Once a UT investment is in motion, **the client never touches LIV**. Every action LIV's workflow engine attributes to "the client" role must actually be performed by the **PM inside ATrad**, proxied through to LIV.

---

## 2. What LIV Actually Looks Like Today (As-Built Facts You're Integrating With)

This section is the ground truth your integration design must respect — pulled directly from the LIV PRDs, not assumed.

### 2.1 LIV's role model has exactly two actors, everywhere — and ATrad now stands in for both of them
Across all 13 LIV workflows (account opening, account update, subscribe ×2, redeem ×2, switch, transfer, strategy update, cancel-subscription, cancel-redemption, distribute-notice), the YAML `enabledRoles` only ever contains **`client`** and **`admin`** (LYNEAR staff). There is **no "Portfolio Manager," "Relationship Manager," or "external system" role anywhere in LIV's current workflow configuration.**

**Confirmed product decision:** KYC is captured exactly once, in ATrad, and **every** approval — for every asset class, Unit Trust included — happens inside ATrad's own maker-checker framework (Parts I/III/IV). Nothing about a UT instruction is independently re-decided inside LIV. That collapses what would otherwise be an open question into a clear architectural rule:

> **The UT Gateway proxies *both* LIV roles, not just `client`.** Once ATrad's own approval (PM entry + checker sign-off, exactly as today for Equity/FI) has completed, the Gateway drives the entire LIV workflow — the `client`-role request step **and** the `admin`-role confirmation/mandate-authorization step — back-to-back, in one automated pass, using a system/service credential. LIV performs no independent review of its own; it is purely the execution and bookkeeping engine for accounts, strategies, and fund transactions. See the revised sequences in §5 and §6.

This still leaves one open implementation question, now narrower than before:

> **[DECISION NEEDED]** Does the Gateway authenticate as a **single system identity** that is granted both `client` and `admin` claims for automation purposes (simplest, zero LIV code change — recommended), or does LIV add a distinct `system`/`straight-through` role so its own audit trail can tell "ATrad-originated, fully pre-approved" runs apart from a hypothetical future manual LIV user action? The former needs no LIV engineering; the latter is cleaner for long-term audit hygiene but is new LIV scope. Recommend starting with the former and revisiting only if LIV audit review surfaces a real need for the distinction.

### 2.2 LIV's account-opening flow (`LnrActOpn`, 8 steps) is the thing we must not repeat
`reqActOpn` (client submits KYC+account+strategy) → `authSignAprvActOpn` (corporate/trust only) → `vrfyActOpn` (Lynear verifies, KYC `P`→`A`) → `genContrctActOpn` (contract/DocuSign) → `signActOpn`/`signActOpnInApp` (signing, branches by method) → `signReviewActOpn` → `activeAccActOpn` (activates account, sets `isAccountOpenActive = false`).

Two facts matter enormously for the integration:
- **`isAccountOpenActive`** is the master gate: while `true`, *only* `LnrActOpn` is visible on that account; once it flips to `false` at activation, **every** transactional workflow (subscribe/redeem/switch/transfer/strategy-update) and `LnrAccountDetails` become available. Our integration must drive an account through to activation (flip this flag) before any UT investment can be proxied.
- **KYC storage** (`ACCOUNT_USER_KYC`, DynamoDB, one record per `AccountId`+`UserEmail`) goes `Status: P` at request, `Status: A` at Lynear verification, in LIV's native flow. **Since KYC is already captured and approved in ATrad, the Gateway's system-driven `reqActOpn` call should carry KYC that is immediately promoted to `Status: A`** — `vrfyActOpn` becomes a system-completed pass-through step rather than an independent Lynear review of data that was already reviewed once in ATrad. There is a **Lambda-only, B2B-authenticated** write surface for KYC (`upsertAccountUserKycPendingUpdate`, `promoteAccountUserKycPendingUpdates`, `discardAccountUserKycPendingUpdates`) that already has **no public HTTP route** — i.e., LIV already has a precedent for trusted server-to-server KYC writes. This is the natural template for how ATrad's system-driven account opening authenticates.

### 2.3 Every UT transaction workflow is one of two shapes
| Shape | Workflows | Steps | Signing required? |
|---|---|---|---|
| **Light (2-step)** | Recurring Subscription, One-Time Subscription, Transfer Funds, Strategy Update, Cancel Recurring Subscription, Cancel Recurring Redemption | `req*` (client) → `confm*` (admin, `SA_AUTHORIZE_MANDATE`) | **Never.** No contract, no signature, at all. |
| **Contract (6-step, but collapses for Individual)** | Recurring Redemption, One-Time Redemption, Fund Switch | `req*` (client, OTP-gated) → **[non-Individual only:]** `genContrct*` → `sign*`/`sign*InApp` → `signReview*` → `confm*` (admin, `SA_AUTHORIZE_MANDATE`) | **Only for non-Individual (corporate/trust/joint) accounts.** For **Individual** accounts, the workflow goes straight from request to confirmation — identical shape to the "Light" family. |

> **Confirmed simplification: the PM is the client, for every Unit Trust account — there is no external client interacting with LIV at all.** The real client's legal structure (Individual/Joint/Corporate/Trust) lives entirely in ATrad; LIV never needs to model it, because LIV's signatory is always the PM (single party), never the real client's directors/trustees/joint-holders. The practical consequence: **every LIV account opened through ATrad should be opened as an Individual-type account**, regardless of the real ATrad client's type — this makes **all nine transactional workflows** (and account opening itself) collapse to the simplest 2-hop shape, with no contract-signing branch ever exercised. See §6.2 for why this holds even for a real corporate/trust/joint client underneath.

### 2.4 The `admin` confirmation step is now a system-driven formality, not a second human decision
Every single workflow's final action is `SA_AUTHORIZE_MANDATE`, performed in LIV by the `admin` (Lynear back-office/operations) role. In LIV's own original design this was the "checker" half of a maker-checker pair done by a human. **Under the confirmed ATrad-centric model, that human decision has already happened** — inside ATrad's own maker-checker, before the instruction ever reaches LIV. So the Gateway completes `confm*`/`SA_AUTHORIZE_MANDATE` itself, immediately after `req*`, as part of one automated pass — there is no waiting for a Lynear operations person to act inside LIV. Lynear operations staff are not removed from the picture; they simply now do their reviewing/approving **inside ATrad** (as makers or checkers on the ATrad-side workflow, per Parts I/III/IV), not by logging into LIV. See §6 for the revised sequence.

### 2.5 Data LIV owns, and how to read it back
- **`transaction_status`** (Aurora, `scheme` DB, owned by `scheme-features`) — the fund-level transaction ledger for every subscribe/redeem/switch/transfer, with a `wf_completed` lifecycle field. This is the system-of-record ATrad's Reporting module needs to read from — not duplicate.
- **`POST /tpip/v2/scheme/filter-account`** (Key Metrics API, `scheme-service`) — server-side-filterable grid of every account + its strategies with configurable financial columns, valuation-date pinning, and Excel export already built. Useful directly as a bulk reporting pull.
- **`GET /tpip/v2/account-user-kyc/{accountId}/changes[?mode=update]`** — the only KYC endpoint that's publicly HTTP-exposed; all KYC *writes* are Lambda-only B2B (no public route).

---

## 3. ATrad's Own High-Level Architecture

ATrad's existing source scaffold (seen in the repo) is a Java/Quarkus-style, CQRS-flavored modular monolith-to-microservices layout: `command`, `query`, `event`, `logic`, `resource`, `repository`, `common`. The BRD-derived modules (docs `01`–`06`) map onto this shape as follows:

```mermaid
flowchart TB
    subgraph Presentation["Presentation Layer"]
        Web[Web App]
        Mobile["Mobile / Portal\n(if applicable)"]
    end

    subgraph API["API Layer (resource module)"]
        Cmd["Command endpoints\n(create client, enter deal,\nsubmit UT instruction, approve...)"]
        Qry["Query endpoints\n(view portfolio, view reports,\nview pending approvals...)"]
    end

    subgraph Domain["Domain / Logic Layer (logic module)"]
        ClientDomain["Client Onboarding\n(Part I)"]
        UserDomain["User Management\n(Part II)"]
        EquityDomain["Equity FO/BO\n(Parts III–IV)"]
        FIDomain["Fixed Income\n(Part V)"]
        UTGateway["Unit Trust Gateway\n(NEW — this document)"]
    end

    subgraph EventLayer["Event Layer (event module)"]
        Events["Domain events:\nClientOnboarded, PortfolioCreated,\nUTInstructionApproved, ..."]
    end

    subgraph DataLayer["Data Layer (repository module)"]
        DB[("ATrad Relational DB\nclients, portfolios, strategies,\nfees, WHT, deal entries, mappings")]
    end

    subgraph Reporting["Reporting (Part VI)"]
        RptStore[("Reporting Data Store\n— aggregates Equity+FI+UT")]
    end

    subgraph External["External Integrations"]
        LIVAPI["LIV APIs\n(/tpip/v2/*, Lambda B2B)"]
        MarketData["CSE / CBSL / Bloomberg\nmarket data feeds"]
        BrokerCustodian["Broker & Custodian\nemail/file interfaces"]
    end

    Web --> Cmd
    Web --> Qry
    Cmd --> Domain
    Qry --> DB
    Qry --> RptStore
    Domain --> Events
    Domain --> DB
    Events --> UTGateway
    UTGateway <--> LIVAPI
    EquityDomain <--> MarketData
    EquityDomain <--> BrokerCustodian
    FIDomain <--> BrokerCustodian
    UTGateway --> RptStore
    LIVAPI -.pull.-> RptStore
```

**Why an event layer matters here specifically:** ATrad's own BRDs (Part I, Part III, Part IV) already establish a maker-checker pattern for nearly every create/update action, plus dashboard notifications for approvals. The cleanest way to trigger the Unit Trust Gateway without coupling every domain module directly to LIV's API shape is: domain modules emit **internal events** (`ClientOnboarded`, `PortfolioCreated` with `PortfolioType = UnitTrust`, `UTInstructionApproved`) and the UT Gateway subscribes to them. This keeps LIV's API quirks (step keys, `formData` shapes, signing-method branches) fully isolated inside one module.

---

## 4. The Unit Trust Gateway — Core of the Integration

The **UT Gateway** is a new logical component inside ATrad (can be a module within the monolith initially, or its own microservice later) whose entire job is to be the *only* piece of ATrad that knows LIV exists. Its responsibilities:

| Responsibility | Detail |
|---|---|
| **Identity/ID mapping** | Maintains a mapping table: ATrad `Client Code`/`Client ID` ↔ LIV `AccountId`; ATrad `Portfolio ID` (where `Portfolio Type = Unit Trust`) ↔ LIV strategy/scheme identifiers. |
| **Outbound translation** | Converts an ATrad-side **already-fully-approved** instruction (subscription, redemption, switch, transfer, strategy change, cancellation) into the exact `formData` payload shape LIV's corresponding `req*` step expects, and drives it end-to-end — `req*` **and** `confm*`/`SA_AUTHORIZE_MANDATE` — using a single system/service credential (per §2.1). LIV does no independent re-approval. |
| **Account-opening bridge** | On a client's first Unit Trust portfolio creation in ATrad, drives a LIV account from `reqActOpn` through to `activeAccActOpn` in one automated pass, using ATrad's already-captured-and-approved KYC/account/strategy data — no independent Lynear review inside LIV. See §5. |
| **Inbound sync** | Pulls (or, later, subscribes to events from) LIV's `transaction_status` and Key Metrics API to keep ATrad's Reporting data store current with UT holdings/transactions, and to confirm each LIV workflow run completed as expected so the PM's ATrad dashboard reflects the final executed state. |
| **Idempotency & retries** | Every outbound call carries an ATrad-generated idempotency key; if ATrad's own approval succeeded but the LIV call failed or timed out, the Gateway retries safely rather than double-submitting a subscription. |
| **Correlation/audit bridging** | Persists a correlation ID linking an ATrad instruction (and its PM/maker-checker trail) to the LIV workflow run it triggered, so a reviewer can trace "why did this LIV transaction happen" back to the originating ATrad approval — compensating for LIV's audit trail only showing the service identity as actor (§2.1). |

### 4.1 Data mapping model

```mermaid
erDiagram
    ATRAD_CLIENT ||--o{ ATRAD_PORTFOLIO : has
    ATRAD_PORTFOLIO ||--o| LIV_ACCOUNT_MAP : "maps to (if UT)"
    LIV_ACCOUNT_MAP ||--o{ LIV_STRATEGY_MAP : has
    ATRAD_PORTFOLIO ||--o{ UT_INSTRUCTION : generates
    UT_INSTRUCTION ||--o| LIV_WORKFLOW_RUN : "triggers"

    ATRAD_CLIENT {
        string ClientCode
        string ClientID
    }
    ATRAD_PORTFOLIO {
        string PortfolioID
        string PortfolioType
        string StrategyID
    }
    LIV_ACCOUNT_MAP {
        string AccountId "LIV"
        string ATradClientCode
        string SigningMethod "is_in_app/is_wet_ink/is_docusign"
        boolean IsIndividualAccount
    }
    LIV_STRATEGY_MAP {
        string SchemeId "LIV strategy/scheme"
        string ATradPortfolioID
    }
    UT_INSTRUCTION {
        string InstructionID
        string InstructionType "Subscribe/Redeem/Switch/Transfer/StrategyUpdate/Cancel"
        string ATradApprovalRef
        string IdempotencyKey
    }
    LIV_WORKFLOW_RUN {
        string WorkflowKey "LnrSmSubscribe etc"
        string EntityId
        string Status
        string CorrelationId
    }
```

---

## 5. Sequence 1 — Onboarding Sync (Avoiding a Duplicate Account-Opening Workflow)

This is the flow that satisfies your requirement: *"Atrad has a client onboarding workflow therefore don't need to go through the account opening workflow again... capture those account opening details from Atrad."* Combined with the confirmed decision in §2.1/§2.4, this is now a **fully automated, straight-through pass** — the Gateway drives every step of `LnrActOpn`, both `client`-role and `admin`-role, with no human acting inside LIV at all. LIV only ever needs to **continue** (i.e., come to exist and stay in sync as) the Account and Strategy/Scheme records.

```mermaid
sequenceDiagram
    actor Client
    actor CM as Compliance Manager (ATrad)
    actor PM as Portfolio Manager (ATrad)
    participant ATrad as ATrad Client Onboarding (Part I)
    participant UTGW as UT Gateway
    participant LIV as LIV (LnrActOpn)

    Client->>CM: Provides KYC, signs agreements (ATrad Part I flow)
    CM->>ATrad: Completes onboarding, ATrad maker-checker approval\n(this is the ONE real approval — for every asset class)
    ATrad->>ATrad: Client, Custodian Account, Strategy, Portfolio created
    PM->>ATrad: Creates Portfolio with Portfolio Type = "Unit Trust"
    ATrad->>UTGW: emits PortfolioCreated(type=UnitTrust) event
    UTGW->>UTGW: Check mapping table — no LIV AccountId yet

    rect rgb(216, 238, 254)
    Note over UTGW,LIV: Fully automated pass — system credential completes<br/>every step, both client-role and admin-role, back-to-back
    UTGW->>LIV: [system credential] reqActOpn — account+strategy data,\nKYC pushed already as Status: A
    LIV-->>UTGW: Workflow entity created
    opt Account type = Corporate/Trust
        UTGW->>LIV: authSignAprvActOpn — completed using ATrad's own\nauthorised-signatory approval as evidence
    end
    UTGW->>LIV: vrfyActOpn — system-completed (no independent re-review;\nATrad compliance already reviewed this KYC once)
    UTGW->>LIV: genContrctActOpn + signing step\n(wet-ink path, system-attached evidence document\nreferencing the ATrad approval reference — see §6.4)
    UTGW->>LIV: signReviewActOpn — system-completed (SIGN_COMPLETE)
    UTGW->>LIV: activeAccActOpn — status=A, isAccountOpenActive=false
    end

    LIV-->>UTGW: AccountId, activationCode
    UTGW->>UTGW: Persist ATrad PortfolioID ↔ LIV AccountId mapping
    UTGW-->>ATrad: UT portfolio ready for investing
```

### 5.1 What this resolves, and what's still a genuine technical detail
Confirming that ATrad is the sole home for KYC and approvals resolves the **business/compliance** side of this sequence entirely: there is no independent Lynear review inside LIV, and KYC is pushed already-approved. What remains is a **narrow technical question**, not a policy one: LIV's signing steps (`signActOpn`/`signActOpnInApp`) mechanically expect either an uploaded document (wet-ink) or an OTP-verified in-app approval — a fully automated caller can't produce a real OTP. §6.4 below gives the recommended mechanical answer (system-attached evidence document over the wet-ink path), used consistently for account opening and for the non-Individual Redemption/Switch contract branch.

---

## 6. Sequence 2 — PM-Initiated UT Subscription (Representative of All "Light" Workflows)

This pattern applies identically to **Recurring Subscription, One-Time Subscription, Transfer Funds, Strategy Update, Cancel Recurring Subscription, and Cancel Recurring Redemption** — all six are the same 2-step LIV shape (§2.3). It also applies to **Redemption and Fund Switch when the LIV account is Individual type** (§2.3), since those collapse to the same 2-hop shape for Individual accounts.

```mermaid
sequenceDiagram
    actor PM as Portfolio Manager (ATrad)
    participant ATrad as ATrad UT Instruction Screen
    participant Maker as ATrad Maker-Checker
    participant UTGW as UT Gateway
    participant LIV as LIV (Sm* workflow)

    PM->>ATrad: Enter UT instruction (fund, amount, schedule)\n— same UX pattern as Equity/FI deal entry
    ATrad->>Maker: Route for internal ATrad approval\n(maker ≠ checker, per Part I/III/IV pattern —\nthis is the ONE real decision point)
    Maker-->>ATrad: Approved
    ATrad->>UTGW: UTInstructionApproved event (idempotency key, correlation ID)
    UTGW->>UTGW: Look up LIV AccountId + scheme mapping

    rect rgb(216, 238, 254)
    Note over UTGW,LIV: Fully automated pass — no waiting on a LIV-side human
    UTGW->>LIV: [system credential] reqSubscribe (or reqRedeem/reqFundSwitch\nfor Individual accounts, reqTransferFunds, reqStrategyUpdate, reqRemoveRec*)
    LIV-->>UTGW: Workflow entity created
    UTGW->>LIV: confmSubscribe — SA_AUTHORIZE_MANDATE,\nsystem-completed immediately (ATrad already approved this)
    end

    LIV->>LIV: Mandate authorized; transfer slips / transaction_status row created
    LIV-->>UTGW: Confirmed
    UTGW->>ATrad: Update instruction status = Confirmed
    ATrad-->>PM: Dashboard notification — investment executed
```

### 6.1 Lynear operations still reviews — just inside ATrad, not inside LIV
`SA_AUTHORIZE_MANDATE` is the step that finalizes a real fund movement in LIV. Under the confirmed model, this is no longer a second, independent decision taken by a Lynear operations person logged into LIV — that person's review now happens as the **checker** step of ATrad's own maker-checker (Parts I/III/IV), before the instruction ever reaches the Gateway. The control isn't removed, it's relocated: one real approval, in one system (ATrad), for every asset class including Unit Trust. The Gateway completing `confm*` immediately after `req*` is therefore not "skipping a control" — it's replaying a decision that was already made.

### 6.2 The Individual-vs-non-Individual fork for Redemption/Switch
```mermaid
flowchart TD
    A[PM submits Redemption or\nFund Switch instruction in ATrad,\nATrad maker-checker approves] --> B{LIV account type\nfor this client?}
    B -- Individual --> C[UT Gateway drives reqRedeem/reqFundSwitch\nstraight to confmRedeem/confmFundSwitch\n— identical automated pass to §6 sequence above]
    B -- Corporate / Trust / Joint --> D[LIV requires genContrct* → sign* → signReview*\nbefore confirmation]
    D --> E["PM IS the signatory — there is no external client\nto coordinate. Every LIV account's authorised\nsignatory is the PM (or the system identity acting\nfor them), regardless of the real ATrad client's\nlegal structure (Individual/Joint/Corporate/Trust)."]
    E --> F[Gateway satisfies the single signing step\nvia the wet-ink + evidence-document method — §6.4.\nOne signatory, one mechanism, no multi-party coordination.]

    style E fill:#dcf5df,stroke:#2e9c4d,color:#0c3d1a
```

**This removes the multi-signatory problem entirely, not just the signing mechanism.** LIV's non-Individual branch exists because a *real* corporate/trust client has multiple named directors/trustees who must each sign. That situation doesn't arise here: **the PM is the client, for every Unit Trust account, full stop — there is no external client interacting with LIV at all.** ATrad is where the real client's legal structure (director details, ultimate beneficial owners, board/trust resolutions — Part I) lives and is verified; LIV never needs to see or reflect that structure. Whatever the real client's ATrad account type is, the corresponding LIV account has exactly one signatory: the PM. So the "Corporate/Trust/Joint" branch in LIV, if it's exercised at all, is satisfied by the same single-signatory mechanism as the Individual branch — there's no board-resolution or multi-signatory data-mapping work to do, because there are no other signatories to map.

### 6.3 Audit-bridging (for the single system-identity choice in §2.1)
Since LIV's audit trail (`auditTrail` service, `ATA_*` actions) will show the actor as ATrad's service identity rather than the real client, PM, or the ATrad checker, the UT Gateway must:
1. Log every outbound call with the correlation ID, the originating ATrad PM's user ID, and the ATrad maker-checker approval reference (who made it, who checked it).
2. Expose a query (in ATrad's Reporting/Audit view) that, given a LIV `transaction_status` row or workflow entity ID, resolves back to "which ATrad PM instructed this, and who approved it internally."
3. This bridging table is the **compliance-facing proof** that even though LIV sees a single service actor for every step, every action is fully attributable end-to-end back to the one real approval in ATrad.

### 6.4 Mechanically satisfying LIV's signing/OTP-gated steps (technical detail, not a policy question)
LIV's signing steps were designed assuming a human client: `signActOpn`/`signRedeem`/`signFundSwitch` expect an uploaded signed document (wet-ink), and `signActOpnInApp`/`signRedeemInApp`/`signFundSwitchInApp` require a real, mandatory OTP (`requireOTPVerification: true`) — something a fully automated caller cannot produce. Since the *decision* to proceed is already made in ATrad, the Gateway only needs a mechanism to satisfy LIV's step preconditions, not a second consent capture. **Recommended approach: always route system-driven flows through the wet-ink path**, with the Gateway auto-generating and uploading an evidence document (a system-generated PDF stating the ATrad approval reference, approving user, and timestamp) in place of a scanned signature. This:
- Requires **no LIV code change** — wet-ink upload is an existing, unmodified step.
- Applies uniformly to account opening (`signActOpn`) and to the non-Individual Redemption/Switch contract branch (`signRedeem`/`signFundSwitch`) — one mechanism, reused everywhere signing is required.
- Leaves a clean paper trail: the "signature" on file in LIV is literally a document pointing back to the ATrad approval that authorized it.

---

## 7. Sequence 3 — Reporting Sync (LIV → ATrad, Read-Only)

ATrad's Reporting module (Part VI) needs Unit Trust lines in the Transaction Report, Portfolio Summary Report, Monthly Portfolio Report, and Annual Tax Information Report — but LIV remains the system-of-record for UT bookkeeping. ATrad should **never** recompute UT holdings/valuations itself.

```mermaid
sequenceDiagram
    participant Scheduler as ATrad Scheduled Job
    participant UTGW as UT Gateway
    participant LIV_TS as LIV transaction_status (Aurora)
    participant LIV_KM as LIV Key Metrics API
    participant RptStore as ATrad Reporting Data Store

    Scheduler->>UTGW: Trigger nightly (or intraday) pull
    UTGW->>LIV_TS: Query transactions since last sync (by AccountId/date)
    LIV_TS-->>UTGW: New/updated transaction rows
    UTGW->>LIV_KM: POST /tpip/v2/scheme/filter-account (holdings, valuation-date pinned)
    LIV_KM-->>UTGW: Account + strategy holdings snapshot
    UTGW->>UTGW: Translate LIV AccountId/scheme → ATrad ClientCode/PortfolioID
    UTGW->>RptStore: Upsert UT transactions + holdings, tagged asset class = Unit Trust
    RptStore-->>Scheduler: Sync complete
```

**Phase 1 recommendation:** start with a **scheduled nightly pull** (simplest, matches LIV's existing Excel-export-oriented reporting APIs) rather than building a new event-streaming path on either side. Move to intraday polling or event-driven push only if PMs need same-day UT visibility inside ATrad — confirm this need before building it.

---

## 8. Cross-Cutting Concerns

| Concern | Approach |
|---|---|
| **Authentication (ATrad ↔ LIV)** | Service-to-service (B2B) credential, mirroring LIV's own existing Lambda-only B2B pattern for KYC writes (§2.2) — this is not a new security model for LIV, just a new consumer of an existing pattern. |
| **Authentication (PM ↔ ATrad)** | Entirely handled by ATrad's own User Management module (Part II) — LIV never authenticates a PM or a client directly; LIV only ever sees the UT Gateway's service identity. |
| **Idempotency** | Every outbound instruction carries an ATrad-generated idempotency key; the Gateway must be safe to retry after a timeout without double-submitting a subscription/redemption. |
| **Failure handling** | If ATrad's internal approval succeeds but the LIV call fails partway (e.g., `req*` succeeds but the automated `confm*` call times out), the instruction sits in a `Pending-Retry` state, visible to Operations, with automatic retry. Because the Gateway now owns *both* steps of the LIV workflow, a partial failure is an ATrad-side operational issue to resolve (retry the remaining step), not a wait on a LIV-side human — there is no longer a Lynear-in-LIV fallback to lean on. |
| **Versioning** | LIV's workflow YAMLs carry an explicit `version`; the UT Gateway should track which LIV config version its `formData` payload shapes were built against, since a LIV-side workflow version bump can change field names (per the LIV PRDs' own "requires re-seed" rollout notes). |
| **Audit trail** | Bridged via correlation IDs, per §6.3 — necessary because LIV's own audit trail now shows a single system identity for every step of every workflow (both `client`- and `admin`-role actions), since ATrad is the sole place a real decision is made. |
| **Reporting data ownership** | LIV remains system-of-record for UT transactions/holdings; ATrad's Reporting Data Store is a **read replica/aggregate**, never the source of truth for UT figures — this avoids the two systems disagreeing about a client's UT balance. |
| **Scope of "client never touches LIV"** | Confirm this also means the client has **no LIV login at all** post-onboarding (not even read-only statement access) — if LIV currently emails statements or notifications directly to the client, that channel needs an explicit decision: keep it (client still gets LIV-originated emails) or suppress it (ATrad becomes the sole client-facing channel, LIV notifications are redirected to Lynear ops/PM only). **[DECISION NEEDED]** |

---

## 9. Phased Rollout Plan

| Phase | Scope | Depends on |
|---|---|---|
| **Phase 0 — Foundations** | Build the UT Gateway module + ID-mapping schema; implement the wet-ink + evidence-document mechanism (§6.4) once, reused everywhere signing is required; wire the single system credential that drives both LIV roles (§2.1). | Nothing external — all decisions in this area are now confirmed |
| **Phase 1 — All UT clients, all transaction types** | Fully-automated account opening (every account opened as Individual-type in LIV, per §2.3/§6.2, since the PM — not the real client — is always the sole signatory); PM-approved-in-ATrad Subscribe (recurring/one-time), Redeem (recurring/one-time), Fund Switch, Transfer Funds, Strategy Update, both Cancellations. Because every LIV account is Individual-type, **all nine transactional workflows collapse to the same 2-hop automated shape from day one** — there is no separate "non-Individual" phase to defer, regardless of whether the real underlying ATrad client is Individual, Joint, Corporate, or Trust. | Phase 0 |
| **Phase 2 — Reporting sync** | Nightly pull of `transaction_status` + Key Metrics data into ATrad's Reporting store; UT lines appear in Transaction/Portfolio/Monthly/Annual Tax reports (Part VI). | Phase 1 (needs real transactions to sync) |
| **Phase 3 — Optional hardening** | Move reporting sync from scheduled pull to event-driven; confirm whether LIV's account-type classification needs any downstream adjustment for real-world corporate/trust clients (fee/tax/reporting treatment — see §10.2) even though signatory handling itself needs no further work; integrate Sassianet once its own PRD/requirements exist. | Phase 1–2 |

---

## 10. Resolved Decisions, and What's Still Genuinely Open

### 10.1 Resolved by the confirmed "KYC + all approvals live in ATrad, PM is the client in LIV" model
1. **§2.1** — The Gateway drives **both** LIV roles (`client` and `admin`) with a single system credential; LIV needs no new role. *(Resolved — no LIV engineering required.)*
2. **§5.1** — Lynear operations does **not** perform an independent `vrfyActOpn` review inside LIV; that review already happened in ATrad. `vrfyActOpn` is a system-completed pass-through step. *(Resolved.)*
3. **§5.1** — KYC is pushed to LIV **already `Status: A`** — no P→A restaging or independent LIV verification cycle. *(Resolved.)*
4. **§6.1** — `SA_AUTHORIZE_MANDATE` confirmations are completed by the Gateway immediately after the request step — the real checker decision already happened as part of ATrad's own maker-checker. *(Resolved.)*
5. **§6.2/§6.4** — The signing/OTP mechanics are satisfied uniformly via the wet-ink path with a system-generated evidence document referencing the ATrad approval. *(Resolved as a technical approach — needs a one-time build, not a per-case decision.)*
6. **§2.3/§6.2/Phase 3** — There is no external-client signatory to model at all: the PM is the client for every Unit Trust account, so every LIV account is opened as Individual-type and every transaction workflow uses the simplest 2-hop shape, regardless of the real ATrad client's legal structure. The previously-flagged "corporate signatory / board-resolution mapping" work **does not exist** — there are no other signatories to map. *(Resolved — this was the last open item blocking a unified, single-phase rollout.)*

### 10.2 Still genuinely open
1. **§8** — Does the client retain **any** direct LIV-originated channel post-onboarding (e.g., LIV-sent email statements or notifications), or is ATrad the sole client-facing surface? This is a product/comms decision independent of everything else resolved above.
2. **§9 / Phase 3 (minor)** — Since every LIV account is now opened as Individual-type regardless of the real client's structure, confirm this has no unwanted downstream effect inside LIV itself (e.g., if LIV's own fee/tax/regulatory-reporting logic ever branches on account type in a way that should differ for a real corporate/trust client). Worth a one-time confirmation with the LIV product owner, not expected to be a real issue given LIV's UT-side fee/tax logic is separate from the signatory model.
3. **§2.1 (minor/future)** — Whether to eventually give LIV a distinct `system`/`straight-through` role for its own audit trail's sake, versus keeping the single reused system identity indefinitely. Low priority; revisit only if a LIV-side audit review asks for the distinction.

---

## 11. Document Traceability

| Attribute | Value |
|---|---|
| ATrad requirements basis | Documents `01`–`06` in this folder (BRD-derived, Parts I–VI) |
| LIV facts basis | 20 PRD files in `LIVprd/` — README.md plus direct reads of: `lnr-act-opn-account-opening-prd.md`, `account-user-kyc-update-workflow-prd.md`, `lnr-account-details-update-prd.md`, `lnr-sm-subscribe-recurring-subscription-prd.md`, `lnr-sm-subscribe-ot-onetime-subscription-prd.md`, `lnr-sm-redeem-recurring-redemption-prd.md`, `lnr-sm-redeem-ot-onetime-redemption-prd.md`, `lnr-sm-fund-switch-prd.md`, `lnr-transfer-funds-prd.md`, `lnr-strategy-update-prd.md`, `lnr-remove-rec-redemption-prd.md`, `pending-transaction-table-prd.md`, `key-metrics-prd.md` |
| ATrad tech-stack basis | Direct inspection of `ATradWeathSource` repo scaffold (Java/Maven, command/query/event/logic/resource/repository modules) |
| Sassianet | No PRD exists yet (`SassianetPRD/` is empty) — intentionally excluded from this architecture beyond the landscape placeholder in §1 |
| This document prepared | 2026-07-23 |
