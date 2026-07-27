# ATrad Wealth Management System — Part I: Client Onboarding Module
## Requirements Analysis & Activity Diagram (Beginner-Friendly Guide)

> **Source document:** `ATrad Wealth_BRD_Client Management_V1.2.docx` (Version 1.2, dated 20/10/2023)
> **Prepared for:** Anyone new to this project who needs to understand what the Client Onboarding module must do, without needing to read the original Business Requirement Document (BRD).
> **How to read this document:** Start with Section 1 (Introduction) even if you think you already understand wealth management — it defines terms used everywhere else. Section 5 has the visual activity diagram. Section 6 has every requirement written out as a numbered, traceable list.

---

## 1. Introduction — What Is This Module, In Plain Language?

**Lynear Wealth Management** is a wealth management company (based on the tone of the document, in Sri Lanka) that manages money on behalf of clients — individuals, companies, and unit trust funds. Before Lynear can invest a single rupee of a client's money, it must **onboard** that client: collect their legal documents, verify who they are, get internal approvals, and set up several interlinked records in the system (client profile, bank accounts, investment strategy, portfolio, fees, tax rates, etc.).

**ATrad** is the company building the new software system ("ATrad Wealth") that will replace Lynear's current mix of manual processes and disconnected tools. **IronOne** is mentioned as ATrad's technical/development team.

This BRD (Business Requirement Document) describes the **Client Onboarding Module** — the very first part of the ATrad Wealth system a new client's data passes through. Everything else in the system (equity trading, fixed income investing, reporting) depends on a client having been onboarded correctly first.

### 1.1 Why onboarding is complicated
Onboarding isn't just "create a user account." A wealth manager is legally required to:
- Prove it knows who its client really is (this is called **KYC – Know Your Customer**).
- Get the client to sign legal agreements authorizing Lynear to manage their money.
- Get internal sign-off from senior staff (compliance, directors) before any money moves.
- Record exactly how the client's money should be invested (their "strategy").
- Set up bank and depository accounts so money and securities have somewhere to flow.
- Configure fees and taxes correctly per client, because these vary by client and by investment type.

### 1.2 Lynear's three lines of business
The BRD states Lynear currently operates in three business areas ("verticals"). This matters because client onboarding differs slightly depending on which vertical a client belongs to:

| Vertical | Description |
|---|---|
| **Institutional** | Businesses / corporate clients |
| **Multi-family office** | Individuals or groups of individuals (this is "Private Wealth Management") |
| **Wealth Management – Unit Trust** | Pooled investment funds (2 trust funds exist today). **Note:** Unit Trust client onboarding is explicitly **out of scope** for this module. |

### 1.3 Client types recorded in the system
- **Individual** — a single natural person.
- **Joint** — multiple individuals holding an account together (the BRD says the system should support up to 5 joint holders in one place and up to 4 in another — treat this as an open point to confirm with Lynear, noted in Section 9).
- **Corporate** — a company/institution.

---

## 2. Glossary — Terms You Need Before Reading Further

If you are new to wealth management back-office systems, these abbreviations appear constantly. Learn them once here.

