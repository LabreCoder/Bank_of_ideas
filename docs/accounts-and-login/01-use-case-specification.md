# User accounts, login and profiles — Use cases and stories

> **Note (2026-12-06):** this is the specification in force. The "nothing implemented" below dates from when it was written: phases 1A, 1B and 1C are already done (record in `docs/accounts-and-login/03-phased-plan-and-decisions.md` §4 and `docs/accounts-and-login/04-phases-1b-1c-execution-log.md` §8); 1D remains.

> Status: **final version of phase 0 (decisions accepted on 2026-11-30)**. Nothing implemented.
> Basis: decisions from `docs/accounts-and-login/03-phased-plan-and-decisions.md` §2 (all accepted), corrections from `docs/accounts-and-login/03-phased-plan-and-decisions.md` §3 and the 32 findings from `docs/accounts-and-login/02-specification-review.md` (traced in section 10).
> Language: all screen text is in English and in quotes, as in the rest of the app.
> Coherence rule (mandatory): all data the user writes can be viewed, edited and removed later, except for intentional locks **explained in the interface**. Locks are marked **[lock]** with the screen text.
> Phases (from `docs/accounts-and-login/03-phased-plan-and-decisions.md` §4): **1A** backend foundation · **1B** backend visibility · **1C** frontend · **1D** production and migration · **1.1** later · **future**. A UC with "1A · 1C" has the API in 1A and the screen in 1C.

---

## 0. Starting point (verified in the code)

| Item | Today | Consequence |
|---|---|---|
| Authentication | None. Open routes, including the old aliases `GET /ideas/list`, `/owner/owners`, `/planning/plannings`, the root `GET /` and FastAPI's `/docs`, `/redoc`, `/openapi.json`. | Session required at the app level, with a list of exceptions (SEC-12). Filter in the *service*, so that it also applies to the aliases. |
| `owner` | `id` + `name` (name is **not** unique). Deleting an owner linked to an idea → 409. | Remains as the **person responsible**; every account has an owner (section 2). |
| `idea.owner_id` / `idea.created_by` | `owner_id` mandatory; `created_by` is an FK to `owner`, without `ON DELETE`, and only **copies** `owner_id` on creation. | The current data doesn't say who created the idea; the migration relies on `owner_id`. `created_by` would prevent deleting old owners → `ON DELETE SET NULL` in `0004_auth`. |
| Ideas | **Cannot be deleted**, only "Deactivate" (lock already explained on screen). | For visibility, "deactivate" takes the place of "delete". |
| Planning / checklist | Planning 1:1 with idea; checklist belongs to the planning. | Visibility inherited from the idea. |
| Cycles | Global. `CycleResponse.plannings` embeds the full planning; status, progress and date conflicts (409 with `idea_name`) count **all** plannings; deleting a cycle unbinds all of them. | Per-user cycles with a mandatory filter (UC-19). |
| Categories | Global; anyone creates them in Settings → Categories. | Become writable only by the admin (decision 5). |
| Dashboard | Computed **in the browser** from `/ideas`, `/planning`, `/category`, `/cycle`. | Filtering in the backend is enough; filtering only on screen would leak data. |
| Detail by URL | `/ideas/:id`, `/planning/:id`, `/cycle/:id` look for the item in the already loaded list; missing → `NotFoundMessage` ("Idea not found", "Planning not found"). | Someone else's item falls into this same notice (UC-15). |
| Appearance / Sound | Browser `localStorage`. | Remain per device. |
| Production | nginx HTTP (`127.0.0.1:8080`) proxies `/api/` → `api:8000/`; uvicorn `--workers 2 --proxy-headers`; `CORS_ORIGINS` default `http://localhost:8080,…`; `allow_credentials=True`. | No auth state in memory (2 processes); real IP and trusted origin need configuration (SEC-05, SEC-08). |
| Email | No server. | Phase 1 without email (decision 7). |

**Terms:** **account** = whoever signs in (table `app_user`; `user` is reserved in PostgreSQL). **Owner** = the person responsible for the idea, with or without an account. **"My" idea** = I created it (`created_by_user_id = me`) **or** the owner is mine. **Admin** = the "master user" (on screen: "Admin"); the others are "Member".

---

## 1. Actors and roles

| Actor | Description | Phase |
|---|---|---|
| **Visitor** | Not signed in. Only sees "Sign in", "Accept invitation", "Forgot password?", "Reset password" and, while there is no admin, the "No admin yet" screen. | 1C |
| **Member** | Works on their own ideas, plannings, checklists and cycles; picks owner and category from the lists maintained by the admin. | 1B |
| **Admin** | Everything a Member does, plus: sees and edits everyone's data, manages accounts, owners, categories and cycles without an owner, sees the security log. There can be several; never fewer than one active. | 1A–1C |
| **Operator** | Whoever has access to the server. Not a role in the app: creates the first admin and recovers access through the CLI (UC-01, UC-17). | 1A |
| **System** | Expires sessions and tokens, limits attempts, writes the log, cleans up expired records. | 1A |
| **Team lead / Team member** | Group view (section 8). | future |

`role ∈ {admin, member}`, read from the database on every request (a role change takes effect immediately).

---

## 2. Data model (migration `0004_auth`, phase 1A)

| Table / column | Content and constraints |
|---|---|
| `app_user` | `id`, `email` (unique index on `lower(email)`), `password_hash` (null until the invite is accepted), `role` (`CHECK in ('admin','member')`), `is_active`, `owner_id` (**unique, mandatory**, FK `owner`), `created_at`, `updated_at`, `last_login_at`, `password_changed_at` |
| `user_session` | `id`, `user_id` (FK, `ON DELETE CASCADE`), `token_hash` (SHA-256 of the cookie, unique), `created_at`, `last_seen_at`, `expires_at`, `persistent`, `ip`, `user_agent`, `revoked_at` |
| `auth_token` | `id`, `user_id` (FK, cascade), `purpose` (`CHECK in ('invite','reset')`), `token_hash`, `created_by_user_id`, `expires_at`, `used_at`; partial unique index `(user_id, purpose) WHERE used_at IS NULL` (one active token per user and purpose) |
| `login_attempt` | `identifier_key` = **HMAC-SHA-256** of the normalized email with `AUTH_SECRET_KEY` (plain SHA would be reversible by dictionary), `ip`, `at`, `success` |
| `auth_event` | Security log (SEC-10); `actor_user_id`/`target_user_id` with `ON DELETE SET NULL` |
| `idea.created_by_user_id` | New, null in the old data. |
| `idea.created_by` (old) | Kept unused; FK redone with `ON DELETE SET NULL`; removed in 1.1. |
| `cycle.owner_user_id` | New; **null = cycle without an owner**, visible and editable only by admins. |

