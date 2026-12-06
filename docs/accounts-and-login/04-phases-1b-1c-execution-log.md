# Next step: phases 1B + 1C — login on screen and each person seeing what is theirs

> **Note (2026-12-06):** this document started as a runbook ("next step", §1 to §7) and became the record of the execution (§8). Phases 1B and 1C were committed (`8edd5c2`, `603d8da`); the status below dates from when it was written.

> Status: **runbook ready to start; nothing started.** Recorded on 2026-11-30 (Claude Desktop session) at the user's request.
> Branch: **`arch/v3`** (local, no upstream). Commit, push and merge only when the user asks.
> References: `docs/accounts-and-login/03-phased-plan-and-decisions.md` §4 (phases), `docs/accounts-and-login/01-use-case-specification.md` (UC-xx, US-xx, SEC-xx), `docs/01-handoff.md` §1 (rules).
> The whole interface in **English**; current look (components from `frontend/src/components/ui/`, no style change).

---

## 1. Where we stopped

**Phase 1A (login backend)** is ready, committed on `arch/v3` (`944091c`), with 139 tests passing.

The backend has:
- accounts, session in an httpOnly cookie and password with Argon2id;
- invite, password reset, lockout, security log and anonymize;
- the `python -m cli` commands.

On 2026-11-30, the user asked for a hands-on test and the whole flow worked in the browser, going through the Vite proxy on port 5173. After the test, the local database went back to having no accounts.

What **doesn't exist yet**:
- **Screens:** the app doesn't ask for login.
- **Per-person filter:** the old routes (`/ideas`, `/planning`, `/cycle`, `/category`, `/owner`) remain open and return everything to everyone.

## 2. Why 1B and 1C together

1B (backend) starts **requiring a session on all routes** and filtering the data per person. Without the 1C screens, the app would be inaccessible. That's why both go in the **same block of work and the same merge**, with 1B done first, in the backend and with tests, and 1C right after.

---

## 3. Phase 1B — backend (do first)

