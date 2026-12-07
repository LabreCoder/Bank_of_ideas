# Decisions not adopted — Bank of Ideas (since `c948063`)

> Everything that was considered and is **not** in the code today, or is still awaiting a decision. What was done is in `docs/02-change-history.md`.
> **Status:** **rejected** (the user or the analysis declined it) · **replaced** (done and later swapped, or swapped before it existed) · **out of scope** (deliberately postponed to a future phase) · **pending** (awaiting a user decision) · **not fixed** (problem recorded and left as is) · **not done** (a verification that could not be done).
> When the source does not say why, it says "reason not recorded". Doc paths are relative to `docs/`. Compiled on 2026-12-06.

---

## 1. Visual and redesign

| What | Status | Why / what replaced it | Source |
|---|---|---|---|
| **UX01** — Fraunces + Plus Jakarta (Google Fonts), gradient text, "aurora" background, pill buttons with glow, elevated cards, greeting with `animate-ping`, large `PageHeader` | rejected | Rejected by the user. The exact reason was not recorded: the plan says the strong aesthetic layer is "what probably displeased", and the question "What bothered you most about UX01?" got no recorded answer. UX01's accessibility was reused in Stage 1. Branch `design/ux-refresh` (`f468cf5`) kept as a "parts box", never publish | `visual-redesign/01-plan-and-stage1-execution.md` §1.1, §5; `01-handoff.md` §2 |
| UX01's Ctrl/Cmd+K command palette and `Icon` component | pending (no decision) | "To be decided according to the new direction"; never decided or implemented. The bottom bar and text size, from the same group, were adopted | `01-plan-…` §1.2, §5.4 |
| Plan in Phases 1–6 with a moodboard and 4 agents (`design-researcher`, `design-system-architect`, `ui-implementer`, `ui-reviewer`) | replaced | The actual path was Stage 1 → Stage 2 proposal → prototype. The 4 agents were never created (the ones created were `responsive-auditor` and `coherence-auditor`); `visual-redesign/references.md` never existed. Reason not recorded | `01-plan-…` §2, §4 |
| 3 directions "Calm workspace / Idea notebook / Living dashboard" | replaced | By the Stage 2 proposal ("the table stays as history") | `01-plan-…` §3 |
| Variations A (Work notebook, the recommended one), B (Calm dashboard) and C (Paper) on their own | replaced | User preferred B on the Dashboard, but B's list was weak in Ideas; A was better for cards → **Hybrid (B+A)**. C never chosen | `visual-redesign/02-stage2-proposal.md` §2; `01-handoff.md` §4.3 |
| `StageIndicator` component (4 segments + label) | replaced | Implemented in another form: `StageChip`, `StageMeter`, `StageGlyph` (`ui/Stage.jsx`) | `02-stage2-proposal.md` §3 |
| Curate/reduce the 10 themes (yellow and stone weak in contrast) | rejected | User decision on 2026-11-28: "the 10 accent colors stay" | `01-plan-…` Phase 3; `02-stage2-proposal.md` §4; `01-handoff.md` §4.3 |
| Automatic category color ("not a user field", prototype v6 rule) | replaced | Within Stage 2 itself, by the user-chosen color (`cf4437a`, migration `0003`) | `01-handoff.md` §4.3 |
| Light shadow on cards/blocks in light mode | rejected | "The user rejected blocks with shadow; wants a rhythm of lines" → `.rule-sections`, `.rule-cols`, `.section-rule` | `01-handoff.md` §4.3 |
| Hamburger menu; KPI strip on the Dashboard (`KpiStrip`); cycle modals (`CycleDetailModal/View/EditView/TimelineCard`, `utils/cyclePlanningGroup.js`) | replaced | By `MobileTabBar`, the new Dashboard order and the `/cycle/:id` page. `KpiStrip.jsx` is still in the repository, unused | `01-handoff.md` §4.3 |
| `Pizza`/`Radar` charts and `DashboardStats` | replaced | Removed by the owner in the Dashboard rework (`5f0a54c`). Reason not recorded | `5f0a54c` |
| Idea deletion (DELETE, blocked if there is a planning) | rejected | Decision of 2026-11-28: ideas stay **without deletion**, only Deactivate, with a sentence explaining it (deliberate lock) | `01-handoff.md` §4.3 |
| #11 "Inviting empty state" with clickable suggestions ("+ video series") | partly replaced | There are no clickable suggestions; the tour's "empty states that teach" cover the empty case. Reason not recorded | `01-handoff.md` §4.3; `tours-and-help/04-plan-and-execution.md` §8 |
| Ideas #3 (forgotten), #4 (one-gesture capture), #7 (focus mode), #8 (constellation), #9 (weekly review) | pending (Stage 3) | They are features: #3 and #9 need `updated_at`/history; #4 requires a default owner (`owner_id` mandatory); #7 is a flow; #8 needs a relation table. Decision "postponed until after testing" | `02-stage2-proposal.md` §3; `01-handoff.md` §4.3–4.4 |
| Swiping between modules on the phone (ignoring gestures at the edges) | pending | "Left for later (the bottom bar is the main path)"; demonstrated only in the prototype | `01-handoff.md` §4.3–4.4 |
| 44 px touch targets | pending | They change the visual; never applied (the bottom bar already has 52 px) | `01-plan-…` "Not done yet"; `01-handoff.md` §4.4 |
| Separator lines in other places; category colors in the full calendar; lines in dark mode too | pending | Stage 2 optionals; "the user was going to list" the places | `01-handoff.md` §4.3–4.4 |
| Final review of Stage 2 (step 2.5: contrast in the 20 combinations, keyboard, screen reader on the mosaic and the calendar) | pending | No record of it having been done | `02-stage2-proposal.md` §4; `01-handoff.md` §4.4 |
| Fix "Bank of Ide…" truncated at 320 px | rejected | "Not fixed, user decision" | `01-handoff.md` §6 (2026-11-30) |
| Split the Stage 1 commit into 2–3 | rejected | A single `frontend/` commit, because the changes were mixed in the same files | `01-handoff.md` §4.2 |
| Claude Code `PreToolUse` hook blocking commits with the corporate e-mail | replaced | By global git hooks (`~/.githooks`) + empty `attribution` | `01-plan-…` §0; `01-handoff.md` §1 |

