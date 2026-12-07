# Change history — Bank of Ideas (since `c948063`)

> **Scope:** everything that changed from commit `c948063` ("Update my all file: frontend", 2026-08-12) to 2026-12-06 and that **is in the code today**. What was considered and not followed (rejected, replaced, out of scope or awaiting a decision) is in `docs/03-decisions-not-adopted.md`.
> **Branches:** `main` (= `origin/main`, `a50d1bd`) has blocks 0 to 6. `design/v2` (redesign, already contained in `main`). `arch/v3` (local, no upstream) = `main` + login. `arch/v3-tour` (local, no upstream, **active**) = `arch/v3` + tours + the work of 2026-12-05/06.
> **Committed × not committed:** `arch/v3-tour` is at `83e91b2` (tour v1). Blocks 10 to 14 exist **only in the working tree** (no commit): tours v2, performance, general review and the `docs/` reorganization (staged renames). In the entries below, **[WT]** marks what has not been committed yet; without the mark, it is committed.
> **Sources:** commits (`git log c948063..HEAD`, 114 commits), `git diff HEAD`, reading the code and the documents in `docs/` (new paths; table of old names in `docs/00-index.md` §10). When no source says why, it says "reason not recorded".
> Verified on 2026-12-06 by reading only (Docker off: tests and app were not run in this verification; the test counts are the ones recorded in the docs).

---

## 1. Timeline

| # | Block | Dates | Branch / commits | Summary |
|---|---|---|---|---|
| 0 | Owner's work (before Claude) | 2026-08-13 → 10-15 | `main`, PRs #1–#3; `c4e83cf`…`3c6ba12` (59 commits + 3 merges) | Topbar, light/dark theme, sounds, day/week/month calendar, Ideas/Planning panels, new Dashboard, filters, utils, LICENSE/README |
| 1 | "handoff-001" backlog (codes A/B/C/D/E/X) | 2026-11-07 | `handoff-001` → `main` via PR #4 (`81a19cc`); `bbd710b`…`f6b6b05` (36 commits) | Tests in Docker, validation (422/409), checklist, N+1, routes, frontend fixes and UX, network/CORS/proxy, `/health`, production profile, Alembic |
| 2 | UX01 | 2026-11-10 | `design/ux-refresh` (`f468cf5`), never merged | **Rejected** — nothing in the code (see doc 03) |
| 3 | Git locks and history rewrite | 2026-11-22 → 23 | outside the repository | Global identity, `~/.githooks` hooks, empty `attribution`, GitHub history rewritten |
| 4 | Redesign — Stage 1 | 2026-11-22 → 24 | `design/v2`: `3db6593`, `65f6a5b` | Base components, accessibility, 0 horizontal scroll (320–1920 px) |
| 5 | Redesign — Stage 2 | 2026-11-24 → 28 | `design/v2`: `cf4437a`, `f159401`, `1f0c50c`; merge `e1f25e2` into `main` | Maturity scale, "Hybrid" direction, work screens, category color |
| 6 | Phone audit + HANDOFF | 2026-11-30 | `39c94d5`, `8e15b81`; merges `055bf3d`, `a50d1bd` | `extras.js` measures the bottom bar and `/cycle/1` |
| 7 | Login: phase 0 (specification) and 1A (backend) | 2026-11-30 | `arch/v3`: `944091c`, `938a4a8`, `9cbb919`, `3e61126` | Accounts, sessions, invitations, reset, CLI; old routes still open |
| 8 | Login: phases 1B + 1C | 2026-12-01 | `arch/v3`: `8edd5c2`, `603d8da` | Login required, per-person visibility, login/profile/users screens |
| 9 | Tour v1 | 2026-12-01 → 02 | `arch/v3-tour`: `b069c85`, `83e91b2` | Welcome, "Getting started", (?) — **later replaced** (the parts listed in §7 remain) |
| 10 | Tour v2 (guided step-by-step) | 2026-12-05 | [WT] | Tour does not look at the data; forward/back/skip; back to the main folder |
| 11 | Several tours (platform + one per area) | 2026-12-05 | [WT] | Settings → Tours, account menu, `0006` |
| 12 | Top bar, page transition, performance | 2026-12-06 | [WT] | Centered tabs, fade-in, Vite polling, TanStack Query, `0007` |
| 13 | General review (database, backend, frontend) | 2026-12-06 | [WT] | `0008`, bind/NUL/checklist bugs, text that got lost, tour accessibility |
| 14 | `docs/` reorganization | 2026-12-06 | [WT] (staged renames) | Folders per change, names in Portuguese (later the same day renamed to English; see `00-index.md` §10), this history |

**State of the branches (2026-12-06)**

| Branch | Tip | Content |
|---|---|---|
| `main` = `origin/main` | `a50d1bd` | blocks 0–6 |
| `design/v2` = `origin/design/v2` | `8e15b81` | Stages 1 and 2 (contained in `main`) |
| `handoff-001` = `origin/handoff-001` | `f6b6b05` | block 1 (contained in `main`) |
| `design/ux-refresh` (local) | `f468cf5` | UX01 rejected, "parts box" |
| `arch/v3` (local, no upstream) | `603d8da` | `main` + blocks 7–8 |
| `arch/v3-tour` (local, no upstream, active) | `83e91b2` + WT | `arch/v3` + blocks 9–14 |
| `origin/new-design`, `origin/updates/functions` | old | contained in `main`; delete only on request |

---

## 2. Design and visual