| # | What | Where | Reference |
|---|---|---|---|
| B1 | Session required across the whole app (global dependency), with the exceptions `GET /health`, `GET /auth/status`, `POST /auth/login`, `/auth/logout`, `/auth/token/check`, `/auth/accept-invite`, `/auth/reset-password`. `GET /` also starts requiring it. | `main.py`, `auth_deps.py` | SEC-12 |
| B2 | Anti-CSRF check (`Origin`/`Referer` = `APP_ORIGIN` + `X-Requested-With: BankOfIdeas`) on **every** POST/PUT/PATCH/DELETE, not only on `/auth` and `/users`. | `main.py`, `auth_deps.py` | SEC-05 |
| B3 | Single visibility functions: `visible_ideas(user)` ("mine" = I created it **or** the owner is mine), `visible_plannings(user)`, `visible_cycles(user)`. **All** routes and old aliases start using them. Someone else's item → **404**; admin route → **403**. | `services/` (new module), `idea_services.py`, `planning_service.py`, `checklist_service.py`, `cycle_service.py` | UC-15, UC-16 |
| B4 | A new idea writes `created_by_user_id = me`; default owner = mine; refuse the owner of a deactivated account (`400 "This owner's account is deactivated."`). | `idea_services.py` | UC-12, UC-15 (pending from 1A) |
| B5 | Per-person cycles: `cycle.owner_user_id = me` on creation; the fixed rule "a cycle only accepts a planning visible to the owner" (`409 "This planning isn't visible to the cycle owner."`); cycle always filtered ("{n} planning(s) you can't see", progress only of what is visible, date 409 without other people's names); "Remove plannings you can't see"; "Remove my planning from this cycle" in someone else's cycle; "Unassigned" cycles admin-only; `POST /cycle/assign-unowned` (majority rule). | `cycle_service.py`, `routes/cycle.py`, `schemas/cycle.py` | UC-19, UC-18 step 5, US-18 |
| B6 | Categories and owners: writing admin-only (403 for members). Deleting an owner linked to an account → "This owner is linked to {email}'s account. Delete that account first, or rename the owner instead." | `category_service.py`, `owner_service.py`, routes | UC-21 (pending from 1A) |
| B7 | Admin: `?scope=all\|mine` on the lists (ignored for members). Owners with "Linked to {email}" / "No account" and number of ideas. | list routes, `owner_service.py` | UC-16, UC-18 |
| B8 | Tests: the 79 old tests start using a signed-in client (fixtures already exist: `admin_client`, `make_client`, `member` in `tests/test_auth.py`); new visibility tests (404 for someone else's item, 403 admin, aliases `/ideas/list` and `/planning/plannings`, cycle with an invisible planning, 409 without other people's names). | `backend/tests/` | US-14, US-18, US-20, US-21 |
| B9 | Replace `HTTP_422_UNPROCESSABLE_ENTITY` with `HTTP_422_UNPROCESSABLE_CONTENT` in `routes/cycle.py:43` (test warning). | `routes/cycle.py` | maintenance |

**Done when:** a member never receives someone else's data on any route (including inside cycles and in the 409), and the admin sees everything. Also: all tests passing and the `coherence-auditor` with no findings (`.claude/agents/`).

---

## 4. Phase 1C — frontend (right after 1B)

### 4.1 Base (do first)
| # | What | Where |
|---|---|---|
| F1 | `api.js`: send `credentials: "same-origin"` and the `X-Requested-With: BankOfIdeas` header on every request; a **401** error opens the expired-session modal (F4), except on the `/auth/*` routes themselves; **429** shows the server's message. | `services/api.js` |
| F2 | New services: `authApi` (`status`, `login`, `logout`, `logoutAll`, `me`, `updateMe`, `changePassword`, `checkToken`, `acceptInvite`, `resetPassword`) and `usersApi` (`list`, `invite`, `update`, `remove`, `deactivate`, `reactivate`, `anonymize`, `resetLink`, `inviteLink`, `unlock`, `events`). | `services/auth.js`, `services/users.js` |
| F3 | `AuthContext`: loads `GET /auth/status` and `GET /auth/me` on opening; keeps the user and the role; `signIn`, `signOut`; keeps in memory the email from the last `/auth/me` (for the modal). | `context/AuthContext.jsx`, `main.jsx`/`App.jsx` |
| F4 | Route guard: no session → `/login?next=<route>` (accept only an internal path `/…` without `//`). Session expired in the middle of use → **modal** "Your session has expired. Sign in again to continue." with the email filled in, **without losing what was typed**; signed in with another account → reloads on the Dashboard. | `App.jsx`, `router/routes.jsx`, new modal component |

### 4.2 Public screens
| Route | Content (texts from `docs/accounts-and-login/01-use-case-specification.md`) |
|---|---|
| `/login` | "Email", "Password", "Keep me signed in on this device", "Sign in", "Forgot password?", footer "Accounts are created by an admin. Ask yours for an invitation."; account notices (`notices`) shown once after signing in; "You have signed out." after signing out. |
| "No admin yet" | When `admin_exists = false`: "No admin yet. Ask the person who runs the server to create one with: docker compose exec api python -m cli create-admin". |
| `/accept-invite` | Reads `#token=`, erases it from the address bar (`history.replaceState`), `token/check` → "Welcome to Bank of Ideas" (email read-only, "Name", "Password", "Confirm password", "Create account"). Invalid link → "This invitation link is no longer valid. Ask an admin for a new one." |
| `/reset-password` | Same pattern: "Choose a new password", "New password", "Confirm password", "Save new password"; afterwards, Dashboard with "Your password was changed." |
| `/forgot-password` | Phase 1: only "Password resets are handled by your admin. Ask them for a reset link." |

Password fields with "Show password" and pasting allowed; policy messages come from the server (SEC-02).

### 4.3 Screens for signed-in users
| # | What | Where |
|---|---|---|
| F5 | User menu in the Topbar (name, "Profile", "Sign out"); on mobile, inside the current bottom bar. | `Topbar.jsx`, `MobileTabBar.jsx` |
| F6 | Settings → **"Profile"**: "Name", "Email" (asks for "Current password"), "Role" (read-only), "Member since"; "Change password" ("Current password", "New password", "Confirm new password"); "Sign out of all devices"; lock "To delete your account, ask an admin." | `pages/Settings.jsx`, new `Settings/ProfilePanel.jsx` |
| F7 | Settings → **"Users"** (admin only): list with "Name", "Email", "Role", "Status", "Last sign-in"; "Invite user" (email, role, new owner or existing one without an account) showing the link **once** with "Copy link"; actions "Edit", "Create reset link", "Create new invitation link", "Unlock", "Deactivate"/"Reactivate", "Delete", "Anonymize" (with the confirmations and locks from UC-11/12/20); read-only "Security log" with "Security log entries can't be edited or deleted." | new `Settings/UsersPanel.jsx` |
| F8 | Owners and Categories for members: the **Owners tab disappears**; **Categories read-only** with "Categories are shared by everyone. Only admins can add or change them." (the same sentence next to the idea's category field); in the owner field, "Don't see the person? Owners are managed by admins. Ask an admin to add or rename a person." | `Settings.jsx`, `OwnersPanel.jsx`, `CategoriesPanel.jsx`, `IdeaFormPanel.jsx` |
| F9 | Ideas: fixed notice for members while there are old ideas without an account ("You see ideas you created or own. Ideas from before accounts existed are visible to admins until they're assigned to you."); changing the owner of an idea they didn't create → "You won't be able to see this idea after this change. Continue?". | `pages/Ideas.jsx`, `IdeaDetailPanel.jsx` |
| F10 | Cycles: "Cycles with your plannings" section (read-only, "Owned by {name}", "Remove my planning from this cycle"); "{n} planning(s) you can't see"; admin: "Cycle owner", "Unassigned", "Assign old cycles". | `pages/Cycles.jsx`, `Cycle/*` |
| F11 | Admin: "Show: Everyone / Only mine" selector in Ideas, Planning, Cycle and Dashboard (remembered in the browser). | pages + `utils/dashboardMetrics.js` only for the selector |

**Done when:**
- The responsive audit gives 0 horizontal scroll, including on the new screens. The new screens need to be included in `docs/tools/responsive-audit/audit.js` and the `/auth/*` routes simulated in `fixtures.js`.
- The `coherence-auditor` passes with no findings.
- Build and tests pass.
- The user validates the screens.

---

## 5. How to start (checklist for the next session)

1. Read `docs/01-handoff.md` §1 and §2 and this file.
2. Check: `git branch --show-current` = `arch/v3`, `git status --short` empty, `docker compose ps` with the 3 services, `alembic current` = `0004_auth`.
3. Do 1B (section 3) with tests. **No frontend before 1B is green.**
4. Do 1C (section 4), in the order 4.1 → 4.2 → 4.3.
5. To test the screens in the local app:
   - create the admin with `docker compose exec -it api python -m cli create-admin`;
   - invite a member through the "Users" screen and open the link in a private window.

   Test accounts use `@example.test`. Ask the user before leaving accounts in their local database; the 2026-11-30 test deleted its own.
6. When finished, show the user and update the HANDOFF (its §5). Commit only when asked.

## 6. Decisions that may come up along the way (ask the user)
- Where the user menu goes on mobile (inside the bottom bar or at the top, next to the cycle ring).
- Whether the "Users" list should have search already in the first version (few users → recommendation: no).
- The 3 open decisions from `docs/accounts-and-login/01-use-case-specification.md` §7 (D-09, D-10, D-12) stay with the adopted default, unless asked otherwise.

## 7. After 1B + 1C
**Phase 1D: production.**
- Configure `APP_ENV=production`, `APP_ORIGIN`, `AUTH_SECRET_KEY`, `SESSION_COOKIE_SECURE` and `FORWARDED_ALLOW_IPS`.
- In nginx: security headers, real IP and mandatory HTTPS.
- Full list of common passwords, README and the runbook for migrating owners to accounts.

After that come phase 1.1 (email) and the welcome tour (`docs/tours-and-help/01-original-request.md`).

---

## 8. Execution (2026-12-01, Claude Desktop session) — **done, not committed**

The user authorized starting ("you can go ahead with the development… of the front-end"). Phases 1B and 1C were done together on `arch/v3`.

**1B — backend:**
- `services/visibility.py` (new) concentrates the rules of who sees what.
- All data routes require a session and the anti-CSRF check (`main.py`).
- Ideas, plannings and checklist are filtered per person; someone else's item responds 404.
- Cycles have an owner and follow the UC-19 rule. New routes: `DELETE /cycle/{id}/hidden-plannings` and `POST /cycle/assign-unowned`.
- Categories and owners: writing admin-only. An owner linked to an account is not deleted. The owner of a deactivated account doesn't receive a new idea.
- `?scope=mine` for the admin. `/auth/me` gained `legacy_ideas_pending`.
- The obsolete `HTTP_422_UNPROCESSABLE_ENTITY` was replaced.
- Tests:
  - the old ones run as a signed-in admin (fixture `client`); `anon_client` is the visitor;
  - `tests/test_visibility.py` is new;
  - **154 passing**.

**1C — frontend:**
- Base:
  - `services/api.js` sends the cookie and the anti-CSRF header, opens the modal on 401 and applies the scope;
  - `services/auth.js`, `services/users.js`, `context/AuthContext.jsx`;
  - `components/auth/`: `AuthShell`, `RequireAuth`, `SessionExpiredModal`, `UserMenu`, `NoticeBanner`, `ScopeToggle`;
  - `pages/auth/`: `Login`, `TokenPasswordPage` (invite and reset), `ForgotPassword`, `NoAdmin`;
  - `App.jsx` (public routes and guard), `main.jsx`, `MainLayout` and `Topbar` (user menu).
- Done by 3 agents in parallel, each with exclusive files:
  - Settings: Profile, Users with Security log, Owners with "Invite as user", Categories read-only for members;
  - Cycles: "Cycles with your plannings", someone else's cycle read-only, "Remove my planning", "{n} planning(s) you can't see", "Cycle owner", "Assign old cycles";
  - Ideas, Planning and Dashboard: default owner, lock sentences, old-ideas notice, confirmation when losing access, `ScopeToggle`.
- Build ok; tests 19/19.

**Verification:**
- **Hands-on test in the browser**, with `qa-*@example.test` accounts deleted at the end; the database went back to its previous state:
  - wrong and right login, with `next`;
  - invite through the "Users" screen, with an existing owner;
  - accepting the invite, with the token erased from the address bar;
  - member view: 2 ideas + the one created, old-ideas notice, Settings without Owners/Users, Categories read-only, someone else's cycle in "Cycles with your plannings";
  - session expired in the middle of the form: the modal opens, the typed text stays and saving works after signing in;
  - "Sign out" leads to "You have signed out.".
- **`coherence-auditor`:** 4 findings, none serious. Fixed: the owners' `idea_count` no longer goes to members. The others were accepted by design: "Former user" ideas stay with the admins, who can reassign them; the cycle owner selector already shows the deactivated owner.
- **Independent frontend review:** 1 medium and 6 low findings. Fixed:
  - expired-session modal also in Profile;
  - `next` doesn't accept `/\…` nor public routes;
  - `replaceState` preserves the router state;
  - the link's token stays only in this tab (`sessionStorage`), so that an F5 doesn't "invalidate" the link;
  - generation counter against the race between `refresh` and login, and a "Couldn't reach Bank of Ideas" screen with "Try again" when the API doesn't respond;
  - "Sign out" only clears the screen after the server confirms.
- **Not fixed (recorded):**
  - if the 401 happens while a list is loading, after signing in through the modal the list only comes back with F5;
  - the modal signs in without "Keep me signed in".
- **Responsive audit:** `audit.js`, `extras.js` and `fixtures.js` gained a simulated admin session, the Profile and Users tabs, the public screens (login, invite, reset, forgot password) and the user menu.
  - First round: 34 scrolls, all caused by the new avatar at the top, at 768px and at 320px with "Extra large".
  - Fix: `Topbar.jsx` with smaller spacing below `sm` and menu items with `px-2` at `md`; avatar at 28px below `sm`.
  - Final result: **0 of 252** and extras with 0 problems.
