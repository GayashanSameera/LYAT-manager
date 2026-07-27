# ATrad Wealth Management System — Part II: User Management Module
## Requirements Analysis & Activity Diagram (Beginner-Friendly Guide)

> **Source document:** `ATrad Wealth_BRD_User Management_V1.6.docx` (Version 1.6, dated 26/10/2023)
> **Prepared for:** Readers who need to understand who can log into the ATrad Wealth system, what they're allowed to do, and how accounts are secured — without reading the raw BRD.

---

## 1. Introduction — What Is This Module, In Plain Language?

Every other module in this system (Client Onboarding, Equity, Fixed Income, Reporting) is only safe to use if the system correctly controls **who** is allowed to log in and **what** they're allowed to see or change once they're in. That's what the User Management module does: it creates user accounts, assigns roles (job functions), and enforces security rules like password strength and account lockouts.

### 1.1 The problem today (As-Is)
Lynear currently works across **three separate systems**, and only one of them has any real user access control:

| System | Purpose | Has User Access Control? |
|---|---|---|
| **Excel** (installed locally on individual machines) | Reporting and transaction handling | ❌ No — "control" is really just deciding which reports get installed on which machine |
| **Intranet Web Application** | Various internal purposes | ❌ No |
| **Acuity Web Application** (Deal Entry System) | Trade/deal entry | ✅ Yes — this is the only system with defined user roles today |

This is a real security gap: two of Lynear's three current tools have no way to restrict what a given employee can see or do. **The whole point of this module is to bring one unified, secure login and permission system to the entire new ATrad Wealth platform**, replacing this fragmented setup.

### 1.2 What roles exist today (As-Is)
In the current Acuity system, these roles already exist:
- Overall Admin Access User
- Front Office: PM Deal Entry User for Fixed Income
- Front Office: PM Deal Entry User for Equity
- Back Office: Operation Data Entry User
- Back Office: Operation Reconciliation User

A Portfolio Manager is also tagged to a specific asset class (Equity or Fixed Income) — and importantly, **one person can be assigned multiple roles at once**, gaining the combined access of all of them.

---

## 2. Glossary

| Term | Meaning |
|---|---|
| **Role** | A named bundle of permissions (e.g., "Portfolio Manager") assigned to a user, determining what parts of the system they can access. |
| **Investment Advisor Code** | A code that groups a list of clients under one or more staff members — think of it as "which clients does this Portfolio Manager/team look after." Multiple staff can share visibility of the same client list via this code, which is useful when a staff member is away and someone else needs to cover for them. |
| **2FA / MFA** | Two-Factor / Multi-Factor Authentication — requiring a second proof of identity (e.g., a code sent by email/SMS) in addition to a password, before login succeeds. |
| **Maker-Checker** | Segregation of duties — the person entering/changing data should not be the same person who approves it. (Referenced in other modules; User Management is where roles enabling this control are actually configured.) |
| **Activity Log / Audit Log** | A record of every significant action taken in the system (who did what, when), used for security review and compliance. |
| **Account Lockout** | A security control that disables a user's account after too many failed login attempts, to prevent password-guessing attacks. |
| **Role Grouping/Categorization** | Organizing individual roles into broader categories (e.g., "Operations Users" vs. "Compliance Users," or "Front Office" vs. "Back Office") for easier administration. |

---

## 3. Actors (Roles) in the To-Be System

| Actor | What They Can Do |
|---|---|
| **ATrad Admin User** | Owns **role creation** and **permission allocation** for the whole system. Any new role or change to what a role can do is handled by ATrad, not Lynear. This is the platform-level administrator. |
| **Lynear Admin User** | The day-to-day administrator for Lynear's own staff: creates users, assigns them to (already-defined) roles, manages passwords, creates Investment Advisor Codes, deactivates users, configures certain dropdown lists (like Fee/WHT options), and views the Activity Log. |
| **CEO / Director** | Full access to all areas and functions of the system, including the ability to create users and change user privileges — but **does not** go through the standard "user creation approval" workflow (no maker-checker gate for this role). |
| **Portfolio Manager (PM)** | Logs in, performs front-office deal entry, views their assigned client list, and generates/views reports. |
| **Compliance Manager (CM)** | Logs in, manages pre-trade compliance validations (adds/changes investment restriction rules), views client lists, and generates/views reports. |
| **Front Office User** | Logs in and performs deal entry (Fixed Income and/or Equity), plus report generation/viewing. |
| **Back Office User** | Logs in and performs back-office data entry and reconciliation tasks, plus report generation/viewing. |