| What (as it is today) | Decision / why | Source | Main files |
|---|---|---|---|
| **Owner's visual base (block 0):** theme via CSS variables (`ThemeContext`, `theme-variables.css`, 10 accent colors × light/dark), ambient sounds (`AmbientAudio`, `SoundContext`, `SoundPanel`), day/week/month calendar, Dashboard components (`StageFunnelCard`, `CategoryBalanceCard`, `NextDaysCard`, `ProjectsTable`, `CollapsibleSection`), filters (`FilterBar`, `IdeaFilterBar`, `CycleFilterBar/Popover`) | Reason not recorded (only short commit messages, e.g. `c9f08dd` "the last icon isn't white"). Parts later replaced are in doc 03 | commits `c4e83cf`…`3c6ba12` | `frontend/src/context/`, `components/Dashboard/`, `components/Filters/`, `components/Calendar/` |
| **Base components (Stage 1):** `components/ui/` — `Button` (variants and sizes xs–lg), `ButtonLink`, `IconButton` (requires `label`), `Input`/`Select`/`Textarea`/`Label`, `Badge`, `Card` | "Refactor and then restyle": the style was repeated inline (`bg-accent-600` 30× in 23 files); extract primitives keeping the visual | `visual-redesign/01-plan-and-stage1-execution.md` §1.4; `3db6593` | `frontend/src/components/ui/` |
| **Accessibility (Stage 1):** `:focus-visible`, `prefers-reduced-motion`, "Skip to content", text size (Default/Large/Extra large), `ui-accent*` tokens, `lang="en"`, `type` on buttons, ARIA on tabs, accessible names on icon buttons and in the calendar | Reuse only the accessibility part of UX01, without the aesthetics | `01-plan-and-stage1-execution.md` §1.2; `01-handoff.md` §3 | `index.css`, `theme-variables.css`, `ThemePanel.jsx` |
| **Small visual normalizations (Stage 1):** Settings buttons `accent-500→600`, fields `py-2.5→py-2`, focus ring `ring-2`, "Confirm & Apply Date" in the theme color | Make things uniform while extracting components; user approved ("they went back to what they were before, more accessible") | `01-plan-and-stage1-execution.md` "Normalizations"; `01-handoff.md` §3 | — |
| **Dark mode via tokens (D04):** `bg-white`/`gray-*` → `ui-*` tokens; status tokens by tone; end of the `html[data-mode=dark] .class` overrides | Reason not recorded beyond the commit title | `734e1d1` | `theme-variables.css`, `index.css` |
| **Responsiveness:** `.tablist-scroll` (scrollable tabs; below 768 px they wrap), `grid-cols-1`/`min-w-0` grids, `[overflow-wrap:anywhere]`, `flex-wrap` headers (Stage 1); responsive planning/cycle layouts (D08) | Requirement: no page scrolls sideways from 320 to 1920 px, light/dark, "Extra large" | `00-index.md` §9; `01-handoff.md` §6 (2026-11-24); `d38fa2f` | `index.css`, pages and cards |
| **Maturity scale (Stage 2):** `utils/stage.js` derives Draft / Shaping / In progress / Shipped / Archived from the current statuses (no backend); `ui/Stage.jsx` (`StageChip`, `StageMeter`, `StageGlyph`, `stageCardClass`, `InactiveTag`) | "An idea is something that matures"; color had become noise; stage by shape + label + icon, never by color alone (WCAG 1.4.1). Thesis approved on 2026-11-28 | `visual-redesign/02-stage2-proposal.md` §1; `01-handoff.md` §4.3 | `utils/stage.js`, `components/ui/Stage.jsx` |
| **"Hybrid" direction (B+A):** `ui-*` tokens in neutral gray (previously navy blue); `.panel` as a divider; `text-xl` titles; `FilterBar` without a box, compact pills; idea card with category dot, due date and initials; Dashboard in the prototype's order (projects table and calendar at the end) | User preferred B on the Dashboard and A for the cards; later asked to align the app with the prototype (comparison by screenshots) | `01-handoff.md` §4.3 | `theme-variables.css`, `index.css`, `pages/*`, `IdeaCard.jsx` |
| **Inter font served by the app** (`@fontsource-variable/inter`) | Self-hosted fonts, no Google Fonts at runtime | `02-stage2-proposal.md` §2 | `package.json` |
| **Top bar and navigation (Stage 2):** `Topbar.jsx` without hamburger, always dark (`.topbar-dark`); `MobileTabBar.jsx` (bottom bar below 700 px); `ThemeModeSwitch.jsx` (drag switch); `ActiveCycleBadge.jsx` (active cycle ring); `SoundToggle.jsx` with Play/Pause, track and volume | User decisions of 2026-11-28: bottom bar on the phone, drag switch, "on the phone nothing scrolls sideways" | `01-handoff.md` §4.3 | `components/Topbar.jsx`, `MobileTabBar.jsx`, `ThemeModeSwitch.jsx`, `ActiveCycleBadge.jsx`, `SoundToggle.jsx` |
| **Signature elements:** energy mosaic (#5, `CategoryBalanceCard`), intensity calendar (#6, `IntensityCard`), partial timeline (#2, `IdeaDetailPanel`), `EmptyWeekCard`, `InUseNotice`; full calendar restyled (`PlanningChip`) | Curation of the 11 ideas: the frontend-only ones go in | `02-stage2-proposal.md` §3 | `components/Dashboard/`, `components/Calendar/` |
| **Work screens:** Ideas = side drawer (`/ideas/:id`; Edit with autosave, Undo changes, Activate/Deactivate, checklist summary with "Edit checklist in Planning", Esc/trapped focus); Planning = `/planning/:id`; Cycles = `/cycle/:id` (`CycleDetailPage`, `CycleRuler` ruler) | User rule: keep all current functions; prototype v3–v5 approved | `01-handoff.md` §4.3 | `IdeaDetailPanel.jsx`, `PlanningDetailPanel.jsx`, `Cycle/CycleDetailPage.jsx`, `CycleRuler.jsx` |
| **`PlanningCard` footer:** dates in a 2-column `<dl>` and checklist bar with `justify-between` (the card became a column link) | Fixed in the Stage 2 rewrite (prototype v2 already fixed it). The pending item in `01-handoff.md` §4.1 was never marked as resolved; checked only by reading the code on 2026-12-06 | `01-handoff.md` §4.3 (prototype v2) | `Planning/PlanningCard.jsx` |
| **"Paper" light mode and lines:** background `240 240 236`, cards `250 250 248`, lines `206 206 201`; `.rule-sections`, `.rule-cols` (light only, ≥1024 px), `.section-rule` in Appearance; color swatches in `ThemePanel` | Light mode was "too light, without separation and glaring"; user rejected blocks with shadow and wants a "rhythm of lines" | `01-handoff.md` §4.3 | `theme-variables.css`, `index.css`, `ThemePanel.jsx` |
| **User-chosen category color:** `CategoryColorPicker` (Automatic + 12 colors + Custom); `buildCategoryColorMap` uses `category.color` and keeps the automatic color by position | Reason for the request not recorded (the HANDOFF only records the request). Replaced the prototype v6 rule ("automatic color") | `01-handoff.md` §4.3; `cf4437a` | `CategoryColorPicker`, `utils/categoryColors.js` |
| **Centered top bar** [WT]: from `md` up, 3-column grid (`md:grid-cols-[1fr_auto_1fr]`) with the tabs in the center; active cycle text (only from `xl` up) shortens with `line-clamp-1` + `break-all`; active tab in `accent-600` joined to the top line by an SVG "neck" with curved ends; 2 px top line in the theme color, also in `AuthShell` | User request; "asked to soften the rectangle of the first version" | `01-handoff.md` §6 (2026-12-06) | `Topbar.jsx`, `ActiveCycleBadge.jsx`, `auth/AuthShell.jsx` |
| **Page transition** [WT]: 220 ms `animate-fade-in`, opacity only, on the root of the pages and on the panels; "Reduce motion" turns it off | The class was already used but never had a keyframe; opacity only because a `transform` would displace `fixed` drawers and modals | `01-handoff.md` §6 (2026-12-06); comment in `tailwind.config.js` | `tailwind.config.js` |

---

## 3. Frontend architecture

| What (as it is today) | Decision / why | Source | Main files |
|---|---|---|---|
| **Block 1 fixes:** monthly calendar no longer skips months from days 29–31 (C01); sounds in `/audio/...` and without the external Lo-fi track (C02); assets imported via JS (C03); `recharts` removed, `package-lock.json` versioned, Dockerfile with `npm ci` (C04); unused components removed and a single `PLANNING_STATUS_OPTIONS` (C05); Dashboard ignores inactive ideas in all blocks (C06); logo with `<Link>` (C07) | C02: the old path "broke in the build"; C03: files came out duplicated in the build; C04: recharts "not used"; the rest: reason not recorded beyond the title | `6167e6d`, `4ba6f72`, `8781504`, `7ef2c6e`, `39cdc55`, `f6a8184`, `656aa61` | `utils/calendar.js`, `AmbientAudio.jsx`, `src/assets/` |
| **Own URLs and data router (D02):** `createBrowserRouter`; `/ideas/:ideaId?`, `/planning/:planningId?`, `/cycle/:cycleId?`; `useGoBack`; `useBlocker` for unsaved changes | Reason not recorded beyond the title | `2eb6c3d` | `router/routes.jsx`, `hooks/useGoBack.js` |
| **Accessible dialogs (D03):** `DetailModal`, `ConfirmDialog` (alertdialog, focus on Cancel), `useDialogFocus`; confirmation on all deletions | same | `101c827` | `components/Default/` |
| **Saving and unsaved changes (D01, D06):** checklist saves immediately (optimistic, reverts on error); Save only for the fields; `useUnsavedChangesGuard` + `beforeunload`; idea autosave with "Saving…/Saved/Not saved"; `utils/validationMessages.js` makes the 422 readable | same | `af507ed`, `94303f4` | `hooks/useUnsavedChangesGuard.js`, `utils/validationMessages.js` |
| **Dates (D05, partial):** `utils/dateFormat.js` with a single `APP_LOCALE` | The language was open; later fixed in English (see doc 03) | `a27257a` | `utils/dateFormat.js` |
| **Idea detail with "Create planning" and centralized status colors (D07)**; cycle with a single Save and "Overdue" (D09, today inside `CycleDetailPage`) | Reason not recorded beyond the title | `c1c4ced`, `6b418d1` | `utils/cycleStatus.js` |
| **Form accessibility (D10):** `<label htmlFor>` linked via `useId`, `aria-label` on icon buttons and checkboxes | same | `a573032` | idea, planning and cycle forms |
| **API calls:** `api.js` uses `/api` (Vite proxy, E01); sends the cookie (`credentials: "same-origin"`) and `X-Requested-With: BankOfIdeas`; 401 opens the session-expired modal; lists with `?scope=mine`. [WT] `setMutationListener` tells the cache to invalidate the lists; `changesLists()` (saves outside `/auth`, plus `PUT /auth/me`); `scope` per call | E01: no fixed URL and no CORS day to day; 1C: SEC-05 (CSRF) and UC-06 | `3dd29f5`; `accounts-and-login/04-phases-1b-1c-execution-log.md` §8 | `services/api.js` |
| **Login in the frontend (1C):** `AuthContext`, `components/auth/` (`AuthShell`, `RequireAuth`, `SessionExpiredModal`, `UserMenu`, `NoticeBanner`, `ScopeToggle`), `pages/auth/` (`Login`, `TokenPasswordPage`, `ForgotPassword`, `NoAdmin`), Settings with Profile, Users (with Security log) and Owners/Categories writing for admins only | Phases 1B and 1C done together because, without the screens, the app would be inaccessible | `04-phases-1b-1c-execution-log.md` §2, §8; `603d8da` | `context/AuthContext.jsx`, `components/auth/`, `pages/auth/` |
| **Fixes from the independent 1C review:** `next` does not accept `/\…` or public routes; link token in `sessionStorage`; generation counter against the `refresh`×login race; "Couldn't reach Bank of Ideas" screen; "Sign out" only clears after the server confirms | 1 medium and 6 low findings | `04-phases-1b-1c-execution-log.md` §8 | `AuthContext.jsx`, `pages/auth/` |
| **List cache** [WT] | See §8 (Performance) | — | `queryClient.js`, `services/queries.js` |
| **Fixes from the 2026-12-06 review** [WT]: in the idea detail only the fields not being edited follow the server; draft kept with "Not saved" on session expiry (idea and checklist item); "Leave without saving?" in New idea/New planning; Planning and Cycle follow the server without looking "unsaved"; `/planning?cycle=3` waits for the cycle list; idea drawer rendered in `<body>` (portal); new items in Categories/Owners/Users in the server's order; dead Dashboard code removed | Real bugs found by the agents and checked in the code | `reviews/2026-12-06-database-backend-frontend-review.md` §2 | `IdeaDetailPanel.jsx`, `IdeaFormPanel.jsx`, `PlanningFormPanel.jsx`, `PlanningDetailPanel.jsx`, `CycleDetailPage.jsx`, Settings panels |

---

## 4. Backend and API

| What (as it is today) | Decision / why | Source | Main files |
|---|---|---|---|
| **Validation (B01):** `schemas/_common.py` (`INPUT_CONFIG` with `str_strip_whitespace`, `reject_null`); names with `min_length=1`; explicit `null` blocked; `IntegrityError` handled for owner/category | Invalid input gave 500; now 422 | `169ba3c` | `schemas/_common.py` |
| **Size limits:** `category.description` 200, `cycle.name` 255 (B02); `idea.name` 200 (X03) | User decision: "limit only on idea.name" (for the other fields without a limit, see doc 03) | `03bc21b`, `a2c2a40` | `schemas/` |
| **Dates and conflicts (B03, X01):** `start_date <= due_date` on the planning; cycle validated against the linked plannings (409); `find_planning_conflicts`/`raise_planning_conflicts`; bind outside the cycle period → 409 with `conflicts` (previously 400) | X01: "User decision on Finding no. 2: same conflict structure" | `1fcd87d`, `403e48d` | `services/cycle_service.py`, `planning_service.py` |
| **Checklist:** sequential positions (B04); [WT] moving an item reorders and renumbers; `position` with `ge=0` (negative → 422) | B04: reason not recorded beyond the title; WT: moving left repeated positions | `959a626`; `reviews/2026-12-06-…` §2 | `services/checklist_service.py`, `schemas/checklist.py` |
| **Models (B06):** `Cycle`/`cycle_planning` registered in `models/__init__`, `back_populates` instead of `backref` | Reason not recorded | `9830d59` | `models/` |
| **Queries (B08):** `joinedload` of `idea.category/owner`: `GET /planning/`, `/planning/{id}`, `/cycle/` from 1+2N to 1 SELECT | Eliminate N+1 | `372dcc3` | `services/_loading.py` |
| **List routes (B09):** `GET /ideas/`, `/owner/`, `/planning/`; old ones (`/ideas/list`, `/owner/owners`, `/planning/plannings`) as `deprecated` aliases | Standardize; the frontend avoided a 307 | `ff52ba7` | `routes/` |
| **Cycle (D09):** `PUT /cycle/{id}` accepts `due_date`, atomic validation; `PATCH /due-date` kept for compatibility; `CycleResponse.is_overdue` (end has passed and status ≠ Finished, using the server's date) | Reason not recorded beyond the title. The "Overdue" time zone is pending (doc 03) | `6b418d1` | `schemas/cycle.py`, `services/cycle_service.py` |
| **Health (E02):** `GET /health` (SELECT 1 → 200 or 503); `pool_pre_ping=True` | After restarting Postgres, do not return 500 | `5aac875` | `main.py`, `database/connection.py` |
| **Accounts (1A):** `routes/auth.py` (`/auth/status`, `login`, `logout`, `logout-all`, `me` GET/PUT, `me/password`, `token/check`, `accept-invite`, `reset-password`), `routes/users.py` (`/users/` and admin actions, `/auth-events/`), `no-store` middleware on `/auth`, `/users`, `/auth-events`; CLI `python -m cli` with `create-admin`, `reset-link`, `unlock`, `link-owner`, `cleanup` | See §6 (Security) | `accounts-and-login/03-phased-plan-and-decisions.md` §4; `944091c` | `auth_config.py`, `auth_deps.py`, `cli.py`, `services/auth_service.py`, `user_service.py`, `security.py` |
| **Visibility (1B):** `services/visibility.py` (a member sees ideas they created or own; plannings/checklist inherit; admin sees everything and accepts `?scope=mine`); someone else's item → 404, admin route → 403; session and anti-CSRF required on all data routes; cycles with an owner (only plannings visible to the owner; `DELETE /cycle/{id}/hidden-plannings`; `POST /cycle/assign-unowned` by majority rule); writing categories/owners admin only; an owner linked to an account is not deleted; `/auth/me` with `legacy_ideas_pending`; `HTTP_422_UNPROCESSABLE_ENTITY` replaced | Decisions 3–6 and findings R-02, R-09, R-10, R-13, R-15 | `03-phased-plan-and-decisions.md` §2–§3; `04-phases-1b-1c-…` §8; `8edd5c2` | `services/visibility.py`, `main.py` |
| **Tour (API)** [WT] | See §7 | — | `routes/auth.py`, `services/onboarding_service.py` |
| **Database errors** [WT]: `DataError` → 422 ("One of the values is not valid."); `IntegrityError` → 409 (concurrent save); `ValueError` with NUL → 422 (other `ValueError`s still give 500) | NUL and integers ≥ 2³¹ gave 500, including on login | `reviews/2026-12-06-…` §2 | `main.py` |
| **Cycle bind** [WT]: the proposed due date respects the planning's start and its other cycles (409 in the conflict format); concurrent bind → 400 "already bound"; someone else's cycle without description and with count 0 for whoever does not edit it (UC-19) | It saved an impossible due date; a double click gave 500; someone else's cycle revealed data | same | `services/cycle_service.py` |
| **Unused imports removed** [WT] | Review cleanup | same | `checklist_service.py`, `routes/planning.py` |

---

## 5. Database and migrations

| What (as it is today) | Decision / why | Source |
|---|---|---|
| `database/schema.sql` is the "baseline snapshot" and creates new databases (`docker-entrypoint-initdb.d`); `created_at` of idea/planning as `TIMESTAMPTZ` (B07) | B07: existing values interpreted as UTC; `pg_dump` beforehand | `f4b70bf` |
| `database/migrations/001_timestamptz.sql`: **manual** migration predating Alembic, already included in the baseline | same | `f4b70bf`; README |
| `database/seeds.sql` fixed (nonexistent FK, B05); does not load on its own (commented-out line in the compose file) | Loaded into the local database on 2026-11-28, with authorization, for viewing | `212e3da`; `01-handoff.md` §2 |
| Models aligned with `schema.sql` (X02): `cycle.name String(255)`, `checklist.planning_id ON DELETE CASCADE`, `created_at NOT NULL` on idea/planning, matching `server_default`s; `conftest` recreates the tables of the `_test` database | "User decision on Finding no. 4" | `c3588bb` |
| **Alembic (X03):** `backend/app/alembic.ini`, `migrations/env.py` with the API's engine and models; the API runs `alembic upgrade head` on startup; redundant `index=True` removed from the PKs so that `alembic check` stays clean | User decision (B07: "adopt Alembic") | `a2c2a40` |

**Alembic revisions (linear chain):**

| Revision | State | What it does | Why / source |
|---|---|---|---|
| `0001_baseline` | commit | No-op; represents `database/schema.sql` (new and existing databases adopted without `stamp`) | X03 (`a2c2a40`) |
| `0002_idea_name_varchar_200` | commit | `idea.name` → VARCHAR(200) | User decision on B02 (`a2c2a40`) |
| `0003_category_color` | commit | `category.color` VARCHAR(7) nullable (NULL = automatic color) | User-chosen color (`cf4437a`) |
| `0004_auth` | commit | Tables `app_user` (unique on `lower(email)`), `user_session`, `auth_token`, `login_attempt`, `auth_event`; `idea.created_by_user_id`, `cycle.owner_user_id` (null = old "no creator" data / "Unassigned" cycles); FK `idea.created_by` → `ON DELETE SET NULL`. Does not change data | Phase 1A; R-03, R-09 (`03-phased-plan-and-decisions.md` §3–§4) |
| `0005_onboarding` | **commit ≠ WT** | Today [WT]: `user_onboarding(user_id PK/FK CASCADE, welcome_seen_at, active, current_step VARCHAR(8), updated_at)`. The version committed in `83e91b2` is the v1 one (`status`, `checklist_hidden`, `steps` JSONB) | Rewritten in place on 2026-12-05 because it had not yet been applied to the main database (`tours-and-help/04-plan-and-execution.md` §8) |
| `0006_onboarding_tours` | [WT] | `user_onboarding.current_tour` VARCHAR(16) nullable | Several tours (`04-plan-and-execution.md` §9) |
| `0007_fk_indexes` | [WT] | Indexes `ix_idea_category_id`, `ix_idea_owner_id`, `ix_idea_created_by`, `ix_checklist_planning_id`, `ix_cycle_planning_planning_id`, `ix_auth_event_actor_user_id` (models with matching `index=True`) | PostgreSQL does not index FKs by itself; no measurable gain today, it avoids slowness with thousands of rows (`performance/2026-12-06-page-switch-slowness-analysis.md` §3.3) |
| `0008_integrity_checks` | [WT] | 7 CHECKs (`planning_dates_check`, `planning_status_check`, `cycle_dates_check`, `checklist_position_check`, `category_color_check`, `user_onboarding_step_needs_tour`, `auth_event_actor_kind_check`); `cycle.created_at` NOT NULL; indexes `ix_auth_token_user_id`, `ix_auth_token_created_by_user_id`, `ix_auth_event_target_user_id_at` (replaces `ix_auth_event_target_user_id`); `auth_event.details` JSON `null` → NULL (model with `JSONB(none_as_null=True)`) | "The database blocks impossible data even if the code forgets"; no row violated them before (`reviews/2026-12-06-…` §2) |

**Local database:** at `0008`. Backup before each migration in `C:\Users\jlabre\Backups\Bank_of_ideas-banco-local-antes-<revision>-<date>.sql` (0004, 0005, 0006, 0007, 0008). With the database at `0005` or later, switching the folder back to `arch/v3` requires `alembic downgrade 0004_auth` first (`01-handoff.md` §6, 2026-12-05).

---

## 6. Security and accounts

| What (as it is today) | Decision / why | Source |
|---|---|---|
| **10 decisions accepted on 2026-11-30 ("I accept all"):** account only by admin invitation; first admin only via the `create-admin` CLI; per-user cycles; a member can set another owner and the idea becomes visible to both; shared categories with admin-only writing; Owners tab admin only (a member edits their name in Profile); phase 1 without e-mail; login by e-mail only; admin "Anonymize"; admin links existing owners to accounts | A web "Setup code" does not work with 2 processes or with hot reload (R-01); the other justifications per decision in the plan | `accounts-and-login/03-phased-plan-and-decisions.md` §2–§3 |
| **Passwords:** Argon2id (`argon2-cffi==23.1.0`), at most 2 simultaneous hashes per process; minimum of 12 characters and a list of common passwords (~60 entries) + sequence check | R-28, R-23; the reduced list is a recorded deviation (the full one is left for 1D) | `03-phased-plan-…` §4 (deviations) |
| **Session:** httpOnly cookie `boi_session`, stored in the database (`user_session.token_hash`); 12 h idle / 24 h maximum; "Keep me signed in" 7 d idle / 30 d maximum (via variable); `last_seen_at` saved every 5 min | D-10 open, with this default | `auth_config.py`; `01-use-case-specification.md` §7 |
| **Lockout and limits:** 5 failures per e-mail in 15 min (advisory lock per e-mail) and 100 per IP, in PostgreSQL; single-use invitation (72 h) and reset (24 h admin / 1 h CLI) tokens with atomic consumption | The per-IP limit can go slightly over 100 under concurrency — accepted because it is a coarse limit | `03-phased-plan-…` §4; `auth_config.py` |
| **Anti-CSRF:** `Origin`/`Referer` = `APP_ORIGIN` + `X-Requested-With: BankOfIdeas` on every POST/PUT/PATCH/DELETE | In 1A only on the new routes; extended to the whole app in 1B together with `api.js` | `03-phased-plan-…` §4; `8edd5c2` |
| **Other:** `auth_event` log; last-admin lock (`SELECT … FOR UPDATE`); `no-store` on account responses (SEC-03); link token read from the fragment and cleared from the address bar; extra column `app_user.notices_seen_at`; without `AUTH_SECRET_KEY` outside production a fixed dev key is used (with `APP_ENV=production` it does not start without it) | Recorded deviations: the link reset also starts a session and cannot "consume" the reset notice | `03-phased-plan-…` §4 |
| **Security reviews:** 1A — 7 findings fixed (parallel logins bypassed the lockout; e-mail change without a limit; the last-admin lock counted invitees; locked account → 429; `link-owner` ignored ideas; admin changed their own e-mail without a password; a double click on reset gave 500). 1C — 1 medium and 6 low fixed. 2026-12-06 — "no access flaw: a member does not reach what is not theirs, on any route" | — | `03-phased-plan-…` §4; `04-phases-1b-1c-…` §8; `reviews/2026-12-06-…` §1 |
| **Git rules (outside the code):** never commit with `@biosys.com.br`; no `Co-Authored-By`/"Generated with Claude Code"; commit/push only on request. Locks: `~/.claude/settings.json` (empty `attribution`, `includeCoAuthoredBy: false`) and global hooks `~/.githooks` (`pre-commit`, `commit-msg`, `pre-push`). GitHub history rewritten on 2026-11-23 (backup `C:\Users\jlabre\Backups\Bank_of_ideas-antes-reescrita-2026-11-22.bundle`) | The user's primary directive. Checked on 2026-12-06: no commit in the range uses `@biosys.com.br` | `01-handoff.md` §1–§2 |

---

## 7. Guided tours and help [WT, except where indicated]

| What (as it is today) | Decision / why | Source |
|---|---|---|
| **In-house components, no library** (since v1) | CSP `default-src 'self'` without `'unsafe-inline'`, focus inside dialogs, visual via tokens, no new dependency, license (Intro.js is AGPL) | `tours-and-help/02-specification.md` §5.2 |
| **Kept from v1 (committed in `83e91b2`):** welcome on first access (`WelcomeDialog`, "Take the tour" / "Skip for now"); (?) help (`HelpTip`: stages, cycle ruler, "Overdue"); empty states that teach (Ideas, Planning, Cycles, cycle); `data-tour` targets; balloon fixed at the bottom on the phone | Focus trapped only in the welcome, never in the balloon (D-02), so the person can reach the real button | `04-plan-and-execution.md` §4, §8 |
| **Guided step-by-step (v2):** the tour does not look at the data (the same with an empty or full database); no step checks itself off; Back / Next / Finish, "Step N of M" selector, ✕/Esc; outside the step's screen it becomes a "bridge" ("Go there"); missing target → balloon in the corner | User tested v1 with a full database: steps came already checked and the tour "skipped" parts; asked for the same tour on any database, always available, with forward/back/skip | `04-plan-and-execution.md` §8 |
| **Several tours:** Platform tour (8 steps member / 9 admin) + Dashboard (6), Ideas (5), Planning (6), Cycles (4), Settings (5 member / 7 admin); `MAX_STEPS = 9` limit in the backend; **Settings → Tours** tab (`ToursPanel`); account menu with "Resume tour", "Tour of this page", "All tours"; fallback target only after 1.2 s; target > 60% of the screen → balloon in the corner | Request: explain each area, one tour per area in Settings, "no tour with 20 or 30 steps"; design left to Claude | `04-plan-and-execution.md` §9 |
| **API:** `GET /auth/me/onboarding` → `{role, welcome_seen, active, current_tour, current_step, tours}`; `PUT` accepts only `welcome_seen`, `active`, `current_tour`, `current_step` (`exclude_unset`); unknown tour, step from another tour or admin step for a member → 422; switching tours without a step starts from the first; a role change with a nonexistent step restarts; a stored tour that no longer exists counts as "no tour" | Last rule: previously it even prevented closing the tour (422) | `04-plan-and-execution.md` §9; `reviews/2026-12-06-…` §2 |
| **Fixes from the 2026-12-06 review:** the tour only navigates when the step is on another page (does not fill the history); "Go to step" via keyboard only with Enter; focus returns when the tour or the menu closes; `UserMenu` became a "disclosure" pattern (no `role="menu"`); the balloon does not redraw every 500 ms; target only on the first cycle row | Accessibility and navigation bugs | `reviews/2026-12-06-…` §2 |
| Files: `context/OnboardingContext.jsx`, `services/onboarding.js`, `components/onboarding/` (`tours.js` — previously `steps.js`; `Coachmark.jsx`; `WelcomeDialog.jsx`; `HelpTip.jsx`), `components/Settings/ToursPanel.jsx`, `pages/Settings.jsx`, `components/auth/UserMenu.jsx`; backend `models/onboarding.py`, `schemas/onboarding.py`, `services/onboarding_service.py`, `routes/auth.py`. `GettingStarted.jsx` was deleted (staged) | — | `git status` |

### 7.1 Tour upgrade (2026-12-06, branch `arch/tour-upgrade`) — replaces part of the rows above
Full record: `tours-and-help/05-upgrade-analysis-plan-and-execution.md` (Part 2 decisions U-1 to U-7, Part 3 execution).

| What (as it is today) | Decision / why | Source |
|---|---|---|
| **Catalog only in the frontend** (`components/onboarding/tours.js`: tours, step order, roles, texts, versions). The backend no longer has `_TOURS`/`ADMIN_ONLY`/`MAX_STEPS` and validates only the id formats; `GET` no longer returns `tours` | U-1: one source of truth (the two catalogs could drift silently, B-5) and the base for a future plugin | 05 Part 2 §2, §5.2 |
| **Completion per tour version:** table `user_tour_completion` (migration `0009_tour_completion`), `POST /auth/me/onboarding/complete`; statuses Not started / In progress / Done / **Updated** in Settings → Tours and the account menu, with a dot on the avatar when a tour you completed changed | U-2: when the platform changes, the tour is offered again | 05 Part 2 §3.4, §5.3 |
| **"Learn by doing"** (optional, off by default): `user_onboarding.mode`; welcome with "Show me around" / "Let me try" / "Skip for now"; practice steps say "Your turn: …" and move on when the person does it (open the form, save); in both modes the tour follows the person when they do the action | U-3: serve people who skip, who read and who do | 05 Part 2 §3.3, §5.5; Part 3 §2 |
| **Tours start from the account menu:** "All tours" unfolds the list in the menu (with statuses); no detour through Settings → Tours | U-6: the redirect to Settings, where the person picked the tour again, made no sense | 05 Part 2 §3.4 |
| **New content:** Platform 8/7 steps (the story of an idea), Ideas 7, Planning 8, Cycles 6 (opens a real cycle), Dashboard 7, Settings 7/5; each area tour starts with "About …"; end card suggests the next tour | Request: collaborators must understand the platform, what each area is for and how to do the main tasks | 05 Part 2 §4 |
| **Balloon look (after the user test):** frame and header band in the accent color, plus a light dimming of the page with a hole on the target (`.tour-spotlight`, clicks pass through) | The box looked like the page in light and dark themes; the user chose "A + dim the page" | 05 Part 3 §5 |
| **Fluidity fixes:** exact route match (B-1), target re-found for the whole step (B-2, B-3), tab-aware bridge (B-4), unknown step → first step (B-5), Retry on load error (B-6), no focus theft while typing (B-7), id lengths 422 (B-8), `active` without tour not stored (B-9), step saved only after navigation (L-3) | Analysis Part 1 §6 | 05 Part 3 §1 |
| **Tools:** `frontend/src/utils/tours.js` + `tours.test.js` (11 tests, `node --test`); `docs/tools/responsive-audit/tour-walk.js` (Playwright walk-through, 226 checks) | U-5: no vitest | 05 Part 3 §3 |

---

## 8. Performance [WT]

Request: switching pages took 4–5 s with 3 ideas in the database. The database and API were fast (1–25 ms per query; 20–80 ms per route); the delay was in Vite and in the lack of caching (`performance/2026-12-06-page-switch-slowness-analysis.md` §1–§2).

| What (as it is today) | Decision / why | Source |
|---|---|---|
| **Vite:** `usePolling` every 1 s (previously 100 ms), binaries every 3 s, `dist/` ignored | On OneDrive the bind mount does not report changes; 100 ms polling kept the container at ~50% CPU and the proxy calls queued (150–850 ms each, ~2.1 s per switch). Afterwards: 25–80 ms, CPU ~15% | analysis §1, §3.1; `frontend/vite.config.js` |
| **List cache (TanStack Query `^5.108.5`):** `queryClient.js` (`staleTime` 30 s; `retry` only on network/5xx; every successful save invalidates all lists); `services/queries.js` (`useList(name)` → `[list, setList, query]`; `ideas`/`planning`/`cycle` with the scope in the key; `category`/`owner`/`users` without scope); used by Dashboard, Ideas, Planning, Cycles, `ActiveCycleBadge`, Settings panels and the "Cycle owner" selector; cache cleared when signing out or switching accounts, and refreshed in the background when signing back into the same account | Each page fetched all the lists again and showed "Loading…"; stale-while-revalidate pattern. Left out (they fetch every time): detail opened from the URL and the security log | analysis §2.4, §3.2; `reviews/2026-12-06-…` §2 |
| **Deliberate decision: TanStack's `signal` is not passed to `fetch`** | It would cancel responses that were about to fill the cache on a quick page switch; in dev mode each first fetch went out twice (measured); the request reaches the server anyway | `reviews/2026-12-06-…` §2; comment in `services/queries.js` |
| **Indexes on the FKs** (`0007_fk_indexes`) | See §5 | analysis §3.3 |

---

## 9. Infrastructure and development environment

| What (as it is today) | Decision / why | Source |
|---|---|---|
| **Repository (A02):** `.gitattributes` with `eol=lf`; `.gitignore` stops ignoring `.gitignore`, `*.txt`, `.github` and starts ignoring `node_modules`, `dist`, `.vite` | Reason not recorded beyond the title | `bbd710b`, `88dc9ae` |
| **Tests in Docker (A03):** `requirements-dev.txt` (pytest, httpx) via the `INSTALL_DEV` build arg; `backend/tests` mounted; `<DB_NAME>_test` database with a guard against any other database; `PYTEST_ADDOPTS: "-p no:cacheprovider"` | The pytest cache in the bind mount broke uvicorn's `StatReload`, which kept running old code | `201665e`, `5c6e137` |
| **Network and CORS (E01):** db/api/frontend ports only on `127.0.0.1`; `CORS_ORIGINS` via variable; `/api` → `http://api:8000` proxy in Vite; `.env.example` | At the time, the API had no authentication | `3dd29f5` |
| **Healthcheck (E02):** `api` healthcheck in Python (`urllib`, no curl in the slim image); the frontend waits for a healthy API | — | `5aac875` |
| **Production profile (E03):** `frontend/Dockerfile.prod` (multi-stage → `nginx:1.27-alpine`), `frontend/nginx.conf` (SPA fallback, `/api/` → api, caching on `/assets`), `docker-compose.prod.yml` (own project and volume, db without a port, api without `--reload` with workers, web on `127.0.0.1:8080`), `backend/Dockerfile` (`UVICORN_RELOAD`/`UVICORN_WORKERS`, `--proxy-headers`), `backend/.dockerignore` | "Released by the user (previously PENDING DECISION)". The login production configuration (phase 1D) is still missing — see Pending items | `f6b6b05` |
| **Local environment (Windows + OneDrive):** no Node/Python on the host; frontend build and tests in a standalone `node:20-alpine`; Vite with 1 s polling [WT]; changing `tailwind.config.js` requires `docker compose restart frontend`; a new dependency requires `docker compose up -d --build -V frontend` (anonymous `node_modules` volume) | Measurements in §8 | `01-handoff.md` §2, §6 (2026-12-06); analysis §3.4 |
| **Testing in the main folder** [WT]: worktree `..\Bank_of_ideas-tour`, `boi_tour_*` containers/network/volume and `preview-tour.ps1` removed; `arch/v3-tour` runs on the usual compose (5173) with the same database | User "didn't want a separate folder and containers for testing" | `01-handoff.md` §6 (2026-12-05); `04-plan-and-execution.md` §8 |

---

## 10. Tests and tools

| What (as it is today) | Source |
|---|---|
| **Backend (pytest):** 0 → 77 (block 1; inferred from 79 − 2) → 79 (Stage 2) → 139 (1A: `test_auth`, `test_auth_review`, `test_auth_concurrency`, with real concurrency) → 154 (1B: `test_visibility`) → 168 (tour v1) → 166 (tour v2) → 170 (several tours; `test_onboarding` with 16) → **180** (review: `test_review_2026_12_06` with 10). Command: `docker compose exec -T api pytest -q -p no:cacheprovider` | commits; `01-handoff.md` §6; `reviews/2026-12-06-…` §4 |
| **Frontend (`npm test` = `node --test src/utils/`):** created in C01; today **19** tests (`calendar`, `categoryColors`, `dashboardMetrics`, `stage`, `validationMessages`). The `npx vitest` used before does not find the tests | `6167e6d`; `reviews/2026-12-06-…` §4 |
| **Responsive audit** (`docs/tools/responsive-audit/`: `audit.js`, `extras.js`, `fixtures.js`, `summarize.js`): Playwright in Docker on the compose network, **pinned to 1.49.1** (`^1.49.1` installed a version incompatible with the image); uses the container's IP (Vite blocks the hostname). Evolution: 180 combinations → 252 (1C, mocked session) → 276 (tour v1) → 302 (several tours) → 301; always 0 with horizontal scroll at the end. `extras.js` rewritten on 2026-11-30 (bottom bar, sound, day modal, new cycle, popover, `/cycle/1`) | `01-handoff.md` §4.1, §6 |
| **Agents** in `.claude/agents/`: `responsive-auditor` (Haiku, read-only) and `coherence-auditor` (Sonnet, read-only; "all written data can be viewed, edited and deleted, except an explained deliberate lock") | `1f0c50c`; `01-handoff.md` §4.3 |
| **Other recorded verifications:** tour walkthroughs with Playwright and a mocked API (37 steps admin / 34 member; later 111); independent reviews (login: 32 findings R-01…R-32; tour: 24 findings RT-01…RT-24; 1A security; 1C frontend; tour v1 code; general review of 2026-12-06); prototype verified with the VS Code Node runtime (71 cases) | docs in each folder |

---

## 11. Documentation

| What | When | Source |
|---|---|---|
| `visual-redesign/` (plan + Stage 1, Stage 2 proposal, HTML prototype — also published as a private artifact) | 2026-11-24 → 28 | `65f6a5b`, `1f0c50c` |
| `01-handoff.md` (rules, state, next steps, session log) | since 2026-11-24 | same |
| `accounts-and-login/` (specification with 21 UCs and 21 stories, review, plan, 1B-1C roadmap/log) | 2026-11-30 → 12-01 | `938a4a8`, `3e61126`, `603d8da` |
| `tours-and-help/` (request, specification, review, plan and execution — §8 and §9 apply today) | 2026-11-30 → 12-05 | `938a4a8`, `b069c85`, `83e91b2` + [WT] |
| `performance/` and `reviews/` (one analysis/review per date) | 2026-12-06 [WT] | — |
| README expanded (Alembic, tests, production profile) | block 1 | `a2c2a40`, `f6b6b05` |
| README corrected: the API requires login (it used to say "no authentication yet"), `create-admin`, warning on the `curl` examples and on the production profile | 2026-12-06 [WT] | review of this documentation |
| **`docs/` reorganization** [WT]: one folder per change, names in lowercase and Portuguese, number = reading order; "Note (2026-12-06)" notes on stale statuses; `00-index.md`, this history (`02`) and the decisions not adopted (`03`). Later the same day the docs were translated to English and the folder/file names changed to English | Old → new names tables: `00-index.md` §10 | — |
| `translation/01-analysis-plan-and-execution.md` (English / Portuguese interface: analysis, plan, glossary and execution log) | 2026-12-06/07 [WT] | — |

---

## 12. Open pending items

Only what is still open on 2026-12-06. Details and reasons in `docs/03-decisions-not-adopted.md`.

1. **Commit, push and merge** of the [WT] work (blocks 10–14) and of the `arch/v3`/`arch/v3-tour` branches — only on user request. On another machine: `docker compose up -d --build -V frontend` and `docker compose restart api` (migrations up to 0008), with a backup first (`01-handoff.md` §6).
2. **Committed `0005_onboarding` ≠ working tree.** If the `83e91b2` version ran on any database, that database needs an adjustment migration (`reviews/2026-12-06-…` §3.11).
3. **Phase 1D (production):** `APP_ENV=production` missing in `docker-compose.prod.yml`; `.env.example` without `APP_ORIGIN`, `AUTH_SECRET_KEY`, `FORWARDED_ALLOW_IPS`; real IP behind nginx (today the limit of 100 per IP becomes global); HTTPS; security headers in nginx (R-24); full list of common passwords; test accounts in `seeds.sql`; owners → accounts migration roadmap; `create-admin` instructions in the README (`03-phased-plan-…` §4; `reviews/2026-12-06-…` §3.1–3.2, §3.5).
4. **Technical/product decisions from the 2026-12-06 review** (`reviews/…` §3.3–3.12): dedicated database user for the API (today superuser; `.env` with `DB_USER=password`); "Overdue" time zone; standardize 422/409; toggles with an explicit value; case-insensitive unique category name; limits on owner/category/checklist item; real `0001` and `upgrade head` tested on an empty database; remove `checklist_items` from `PUT /planning/{id}`; minor items.
5. **Login, open with a default:** D-09, D-10, D-12 (`01-use-case-specification.md` §7). Unfixed 1C findings: a list that got a 401 only came back with F5 (`signIn` now invalidates the cache, which probably fixes the lists — no verification recorded) and the session-expired modal without "Keep me signed in" (`04-phases-1b-1c-…` §8). Phase 1.1 (e-mail).
6. **Redesign:** final review of Stage 2 (step 2.5: contrast in the 20 combinations, keyboard, screen reader on the mosaic and the calendar) with no record of having been done; 44 px touch targets; swiping between modules; separator lines in other places ("the user was going to list"); category colors in the full calendar; Stage 3 (#3, #4, #7, #8, #9) with the decision postponed (`01-handoff.md` §4.3–4.4).
7. **Tour v1, unfixed low-severity findings that may still apply:** the (?) inside the heading becomes part of the section's accessible name; the target search gives up on a very slow page. No record of a fix in v2 (`04-plan-and-execution.md` §7).
8. **Code cleanup:** files with no import at all — `components/Dashboard/KpiStrip.jsx`, `components/Default/Background.jsx`, `ProgressBar.jsx`, `StatCard.jsx`, `utils/ideaStatus.js`. Outdated comments: `docker-compose.yml:32` and `docker-compose.prod.yml:13-15` say the API has no authentication; `frontend/src/queryClient.js:4` and `backend/app/migrations/versions/0007_fk_indexes.py:3` point to the performance analysis "§4" (the cache is in §3.2 and the indexes in §3.3); `backend/app/routes/auth.py:132` cites only §8 of the tour plan (the current API, with `current_tour`, is §9).
9. **Maintenance:** delete `origin/new-design` and `origin/updates/functions` (only on request).
