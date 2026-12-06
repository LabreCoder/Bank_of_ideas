# Review — `docs/accounts-and-login/01-use-case-specification.md`

> Independent review, 2026-11-30. Statements about the current state checked in `backend/app/{models,routes,services,schemas,main.py}`, `database/schema.sql`, `database/seeds.sql`, `backend/Dockerfile`, `docker-compose*.yml`, `frontend/nginx.conf`, `frontend/vite.config.js`, `frontend/src/services/api.js` and frontend pages.
> Severity: **high** = blocks operation or breaks privacy/the coherence rule; **medium** = needs to be decided before planning; **low** = wording fix, detail or improvement.

---

## Findings

### Fidelity to the code

**R-01 — high — UC-01 (setup code), section 0 "Production"**
The setup code "is valid until it is used or the API restarts" and is generated "on startup". In production uvicorn runs with `--workers 2` (Dockerfile/`docker-compose.prod.yml`): each process runs the startup and generates **its own** code in memory; the log shows two codes and each request lands on a random worker, so the right code is refused ~50% of the time (and the setup limit of 10 attempts/15 min ends up being used up). In dev, `--reload` generates a new code on every saved file.
**Fix:** keep the code in the database (hash in `auth_token`, purpose `setup`, created once with `INSERT … ON CONFLICT DO NOTHING`/advisory lock) or eliminate the web flow and use only the CLI `create-admin` (see R-27).