| Term | Meaning |
|---|---|
| **KYC** | "Know Your Customer" — the legally required process of verifying a client's identity and background before doing business with them. |
| **NIC** | National Identification Card — Sri Lanka's national ID document for individuals. |
| **POA** | Power of Attorney — a legal document giving Lynear authority to act on the client's behalf (e.g., to manage investments). |
| **FMA** | Fund Management Agreement — the core legal contract between Lynear and the client, defining how Lynear will manage the client's money. Designed by Lynear itself. |
| **Fee Annexure** | A supplementary document (attached to the FMA) that specifies the fee rates agreed with a particular client. |
| **Custodian Bank** | A bank that physically holds a client's cash and/or securities in safekeeping on Lynear's instruction. |
| **CDS Account** | Central Depository System account — a Sri Lankan securities-industry account used to hold and settle listed shares (equities) electronically. Every equity trade ultimately settles through a CDS account. |
| **CBSL / GSEC / GS Account** | Central Bank of Sri Lanka / Government Securities account — used specifically for Treasury Bills, Treasury Bonds, and Repurchase Agreements ("Repos"). Not the same as a CDS account (CDS = equities; GSEC = government debt instruments). |
| **Strategy** | A record of how a client wants their money invested (e.g., "short-term, low risk" or "long-term growth"). One client can have multiple strategies. |
| **Portfolio** | A specific "bucket" of investments tied to a strategy — e.g., a Fixed Income portfolio and an Equity portfolio for the same client are usually separate portfolios. |
| **WHT** | Withholding Tax — a tax rate deducted from certain investment income (e.g., interest, dividends) before it reaches the client, based on rules that vary by client type and product. |
| **Security Valuation Method** | The accounting method used to value a holding — e.g., "Mark to Market (M2M)" values a security at its current market price rather than its purchase price. |
| **Maker-Checker** | A control principle (also called four-eyes/segregation of duties) where the person who *enters* data ("Maker") must be different from the person who *approves* it ("Checker"). This appears throughout the BRD as a repeated requirement. |
| **Client Code** | A short internal code manually assigned by the Compliance team to uniquely identify a client (no fixed format currently exists). |
| **Client ID** | For corporate clients, this is the Company Registration Number. For individuals, it's the NIC number or Passport number. |
| **To-Be Process** | The *future* process the new ATrad Wealth system should implement (as opposed to "As-Is," the current/old way of working). Most of this document describes To-Be requirements. |
| **Prospect** | A new status the system should support — a client who is in the process of being onboarded but is not yet fully confirmed/active. |

---

## 3. Actors (Roles) Involved in Client Onboarding

Understanding *who* does *what* is essential to reading the activity diagram in Section 5.

| Actor | Responsibility in Onboarding |
|---|---|
| **Client** | The person/company being onboarded. Initiates interest, signs agreements, sends funds. |
| **Compliance Manager (CM)** | Collects KYC/client information, prepares legal agreements, gets director approvals, uploads signed documents. Owns the compliance/legal side of onboarding. |
| **Compliance Director / CEO** | Approves the client relationship in principle and gives dual sign-off on the Fund Management Agreement and Fee Annexure. |
| **Operations User** | Does the actual system data-entry once documents are signed and funds have arrived: creates the Client Code/ID, enters client details, sets up bank/CDS/GSEC accounts, strategy, portfolio, fees, WHT, and security valuation. |
| **Portfolio Manager (PM)** | Communicates the client's investment strategy needs; approves portfolio creation (maker-checker); is assigned as the owner of a client's portfolio going forward. |

---

## 4. Narrative Walkthrough — The Onboarding Journey, Step by Step

Before looking at the formal diagram, here is the process explained conversationally, exactly as the BRD lays it out. This is the best place to start if diagrams are hard to follow at first.