Every account **is** an owner (`app_user.owner_id`): the name lives only in `owner.name`, "my ideas" is a simple comparison, and owners without an account keep existing.
**Cleanup:** there is no scheduler in the app. Expired sessions, expired tokens and `login_attempt` rows older than 24 h are deleted at most once an hour, on the first login request after that, and also by the `cli cleanup` command. `auth_event` follows the retention in SEC-10.

---

## 3. Use cases

Format: goal · actor · preconditions · flow · alternatives/errors · rules. Messages are defined once; later UCs only cite them.

### UC-01 — First admin (phase 1A CLI · 1C screen)
- **Goal:** leave the "no admin" state without leaving the instance open. **Actor:** Operator.
- **Preconditions:** no active admin account.
- **Flow:**
  1. `GET /auth/status` responds `{"admin_exists": false}`; the frontend shows the public screen "No admin yet. Ask the person who runs the server to create one with: docker compose exec api python -m cli create-admin". Nothing else works (there is nobody to sign in).
  2. The Operator runs `cli create-admin`; the command asks in the terminal for "Email", "Name", "Password" and "Confirm password" (without echo) and, if there are owners without an account, asks "Link to an existing owner? [number / Enter = create new]".
  3. Creates the admin account, writes `admin_created` (actor `cli`); the screen becomes "Sign in".
- **Errors:** email already used → "An account with this email already exists."; password outside the policy → SEC-02.
- **Rules:** there is no web setup flow. Password never as an argument. `create-admin` also serves to create another admin later (the Operator already has full access to the server).

### UC-02 — Admin invites a user (phase 1A · 1C)
- **Sign-up by invite only** (decision 1): internal app, company ideas, and without email there is no way to confirm identity in a self-sign-up.
- **Actor:** Admin. **Flow:**
  1. Settings → "Users" → "Invite user": "Email", "Role" (Member/Admin), "Owner" ("Create a new owner" + "Name", or an existing owner **without an account**).
  2. Creates the account without a password, links the owner and generates the invite (`auth_token` `invite`, 72 h).
  3. Shows the link once, with "Copy link" and "Send this link to {name}. It works once and expires in 3 days."
- **Errors:** email of an active account → "An account with this email already exists."; of a deactivated account → "This email belongs to a deactivated account. Reactivate it instead."
- **Rules:** status in the list: "Invited" or, once the deadline has passed, "Invitation expired"; for an account that is only invited the action is "Create new invitation link" (invalidates the previous one), never "Create reset link". The admin never sets nor sees the password. Invite by email: 1.1.

### UC-03 — Accept invite (phase 1A · 1C)
- **Actor:** Visitor with a link. **Preconditions:** token valid, unused, not expired, account active.
- **Flow:** opens `/accept-invite#token=…` → the frontend reads the token and erases it from the address bar (`history.replaceState`) → `POST /auth/token/check` → "Welcome to Bank of Ideas" with email (read-only), "Name" (editable), "Password", "Confirm password" → "Create account" → password saved, token consumed, session started, Dashboard.
- **Errors:** token invalid, used or expired, or account deactivated → "This invitation link is no longer valid. Ask an admin for a new one."
- **Rules:** if another account is signed in in the browser, its session is ended first. Invite and reset (UC-08) **start a session** when finished: whoever has the link sets the password and would sign in with it right afterwards anyway, so not starting a session would protect nothing.

### UC-04 — Login (phase 1A · 1C)
- **Actor:** Visitor. **Preconditions:** active account with a password.
- **Flow:** `/login` → "Email", "Password", "Keep me signed in on this device" → "Sign in" → session (SEC-04) → back to `next` or to the Dashboard. Login **by email only** (decision 8).
- **Errors:** wrong password, nonexistent email, deactivated or only-invited account → "Incorrect email or password."; limits → UC-14; a `next` that is not an internal path (`/…` without `//`) is ignored.
- **Rules:** email case-insensitive and with no leading/trailing spaces; password exactly as typed. Success clears that email's failures, writes `login_success`, re-hashes if the parameters changed and shows the **account notices** once: "Your password was reset by an admin on {date}." / "Your email was changed by an admin on {date}." (`auth_event` events done by someone else since the last login).
- **Messages:** "Forgot password?"; footer "Accounts are created by an admin. Ask yours for an invitation."

### UC-05 — Logout (phase 1A · 1C)
- **Actor:** Member/Admin. **Flow:** user menu in the Topbar (on mobile, inside the current bar) → "Sign out" → session revoked in the database, cookie deleted, login with "You have signed out."
- **Alternative:** Settings → "Profile" → "Sign out of all devices" revokes all of the account's sessions.
- **Rules:** responds 204 even with an already expired session. The old cookie, if sent again, gets 401.

### UC-06 — Expired session (phase 1C)
- **Actor:** System + Member/Admin. **Preconditions:** session expired (SEC-04) or revoked.
- **Flow:** the call receives 401; `api.js` opens, on top of the page, "Your session has expired. Sign in again to continue." with the email from the last `/auth/me` (kept in memory) and the password field. After signing in, the modal closes and the open form continues as it was.
- **Alternatives:** signed in with **another** account → the app reloads on the Dashboard (what was on screen belonged to the previous user); closed the modal → `/login?next=<current route>`.
- **Rules:** the modal preserves what the user typed (coherence rule); the existing `useUnsavedChangesGuard` only warns when leaving the page, it doesn't prevent the loss on a redirect.

### UC-07 — Forgot password (phase 1C · self-service in 1.1)
- **Phase 1:** "Forgot password?" only shows "Password resets are handled by your admin. Ask them for a reset link." No field, no request recorded (a queue open to visitors would not confirm identity).
- **Phase 1.1 (optional SMTP):** "Email" → "Send reset link" → always "If an account exists for this email, we sent a link to reset the password. It expires in 30 minutes." → UC-08. Same response and same timing for an existing email or not; 3 requests/h per email.