## 2. Frontend and the "handoff-001" backlog

| What | Status | Why / what replaced it | Source |
|---|---|---|---|
| Lo-fi track from an external CDN (`cdn.pixabay.com`) | rejected | Removed in C02. The commit only says it was an external MP3; reason not recorded beyond that | `4ba6f72` |
| `recharts` | rejected | "Not used" | `7ef2c6e` |
| D09 UI (`CycleEditView` with a single Save) and 409 conflicts in `CycleDetailModal` (B03) | replaced | The behavior moved to `CycleDetailPage` in Stage 2; the components were deleted | `6b418d1`, `1fcd87d`; `01-handoff.md` §4.3 |
| Full D05 (interface language) | replaced | The commit left the language as "DECISÃO PENDENTE" (PENDING DECISION); later the interface was fixed in English. What else was missing from D05 is not recorded | `a27257a`; `accounts-and-login/03-phased-plan-and-decisions.md` (header) |
| Backlog code A01 | — | There is no commit or record. The report that defined the A/B/C/D/E/X codes is not in the repository | — |
| Size limits on fields other than `idea.name` (B02) | rejected, later reopened | User decision: "limit only on idea.name". The 2026-12-06 review proposes limits again for owner, category and checklist item (§5) | `a2c2a40` |

## 3. Accounts and login