> **Important open point flagged directly in the BRD:** Lynear still needs to formally define the *exact* segregation of duties and precise role list once the other modules (Equity, Fixed Income, Reporting) are finalized — the roles above are a first draft based on requirements gathered so far, not a final, locked-down list.

---

## 4. Narrative Walkthrough

1. **ATrad Admin defines roles and permissions.** This is a platform-level responsibility — only ATrad (not Lynear) can create new roles or change what an existing role is permitted to do.
2. **Lynear Admin creates an Investment Advisor Code** if needed — a grouping mechanism that ties a list of clients to one or more staff members, mainly to support workload coverage when a staff member is unavailable.
3. **Lynear Admin creates a new user account**, filling in personal details, assigning an Investment Advisor Code (optional, can be multiple), selecting a Role from the dropdown, and setting an initial password.
4. **The system enforces password rules at creation:** minimum 12 characters, must mix uppercase/lowercase, must include a number, must include a special character.
5. **The new user logs in for the first time.** The system **forces** a mandatory password change on first login, verified by email.
6. **From then on, normal login applies.** If a user fails to log in correctly **5 times**, their account is **locked indefinitely** — only an administrator can unlock it by resetting the password (this is stricter than a typical "wait 15 minutes" lockout — it requires manual admin intervention every time).
7. **Passwords are stored/transmitted only in encrypted form**, never in plain text.
8. **Passwords expire periodically** (Lynear must define the exact interval), and users are prompted by email to change them when expiry approaches.
9. **If a password reset is needed**, the requesting user must go through identity verification before the reset is granted.
10. **The Lynear Admin can edit a user** (via "Edit User") — changing name, Investment Advisor Code, email, mobile number, roles, password, or active status. The **username itself can never be changed** once created.
11. **Any time a user's information changes**, the system automatically emails the affected user with the details, and separately notifies a configurable "email group" (e.g., IT security or management) — the admin can configure who's in that notification group.
12. **The Lynear Admin can view all users** in a grid, with quick-access icons to Edit, Activate, or Deactivate each one directly from the list.
13. **If a user is inactive for more than 'n' days** (Lynear to define 'n'), the system should flag/mark them inactive automatically, though the Lynear Admin retains final authority to actually mark someone inactive.
14. **Multi-Factor Authentication (MFA) is mandatory** for all users — this is a hard requirement, not optional.
15. **Any change to password expiration/policy settings** must go through a formal request from Lynear to ATrad's application support team — Lynear cannot self-toggle this setting.
16. **All of this activity (creations, edits, role changes, deactivations) is recorded in an Activity Log**, which authorized staff can filter by user and/or date range.

---

## 5. Activity Diagram

