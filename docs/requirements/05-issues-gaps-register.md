# Issues & Gaps Register

Every defect, documentation gap, inconsistency, and open question identified while analyzing
the requirements, user stories, test cases, activity diagrams, and 129 screenshots. Grouped by
type, then by severity. IDs are referenced from the four module documents.

**Legend:** 🔴 High (blocks correctness/compliance/release confidence) · 🟠 Medium (should fix
before GA) · 🟡 Low (cosmetic/nice-to-have) · ❓ Needs stakeholder input, not yet a "bug"

---

## A. Confirmed defects (found in screenshots or bug trackers)

| ID | Sev | Where | Defect |
|---|---|---|---|
| ISS-A-02 | 🔴 | Admin → Add User | Uploading an unsupported file (PDF/Word doc) as profile image is **accepted** instead of rejected, and rendered as a broken/cracked image. Source: `Admin Bugs.xlsx` Defect #2; test `TC-ADM-USER-011-02` = **Fail**. |
| ISS-A-03 | 🟠 | Admin → Add/Edit User | Clicking **Cancel** after uploading a profile image **silently deletes the uploaded image** with no confirmation — expected: close without discarding. Source: `Admin Bugs.xlsx` Defect #3. |
| ISS-A-04 | 🟡 | Admin → Agent/RM List | Edit/Delete icon hover states are visually broken: inconsistent font size, and hovering Delete paints the icon fully red, obscuring the glyph. Source: `Admin Bugs.xlsx` Defect #4. |
| ISS-C-06 (Login) | 🟠 | Login screen | Red exclamation/error icon appears only on the **username** field, never on **password**, even when both should be flagged — inconsistent validation UI. Source: `Admin Bugs.xlsx` Defect #1. *(Not a Client Management screen — filed here as it's a shared/global screen; retitle if a dedicated Login doc is created.)* |
| ISS-A-06 | 🟠 | Admin → Asset Configurations → Haircut Configuration | Open-ended top range renders the literal string **"null Years"** instead of a sensible label ("8 Years and above" / "∞" / blank). Raw null leaking to UI. |
| ISS-A-07 | 🟠 | Admin → Instruments (Equity tab) | **ISIN column is blank for every visible row** even though ISIN is documented as mandatory on Equity Security Creation (ADM-INS-EQ-007). Either legacy data was never backfilled or the column isn't bound correctly — needs root cause. |
| ISS-A-09 | 🔴 | Admin → Security Valuation | `Created Date And Time` renders as **"2026-23-01"** — 23 is not a valid month. Either a `DD-MM-YYYY` value mislabeled/misparsed as `YYYY-MM-DD`, or a genuine date bug. This field is depended on for audit trail integrity — must be fixed before the column can be trusted. |
| ISS-A-10 | 🟠 | Admin → Security Valuation | Three near-duplicate `TBOND` valuation-method mappings exist simultaneously (differing only by a truncated/blank suffix after "CBSL Price data -"). Story ADM-SV-007 requires duplicate prevention "where uniqueness is required" — this data suggests uniqueness is **not** currently enforced for TBOND, and downstream valuation-method resolution is ambiguous when multiple mappings exist for one asset type. |
| ISS-A-11 | 🟡 | Admin → Security Valuation | The **Add** row's "Method Name" field shows a stale pre-filled value instead of the placeholder used everywhere else on the platform ("Please Select…") — looks like leaked state from a prior action rather than a fresh form. |
| ISS-I-04 | 🟡 | IM → Fixed Income → Securitization Deal Entry | Field label reads **"Settlment Value"** (typo — missing "e" in Settlement). Cosmetic but user-facing on every Securitization deal. |
| ISS-G-07 | 🟠 | General → Dashboard | Expiry alert banner text renders with **unfilled placeholder tokens**: "The below deals will expire at **[ ]** on **[ ]**." even in the zero-data state — template/interpolation not wired correctly, or the banner should not render at all when there are no expiring deals (contradicts US-DSH-002's "hidden when no expiring deals exist"). |

## B. Data/logic inconsistencies worth flagging to the business

| ID | Sev | Where | Concern |
|---|---|---|---|
| ISS-I-01 | 🟠 | IM → Investment Allocation | Sample row for client `AEI`: Target Equity 35% + Target FI 15% + Target UT 8% + Target Cash 88% = **146%**, not 100%. Either targets are not meant to sum to 100% (needs an explicit rule statement) or this is bad seed/test data masking a validation gap — no story defines a sum-to-100% constraint at all. Needs a decision + explicit acceptance criterion. |
| ISS-I-03 | 🟡 | IM → Equity New Deal Entry | "Buying Power: 0" is shown **before any client is selected**, implying zero buying power rather than "not applicable yet." Every other pre-selection field on this platform uses an instructional chip ("Please select client first" / "CLIENT IS NOT SELECTED") — Buying Power should follow the same convention to avoid a PM misreading "0" as a real constraint. |
| ISS-A-08 | 🟡 | Admin → Instruments | `Instrument Status` is shown as a bare numeric code (1, 9, …) with no legend anywhere in the UI or docs — meaning must be tribal knowledge. Needs a lookup/legend or should render as text. |
| ISS-A-13 | 🟡 | Admin → Email Settings | SMTP Port, Delay(ms), Retry Count all default to literal `0` — indistinguishable from a deliberately configured zero. Confirm `0` cannot be silently "saved" as a working SMTP port. |

## C. Documentation / specification gaps (no defect yet — nothing to test against)

| ID | Sev | Where | Gap |
|---|---|---|---|
| ISS-G-01 | 🔴 | Client Onboarding steps 2–13 | Only **Step 1 (Client Creation)** has field-level user stories and acceptance criteria. Steps 2–13 (Agreement Upload, Client Registration, Fund Transfer Accounts, Nominees, Client Risk & Compliance, Pre-Trade Compliance, Custodian/CDS/GSEC Account Creation, Counterparty Creation, Portfolio Creation, Portfolio Fee Assignment) have **zero field-level specification** anywhere — no stories, no test cases, no screenshots for most of them. This is the single largest gap in the whole document set, and Client Onboarding is the highest-complexity feature in the Feature Matrix (VH, 45 rules). **Action: these 12 steps need to be specified from scratch**, ideally via walkthrough with whoever built the current screens. |
| ISS-G-03 | 🟠 | Client Management → Approval vs in-module approvals (FI/Equity/EOD) | The Feature Matrix scores a "Cross-Module Approval Engine" at VH complexity (20 rules) with **0 screens** — it's architecture, not a screen. Meanwhile FI products, Equity, and End Processes each have their **own** in-module Approval screens/queues in addition to the central Client Management → Approval queue. **No document explains the routing logic**: which request types land in the central queue vs a product-specific queue, whether they're the same underlying data surfaced twice, or genuinely separate approval mechanisms. This ambiguity affects every maker-checker flow in the platform and should be resolved before further approval-related development. |
| ISS-G-04 | 🟡 | IM → Equity Deal Generator / Email Generation; FI email/letter generation (all products) | No template content, recipient-resolution rules, or output-format specification exists for any generated email or letter across Equity or the five FI products. Stories only say "generation succeeds and reflects deal data." |
| ISS-G-05 | 🟠 | IM → Unit Trust | The activity diagram (mermaid block 4) sketches a full UT lifecycle — Deal Entry, List, Approval, Email/Letter Generation, Reconciliation, NAV File Upload — but **only Internal Transfer has a built screen, story set, and test suite.** The rest of the UT module exists only as a diagram. Matches the release tracker marking Unit Trust "Not Released." |
| ISS-G-06 | 🔴 | IM → Market Data | Folder exists in both Existing Screens and user stories, but contains **zero screenshots, zero stories, zero test cases**. Feature Matrix explicitly can't score it ("No screenshots shared"). Complete blind spot — likely the price/yield/rate source feeding Security Valuation and deal pricing across the platform, which makes this a high-severity gap despite having no confirmed defects. |
| ISS-G-08 | 🟠 | General → Dashboard | Approval sections cover only **Admin Module, Client Approvals, Equity Module** — Fixed Income and Unit Trust both have their own maker-checker approval flows (per IM-4/IM-5) but have **no corresponding dashboard section**. Either intentional (FI/UT surface via their own in-module approval screens only) or a missed section — needs confirmation. |
| ISS-G-09 | 🟠 | General → Client Summary | Filters, empty state, and access control are fully specified — but **no story or screenshot shows what the populated summary actually contains** once Process succeeds. For a screen explicitly designed to give RMs "a quick, focused view of a specific client," the core content is undefined. |
| ISS-G-11 | 🟡 | General → Deal Entry Report | Equity tab schema is fully specified (14 columns, screenshot-confirmed); **FI and UT tab schemas are not specified anywhere** — stories only say "FI and UT tabs show their respective category data." |
| ISS-G-12 | 🟡 | General → Reporting (instrument transaction reports) | T-Bill and T-Bond transaction reports have 5 filters each (Trade Date, Transaction Type, ISIN, Client, Portfolio); Debenture Transactions has only 2 (Transaction Date, Market Type). No rationale given for the reduced filter set on Debenture — confirm this is intentional and not an incomplete build. |
| ISS-G-13 | 🟡 | Admin → Asset Configurations → FD Seniority Configuration | Story-only (ADM-AC-FD-001…005); no screenshot exists, so the actual UI/field layout for the "senior-citizen rules" it configures cannot be verified against the description. |
| ISS-G-14 | 🟡 | Admin → General Settings → Time Settings | A screenshot file exists but effectively carries no distinguishable content in the story set beyond being listed as a sub-screen; no dedicated field-level stories found. |
| ISS-G-15 | 🟡 | Admin → Logs | Email Logs has a fully specified 4-way export (`Export PDF/Excel × Page/All`); **Activity Logs has no export capability specified at all**, despite being the higher-volume, more audit-critical log (7,969+ rows observed). Worth confirming whether Activity Log export was deliberately scoped out. |

## D. Cross-cutting / platform-level concerns

| ID | Sev | Concern |
|---|---|---|
| ISS-A-01 | 🔴 | **Admin → User List has no search box or pagination in the actual build**, even though `Admin - User - Test Cases.xlsx` contains full test cases for both (ADM-USER-003, 004, 005) — every one of those test cases is marked **`N/A – No search`** / **`N/A – No pagination concept is here`**. This is a confirmed spec-vs-build mismatch on one of the most frequently used admin screens, sitting at Row Count 47 today and presumably growing. |
| ISS-A-14 | 🟠 | **Activity Logs has no visible pagination** at 7,969 rows and growing — a real performance/usability risk regardless of whether it's server-paginated under the hood; needs confirmation either way. |
| ISS-A-12 | 🟡 | **General Settings Management** exposes 105 raw internal keys (`APPROVAL_EMAIL_RECIPIENT_ROLES:FIXED_INCOME_REPO_COLLATERALS`, etc.) as a flat, ungrouped, unsearchable key-value editor. This is effectively the routing table for every approval-notification email in the platform. At 105 rows with no search/grouping, this will not scale as an admin experience — worth a design review even though nothing here is "broken" per se. |
| ISS-QA-01 | 🔴 | **Test execution coverage is almost entirely nil.** Of the full test suites: <br>• Client Management: 46/46 Not Executed <br>• Investment Management: 346/346 Not Executed <br>• General: 70/70 Not Executed <br>• Administration (full suite): 725 cases, only 18 Pass + 1 Fail (all in Admin→User area via the separate `Admin - User - Test Cases.xlsx`); the other ~700 across Counterparty, Strategy, Asset Configurations, Instruments, Fee, Tax, Security Valuation, General Settings, Logs are unexecuted. <br>Yet the Release Status / QA tracking sheet marks nearly every one of these areas **"Released."** This is the single biggest overall risk in the project: **the majority of "released" functionality has no confirmed test evidence**, and the handful of executed cases already surfaced 3 real defects (1 Fail + 2 more captured only in the separate bug list, not yet even turned into formal failing test cases). |
| ISS-QA-02 | 🟠 | The **QA Asignee** column in the release-status tracker names one person (Hashvini) against only a handful of Administration sub-areas (Agent-RM, Client Group Code, User, Counterparty, Instruments, Tax) — no assignee is recorded for Strategy, Asset Configurations (Equity/FI/UT/Risk), Fee, Security Valuation, General Settings, Logs, or any Client Management / Investment Management / General area at all. There is currently no visible test ownership for ~90% of the platform. |
| ISS-G-16 | ❓ | **Lending Management** module is named in the Feature Matrix ("Lending Management \| Unknown \| No screens shared yet") but appears nowhere else — no stories, no screens, no test cases, no mention in the Platform Overview narrative. Needs a scoping conversation: is this planned, deprioritized, or out of scope entirely? |
| ISS-C-02 | 🟡 | Client List → Client Code column: no visible max-length or format constraint is documented; one sample row shows a client code that is an implausibly long, gibberish-looking string ("OAdbjgjbgorngongkonrkgnkngknoinwnpwempmpom12589dennngnikfnokngko-ienebnvn gmk j bjbjneonoknok11457po") — likely test/seed data, but worth confirming client code has an enforced max length and character-set validation, since it's used as a human-facing business identifier throughout the platform (deal entry, reports, dashboards). |
| ISS-C-03 | 🟡 | Client ID / Client ID Type: no format validation rule is specified per ID type (NIC vs Passport vs BRN each have very different real-world formats) — worth an explicit per-type regex/format rule rather than one generic "required" validation. |
| ISS-C-05 | 🟡 | Approval detail modal (Pending) surfaces raw internal identifiers (`Client Id: 609`, `Bank Id: 819`) directly alongside human-readable values (`Client Code: ABLtd`, `Bank Name: Deutsche Bank`) in the same Field/Request table with no visual distinction — an approver reviewing this has to mentally filter out the internal IDs to make a decision; consider hiding raw FK values from the review UI or clearly separating "reference" fields from "decision-relevant" fields. |
| ISS-I-02 | 🟡 | Cash Transfer: the activity diagram includes an explicit "Select Transaction Date" step, but the captured Cash Transfer screenshot form has no visible Transaction Date field — confirm whether date defaults to "today" server-side or the field exists off-screen/below the fold. |

---

## Summary counts

| Category | Count |
|---|---|
| 🔴 High severity | 6 |
| 🟠 Medium severity | 12 |
| 🟡 Low severity | 15 |
| ❓ Needs stakeholder decision | 1 |
| **Total tracked items** | **34** |

## Recommended immediate priorities

1. **ISS-QA-01 / ISS-QA-02** — get a real test-execution pass done (or at minimum a risk-based
   smoke pass) on every module marked "Released" before trusting that label further; assign
   owners to the currently unowned ~90% of the suite.
2. **ISS-G-01** — specify Client Onboarding steps 2–13 field-by-field; this is the highest
   business-complexity flow in the platform and is currently undocumented past step 1.
3. **ISS-A-09** — fix/confirm the Security Valuation date format before anyone relies on that
   audit column.
4. **ISS-A-02 / ISS-A-03** — both are confirmed, reproducible defects in Add/Edit User, one of
   which already has a Fail test result on record.
5. **ISS-G-03** — get an authoritative answer on the central vs in-module approval routing
   before more approval-dependent screens are built or changed.
6. **ISS-G-06** — scope Market Data; it's a likely upstream dependency for pricing/valuation
   across both Equity and Fixed Income and currently has zero documentation.