### UC-08 — Reset password via link (phase 1A · 1C)
- **Actor:** Visitor with a link (UC-13, UC-17; in 1.1 also UC-07).
- **Flow:** opens the link → token read and erased from the address bar → `POST /auth/token/check` (only validates, never consumes) → "Choose a new password": "New password", "Confirm password" → "Save new password" → atomic consumption of the token, password saved, **all** sessions revoked, failures cleared, `password_reset_completed`, new session, Dashboard with "Your password was changed."
- **Errors:** token invalid, used or expired → "This reset link is no longer valid. Ask an admin for a new one."; policy → SEC-02.

### UC-09 — Change password while signed in (phase 1A · 1C)
- **Flow:** Settings → "Profile" → "Current password", "New password", "Confirm new password" → "Change password" → password saved, **other** sessions and pending reset tokens revoked, "Password changed. You were signed out on other devices."
- **Errors:** wrong current password → "Current password is incorrect." (counts toward UC-14); same as the current one → "Choose a password different from the current one."; policy → SEC-02.

### UC-10 — Edit profile (phase 1A · 1C)
- **Flow:** Settings → "Profile": "Name" (edits the linked `owner.name`, so it changes on all ideas), "Email" (requires "Current password"), "Role: Member" (read-only), "Member since".
- **Errors:** email in use → "This email is already in use."; empty name → "Name is required."
- **Rules:** changing the email revokes pending tokens and writes `email_changed` with before/after masked (`a***@example.com`). A Member doesn't change their own role. **[lock]** "To delete your account, ask an admin." (the admin uses UC-12 or UC-20).

### UC-11 — Admin manages users (phase 1A · 1C)
- **Flow:** Settings → "Users" (admin only): "Name", "Email", "Role", "Status" ("Active", "Invited", "Invitation expired", "Locked", "Deactivated"), "Last sign-in". Actions: "Edit" (name, email, role, "Linked owner"), "Create reset link" (UC-13), "Unlock" (UC-14), "Deactivate"/"Reactivate"/"Delete" (UC-12), "Anonymize" (UC-20), "Security log".
- **Rules / locks:**
  - **[lock]** demoting, deactivating, deleting or anonymizing the **last active admin**: "There must be at least one active admin." Checked in the same transaction, with `SELECT … FOR UPDATE` on the active admin accounts, so that two admins acting at the same time don't leave zero admins.
  - **[lock]** the admin doesn't change their own role nor deactivate, delete or anonymize themselves from the list: "You can't do this to your own account. Ask another admin."
  - Changing someone's email revokes that account's pending tokens and generates the UC-04 account notice.
  - "Linked owner" swaps the account's owner for another one **without an account**; the previous one remains as an owner without an account (the admin decides whether to delete it).
  - A role change writes `user_role_changed` (before/after).

### UC-12 — Deactivate, reactivate and delete an account (phase 1A · 1C)
- **Deactivate:** "Deactivate {name}? They will be signed out and won't be able to sign in. Their ideas, plannings and cycles stay as they are." → `is_active = false`, sessions and pending tokens revoked, `user_deactivated`.
- **Data of the deactivated person:** nothing is deleted or hidden. Admins and anyone else with access under the "my" rule keep seeing and editing it. The owner appears as "{name} (deactivated)" on existing ideas; for **new** ideas it doesn't appear in the list and the server refuses it (`400 "This owner's account is deactivated."`). Their cycles remain theirs; the admin can reassign them (UC-19).
- **Reactivate:** "Reactivate" → signs in with the old password; the admin can generate a reset along with it.
- **Delete:** only an account with no data (no idea created, no cycle, owner with no ideas). Deletes the account; the owner is left without an account. **[lock]** with data: "This user still has ideas or cycles. Deactivate the account, or anonymize it if their personal data must be removed."

### UC-13 — Admin generates a reset link (phase 1A · 1C)
- **Flow:** "Create reset link" → "Anyone with this link can set a new password for {name}. Send it only to them." → link shown once, 24 h, "Copy link" → UC-08.
- **Rules:** a new link invalidates the previous one; `reset_link_created` records who generated it for whom; also works for another admin. The account holder sees the account notice on the next login. Accepted risk: an admin can use the link themselves and sign in as the person (D-12).

### UC-14 — Attempt limit and lockout (phase 1A)
- **Flow:** 5 consecutive failures for the same email within 15 min → that email is locked until 15 min after the last failure, **even with the right password**: "Too many failed attempts. Try again later, or ask an admin to unlock your account." Counted per typed email, whether the account exists or not.
- **Ways out:** admin "Unlock"; reset the password (UC-08); `cli unlock --email` (UC-17) for a locked-out admin with no other admin.
- **Per IP:** 100 failures/15 min on any public auth route (login, `token/check`, accept invite, reset) → 429 "Too many attempts from this network. Try again in a few minutes." High on purpose: behind NAT or without the real IP (SEC-08) this limit applies to everyone.
- **Rules:** lockout always temporary. "Current password" failures (UC-09) count.

### UC-15 — Member works only with what is theirs (phase 1B · 1C)
- **Flow:** lists (Ideas, Planning, Cycle, Dashboard, calendar) bring only what is "mine". A new idea opens with "Owner" = me; the member can choose **any other** active owner (decision 4) and the idea is visible to whoever created it and to the owner's account. Below the owner list: "Don't see the person? Owners are managed by admins. Ask an admin to add or rename a person."
- **Empty state / first login:** fixed notice at the top of Ideas while there are old ideas without an account: "You see ideas you created or own. Ideas from before accounts existed are visible to admins until they're assigned to you."
- **Alternatives/errors:**
  - someone else's item via URL → the API responds 404 and the screen shows the existing `NotFoundMessage` ("Idea not found", "Planning not found"), with no new text;
  - changing the owner of an idea they **didn't create** → "You won't be able to see this idea after this change. Continue?";
  - creating a planning for an idea they don't see, or binding someone else's planning → 404.
- **Rules:** filter in the backend, in `visible_ideas(user)`, `visible_plannings(user)`, `visible_cycles(user)`, used by all routes, including the aliases.

### UC-16 — Admin sees everything (phase 1B · 1C)
- **Flow:** Ideas, Planning, Cycle and Dashboard get, for the admin only, "Show: Everyone / Only mine" (default "Everyone", remembered in the browser; API `?scope=all|mine`). The per-person filter remains the owner filter the lists already have. Ideas of an owner without an account show "No account"; cycles without an owner, "Unassigned".
- **Rules:** the admin creates, edits and deactivates anyone's ideas, picks any owner and binds plannings respecting the cycle rule (UC-19). Admin edits to other people's data don't go to the log (D-09).