```mermaid
flowchart TD
    Start([ATrad Admin defines Roles\nand Permissions]) --> IAC[Lynear Admin creates\nInvestment Advisor Code\noptional, as needed]
    IAC --> UC[Lynear Admin creates User:\nName, Email, Mobile, Advisor Code,\nRole, Initial Password]
    UC --> PWCheck{Password meets policy?\nMin 12 chars, upper+lower,\nnumber, special character}
    PWCheck -- No --> UC
    PWCheck -- Yes --> UserCreated[User account created]
    UserCreated --> FirstLogin[User logs in\nfor first time]
    FirstLogin --> ForcedChange[System forces mandatory\npassword change\nwith email verification]
    ForcedChange --> MFAsetup[MFA enforced\nfor all subsequent logins]
    MFAsetup --> NormalUse[User performs role-based\nactivities in the system]

    NormalUse --> LoginAttempt{Login attempt\nsuccessful?}
    LoginAttempt -- Yes, 1st-4th failure --> LoginAttempt
    LoginAttempt -- 5 consecutive failures --> Locked[Account locked indefinitely]
    Locked --> AdminReset[Administrator resets password]
    AdminReset --> NormalUse

    NormalUse --> Expiry{Password approaching\nexpiration?}
    Expiry -- Yes --> EmailPrompt[Email prompt sent\nto change password]
    EmailPrompt --> NormalUse
    Expiry -- No --> NormalUse

    NormalUse --> EditReq[Lynear Admin edits user:\nname / advisor code / email /\nmobile / roles / password / status]
    EditReq --> NotifyUser[System emails affected user\nwith change details]
    NotifyUser --> NotifyGroup[System emails\nconfigured admin/security group]
    NotifyGroup --> LogEntry[Activity Log entry recorded]

    NormalUse --> InactiveCheck{User inactive\nfor more than 'n' days?}
    InactiveCheck -- Yes --> FlagInactive[System flags user;\nLynear Admin confirms\ninactive status]
    FlagInactive --> LogEntry
    InactiveCheck -- No --> NormalUse

    NormalUse --> ViewLog[Admin views Activity Log\nfiltered by User / Date Range]

    classDef manual fill:#fde3cf,stroke:#c96a2e,color:#5c2c0c;
    classDef system fill:#d8eefe,stroke:#2e73c9,color:#0c2d5c;
    classDef newfeature fill:#dcf5df,stroke:#2e9c4d,color:#0c3d1a;

    class Start,IAC,UC,EditReq manual;
    class UserCreated,FirstLogin,NormalUse,ViewLog system;
    class PWCheck,ForcedChange,MFAsetup,Locked,AdminReset,Expiry,EmailPrompt,NotifyUser,NotifyGroup,LogEntry,InactiveCheck,FlagInactive newfeature;
```

---

## 6. Functional Requirements — Full Traceable List

**ID prefix key:** `UM` = User Management process/business rule; `SC` = Screen/field-level requirement.

### 6.1 Role & Permission Management