| What | Status | Why / what replaced it | Source |
|---|---|---|---|
| Web "Setup code" for the first admin | rejected | An in-memory code does not work with 2 processes or with hot reload (R-01) → only the `create-admin` CLI | `accounts-and-login/02-specification-review.md` R-01; `03-phased-plan-…` §2–§3 |
| Self-registration; login by username; shared cycles | rejected / future | Invitation only (self-registration "for later, configurable"); e-mail only; per-user cycles ("sharing comes back with groups") | `03-phased-plan-…` §2 (decisions 1, 3, 8) |
| Anti-CSRF only on the new routes (1A) | replaced | Extended to the whole app in 1B | `03-phased-plan-…` §4 (deviations) |
| SMTP, self-service "Forgot password?", invitation by e-mail, transferring data before deleting, removing `idea.created_by` | out of scope (phase 1.1) | D-05/D-06, D-07, D-08 | `03-phased-plan-…` §4 "Phase 1.1"; `01-use-case-specification.md` §8 |
| Groups/teams, SSO, 2FA, formal "sign in as", sharing an idea with a person, data export, deleting one's own account, confirming an e-mail change by e-mail, per-user appearance preferences, not locking the login of a browser with a recent session (R-12 in part) | out of scope (future) | The design leaves the path open (`visible_*(user)`, role as an enum) | `01-use-case-…` §8; `03-phased-plan-…` §3 |
| D-09 (logging admin edits to other people's data), D-10 (session times), D-12 (admin signs in as anyone via reset) | pending, with default | Defaults until the owner decides: do not log; 12 h idle, 7 d / 30 d with "Keep me signed in" (via variable); accept with a notice to the account holder and a log entry | `01-use-case-…` §7; `03-phased-plan-…` §3 |
| Full list of common passwords (~10,000) | pending (phase 1D) | Today ~60 entries; it goes in "without changing the code" | `03-phased-plan-…` §4; `reviews/2026-12-06-…` §3.5 |
| Search in the "Users" list | rejected | Recommendation "no" (few users) | `04-phases-1b-1c-execution-log.md` §6 |
| 1C findings: a list that got a 401 only came back with F5; session-expired modal without "Keep me signed in" | not fixed | Recorded without a fix (reason not recorded). The first one probably stopped happening on the cached lists, because `signIn` invalidates the lists (`AuthContext.jsx`) — no verification recorded | `04-phases-1b-1c-…` §8 |
| `coherence-auditor` findings in 1C: "Former user" ideas stay with the admins; the cycle owner selector shows the deactivated owner | rejected (accepted by design) | Admins can reassign; the selector already shows the deactivated one | `04-phases-1b-1c-…` §8 |

## 4. Tours and help

| What | Status | Why / what replaced it | Source |
|---|---|---|---|
| Tour library (react-joyride, driver.js, Shepherd.js, Intro.js) | rejected | In-house components: CSP without `'unsafe-inline'`, focus inside dialogs, tokens/themes, no new dependency, license (Intro.js is AGPL) | `tours-and-help/02-specification.md` §5.2 |
| Focus trapped in the balloon | rejected | With trapped focus the person cannot reach the real button the step asks for; focus is trapped only in the welcome (D-02) | `01-original-request.md` "Cautions"; `02-specification.md` §8; `04-plan-and-execution.md` §4 |
| Full specification package: balloon inside a drawer/modal, dynamic order (D-07), 3 kinds of completion, bridges on every screen, `tour_version` | replaced | 1,200–2,000 lines and it concentrated the severe findings (RT-01, RT-02) → smaller v1; later everything swapped for the guided step-by-step. Beware: in docs 03 (RT-16) and 04 §2/§7, "v2" is this postponed package; in 04 §8, "Tour v2" is the step-by-step that was built | `03-specification-review.md` RT-16; `04-plan-and-execution.md` §2 |
| **Tour v1:** "Getting started" list on the Dashboard that checked itself off from the data, "facts" computed in the database, done/skipped, notice from `api.js` after each save, automatic completion of the appearance step, "Restart tour"/"Getting started" in the menu | replaced | The user tested with a full database: steps came already checked and the tour "skipped" parts. Asked for a tour that is the same with an empty or full database, always available, with forward/back/skip → guided step-by-step and later several tours [WT] | `04-plan-and-execution.md` §1–§8; commit `83e91b2` |
| v1 schema of `0005_onboarding` (`status`, `checklist_hidden`, `steps` JSONB) | replaced | Rewritten in place on 2026-12-05, before being applied to the main database. Still like that in commit `83e91b2` (see Pending items in doc 02) | `04-plan-and-execution.md` §8; `reviews/2026-12-06-…` §3.11 |
| A single tour of 6 (member) / 8 (admin) steps on "how to fill in" (D-04) | replaced | User asked to explain each area, one tour per area in Settings and "no tour with 20 or 30 steps" → platform + 5 per-area tours, at most 9 steps | `02-specification.md` §8; `04-plan-and-execution.md` §9 |
| Reopen the tour only from the menu (D-03, option a) | replaced (expanded) | Today from the account menu and from the Settings → Tours tab | `02-specification.md` §8; `04-plan-and-execution.md` §9 |
| Test the tour in a separate worktree with its own containers and database (`preview-tour.ps1`, port 5174); decision #7 ("one folder at a time") | rejected | The user "didn't want a separate folder and containers for testing" → removed; active branch in the main folder | `01-handoff.md` §6 (2026-12-01, 2026-12-05); `04-plan-and-execution.md` §4, §8 |
| Low-severity findings in the v1 code: (?) inside the heading becomes part of the accessible name; target search gives up after 3 s on a slow page; T-07 theme change not resent | not fixed (the third became obsolete) | The automatic T-07 no longer exists in v2; for the other two there is no record of a fix | `04-plan-and-execution.md` §7 |

### 4.1 Tour upgrade (2026-12-06)
Full record: `tours-and-help/05-upgrade-analysis-plan-and-execution.md`.

| What | Status | Why / what replaced it | Source |
|---|---|---|---|
| Keep the tour catalog in the backend, or share a `tours.json` between backend and frontend | rejected | U-1: the catalog lives only in the frontend; the backend validates formats. A shared file would need an extra compose mount (each container sees only its folder) | 05 Part 1 §7, Part 2 §2 |
| Frontend test runner with a DOM (vitest + jsdom) for the tour engine | rejected | U-5: "not needed"; the pure helpers use `node --test` and the full walk-through uses Playwright with the mocked API | 05 Part 2 §2 |
| Separate files for the upgrade analysis, plan and execution log (05, 06, 07) | rejected | U-7: one file per round of a change, with parts, to avoid too many documents | 05 Part 2 §2 |
| "Learn by doing" advancing on typing the idea name (I-05) | not adopted | It would pull the balloon away while the person types; I-05 asks to type and press Next | 05 Part 3 §2 |
| Following the person's action only in "Learn by doing" mode | replaced | The tour follows the action in both modes; in read mode it no longer gets stuck in "This step is on …" | 05 Part 3 §2 |
| Which stacks the future tour plugin supports | postponed | U-4: the plugin must detect the stack; decided in the plugin's own repository | 05 Part 2 §2 |
| Placement to the left/right with an arrow, `IntersectionObserver`; keyboard shortcut back to the balloon; i18n of the texts; fix for B-10 | postponed (i18n done later, see §6) | Out of the upgrade's scope | 05 Part 3 §4 |

## 6. Translation (English / Portuguese)

| What | Status | Why / what replaced it | Source |
|---|---|---|---|
| Language stored only in the browser | rejected | The user chose the account (L-1): it follows the person to any computer. The browser is used only before sign-in | `translation/01-…` Part 2 §1 |
| Translation built in-house (no library) | rejected | The user chose react-i18next (L-2): plurals, values and text with bold/links | `translation/01-…` Part 2 §1 |
| Server messages translated by the frontend | rejected | The user chose the server (L-3): the API answers in the `Accept-Language` language | `translation/01-…` Part 2 §1 |
| `language` accepted by `PUT /auth/me` | replaced | A separate `PUT /auth/me/language`: a preference, with no password and no security-log event | `translation/01-…` Part 3 §2 |
| "Painel" for Dashboard; "Lista de tarefas" for Checklist | rejected | The user kept "Dashboard" and "Checklist" (glossary §6) | `translation/01-…` Part 2 §6 |
| Translating the stored values (statuses, roles) | rejected | They are data compared by the code and the API; only the word on screen is translated (R-3) | `translation/01-…` Part 1 §4 |
| Raising the tour versions for the translation | rejected | Same content; nobody should see "Updated" because of a language | `translation/01-…` Part 2 §5 |
| Smaller font or two lines in the phone bottom bar for long Portuguese words | not chosen | A short form ("Config.", "Planej.") with the full word as the accessible name changes less | `translation/01-…` Part 3 §4 |
| Other languages, right-to-left, translating user data, docs, `/docs`, CLI, logs | out of scope | Only English and Brazilian Portuguese were asked for | `translation/01-…` Part 2 §8 |

## 5. Performance, database and the 2026-12-06 review

| What | Status | Why / what replaced it | Source |
|---|---|---|---|
| View or materialized view in the database | rejected | A view speeds nothing up; a materialized one requires refresh and can show stale data; only worth it for heavy reports | `performance/2026-12-06-page-switch-slowness-analysis.md` §4.1 |
| List pagination | pending (future) | "When the lists grow" | analysis §4.2 |
| Repository outside OneDrive (`C:\dev\…` or WSL); `--reload-delay` in uvicorn | pending | Suggestions, no recorded decision | analysis §4.3 |
| Passing TanStack's `signal` to `fetch` | rejected | It would cancel responses that were about to fill the cache on a quick page switch; in dev mode each first fetch went out twice (measured); the request reaches the server anyway | `reviews/2026-12-06-database-backend-frontend-review.md` §2 |
| End-to-end measurement with the real database and a real session | not done | It required creating a temporary session on the admin account; "permission was denied" | `01-handoff.md` §6 (2026-12-06) |
| Production configuration: `APP_ENV=production` in `docker-compose.prod.yml`; `APP_ORIGIN`, `AUTH_SECRET_KEY`, `FORWARDED_ALLOW_IPS` in `.env.example`; API refusing to start in production without them | pending (phase 1D) | Without it, `/docs` would be public, the key would be the dev one and `APP_ORIGIN` at `localhost:5173` would block every POST | `reviews/…` §3.1 |
| Real IP behind nginx (`X-Forwarded-For $remote_addr` + `FORWARDED_ALLOW_IPS`) | pending (phase 1D) | Today every request seems to come from nginx and the limit of 100 failures per IP becomes global | `reviews/…` §3.2 |
| Dedicated database user for the API and Alembic | pending | The API uses the PostgreSQL superuser; the local `.env` has `DB_USER=password` (looks swapped) | `reviews/…` §3.3 |
| "Overdue" time zone | pending | The server uses the UTC date; in UTC-3, from 9 p.m. on, a cycle that ends today already shows as overdue | `reviews/…` §3.4 |
| Standardize 422 (validation) and 409 (conflict) | pending | The same rule answers 400 in one place and 422 in another; requires changing the frontend too | `reviews/…` §3.6 |
| Activate/deactivate idea and check a checklist item with an explicit value | pending | Today they invert the current value; a double click or two tabs undo the action | `reviews/…` §3.7 |
| Case-insensitive unique category name; limits for owner/category name and item description | pending | Product decisions | `reviews/…` §3.8 |
| Make `0001` real and test `upgrade head` on an empty database | pending | `0001` is empty; without `schema.sql`, a managed PostgreSQL does not come up | `reviews/…` §3.9 |
| Remove `checklist_items` from `PUT /planning/{id}` | pending | It deletes items that are not in the list; the frontend does not use the field | `reviews/…` §3.10 |
| Minor items: `naming_convention`, identity instead of serial, `inet` for IP, duplicated helpers, `list_users` with 1–2 queries per person, unused owner fallback in `idea_services.py` | pending | — | `reviews/…` §3.12 |