**R-02 — high — Section 0 "Cycles", section 5 (Cycle), D-04, UC-16**
The document handles the case "another person's cycle with my planning", but not the reverse: **my cycle containing a planning I don't see**. This happens through paths the document itself allows: the admin "binds any planning to any cycle" (UC-16), an idea's owner changes (D-01 b, UC-15) or the admin reassigns the owner. In the current code:
- `CycleResponse.plannings` embeds the full `PlanningResponse` (details, checklist, `idea.owner`) → direct leak;
- `_compute_progress`/`_compute_cycle_status` count all plannings;
- `find_planning_conflicts` (editing the cycle's dates) returns the `idea_name` of other people's plannings in the 409;
- `delete_cycle` and `unbind_planning_from_cycle` unbind someone else's planning without warning.
**Fix:** define an explicit invariant ("a cycle only contains plannings visible to the cycle owner" — and what happens when it stops holding) or always serialize/filter cycles by `visible_plannings(user)` and list the invisible conflicts as "1 planning you can't see". Write the corresponding UC and an acceptance criterion.

**R-03 — medium — UC-12 "Delete", visibility (Owner), D-08**
`idea.created_by` is an FK to `owner` (schema.sql line 39, without `ON DELETE`). After an idea's owner changes, the old owner is still referenced by `created_by`, and `delete_owner` responds 409 "still linked to one or more ideas" even with no visible idea with that owner. The document keeps the column "unused" until D-08 and promises that, when deleting an account, "the owner … can be removed in the Owners tab" — it won't always be possible.
**Fix:** in `0004_auth`, make the FK `ON DELETE SET NULL` (or clear `created_by` before deleting the owner); the UC-12 condition "owner with no ideas" must consider `owner_id` **and** `created_by`.

**R-04 — medium — SEC-05 (CSRF), section 9**
"Origin must match the host or `CORS_ORIGINS`": the host almost never matches. nginx sends `Host $host` (without port) while `Origin` is `http://localhost:8080`; Vite uses `changeOrigin: true` and rewrites the Host to `api:8000`. In practice everything depends on `CORS_ORIGINS`, whose production default is `http://localhost:8080,http://127.0.0.1:8080`: behind a TLS proxy with its own domain, **every POST/PUT/DELETE (including login) gets 403** until someone remembers to change the variable, and the temptation will be to set a loose value.
**Fix:** an explicit variable (`APP_ORIGIN`/`TRUSTED_ORIGINS`), used for the Origin check and to build links; include it in the list in section 9 and in the compose warning; acceptance criterion "POST with a foreign Origin → 403".

**R-05 — low — SEC-08, `frontend/nginx.conf`**
The statement about `FORWARDED_ALLOW_IPS` (default 127.0.0.1) is correct. Two details are missing: (a) the compose network has no fixed subnet — uvicorn 0.47 accepts CIDR, but you need to fix `ipam.subnet` in the compose or use `*` (safe in production because the API publishes no port); (b) nginx overwrites `X-Forwarded-Proto $scheme` with `http` when TLS terminates at an external proxy, so the API never sees `https` (matters for building links or for any logic based on `request.url`). Use the rightmost trusted IP, never the first one in `X-Forwarded-For`.

**R-06 — low — Section 0 "Authentication", section 6 "New routes"**
Missing from the inventory: the old routes `GET /ideas/list`, `/owner/owners`, `/planning/plannings` (deprecated aliases — the filter needs to be in the service, not only in the route), `GET /` and, above all, FastAPI's `/docs`, `/redoc` and `/openapi.json`, which would remain public.
**Fix:** list them explicitly; turn off docs in production (`docs_url=None`) or require a session. Apply the auth dependency at the router/app level, with a list of exceptions.

**R-07 — low — UC-15, US-14**
The idea/planning/cycle detail does **not** call `GET /ideas/{id}`: the pages load the list and do `ideas.find(...)` (`pages/Ideas.jsx:52`, `Cycles.jsx:93`); someone else's item simply isn't in the list and falls into the current `NotFoundMessage` ("Idea not found", "Planning not found"). The proposed new text ("We couldn't find this item…") diverges from the existing one. Also: the real routes are `/cycle/:cycleId`, not `/cycles`.
**Fix:** decide whether the generic 404 replaces the existing `NotFoundMessage`s; the US-14 criterion remains valid for the API.

**R-08 — low — Section 9 (seeds)**
`database/seeds.sql` is not mounted in any compose (commented-out line) and is plain SQL: a test account requires pasting a literal Argon2 hash. A known password in a versioned file is a risk if someone loads the seed into a real instance (the HANDOFF records that it was already loaded by hand into the local database).
**Fix:** in dev, use the CLI `create-admin` in a bootstrap script; if it stays in the seed, a "DEV ONLY" header and an account with an `@example.test` email.

### Completeness

**R-09 — high — UC-18 step 5, section 5 (Cycle)**
In the migration, **all** existing cycles go to the first admin. Result for each member on the first login: all the cycles they worked on become "someone else's", read-only; they can no longer rename, change dates, bind or unbind; and since the date rules still apply, `due_date` changes to their own plannings can be blocked by a cycle they can't edit. This breaks the coherence rule for almost all cycle data.
**Fix:** assign each old cycle to the user who owns the majority of the bound plannings (tie/no account → admin), offer the admin a bulk assignment screen ("Cycle owner" in the list, not only in the detail) and show the member a notice explaining why a cycle is read-only and whom to ask.

**R-10 — medium — Section 5 (Cycle, reading someone else's cycle)**
Even outside the migration, a member with a planning inside someone else's cycle is stuck: they can't unbind their own planning, and the cycle can block its date (409). If the cycle owner is deactivated (UC-12), nobody but the admin can unlock it.
**Fix:** allow the member "Remove my planning from this cycle" (unbind of their own planning) in someone else's cycle, with confirmation; the planning's 409 must cite the cycle and offer this action.

**R-11 — medium — UC-11 (last admin)**
The lock "There must be at least one active admin" is described, but without concurrency: two admins demoting/deactivating each other at the same time leave zero admins. Also, the UC only forbids changing one's own **role**; it doesn't say whether the admin can deactivate/delete themselves (when not the last one).
**Fix:** check inside the transaction with `SELECT … FOR UPDATE` on the active admins; explicit rule for self-deactivation/self-deletion (block from the list, like the role); acceptance criterion for the race.

**R-12 — medium — UC-14, UC-17**
Anyone who can reach the login can lock the admin out for 15 min, indefinitely (5 attempts every 15 min). With a single admin, they can't click "Unlock" on themselves, and the CLI only has `create-admin` and `reset-link` (the reset also unlocks, but forces a password change).
**Fix:** add `cli unlock --email` and document it; consider not locking the login coming from a browser with a recent valid session (optional).

**R-13 — medium — Section 5 (Owner), D-01, screens**
The Settings → "Owners" tab exists today and allows creating, renaming and deleting any owner. The document says a member "sees names" and "edits only their own name via Profile", but doesn't say: whether the tab disappears for members, whether they can create an owner without an account for an idea (D-01 b suggests yes, the table suggests no), nor what happens to owners they themselves created and can now no longer edit/remove.
**Fix:** decide and write the lock with text ("Owners are managed by admins. Ask an admin to add or rename a person.") and list the tab in the screens section.

**R-14 — medium — UC-10, UC-12, section 8 (deleting one's own data)**
In phase 1 no account with data can be deleted (transfer is D-07, phase 1.1) and a member doesn't delete their own account. Name and email of whoever left stay forever; `auth_event` keeps IP/user-agent for 365 days. For a Brazilian company, an erasure request (LGPD) has no path.
**Fix:** a cheap "Anonymize" option for the admin (renames the owner to "Former user #id", deletes `app_user`, sessions and tokens, keeps the ideas) or explicitly state that it is left for 1.1 with the justification. Exporting one's own data can stay out, but must appear in section 8.

**R-15 — medium — UC-18 "Alternatives", UC-15**
Old ideas whose owner has no account are visible only to admins. Before, everyone saw everything; on the first login a member may find almost empty lists with no explanation (the "No account" badge only appears for admins).
**Fix:** empty state/notice for members ("You see ideas you created or own. Ideas from before accounts existed are visible to admins until they're assigned to you."), and an acceptance criterion.

**R-16 — low — UC-02/UC-11 (invites)**
Missing: "Invitation expired" status in the list (today it stays "Invited" forever); "Create reset link" for an only-invited account (should become "Create new invitation link"); invite to the email of a **deactivated** account (point to "Reactivate" instead of "already exists"); accepting an invite with another account already signed in in the same browser (end the current session first).

**R-17 — low — UC-10/UC-11 (email change)**
An email change by the admin doesn't ask for a password nor notify the user; no change (by the user or by the admin) invalidates pending reset tokens. Suggestion: changing the email revokes pending tokens and writes a specific event (`email_changed`, with before/after masked).

**R-18 — low — UC-01 step 4**
"Which owner are you?" lists all owners. The order must ensure that the list is loaded only **after** the setup code has been validated; otherwise the public screen exposes the names. Also exclude owners already linked.

### Internal coherence and acceptance criteria

**R-19 — medium — Section 4 (criteria)**
Several security requirements and alternative flows have no testable criterion: CSRF (POST with a foreign Origin/without header → 403), cookie reused after "Sign out" → 401 (US-06 only covers "all devices"), per-IP limit → 429, reset token used twice in parallel → only one wins, deactivation revoking pending tokens, setup code invalid after use/restart, duplicate email in Profile, last-admin lock under a race (R-11), cycle rule (R-02/R-10).
**Fix:** add one Given/When/Then criterion per item; the tests are what pin down the design.

**R-20 — low — US-05, SEC-04**
"When I close the browser, Then I must sign in again" is not reliably testable: Chrome/Edge with "continue where you left off" restore session cookies. And the non-persistent session only has an idle timeout (12 h), no absolute one — with daily use it never expires.
**Fix:** criterion in server terms ("after 12 h without use, the next request gets 401") and an absolute limit for the regular session too (e.g. 24 h).

**R-21 — low — UC-03 × UC-08**
UC-08 doesn't start a session "to prevent a leaked link from becoming direct access", but UC-03 starts a session on accepting the invite, which is equally a link. The justification doesn't hold for both; pick one behaviour or justify the difference.

**R-22 — low — UC-06 (expired-session modal)**
Nothing prevents signing in to the modal with **another** account; the open form and the loaded IDs would belong to the previous user. If `user.id` changes after the login in the modal, reload the app. Also: the modal pre-fills the email — say where it comes from (cache of `/auth/me`).

**R-23 — low — SEC-02**
Cites NIST SP 800-63B but adopts a minimum of 12; revision 4 of NIST asks for 15 for a password as the single factor. Either cite OWASP as the basis for 12, or raise it to 15. The maximum-length message is missing ("Use at most 128 characters.").

### Security

**R-24 — medium — SEC-03 (headers), `frontend/nginx.conf`**
The proposed headers are right, but in the current nginx `location /` and `location /assets/` already have `add_header`; `add_header` directives at the `server` level **are not inherited** by blocks that define their own — the headers would vanish precisely on `index.html`. CSP is also missing: httpOnly prevents reading the cookie, but an XSS still acts as the user (`api.js` injects the anti-CSRF header). The frontend loads nothing external, so `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'` is cheap. `/auth/*` responses with `Cache-Control: no-store`.
**Fix:** include the headers via `include` in each `location` (or repeat them), add CSP and `no-store`; HSTS on the TLS proxy.

**R-25 — medium — SEC-06, SEC-08**
If the real IP isn't configured (today's default: the API sees nginx's IP), the "30 failures/15 min per IP" limit becomes **a global limit**: 30 wrong passwords from anyone block everyone's login. The same happens in a company behind NAT.
**Fix:** detect and write to the log at startup when all IPs are private/equal to the proxy's; make the per-IP limit higher or a progressive delay instead of a lockout; document it as a production prerequisite.

**R-26 — low — SEC-07, UC-08, UC-09**
Well designed (256 bits, only SHA-256 in the database, single use, fragment + POST). Missing: atomic consumption (`UPDATE … SET used_at = now() WHERE used_at IS NULL AND expires_at > now() RETURNING`), `token/check` never consuming, changing the password (UC-09) invalidating pending resets, and the frontend removing the fragment from the address bar (`history.replaceState`) right after reading the token.

**R-27 — low — UC-13 (reset link by the admin)**
An admin can generate a reset link and use it themselves, taking over anyone's account (including another admin's) — in practice a "sign in as", which the document says is out of scope. Acceptable in an internal app, but it must be declared as an accepted risk, and the user should see on the next login "Your password was reset on {date}." (the event already exists).

**R-28 — low — SEC-01**
Argon2id with the argon2-cffi defaults (t=3, m=64 MiB, p=4) is correct. But 64 MiB × simultaneous hashes (2 workers × Starlette threadpool, + fake hash for a nonexistent email) allows exhausting RAM with a burst of logins. Limit concurrent hashes per process (semaphore of 2–4). `argon2-cffi` is not yet in `requirements.txt` (remember it in the impact).

**R-29 — low — Section 2 (model)**
Details for the planning: unique index on `lower(email)` (or `citext`), `CHECK` on `role`/`purpose`, partial unique index "one active token per user and purpose", retention/cleanup of expired `login_attempt` and `user_session` (there is no scheduler in the app — say when it runs), and `identifier_key` as HMAC (plain SHA-256 of an email is reversible by dictionary). Block on the server (not only in the list) choosing the owner of a deactivated account for a new idea.

### Interface texts

**R-30 — low — UC-12, section 5**
- "…or transfer their data first." promises an action that doesn't exist in phase 1 (D-07 is 1.1). Remove until it exists.
- "{name} (inactive)" on ideas × status "Deactivated" in the user list: use a single term ("Deactivated").
- "This owner is linked to {email}'s account." doesn't say what to do; add "Delete that account first, or rename the owner instead."
- "Too many failed attempts. Try again in 15 minutes…" is fixed even when 2 minutes are left; "Try again later" or the actual time.
- The rest is consistent (Sign in/Sign out, Deactivate/Reactivate, "Incorrect email or password.") and doesn't reveal whether an account exists.

### Scope

**R-31 — low — UC-01 × UC-17**
Two paths to create the first admin (setup code on the web and CLI). The CLI already solves it, is required anyway for recovery and doesn't have the R-01 problem. Suggestion: phase 1 with CLI only (`create-admin`) and a screen "No admin yet. Run `docker compose exec api python -m cli create-admin`." Linking to an existing owner becomes an interactive CLI question or the Owners tab later.

**R-32 — low — UC-16, SEC-06, UC-06**
Candidates for simplification without real loss: the "Show: … / {person}" selector ("Everyone / Only mine" is enough; per-person filtering already exists in the lists via owner); four distinct limits (login per email + per IP are enough in phase 1; forgot-password only exists with SMTP, 1.1); "read-only" view of someone else's cycle (if R-10 allows unbinding, the view can be minimal). The expired-session modal is worth it, but becomes cheaper with long sessions + the `useUnsavedChangesGuard` that already exists.

---

## What is good

- Section 0 is, overall, faithful: owner only `id`+`name` without uniqueness, `created_by` copying `owner_id`, ideas without deletion, planning 1:1, global cycles with status/progress/conflicts over all plannings, dashboard computed in the browser from the four lists, `--workers 2 --proxy-headers`, nginx stripping `/api`, `allow_credentials=True`, Appearance/Sound in `localStorage`, 79 tests.
- Core security choices right for the context: httpOnly cookie + session in the database (revocable), only token hashes in the database, tokens in the fragment, Argon2id, password policy without composition rules, generic messages with a fake hash to equalize timing, 404 for someone else's item, limits in PostgreSQL because of the 2 workers, no password visible to the admin, CLI without a password as an argument.
- Working without SMTP (admin link + CLI) is the right design for self-hosted.
- Visibility concentrated in `visible_*(user)` in the backend prepares groups well without creating tables now.
- Locks marked with screen text, following the coherence rule; deactivating instead of deleting an account preserves the data.
- Open decisions well delimited, with recommendation and cost.

## Final recommendation

**Needs adjustments before planning.** First resolve the three high ones — R-01 (setup code with 2 workers; or adopt R-31), R-02 and R-09 (cycle rule: invisible planning in one's own cycle and migration of the old cycles) — together with R-10, R-04 and R-19 (security acceptance criteria). The others are adjustments that fit into the implementation plan itself.