| ID | Requirement | Actor | Type |
|---|---|---|---|
| UM-01 | Only the **ATrad Admin User** may create new roles or modify permissions attached to existing roles — Lynear staff (including Lynear Admin) cannot self-service this. | ATrad Admin | Business Rule |
| UM-02 | System must support **Role Grouping/Categorization** — e.g., grouping individual roles into broader categories such as Operations Users, Compliance Users, Front Office Users, Back Office Users — managed under Administration. | ATrad Admin | Functional |
| UM-03 | System must support a defined starter set of roles: ATrad Admin, Lynear Admin, CEO/Director, Portfolio Manager, Compliance Manager, Front Office User, Back Office User — understood as a first draft, pending Lynear's final confirmation once other modules are locked down. | System | Functional |
| UM-04 | A single user may be assigned **multiple roles simultaneously**, gaining the combined permissions of all assigned roles (carried over from the As-Is system's behavior). | System | Functional |

### 6.2 Investment Advisor Codes

| ID | Requirement | Actor | Type |
|---|---|---|---|
| UM-05 | Lynear Admin (only) can create an **Investment Advisor Code** used to group a list of clients under one or more staff. CEO/Director has **view-only** access to this feature. | Lynear Admin | Functional |
| UM-06 | One user can have **multiple** Investment Advisor Codes allocated to them. | System | Functional |
| UM-07 | The Investment Advisor Code enables **shared client-list visibility** across multiple staff at the same role level — primarily to support workload coverage when a staff member is unavailable for an extended period. | System | Functional |
| UM-08 | On the User Creation screen, the "User Code" field must be relabeled to **"Investment Advisor Code"** for clarity (explicit naming correction from the BRD). | System | Functional |

### 6.3 User Creation, Editing, and Viewing

| ID | Requirement | Actor | Type |
|---|---|---|---|
| UM-09 | Lynear Admin can create users, assigning: User Name, First/Last Name, Investment Advisor Code(s), Email Address, Mobile Number, Role, Password, and Confirm Password. | Lynear Admin | Functional |
| UM-10 | **Username cannot be changed** after account creation (read-only in Edit mode). All other fields (name, advisor code, email, mobile, roles, password, active status) remain editable. | System | Business Rule |
| UM-11 | Editing a user must trigger **two automatic emails**: one to the affected user (with change details) and one to a configurable email distribution group — the Lynear Admin can configure which addresses belong to that group. | System | Functional |
| UM-12 | The **View User** screen must present a grid with: Investment Advisor Code, User Name, First Name, Last Name, Mobile Number, Role, and Active Status — plus inline action icons for Edit, Activate, and Deactivate. | System | Functional |
| UM-13 | Deactivating or reactivating a user must show a confirmation popup ("Do you want to deactivate/activate this user?") before applying the change. | System | Functional |
| UM-14 | Active Status must support **three** states: Active, Inactive, and **Blocked** (distinct from a simple on/off toggle). | System | Business Rule |
| UM-15 | If a user remains inactive for more than a Lynear-defined number of days ('n'), the system should identify this; the **Lynear Admin retains final authority** to actually set the account to inactive (i.e., not fully automatic). | System | Business Rule |

### 6.4 Security & Authentication

| ID | Requirement | Actor | Type |
|---|---|---|---|
| UM-16 | On first login, the user must undergo a **mandatory password change**, verified by email. | System | Security |
| UM-17 | Password complexity rules: minimum **12 characters**; must include uppercase and lowercase letters; must include at least one **number**; must include at least one **special character** (e.g., `! @ # $ % ^ & *`). | System | Security |
| UM-18 | Account lockout policy: after **5 consecutive unsuccessful login attempts**, the account is locked **indefinitely** — only an administrator can reset the password to unlock it (no automatic time-based unlock). | System | Security |
| UM-19 | Passwords must be **stored and transmitted in encrypted form** at all times — never in plain text. | System | Security |
| UM-20 | Password reset requires the requesting user to complete an **identity verification** procedure before the reset is granted. | System | Security |
| UM-21 | System must support a configurable **password expiration period**, with email notification prompting the user to change their password when it nears expiry. Lynear must define the exact expiry interval and share their password policy document with ATrad. | System | Security |
| UM-22 | **Multi-Factor Authentication (MFA) is mandatory** for all users — this is not an optional or per-user setting. | System | Security |
| UM-23 | If Lynear wants to enable/disable password expiration or the broader password policy, that request must be formally submitted to ATrad's application support team — Lynear staff cannot self-toggle this configuration directly. | ATrad Support | Business Rule |
| UM-24 | Accounts must be lockable after a specified number of unsuccessful login attempts (reiterated separately in the "View User" requirements — consistent with UM-18). | System | Security |

### 6.5 Activity Logging

| ID | Requirement | Actor | Type |
|---|---|---|---|
| UM-25 | System must maintain an **Activity Log** capturing user creation, updates, role-permission changes, deactivations, and other user-management actions, including an auto-generated ID, User Name, Action, Date/Time, and Description. | System | Functional |
| UM-26 | Activity Log must be **filterable** by User (searchable dropdown) and by Date Range (from/to date picker). | System | Functional |
| UM-27 | Lynear Admin has access to view Activity Logs as part of their administrative capabilities. | Lynear Admin | Functional |

### 6.6 Admin-Configurable Settings

| ID | Requirement | Actor | Type |
|---|---|---|---|
| UM-28 | Lynear Admin can configure dropdown option lists used elsewhere in the system, specifically mentioned: **Fees** and **Withholding Tax (WHT)** dropdowns. | Lynear Admin | Functional |
| UM-29 | Lynear Admin can deactivate users who no longer require system access ("Inactive User Management"). | Lynear Admin | Functional |

---

## 7. Screen-Level (Field) Requirements

#### SC-01: Investment Advisor Code Creation Screen
| Field | Type | Notes |
|---|---|---|
| Investment Advisor Code | Text | e.g., `PM1234`. Once created, becomes available in the User Creation screen's Advisor Code dropdown. |
| Add button | Button | Creates the code. |
| Clear button | Button | Clears the form. |

**Access rule:** Only the Admin can perform creation here; CEO and Director have **view-only** access to this screen.

#### SC-02: User Creation Screen
| Field | Type | Notes |
|---|---|---|
| User Name | Text | Unique identifier for login; e.g. `OliviaF12`. |
| First Name / Last Name | Text | e.g. `Olivia` / `Fernando`. |
| User Code (→ rename to "Investment Advisor Code") | Searchable dropdown | Multiple codes selectable per user. |
| Email Address | Text | e.g. `oliviafernando@lynearwealth.com`. |
| Mobile Number | Text | e.g. `0777-335566`. |
| Roles | Dropdown | e.g. `Portfolio Manager – FI`. |
| Password / Confirm Password | Text | Set at creation; must satisfy complexity rules (UM-17). |
| Add button | Button | Creates the user. |
| Clear button | Button | Clears the form. |

#### SC-03: Edit User Screen
| Field | Type | Notes |
|---|---|---|
| User Name | Read-only | Cannot be changed post-creation. |
| First Name, Last Name, Investment Advisor Code, Email, Mobile, Roles, Password, Active Status | Editable | All can be modified. |
| Active Status | Toggle | Active / Inactive / Blocked. |
| Update button | Button | Confirmation popup ("Do you want to update this User?") before applying. |
| Clear button | Button | Clears the form. |

**Side-effect:** Any update triggers two automated emails (to the user, and to the configured notification group).

#### SC-04: View User Screen
| Field | Type | Notes |
|---|---|---|
| Grid columns | — | Investment Advisor Code, User Name, First Name, Last Name, Mobile Number, Role, Active Status. |
| Edit icon (yellow) | Action | Redirects to Edit User screen. |
| Active/Unlocked icon (red) | Action | Confirmation popup to deactivate. |
| Inactive/Locked icon (red) | Action | Confirmation popup to reactivate. |

#### SC-05: Activity Log Screen
| Field | Type | Notes |
|---|---|---|
| User Filter | Searchable dropdown | e.g. `PM-1234`. |
| Date Range Filter | Date picker | From Date / To Date. |
| Activity Log Grid | Grid | Auto-generated ID, User Name, Action, Date & Time, Description. |

---

## 8. Security Requirements Summary (Quick Reference for a Beginner)

If you only remember one section from this document, remember this table — it's the security backbone every developer/tester must validate:

| Control | Rule |
|---|---|
| Password length | ≥ 12 characters |
| Password composition | Upper + lower case, ≥1 number, ≥1 special character |
| Password storage | Encrypted at rest and in transit |
| First login | Forced password change, email-verified |
| Failed login attempts | Locked after 5, indefinite lock, admin reset required |
| Password expiry | Configurable interval, email reminder, policy change requires formal ATrad request |
| MFA | Mandatory for every user, no exceptions |
| Password reset | Requires identity verification |
| Role/permission changes | Only ATrad Admin can create roles or alter permissions |
| Data changes (maker-checker) | Applies broadly across modules — enforced by having distinct roles/users for creation vs. approval |

---

## 9. Open Questions / Points Explicitly Flagged for Lynear to Confirm

- Lynear must define **exact segregation-of-duties** and the final, locked-down list of user categories once Equity, Fixed Income, and Reporting modules are finalized.
- Lynear must define how many **days of inactivity ('n')** should trigger the inactive-account flag.
- Lynear must define the exact **password expiration interval** and provide ATrad with their formal password policy document.
- Lynear must confirm any **additional role permissions** needed beyond what's listed for the Admin, CEO/Director, Portfolio Manager, Compliance Manager, Front Office, and Back Office roles — the BRD repeatedly notes "Lynear is to provide any other role permissions required" for each role.
- Composition of the **email notification group** that receives alerts on user edits needs to be defined/configured by the admin (mechanism is required; specific initial membership is not specified in the BRD).

---

## 10. Document Traceability

| Attribute | Value |
|---|---|
| Source BRD | ATrad Wealth_BRD_User Management_V1.6.docx |
| Source Version | 1.6 (internal) / 1.2 (client-facing) |
| Source Date | 26/10/2023 |
| Source Author | Inoshika Herath (Senior Business Analyst) |
| Source Approver | Praveen De Silva (Associate Director) |
| This summary prepared | 22/07/2026 |
| Scope confirmed in source | In-scope: User Management Module. **Out of scope: Unit Trust User Management.** |