1. **A prospective client shows interest in investing** with Lynear. This starts with an in-person meeting where Lynear learns about the client's goals, risk tolerance, and liquidity needs.
2. **The Compliance Manager collects the client's basic information** — for individuals this includes an NIC copy and proof of address; for institutions, company registration documents. Sometimes a Portfolio Manager forwards this information by email instead.
3. **The Compliance Manager gets approval to proceed** from either the Compliance Director or the CEO — this can happen in person or by email.
4. **Once approved, the Agreement process begins.** Several legal documents are prepared per client: KYC forms, the Fund Management Agreement, Fee Annexure, Power of Attorney, Email/Fax Indemnity forms, an Authorized Signatory Letter (for corporates), and Fund Transfer Account Authorization forms.
5. **The agreements are printed.**
6. **Two directors give dual approval** — but only for the Fund Management Agreement and Fee Annexure specifically (not every document needs two signatures).
7. **The agreements (and client data) are entered/uploaded into the system.** This is one of the first genuinely *new* system features: compliance staff need the ability to edit client information, track document validity periods, and see a full audit history. Critically: **the person entering this data must not be the same person who approves it** (maker-checker).
8. **The agreements are sent to the client for signing.** (The Power of Attorney is only sent for formal legal registration after the client has signed and a notary has been involved.)
9. **The client signs and returns the documents. The Compliance Manager uploads the signed documents into the system**, with access controls so only the right teams (Operations, Compliance, Portfolio Management) can see sensitive documents.
10. **A checklist feature lets staff verify** which required documents have been received/scanned and which are still missing.
11. **The Compliance Manager emails the Portfolio Manager**, instructing which accounts need to be opened for this client.
12. **The client sends funds or assets to Lynear.** This is an important milestone — the date the operations team can then create the client record, and this date becomes the client's "investment start date" (distinct from the date they first registered interest).
13. **Client Code and Client ID are created.** Client Code is a manually assigned unique identifier (no current standard format); Client ID follows the NIC/Passport/Company Registration Number rule.
14. **The system validates that these identifiers are unique** — no duplicate Client IDs, Client Codes, Strategy IDs, or Portfolio IDs are allowed.
15. **The Operations User enters full client information** into the system — name, address, contact details, date of birth, source of wealth, KYC signed date, and much more (full field list in Section 7.3).
16. **All document dates (from/to validity) become visible/searchable** in the system for compliance tracking.
17. **After the Client ID is generated, further client details are added** — client type (individual/joint/corporate), full name breakdown, tax registration details, FATCA status, politically-exposed-person flag, nominee information, and (for corporates) director and beneficial ownership details.
18. **The Operations User sets up the client's Cash Account (at a custodian bank) and CDS Account.**
19. **A Government Securities (GSEC/CBSL) Account is set up if the client will invest in Treasury Bills/Bonds/Repos** — this is a brand-new feature; today Lynear doesn't manage this in any system.
20. **An Investment Strategy is created** for the client, based on what the Portfolio Manager has discussed with them. A client can have multiple strategies.
21. **Strategies can be created, amended, and archived, with full history retained** — a new capability that lets staff check whether a previously created strategy can be reused before creating a new one. Archiving a strategy needs IT involvement and Portfolio Manager approval.
22. **The Operations User creates a Portfolio** linked to the strategy (e.g., a Fixed Income portfolio or an Equity portfolio).
23. **The Portfolio Manager approves the newly created portfolio** (maker-checker: the creator cannot be the approver). The assigned PM receives a dashboard notification to approve.
24. **Fees are entered for the client's portfolio**, based on rates confirmed by Compliance via email. Fees differ by asset class (Equity / Fixed Income / Unit Trust) and can be tiered (e.g., different rates for different investment amounts).
25. **Some fields auto-populate to reduce manual entry** — e.g., the Fee "From Date" should automatically match the Portfolio's start date.
26. **Withholding Tax (WHT) rates are added** for the client. WHT is managed at the client level (not portfolio level), with historical tracking required.
27. **The security valuation method is set** for the portfolio (e.g., Mark-to-Market) — this must be consistent across every security within one portfolio.
28. **The client is now fully onboarded.** Clicking "Create" shows a success message.

> **Important nuance called out explicitly in the BRD:** CDS Accounts and GSEC/CBSL (Cash) accounts can technically be created **at any point** in this flow — they are not strictly locked into this exact sequence, unlike the rest of the steps (Client → Custodian Account → Strategy → Portfolio → Security Valuation → Fees → WHT), which **must** happen in order to finalize onboarding.

---

## 5. Activity Diagram

The diagram below is a Mermaid flowchart that mirrors the BPMN-style process diagram described in the original BRD (Figure 1). Swimlanes are represented using subgraphs (grouped boxes) per actor. Diamond shapes are decision/approval points. This will render as a visual flowchart wherever Mermaid is supported (e.g., GitHub, Notion, VS Code Markdown preview, or the published web version of this document).