### UC-17 — Server commands (phase 1A)
- **Actor:** Operator. `docker compose exec api python -m cli <command>`:
  - `create-admin` (UC-01);
  - `reset-link --email` → prints a 1 h reset link (UC-08);
  - `unlock --email` → clears the email's failures;
  - `link-owner --owner-id --email` → links an owner without an account to an account that has no ideas yet, replacing its owner (UC-18);
  - `cleanup` → the cleanup from section 2.
- **Rules:** all of them write `auth_event` with actor `cli`; password only via a prompt without echo; nothing exposed over HTTP.

### UC-18 — Migration of existing data (phase 1A migration · 1D runbook)
- **Actor:** Operator + Admin (decision 10).
- **Flow:**
  1. Database backup; upgrade. `0004_auth` creates the new tables and columns, redoes the `idea.created_by` FK with `ON DELETE SET NULL` and **changes no data** (old cycles are left without an owner, `owner_user_id` null).
  2. The Operator creates the admin (UC-01), linking it to their own owner.
  3. The Admin links each existing owner to an account: in "Invite user" by choosing the owner (UC-02), in Settings → "Owners" → "Invite as user", or through the CLI `link-owner`. The Owners tab shows "Linked to {email}" or "No account" and how many ideas each owner has (owners with a repeated name are told apart by that).
  4. Whoever accepts the invite starts seeing **all** the ideas where they are the owner, with plannings and checklists.
  5. The Admin opens Cycle and uses "Assign old cycles": each cycle without an owner goes to the account that owns the **majority** of the bound plannings (owner of a planning = account of the idea's owner); a tie or no planning with an account → stays "Unassigned" (admins only). Done **after** the links, because before that there are no accounts to receive the cycles. The "Cycle owner" column in the list allows reassigning several at once.
  6. Check against the phase 1D runbook.
- **Alternatives:** owners who will never have an account → ideas only with admins until the admin changes the owner (the member sees the UC-15 notice).
- **Rules:** `downgrade` deletes accounts, sessions and log (warned in the README).

### UC-19 — Per-user cycles and plannings the owner doesn't see (phase 1B · 1C)
- **Actor:** Member/Admin. Decision 3: each cycle has an owner (`owner_user_id`); sharing comes back with groups.
- **Fixed rule (invariant):** a cycle **only accepts** plannings visible to the **cycle owner**. Applies to everyone, including an admin binding into another person's cycle: `409 "This planning isn't visible to the cycle owner."`
- **When the rule stops holding** (an idea's owner changes, the admin changes the "Cycle owner", an old cycle assigned by majority, a deactivated account), the cycle is **always** delivered filtered by `visible_plannings(user)`:
  - the plannings the user doesn't see appear only as "{n} planning(s) you can't see", with no name or detail;
  - progress and status use only the visible plannings;
  - in the cycle's date 409, invisible conflicts appear as "1 planning you can't see";
  - the cycle owner can "Remove plannings you can't see from this cycle" (unbinds, doesn't delete the plannings);
  - deleting the cycle confirms "This cycle also has {n} planning(s) you can't see. They will be removed from the cycle, not deleted."
- **The other side (my planning in someone else's cycle):** the cycle appears in my Cycle under "Cycles with your plannings", read-only, with name, period, "Owned by {name}" and only my plannings, and the notice "This cycle belongs to {name}. You can only remove your own plannings from it." Action: "Remove my planning from this cycle" with confirmation. If the cycle blocks my planning's date, the 409 cites the cycle's name and offers this same action.
- **Admin:** "Cycle owner" in the detail and in the list; "Unassigned" cycles belong to admins only.

### UC-20 — Anonymize a person (phase 1A · 1C)
- **Goal:** fulfil a request to erase personal data (LGPD) without losing the ideas (decision 9). **Actor:** Admin.
- **Flow:** "Anonymize" → "Anonymize {name}? Their account, sessions and email are removed and their name becomes "Former user #{id}". Ideas, plannings and cycles are kept. This can't be undone." → deletes `app_user` (sessions and tokens in cascade); `owner.name` becomes "Former user #{owner_id}" and the owner is left without an account; their cycles become "Unassigned"; in the `auth_event` rows about them, `ip`, `user_agent` and emails in the details are erased; writes `user_anonymized` (actor = admin, target without identification).
- **Rules:** UC-11 locks (last admin, oneself). The ideas become admin-only until the admin changes the owner. Exporting one's own data: out of scope (section 8).

### UC-21 — Admin maintains owners and categories (phase 1B · 1C)
- **Owners (decision 6):** the Settings → "Owners" tab **disappears for members**; a member only changes their own name in "Profile". The admin creates owners without an account, renames them, links them to accounts and deletes them. **[lock]** deleting an owner with ideas: keeps the current message ("…still linked to one or more ideas"); deleting an owner linked to an account: "This owner is linked to {email}'s account. Delete that account first, or rename the owner instead." The condition only considers `idea.owner_id` (`created_by` became `SET NULL`). Owners created by members before auth become maintained by the admin.
- **Categories (decision 5):** shared; only the admin creates, edits and removes them. For members the Categories tab is read-only, with "Categories are shared by everyone. Only admins can add or change them." (the same sentence appears next to the idea's category field). The current lock on deletion with ideas remains.
- **API:** writes to `/owner` and `/category` by a member → 403.

---

## 4. User stories and acceptance criteria

| ID | Story | UC |
|---|---|---|
| US-01 | As an operator, I want to create the first admin from the server command line, so that nobody else can take over a fresh instance. | UC-01, UC-17 |
| US-02 | As an admin, I want to invite people by link, so that only people I choose get an account, even without email. | UC-02 |
| US-03 | As an invited person, I want to set my own password from the invitation, so that nobody else knows it. | UC-03 |
| US-04 | As a member, I want to sign in with my email and password, so that I reach my own ideas. | UC-04 |
| US-05 | As a member, I want to stay signed in on my own computer, so that I don't type my password every day. | UC-04 |
| US-06 | As a member, I want to sign out here or everywhere, so that nobody uses my session. | UC-05 |
| US-07 | As a member, I want to sign in again without losing what I was typing when my session expires. | UC-06 |
| US-08 | As a member who forgot the password, I want a clear way to get a new one, so that I'm not stuck. | UC-07, UC-08, UC-13 |
| US-09 | As a member, I want to change my password, so that I can replace a weak or leaked one. | UC-09 |
| US-10 | As a member, I want to edit my name and email, so that my data stays correct. | UC-10 |
| US-11 | As an admin, I want to manage users and roles, so that access matches who works here. | UC-11 |
| US-12 | As an admin, I want to deactivate a person who left without losing their ideas. | UC-12 |
| US-13 | As a member, I want my account protected against password guessing. | UC-14 |
| US-14 | As a member, I want to see only my ideas, plannings and cycles, so that my workspace is mine. | UC-15 |
| US-15 | As an admin, I want to see everyone's dashboard and ideas, so that I can follow all the work. | UC-16 |
| US-16 | As an admin, I want to link existing owners to accounts and hand out old cycles, so that people find their old work after the upgrade. | UC-18 |
| US-17 | As an admin, I want a security log, so that I can tell who signed in and who changed access. | SEC-10 |
| US-18 | As a member, I want my cycles to show only what I can see, and to leave someone else's cycle, so that cycles never leak or trap my work. | UC-19 |
| US-19 | As an admin, I want to anonymize a person who asks for their data to be erased, so that we comply without losing ideas. | UC-20 |
| US-20 | As an admin, I want to be the only one who changes owners and categories, so that everyone uses the same lists. | UC-21 |
| US-21 | As an operator, I want the API to refuse cross-site and unauthenticated requests, so that exposing the app is safe. | SEC-05, SEC-12 |

**US-01**
- Given no active admin, When anyone opens the app, Then the "No admin yet" screen shows the `create-admin` command and no data loads.
- Given I run `create-admin` with valid data, Then I can sign in on the web, and `auth_event` has `admin_created` with actor `cli`.

**US-02**
- Given I'm an admin, When I invite "ana@example.com" as Member, Then the list shows her as "Invited" and I see a copyable link once; after 3 days she shows "Invitation expired" and the action is "Create new invitation link".
- Given "carla@example.com" is a deactivated account, When I invite it, Then I see "This email belongs to a deactivated account. Reactivate it instead."
- Given I'm a member, When I call the invite endpoint, Then I get 403 and nothing is created.

**US-03**
- Given a valid invitation, When I set a valid password, Then I'm signed in on the Dashboard and the URL no longer contains the token.
- Given I'm signed in as Bruno in this browser, When I accept Ana's invitation, Then Bruno's session ends first and I end up signed in as Ana.
- Given a used or expired invitation, Then I see "This invitation link is no longer valid. Ask an admin for a new one."

**US-04**
- Given a wrong password or an unknown email, When I sign in, Then I see the same "Incorrect email or password." in both cases.
- Given correct credentials typed as " Ana@Example.com ", Then it works.
- Given I opened `/ideas/7` signed out, When I sign in, Then I return to `/ideas/7`; Given `next=https://evil.example`, Then I go to the Dashboard.

**US-05** (verified on the server, not in the browser)
- Given "Keep me signed in" was checked, When a request comes 6 days after the last one, Then it is accepted; When it comes 8 days after, or 31 days after sign-in, Then it gets 401.
- Given it was unchecked, When a request comes 13 hours after the last one, or 25 hours after sign-in, Then it gets 401.

**US-06**
- Given I signed out, When the old cookie is sent again, Then the request gets 401.
- Given I'm signed in on two devices, When I use "Sign out of all devices" on one, Then the next request on the other gets 401.

**US-07**
- Given unsaved text in the planning form, When my session expires and I save, Then a sign-in modal appears and, after signing in as the same user, my text is still there.
- Given the modal, When I sign in as a different user, Then the app reloads on the Dashboard.

**US-08**
- Given phase 1 (no SMTP), When I open "Forgot password?", Then I see "Password resets are handled by your admin. Ask them for a reset link."
- Given a reset link created 25 hours ago by an admin, Then it is rejected; Given a valid one, When I check it with `token/check` twice, Then it still works.
- Given the same valid token is submitted twice at the same time, Then exactly one succeeds and the other gets the invalid-link message.
- Given a successful reset, Then all my old sessions get 401 and I'm signed in with a new one.

**US-09**
- Given a wrong current password, Then I see "Current password is incorrect." and the attempt counts toward the lockout.
- Given a successful change, Then my other devices get 401, this one doesn't, and a reset link created before the change no longer works.

**US-10**
- Given I change my name, When I open any of my ideas, Then the owner shows the new name.
- Given I change my email without the current password, Then the change is refused; Given an email already in use, Then I see "This email is already in use."
- Given an admin changed my email, When I next sign in, Then I see "Your email was changed by an admin on {date}." once.

**US-11**
- Given I'm the only active admin, When I try to make myself Member or deactivate myself, Then nothing changes and the message explains why.
- Given admins A and B are the only admins, When A demotes B and B demotes A at the same moment, Then one change succeeds and the other gets "There must be at least one active admin."
- Given I make Bruno an admin, When Bruno makes his next request, Then he sees everyone's ideas without signing in again.

**US-12**
- Given Carla is deactivated, When she signs in with the right password, Then she sees "Incorrect email or password."; her sessions and any pending reset link already stopped working.
- Given Carla is deactivated, When an admin opens Ideas with "Everyone", Then Carla's ideas are listed and editable with owner "Carla (deactivated)", and a new idea can't be given to her.
- Given Carla has ideas, When the admin clicks "Delete", Then it is refused with the explanation.

**US-13**
- Given 5 wrong passwords for an email in 15 minutes, When the right password is used, Then it is refused until 15 minutes pass, an admin clicks "Unlock", or the operator runs `cli unlock`.
- Given an email that has no account, When 5 wrong attempts happen, Then the same lockout message appears.
- Given 100 failed attempts from one IP in 15 minutes, Then the next public auth request from that IP gets 429.

**US-14**
- Given I'm a member, When I list ideas, plannings or cycles (also via `/ideas/list` and `/planning/plannings`), Then only my items come back from the API.
- Given idea 42 is someone else's, When I call `GET /ideas/42`, Then I get 404; When I open `/ideas/42`, Then I see "Idea not found".
- Given I own an idea I didn't create, When I change its owner to Bruno, Then I'm warned before saving; Given I created it, Then Bruno and I both keep seeing it.
- Given old ideas without account exist, When I open Ideas, Then I see the notice explaining that admins still hold them.

**US-15**
- Given I'm an admin, When I pick "Only mine" on the Dashboard, Then every card and the calendar count only my items; with "Everyone", all items.

**US-16**
- Given the upgrade on a database with owners "Ana" and "Bruno", When I'm created linked to "Ana", Then the Owners tab shows Ana "Linked to …" and Bruno "No account" with "Invite as user".
- Given Bruno accepts, Then he sees every idea whose owner is Bruno, with plannings and checklists.
- Given an old cycle with 3 of Bruno's plannings and 1 of Ana's, When I run "Assign old cycles", Then the cycle belongs to Bruno and he sees "1 planning you can't see"; a cycle with a tie stays "Unassigned".

**US-17**
- Given an admin created a reset link for Ana, When I open "Security log", Then I see who, for whom and when, and no token, hash or password anywhere.
- Given a log entry, Then there is no edit or delete action and the page says "Security log entries can't be edited or deleted."

**US-18**
- Given my cycle contains a planning I can't see, When I open the cycle (`GET /cycle/{id}`), Then the response has no name, detail or checklist of it, progress counts only my plannings, and the screen shows "1 planning you can't see".
- Given I change my cycle's dates and that hidden planning conflicts, Then the 409 lists it as "1 planning you can't see", without its name.
- Given an admin tries to bind Ana's planning into Bruno's cycle and Bruno can't see it, Then the API answers 409 "This planning isn't visible to the cycle owner."
- Given my planning is in Ana's cycle, When I open Cycle, Then I see it under "Cycles with your plannings", read-only, and "Remove my planning from this cycle" removes only mine.
- Given Ana's cycle blocks my planning's new due date, Then the 409 names Ana's cycle and offers "Remove my planning from this cycle".

**US-19**
- Given Carla asked for erasure, When an admin anonymizes her, Then she can't sign in, her owner reads "Former user #{id}", her ideas still exist for admins, and her log entries have no IP, user agent or email.

**US-20**
- Given I'm a member, Then I don't see the Owners tab, the Categories tab is read-only with the lock sentence, and `POST /category` or `PUT /owner/{id}` gets 403.
- Given an owner linked to an account, When the admin deletes it, Then the API refuses with "…Delete that account first, or rename the owner instead."

**US-21**
- Given `APP_ORIGIN=https://ideas.example.test`, When a POST comes with `Origin: https://evil.example`, or with neither Origin nor Referer, or without `X-Requested-With`, Then it gets 403; from `APP_ORIGIN` it works.
- Given production settings, When `/docs`, `/redoc` or `/openapi.json` is requested, Then it gets 404; any data route without a session gets 401.
- Given any `/auth/*` response, Then it has `Cache-Control: no-store`; Given `index.html` and `/assets/*`, Then they carry the CSP and the other headers of SEC-03.

---

## 5. Visibility rules

**V** view · **C** create · **E** edit · **X** delete · **D** deactivate. A Visitor accesses no entity.

| Entity | Member | Admin |
|---|---|---|
| **Idea** | V/C/E/D on **mine**; picks any active owner. Delete doesn't exist (current lock). | V/C/E/D on all. |
| **Planning / checklist** | V/C/E/X if the idea is visible. | All. |
| **Cycle** | V/C/E/X on **their own**; binds only plannings they see. Someone else's cycle with my planning: read-only and "Remove my planning from this cycle" (UC-19). | All, including "Unassigned"; changes "Cycle owner". |
| **Category** | V. **[lock]** writing (UC-21). | V/C/E/X. |
| **Owner** | V names in the owner field; tab hidden; edits only their own name in "Profile". | V/C/E/X; links to accounts (UC-21). |
| **Dashboard / calendar** | Only with their data (filter in the backend). | "Everyone / Only mine". |
| **Users / Security log** | No. | Users V/C(invite)/E/D/X/anonymize; log V, **[lock]** no editing (US-17). |
| **Own profile** | V/E name, email, password. | Same. |
| **Appearance / Sound** | Per browser. | Same. |

Out of reach → **404**; route forbidden by role → **403**.

---

## 6. Security requirements

| ID | Requirement |
|---|---|
| **SEC-01 Hash** | **Argon2id** (`argon2-cffi`, new dependency): defaults t=3, m=64 MiB, p=4, per-password salt, PHC format; re-hash on login when the parameters change. bcrypt discarded (truncates at 72 bytes, isn't memory-hard). Small server: OWASP minimum m=19 MiB, t=2, p=1. **At most 2 simultaneous hashes per process** (semaphore), counting the fake hash from SEC-09, so that a burst of logins doesn't exhaust memory. |
| **SEC-02 Password** | 12 to 128 characters (OWASP ASVS 4 §2.1.1 minimum); any character, NFKC-normalized; no composition rules nor periodic expiration; rejects the ~10 thousand most common passwords (embedded list), the email, the name and "bankofideas". Messages: "Use at least 12 characters.", "Use at most 128 characters.", "This password is too common. Choose another one.", "Don't use your name or email in the password.", "Passwords don't match." "Show password" and pasting allowed. |
| **SEC-03 Transport and headers** | Outside `localhost`, HTTPS only (TLS on a proxy in front of nginx, with HSTS there). `SESSION_COOKIE_SECURE` (default `true`; `false` only in the dev compose). In nginx, headers in a file included **in each `location`** (the `server`-level `add_header` is not inherited by blocks that have their own): `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`. `/auth/*` responses: `Cache-Control: no-store`. |
| **SEC-04 Session** | httpOnly cookie with the session **in the database**, not a token in `localStorage`: frontend and API are the same origin, httpOnly protects the token from XSS and the session in the database can be revoked instantly. Cookie `boi_session`: 256 random bits, `HttpOnly`, `SameSite=Lax`, `Secure`, `Path=/`; database stores the SHA-256. Regular: session cookie, 12 h idle, **24 h absolute**. "Keep me signed in": 7 days idle, 30 days absolute. `last_seen_at` written at most every 5 min. New token on every login. |
| **SEC-05 CSRF** | `SameSite=Lax` + check of `Origin` (or `Referer`) on every POST/PUT/PATCH/DELETE, including login, against the new variable **`APP_ORIGIN`** (e.g. `https://ideas.example.test`; dev: `http://localhost:5173`) — not against `Host`, which nginx and Vite rewrite. With neither of the two → 403. Mandatory header `X-Requested-With: BankOfIdeas` (set by `api.js`). `APP_ORIGIN` also builds the invite and reset links; the API never derives scheme or host from the request. `CORS_ORIGINS` never `*`. |
| **SEC-06 Limits** | In PostgreSQL (2 processes). Phase 1: per email (UC-14) and per IP (100/15 min on the public auth routes). In 1.1, "Forgot password" gets 3/h per email. |
| **SEC-07 Tokens** | 256 bits (`secrets.token_urlsafe(32)`), database stores the SHA-256; one active per user and purpose. Atomic consumption: `UPDATE … SET used_at = now() WHERE token_hash = … AND used_at IS NULL AND expires_at > now() RETURNING …`; `token/check` never consumes. Validity: invite 72 h, admin reset 24 h, CLI reset 1 h (1.1: email reset 30 min). Token in the fragment (`#token=`), read and erased from the address bar, sent by POST. Pending tokens are revoked by: using a reset, changing the password, changing the email, deactivating or anonymizing the account. |
| **SEC-08 Real IP** | The app's nginx sends **a single value** in `X-Forwarded-For` (`$remote_addr`, overwriting, never appending); with a TLS proxy in front, nginx computes `$remote_addr` with `set_real_ip_from <proxy>` + `real_ip_header X-Forwarded-For`. The API uses `FORWARDED_ALLOW_IPS="*"` (safe because in production the API publishes no port) and never trusts the first value of a list. At startup, if the IP seen is the proxy's own, the API writes a warning to the log ("client IP is the proxy; per-IP limits apply to everyone"). Prerequisite of phase 1D. |
| **SEC-09 Don't reveal existence** | Login, lockout, invalid token and (1.1) "Forgot password" have the same message and timing for an existing, nonexistent, deactivated or only-invited account (fake hash for a nonexistent email). Data item out of reach → 404. |
| **SEC-10 Security log** | `auth_event` (`at`, `event`, `actor_user_id`, `target_user_id`, `ip`, truncated `user_agent`, `details` JSON). Events: `admin_created`, `login_success`, `login_failure`, `lockout`, `account_unlocked`, `logout`, `logout_all`, `password_changed`, `reset_link_created`, `password_reset_completed`, `invite_created`, `invite_accepted`, `user_updated`, `email_changed`, `user_role_changed`, `owner_linked`, `user_deactivated`, `user_reactivated`, `user_deleted`, `user_anonymized`, `cycles_assigned`. Never password, token or hash; email of a failed login only if the account exists. Only the admin sees it (Settings → Users → "Security log"). Retention 365 days (`AUTH_LOG_RETENTION_DAYS`), deleted by the cleanup from section 2. |
| **SEC-11 Responses** | Nothing returns `password_hash`, tokens or other people's sessions. API errors in English. |
| **SEC-12 Surface** | Session required by an app-level dependency; explicit exceptions: `GET /health`, `GET /auth/status`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/token/check`, `POST /auth/accept-invite`, `POST /auth/reset-password`. `GET /` starts requiring a session. In production, `docs_url`, `redoc_url` and `openapi_url` turned off. |

**New routes:** `GET /auth/status`, `POST /auth/login`, `/logout`, `/logout-all`, `GET|PUT /auth/me`, `POST /auth/me/password`, `POST /auth/token/check`, `/accept-invite`, `/reset-password`; admin: `GET|POST /users`, `PUT|DELETE /users/{id}`, `POST /users/{id}/deactivate|reactivate|anonymize|reset-link|invite-link|unlock`, `GET /auth-events`, `POST /cycle/assign-unowned`; member: `DELETE /cycle/{id}/unbind/{planning_id}` starts accepting one's own planning in someone else's cycle. Lists: `?scope=all|mine` (admin only). 1.1: `POST /auth/forgot-password`.
**New screens:** `/login`, `/accept-invite`, `/forgot-password`, `/reset-password`, "No admin yet"; "Profile" and "Users" tabs (with "Security log"); user menu in the Topbar and in the mobile bar.

---

## 7. Decisions

### Decided (accepted on 2026-11-30)

| # | Decision | Choice | Where |
|---|---|---|---|
| 1 (D-02) | Sign-up | By admin invite only; configurable self-sign-up is left for later. | UC-02 |
| 2 (R-31) | First admin | Only through the CLI `create-admin`; no web setup. | UC-01 |
| 3 (D-04) | Cycles | Per user, with the UC-19 rule. | UC-19 |
| 4 (D-01) | Member sets another owner | Yes; the idea is visible to whoever created it and to the owner. | UC-15 |
| 5 (D-03) | Categories | Shared; writing by the admin only. | UC-21 |
| 6 (R-13) | Owners tab | Admin only; a member edits their own name in "Profile". | UC-21 |
| 7 (D-05/D-06) | Email | Phase 1 without email (admin link + CLI); optional SMTP in 1.1. No queue of reset requests. | UC-07, UC-13 |
| 8 (D-11) | Login identifier | Email only. | UC-04 |
| 9 (R-14) | Data erasure | Admin "Anonymize" in phase 1. | UC-20 |
| 10 | Current owners → accounts | The admin links each owner to an account (screen or CLI). | UC-18 |
| — (D-07, D-08) | Transfer data; `idea.created_by` column | Both in 1.1 (`docs/accounts-and-login/03-phased-plan-and-decisions.md` §4). | section 8 |

### Open (they don't block phase 1; the defaults apply until the owner decides)

| # | Question | Options | Default adopted |
|---|---|---|---|
| D-09 | Record admin edits to other people's data? | (a) no; (b) yes, in `auth_event`. | (a); revisit together with the idea history of Stage 3. |
| D-10 | Session durations. | Those from SEC-04, or shorter for shared computers. | SEC-04, adjustable via `SESSION_IDLE_HOURS`, `SESSION_ABSOLUTE_HOURS`, `SESSION_PERSISTENT_DAYS`. |
| D-12 | Accept that an admin, with "Create reset link", can sign in as anyone? | (a) accept, with a notice to the account holder on the next login; (b) require the account holder to confirm through another channel (only possible with email, 1.1). | (a): internal app, the admin already sees and edits everything; the notice and the log make the use visible. |

---

## 8. Out of scope for now

- **Groups/teams (future).** Path left open by: visibility concentrated in `visible_*(user)` (groups become one more `OR`); role as an enum (`team_lead` later); cycle with an owner, which can become owner **or** team. Planned design: `team`, `team_member(team_id, user_id, role)`, nullable `idea.team_id` and `cycle.team_id`. Shared cycles come back here.
- **1.1:** SMTP (self-service "Forgot password?", invite by email), transfer a person's data to another before deleting, remove `idea.created_by`.
- **Future:** SSO (a null `password_hash` already allows accounts without a local password), 2FA, formal "sign in as", sharing an idea with a specific person, exporting one's own data, a member deleting their own account, confirming an email change by email, per-user appearance preferences, not blocking login from a browser with a recent session, welcome tour (`docs/tours-and-help/`).

---

## 9. Implementation impact

- `backend/requirements.txt`: `argon2-cffi`.
- New variables: `APP_ORIGIN`, `SESSION_COOKIE_SECURE`, `FORWARDED_ALLOW_IPS`, `AUTH_SECRET_KEY` (HMAC key for `login_attempt`; the API doesn't start in production without it), optional `SESSION_*` and `AUTH_LOG_RETENTION_DAYS`. They go into the example `.env`, the README and the warning in `docker-compose.prod.yml`.
- The 79 backend tests get admin and member client fixtures; new tests cover the criteria in section 4.
- `database/schema.sql` remains the base (`0001_baseline`); everything new comes in through Alembic.
- Dev: no password in `database/seeds.sql`. Test accounts are created by a bootstrap script that calls `cli create-admin` (emails `@example.test`). If it ever goes into the seed, header "DEV ONLY — never load in a real instance".

---

## 10. Review traceability

| Finding | Severity | Resolution |
|---|---|---|
| R-01 | high | Web setup removed; first admin only through the CLI (UC-01, decision 2). |
| R-02 | high | Invariant + mandatory filter + "planning you can't see" in the cycle, in the progress and in the 409; removal of the invisible ones; confirmed deletion (UC-19, US-18). |
| R-03 | medium | FK `idea.created_by` with `ON DELETE SET NULL` (section 2, UC-18); owner deletion condition only by `owner_id` (UC-21). |
| R-04 | medium | `APP_ORIGIN` in the origin check and in the links (SEC-05, section 9); criterion in US-21. |
| R-05 | low | Single-value `X-Forwarded-For`, `real_ip` with TLS proxy, `FORWARDED_ALLOW_IPS="*"`, scheme/host coming from `APP_ORIGIN` (SEC-08, SEC-05). |
| R-06 | low | Route inventory (section 0); auth at the app level with exceptions, docs turned off, filter in the service (SEC-12, UC-15); criterion in US-14 and US-21. |
| R-07 | low | Existing `NotFoundMessage` kept; `/cycle/:cycleId` route corrected (section 0, UC-15, US-14). |
| R-08 | low | No password in the seed; bootstrap through the CLI; "DEV ONLY" header if needed (section 9). |
| R-09 | high | Old cycles stay "Unassigned" and "Assign old cycles" applies the majority rule after the links; "Cycle owner" in the list; read-only notice (UC-18, UC-19, US-16). |
| R-10 | medium | "Remove my planning from this cycle" and a 409 that offers the action (UC-19, US-18). |
| R-11 | medium | `SELECT … FOR UPDATE`; self-deactivation/deletion/anonymization blocked (UC-11, US-11). |
| R-12 | medium | `cli unlock` (UC-14, UC-17, US-13). Not blocking a browser with a recent session: future (section 8), the CLI already covers the single admin. |
| R-13 | medium | Owners tab admin only, lock sentence on the owner field, old owners pass to the admin (UC-21, UC-15, US-20; decision 6). |
| R-14 | medium | "Anonymize" (UC-20, US-19; decision 9); data export as future (section 8). |
| R-15 | medium | Fixed notice for members while there are old ideas without an account (UC-15, US-14). |
| R-16 | low | "Invitation expired", "Create new invitation link", invite for a deactivated account, previous session ended on accepting (UC-02, UC-03, US-02, US-03). |
| R-17 | low | Email change revokes tokens, masked `email_changed` and account notice on the next login (UC-10, UC-11, UC-04, SEC-07, US-10). |
| R-18 | low | Without a setup screen, the owner list isn't exposed; the CLI lists only owners without an account (UC-01). |
| R-19 | medium | New criteria: CSRF and surface (US-21), cookie after "Sign out" (US-06), 429 per IP (US-13), parallel token and `check` without consumption (US-08), deactivation revokes tokens (US-12), duplicate email (US-10), last-admin race (US-11), cycles (US-18). Setup code criterion removed together with the flow. |
| R-20 | low | Session criteria verified on the server; 24 h absolute for the regular session (US-05, SEC-04). |
| R-21 | low | Invite and reset start a session, with a single justification (UC-03, UC-08). |
| R-22 | low | Another account in the modal reloads the app; email coming from the last `/auth/me` in memory (UC-06, US-07). |
| R-23 | low | Minimum of 12 based on OWASP ASVS (not on NIST); message for the maximum (SEC-02). |
| R-24 | medium | Headers included in each `location`, CSP, `no-store`, HSTS on the TLS proxy (SEC-03, US-21). |
| R-25 | medium | High per-IP limit (100), log warning when the IP seen is the proxy's, real IP as a prerequisite of 1D (UC-14, SEC-08). |
| R-26 | low | Atomic consumption, `check` without consumption, password change revokes resets, fragment erased (SEC-07, UC-03, UC-08, UC-09, US-08, US-09). |
| R-27 | low | Declared risk (D-12) and notice to the account holder on the next login (UC-13, UC-04). |
| R-28 | low | Semaphore of 2 hashes per process (SEC-01); `argon2-cffi` in the impact (section 9). |
| R-29 | low | Index on `lower(email)`, `CHECK`s, partial index for the active token, HMAC with `AUTH_SECRET_KEY`, cleanup without a scheduler (section 2); server-side block of a deactivated owner on a new idea (UC-12). |
| R-30 | low | No "transfer" promise; single term "deactivated"; owner lock with what to do; lockout with "Try again later" (UC-12, UC-21, UC-14). |
| R-31 | low | Adopted: single CLI (decision 2, UC-01). |
| R-32 | low | Selector only "Everyone / Only mine" (UC-16); limits reduced to email + IP in phase 1 (SEC-06); minimal view of someone else's cycle with removal (UC-19). Session modal kept: the existing guard doesn't prevent loss on the redirect (UC-06). |