```mermaid
flowchart TD
    Start([Client shows interest in investing]) --> A1[Compliance Manager collects\nbasic client information]
    A1 --> A2{Approved by\nCompliance Director\nor CEO?}
    A2 -- No --> End1([Onboarding does not proceed])
    A2 -- Yes --> A3[Agreement process starts:\nKYC, FMA, Fee Annexure, POA,\nIndemnities, Authorized Signatory Letter]
    A3 --> A4[Agreements prepared and printed]
    A4 --> A5{Dual approval by\n2 Directors\non FMA + Fee Annexure}
    A5 -- Rejected --> End1
    A5 -- Approved --> A6[Compliance Manager enters/uploads\nclient & agreement data to system\nMaker ≠ Checker enforced]
    A6 --> A7[Agreements sent to client for signing]
    A7 --> A8[Client signs agreements\nand returns them]
    A8 --> A9[Compliance Manager uploads\nsigned documents to system]
    A9 --> A10[Review checklist:\nverify which signed documents\nare received vs. missing]
    A10 --> A11[Compliance Manager emails Portfolio Manager:\ninstructs which accounts to open]
    A11 --> A12[Client sends funds/assets to Lynear]
    A12 --> B1[Operations: Generate\nClient Code and Client ID]
    B1 --> B2{Unique ID validation\npasses?}
    B2 -- Duplicate found --> ErrEnd([System blocks creation,\nshows alert])
    B2 -- Unique --> B3[Operations enters full\nclient information]
    B3 --> B4[Operations enters extended details:\nclient type, contact info, FATCA,\nPEP flag, nominees, corporate details]
    B4 --> B5[Operations creates Cash Account\nand CDS Account]
    B5 --> B6[Operations creates GSEC/CBSL Account\nif applicable — optional, any time]
    B6 --> B7[Operations/PM creates\nInvestment Strategy]
    B7 --> B8[Operations creates Portfolio\nlinked to Strategy]
    B8 --> B9{Portfolio Manager\napproves Portfolio?\nMaker ≠ Checker}
    B9 -- Rejected --> B7
    B9 -- Approved --> B10[Operations enters Fees\nfor the Portfolio]
    B10 --> B11[Operations adds\nWithholding Tax rates]
    B11 --> B12[Operations sets\nSecurity Valuation Method]
    B12 --> B13[Click 'Create']
    B13 --> Success([Client successfully onboarded\n'Success' message shown])

    classDef manual fill:#fde3cf,stroke:#c96a2e,color:#5c2c0c;
    classDef system fill:#d8eefe,stroke:#2e73c9,color:#0c2d5c;
    classDef newfeature fill:#dcf5df,stroke:#2e9c4d,color:#0c3d1a;
    classDef decision fill:#fff4cc,stroke:#c9a02e,color:#5c4a0c;

    class Start,A1,A3,A4,A7,A8,A12 manual;
    class A9,A11,B1,B3,B5,B7,B8,B10,B11,B12,B13 system;
    class A6,A10,B2,B4,B6,B9 newfeature;
    class A2,A5,B2,B9 decision;
```

**How to read the color-coding** (matching the original BRD's convention):
- 🟠 **Orange** = Manual activity performed by a person outside the system (meetings, printing, signing, sending funds).
- 🔵 **Blue** = Activity already handled by an existing (current) system.
- 🟢 **Green** = Brand-new functionality that must be built for the ATrad Wealth system ("To-Be Implemented").
- 🟡 **Diamond shapes** = Decision or approval gates — the process cannot continue until these resolve.

---

## 6. Functional Requirements — Full Traceable List

Every row below is a discrete requirement extracted from the BRD's process table (Table 3: Requirement Explanation – Client Onboarding) and wireframe tables (Tables 4–16). Each has a unique ID for traceability back to development tickets or test cases.

**ID prefix key:** `CO` = Client Onboarding process flow; `SC` = Screen/field-level requirement.

### 6.1 Process-Level Requirements

| ID | Requirement | Actor | Type |
|---|---|---|---|
| CO-01 | System must support recording a client's initial preferences (investment objectives, risk tolerance, liquidity needs) gathered during the first meeting. | Compliance/PM | Functional |
| CO-02 | System must store core KYC identity documents distinctly for Individual clients (NIC copy, address proof) vs. Institutional clients (Company Registration Number, annual returns, Certificate of Incorporation). | Compliance | Functional |
| CO-03 | System must support an internal approval step (Compliance Director or CEO) before the agreement process starts, and this approval may be recorded even if it occurred in person or by email. | Compliance | Business Rule |
| CO-04 | System must track a fixed, per-client set of legal agreement types: KYC Forms, Fund Management Agreement, Fee Annexure, Power of Attorney, Email Indemnity, Fax Indemnity, Authorized Signatory Letter (corporates only), Fund Transfer Account Authorization Forms, and Other/Additional Documents. | Compliance | Functional |
| CO-05 | Document templates must be updatable over time, since they can change and can differ by client. | Compliance | Functional |
| CO-06 | System must support **editing** client information after initial entry, with "valid from / valid to" date tracking, especially for KYC agreements. | Compliance | Functional |
| CO-07 | System must retrieve/filter all clients by a given document date field (e.g., list every client whose FMA date, POA date, or custodian falls within a range). | Compliance | Functional |
| CO-08 | System must support uploading agreement documents, tracking associated dates, and updating them later; when a document is replaced, the previous version must be retained as an archive (not deleted). | Compliance | Functional |
| CO-09 | **Maker-Checker control**: the user who enters/edits client information must not be the same user who approves it. One person may hold multiple roles, but never act as both maker and checker on the same record. | System-wide | Business Rule |
| CO-10 | System must allow exporting client information to an Excel file, filtered by criteria such as investment strategy and portfolio liquidity. | Operations | Functional |
| CO-11 | System must support recording **multiple fund-transfer bank accounts per client** (the accounts Lynear uses to send money back to the client). | Operations | Functional |
| CO-12 | System must provide document access control: some documents are visible to Operations, Compliance, and Portfolio Management; others are restricted to Compliance and Portfolio Management only. | Compliance | Business Rule |
| CO-13 | System must provide a **checklist view** showing which required client documents have been uploaded/scanned and which are still outstanding. | Compliance | Functional |
| CO-14 | The client's official "creation date" is the date the operations team begins client creation (after documentation is complete); the "investment start date"/"inception date" is the date funds/assets are actually received — these are two distinct dates the system must track separately. | Operations | Business Rule |
| CO-15 | System must generate/allow manual entry of a **Client Code** (currently no standard format exists) that uniquely identifies each client. | Operations | Functional |
| CO-16 | **Client ID** must default to Company Registration Number for corporate clients, and to NIC or Passport number for individual clients. | Operations | Business Rule |
| CO-17 | System must validate uniqueness of Client ID, Client Code, Strategy ID, and Portfolio ID — no duplicates permitted. For Client ID specifically, uniqueness handling must also account for the "Prospect" onboarding status. | System | Business Rule |
| CO-18 | Client Status must support at least two states: **Pending** and **Confirmed**, reflecting whether the client has sent assets yet. | Operations | Functional |
| CO-19 | System must retain **passport history** — when a passport is renewed, the old passport details must remain viewable, not overwritten. | Operations | Functional |
| CO-20 | All document validity dates (from/to) must be visible in the system for informational/audit purposes. | Compliance | Functional |
| CO-21 | System must record extended client details after Client ID generation, including Client Type (Individual/Joint/Corporate), name breakdown fields, DOB, place of birth, occupation, employer, multiple emails, multiple phone numbers, NIC, passport + validity, permanent + correspondence address, citizenship, country of residence, mother's maiden name, Tax Identification Number (TIN), FATCA liability flag, KYC signed date, Source of Wealth (multi-select), Politically Exposed Person flag, and Nominee details. | Operations | Functional |
| CO-22 | For **Joint accounts**, the primary account holder's NIC is used as the reference identifier; the system must support joint accounts with **more than 2 holders** (BRD mentions up to 5 in one section, up to 4 in another — confirm exact limit with Lynear, see Section 9). | Operations | Functional |
| CO-23 | For **Corporate clients**, additional fields are required: Company Name, Registration Number, Registered Address, Director Details, and Ultimate Beneficial Owner details. Source of Wealth is explicitly **removed** from the corporate registration screen (it does not apply to corporates the way it does to individuals). | Operations | Functional |
| CO-24 | System must allow editing client details post-creation (e.g., address or employer changes), ideally with from/to date history tracking per field. | Operations | Functional |
| CO-25 | System must record Client Cash Account details: Custodian Bank, Bank Account Number, Client Code, Account Name, Cash Transfer Date, and Currency (multi-currency support required). | Operations | Functional |
| CO-26 | System must record CDS Account details, including Client NIC Number and Entity Code. | Operations | Functional |
| CO-27 | System must support **multiple CDS accounts per client over time** — when a custody account changes, a new CDS account record is needed while preserving history. | Operations | Functional |
| CO-28 | System must manage a **Government Security (CBSL) Account** for T-Bills, T-Bonds, and Repos — this account type is **not currently managed anywhere** in Lynear's existing tools (brand-new requirement). | Operations | New Feature |
| CO-29 | System must support **multiple GSEC accounts per client over time**, similarly to CDS accounts. | Operations | Functional |
| CO-30 | System must record Investment Strategy details: Client Code, Strategy ID (NIC / Primary Holder NIC / Company Registration Number depending on client type), Strategy Code (standardized format, e.g., `BI-93567890-C`), Strategy Type, and From Date. | Operations/PM | Functional |
| CO-31 | System must support **multiple strategies per client**. | Operations | Functional |
| CO-32 | System must support **create, amend, and archive** operations on strategies, with full history retained so staff can check for a reusable prior strategy before creating a new one. Archiving requires PM approval before IT executes it (Operations does not have direct archive authority). | Operations/PM/IT | Functional |
| CO-33 | System must record Portfolio details: Strategy ID (auto-populated from the linked strategy), Portfolio ID (format rules: `NIC-FI` for Fixed Income, `NIC-FI-CM` for Cash Management), Portfolio Name, Portfolio Type, and From Date (date of first asset). | Operations | Functional |
| CO-34 | Portfolio creation requires **Portfolio Manager approval** (maker-checker) with a dashboard notification workflow; the assignment of a Portfolio Manager to a portfolio must happen as part of this creation step. | Operations/PM | Business Rule |
| CO-35 | System must record Fee details per portfolio: Client Code, Portfolio ID, From Date (auto-populated from Portfolio start date, but amendable), To Date, Minimum Portfolio value, Maximum Portfolio value, and tiered Fee Rates by Instrument Type, separately for Equity, Fixed Income, and Unit Trust asset classes. Fee should also account for other taxes (VAT & SSCL). | Operations | Functional |
| CO-36 | The Fee "From Date" should auto-populate to match the Portfolio Start Date, and historical fee data must never be deleted/overwritten — treat superseded data as historical record. | System | Business Rule |
| CO-37 | When a Portfolio ID is selected on the Fee screen, the system should auto-detect its asset class rather than requiring manual re-selection. | System | Functional |
| CO-38 | System must record Withholding Tax (WHT) rates at the **client level** (not portfolio level), including Client Code, Client ID, Tax Type, Rate (default 0.05%), From Date, and To Date, with duplicate checks and full historical tracking. Rules must account for client-type variation (e.g., foreign clients are currently exempt from WHT on equity dividends). | Operations | Business Rule |
| CO-39 | System must record a **Security Valuation Method** per portfolio (e.g., Mark-to-Market for Treasury Bonds), and enforce that **all securities within one portfolio share the same valuation method** — mixed methods within a single portfolio are not allowed. | Operations | Business Rule |
| CO-40 | Upon successful completion of the "Create" action at the end of onboarding, the system must display a success confirmation message. | System | Functional |
| CO-41 | System must support recording **Nominee** details per client, including Nominee Name, Contact Number, NIC, Address, Nomination Percentage, supporting documents, and whether the Power of Attorney allows nomination. | Operations | Functional |
| CO-42 | System must support recording **Counterparty Checks** — separate tabs for (1) Repo/T-Bill/T-Bond counterparty accounts, (2) Unit Trust counterparty identification/account numbers, and (3) Savings account counterparty details (bank, branch, account number, currency, approval level). | Operations | Functional |
| CO-43 | The mandatory workflow order for finalizing onboarding is: **Client Code → Client ID → Update Client Information → Custodian Account Creation → Strategy Creation → Portfolio Creation → Security Valuation → Fee → WHT.** CDS Account and GSEC/CBSL Account creation are optional and can occur at any point in this sequence. | System | Business Rule |

### 6.2 Screen-Level (Field) Requirements

These come from the wireframe tables in the BRD. Each screen requirement below lists its fields, input types, and special behaviors (validation messages, approval triggers, etc.) — useful for a developer building the actual UI form, or a tester writing test cases.

#### SC-01: Client Creation Screen (Table 4)
| Field | Type | Notes |
|---|---|---|
| Client ID | Text | Company Reg. No. (corporate) or NIC/Passport (individual). Max ~100 characters. |
| Client Name | Text | Manual entry. |
| Client Code | Text | Manually assigned by Compliance; no standard format yet. |
| Status | Dropdown | "Pending" / "Confirmed" — supports the new Prospect-onboarding concept. |
| Create button | Button | Confirmation popup → triggers approval workflow → approver notified on dashboard → client created only after approval. Duplicate-client alert required. |
| Update button | Button | Lynear must specify which fields are editable vs. locked. |
| Clear button | Button | Clears all fields on the form. |

#### SC-02: Custodian Account Screen (Table 5)
Fields: Custodian Bank (searchable dropdown), Branch (dropdown), Bank Account Number (text), Client Code (searchable dropdown), Account Name (text), Cash Transfer Date (date picker), Currency (dropdown, multi-currency), Status (active/inactive toggle, default account maintained), Account Deactivation/Opening Confirmation (file upload). **Add** triggers the same confirm → approval → notify pattern as Client Creation, with a duplicate-account alert.

#### SC-03: Strategy Screen (Table 6)
Fields: Client Code, Strategy ID, Strategy Code (standard format e.g. `MA-88567890-C`), Strategy Type (currently blank/not mandatory), From Date. Buttons: Create (approval workflow + duplicate check), **Update** (new feature — opens editable popup), **Archive** (new feature — requires selecting a client first, shows a grid of that client's strategies, triggers PM approval), **View History** (new feature — shows prior strategies per client).

#### SC-04: Portfolio Screen (Table 7)
Fields: Client Code, Strategy ID (auto-populated), Portfolio ID (format rule as above), Portfolio Name, Portfolio Type (searchable dropdown), From Date (auto-populates post-creation), **Portfolio Manager ID** (new feature — tags a PM to the portfolio; PM ID = Investment Advisor Code). Create triggers approval workflow + PM dashboard notification (maker-checker). View History available.

#### SC-05: CDS Account Screen (Table 8)
Fields: Client Code, CDS Account Number, Entity Code (optional), Status (active/inactive toggle, default account maintained), Account Deactivation/Opening Confirmation (file upload). Add/Update/Archive/Clear buttons, same approval + duplicate-alert pattern. Multiple CDS accounts per client supported for custody changes.

#### SC-06: GS (CBSL) Account Screen (Table 9) — New Feature
Fields: Client Code, CBSL Account Number, Security Specification (dropdown: Repo/T-Bond/T-Bill), Account Opening Confirmation (file upload), Status (toggle, default maintained), Account Deactivation Confirmation (file upload). Same approval + duplicate-alert pattern. Multiple accounts per client supported.

#### SC-07: Security Valuation Method Screen (Table 10)
Fields: Portfolio ID (searchable dropdown, portfolio must already exist), Valuation Method (dropdown; validation enforces one method per portfolio). Add button with duplicate-alert ("already applied to this Portfolio").

#### SC-08: Client Registration — Individual Screen (Table 11)
Fields: Select Client Type (Individual/Corporate/Joint), Client Creation Date, Investment Start Date, Client Code, Client Status, Prefix, First/Middle/Last/Full Name, Other Names, Date of Birth, Place of Birth, Occupation, Company, Email (multiple), NIC, Passport Number + Expiry (with **history of previous passports**), Address, Correspondence Address, Citizenship, Country of Residence, Tax Registration/TIN + FATCA checkbox, Source of Wealth (multi-select checkbox), Politically Exposed Person (checkbox), Nominees. Create/Update/Clear buttons with the standard approval-workflow and duplicate-alert pattern.

#### SC-09: Client Registration — Corporate Screen (Table 12)
Additional/changed fields versus Individual: Director Details, Ultimate Beneficial Ownership Details, Telephone Numbers (multiple), Email Addresses (multiple). **Source of Wealth is removed** for corporate registration. Same Update / Create+Approve pattern.

#### SC-10: Client Registration — Joint Screen
Same field set as Individual/Corporate, extended to support **multiple joint account holders** (BRD states up to 4 in this section).

#### SC-11: Fees Screen (Table 13)
Fields: Client Code, Portfolio ID, From Date (auto-populated from Portfolio Start Date, amendable), To Date (default), Minimum Portfolio, Maximum Portfolio, Fee Rates (per Instrument Type, tiered — e.g., first 20M at 15%, next 20M at 20%; separate tabs for Equity/FI/Unit Trust; VAT & SSCL considered). Add/Update/Clear buttons with standard approval-workflow and duplicate-alert pattern ("Fees are already applied to this Portfolio").

#### SC-12: Withholding Tax (WHT) Screen (Table 14)
Fields: Client Code, Client ID (auto-populated), Tax Type (dropdown, default rate shown, amendable — e.g., WHT-BC at 0.05%), From Date, To Date (default). Save/Update/Clear buttons with standard approval-workflow, duplicate checks, and historical tracking.

#### SC-13: File Upload / Checklist / View Files (Figures 14–16)
- **File Upload**: users upload required documents against a client.
- **Checklist**: shows uploaded vs. missing documents for that client.
- **View Files**: shows Latest vs. Archived document versions; clicking Delete archives (not permanently deletes) the current file; full version history maintained.

#### SC-14: Counterparty Checks Screen (Table 15)
3 tabs: (1) Repo/T-Bill/T-Bond counterparty selection, (2) Unit Trust — Identification Number / Account Number, (3) Savings Accounts — Client Code, Client Name, Client ID, Bank, Branch, Account Number, Currency, Approval Level. Save/Update/Clear buttons.

#### SC-15: Nominee Screen (Table 16)
Fields: Nominee Name, Contact Number, Documents (upload), NIC, Address, Nomination percentage, "POA Allows Nomination" (radio Yes/No). Add button triggers approval workflow with duplicate-alert ("This nominee is already in the profile"). Update/Clear buttons standard.

---

## 7. Cross-Cutting Business Rules (Apply Across Multiple Screens)

1. **Maker-Checker everywhere:** Any "Create/Add/Save" action that establishes a new record (client, custodian account, strategy, portfolio, CDS account, GSEC account, fee, WHT rate, nominee) triggers an approval workflow. The approver receives a dashboard notification and must be a **different person** from whoever entered the data.
2. **Duplicate prevention everywhere:** Every creation screen must check for existing records and show a clear, specific alert message rather than silently failing or duplicating data (e.g., "This client is already available.").
3. **Historical retention, never hard-delete:** Superseded documents, fee rates, WHT rates, and strategies must be archived, not deleted, so a full audit trail exists.
4. **Consistent "Clear" behavior:** Every data-entry screen has a Clear button that resets all fields on that form only.
5. **Editable-field governance:** For every "Update" feature, Lynear must specify exactly which fields are editable versus locked after creation — this is repeated as an open item across nearly every screen (see Section 9).

---

## 8. How the Six Onboarding Sub-Screens Relate to Each Other (Data Flow Summary)

```mermaid
flowchart LR
    Client[Client Screen\nCreate Client Code + Client ID] --> Reg[Client Registration\nIndividual / Corporate / Joint]
    Reg --> Cust[Custodian Account]
    Cust --> CDS[CDS Account\noptional, any time]
    Cust --> GSEC[GSEC/CBSL Account\noptional, any time]
    Reg --> Strat[Strategy]
    Strat --> Port[Portfolio\nauto-links Strategy ID]
    Port --> Val[Security Valuation Method]
    Port --> Fee[Fees\nauto-links Portfolio Start Date]
    Reg --> WHT[Withholding Tax\nclient-level, not portfolio-level]
    Reg --> Nom[Nominee]
    Reg --> CP[Counterparty Checks]
```

---

## 9. Open Questions / Points Explicitly Flagged for Lynear to Confirm

The BRD itself repeatedly flags unresolved items. A beginner reading this should understand: **this document describes the intended design, but some details are still pending client (Lynear) confirmation.** These are not bugs in this summary — they are open items in the source BRD itself.

- Exact maximum number of joint account holders — BRD states "up to 5" in one place (Section 2.2.8/Client screen area) and "up to 4" in another (Section 2.2.10/Joint registration). Needs reconciliation.
- Whether "Client Status" and other "currently not entered" fields (e.g., Date of Birth, Place of Birth) should be mandatory in the new system.
- Exact list of which fields should be editable vs. locked in every "Update" screen (Client, Custodian Account, CDS Account, GSEC Account, Portfolio, Fees, WHT, Nominee) — Lynear must provide this per screen.
- Sample KYC document format for Director Details (corporate registration) has been requested from Lynear but not yet provided at BRD time.
- "Click if to Split" button behavior mentioned for Fixed Deposit rollovers needs further clarification from Lynear (this actually belongs to the Fixed Income module but is cross-referenced).
- Precise definition of which document templates require dual-director approval versus single approval.

---

## 10. Document Traceability

| Attribute | Value |
|---|---|
| Source BRD | ATrad Wealth_BRD_Client Management_V1.2.docx |
| Source Version | 1.2 |
| Source Date | 20/10/2023 |
| Source Author | Inoshika Herath (Senior Business Analyst) |
| Source Approver | Praveen De Silva (Associate Director) |
| This summary prepared | 22/07/2026 |
| Scope confirmed in source | In-scope: currently systemized client creation process with required enhancements. **Out of scope: Unit Trust Client Onboarding.** |
