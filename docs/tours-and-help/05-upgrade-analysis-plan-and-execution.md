# Tour upgrade — analysis, plan and execution

> One document for the whole tour upgrade, so the story stays in one place:
> - **Part 1 — Analysis** (2026-12-06): the tour system as it was before the upgrade (read-only analysis; no code changed).
> - **Part 2 — Plan**: the user's decisions and what will change. **Status: approved by the user on 2026-12-06 and built (Part 3).**
> - **Part 3 — Execution log**: what was done, how it was verified and what was left out (filled in during execution).
>
> Scope: improve the existing tour of Bank of Ideas. The generic tour plugin comes later, in another repository (its base is Part 1 §8).

---

# Part 1 — Analysis of the tour system (before the upgrade)

> Written on 2026-12-06 on branch `arch/v3-tour` (tree identical to `main`, HEAD `1799066`). Read-only analysis: no code was changed.
> Goals: (1) improve the tours of Bank of Ideas; (2) prepare the extraction of a **generic, reusable Claude Code plugin** that scans an unknown repository, proposes tours, generates one, and hands it to a human for review.
> Sources: every file listed in §2.1, the 41 `data-tour` attributes, `04-plan-and-execution.md` §8–§9, `02-change-history.md` §7, `03-decisions-not-adopted.md` §4, and the review of 2026-12-06. Everything marked **(inferred)** was deduced from reading the code and was not reproduced in a browser.

---

## 1. Summary

- **Six tours**: one "Platform tour" (overview, launched by the first-access welcome) and one short tour per area: Dashboard, Ideas, Planning, Cycles, Settings. That is 37 steps for admins and 34 for members, with at most 9 steps per tour.
- **Guided, data-agnostic walk-through**: a balloon ("coachmark") points at a `data-tour` element, with Back / Next / Finish, a "Step N of M" jump selector, and ✕/Esc. No step checks itself off, and the steps are the same with an empty or a full database.
- **Cross-route**: every step has a route. Changing step navigates there. If the person leaves the step's screen, the balloon becomes a "bridge" with a "Go there" button.
- **Split catalog**: the **backend** owns the step order and the admin-only filtering (`onboarding_service._TOURS`, `ADMIN_ONLY`). The **frontend** owns titles, texts, routes and targets (`tours.js`). They are linked only by string ids (`"P-01"`, `"ideas"`).
- **Persistence**: one row per account in `user_onboarding` (`welcome_seen_at`, `active`, `current_tour`, `current_step`), behind `GET/PUT /auth/me/onboarding`. The UI updates optimistically and saves afterwards.
- **Entry points**: the welcome dialog (once per account), the account menu ("Resume tour", "Tour of this page", "All tours"), and Settings → Tours.
- **Extra help**: a separate `HelpTip` (?) disclosure used in 3 places. It is not tied to the tours.
- **Built in-house** with no tour library (CSP and license reasons). The balloon does not trap focus, so the person can still use the real control.

---

## 2. Architecture

### 2.1 Pieces and responsibilities

| Layer | File | Responsibility |
|---|---|---|
| Catalog (texts) | `frontend/src/components/onboarding/tours.js` | `TOURS` (id, title, description, `page` = area prefix), `STEP_META` (title, page label, `route`, `target`, `text`, `adminText`), `stepText`, `tourForPath`, `routeMatches` |
| Catalog (order/roles) | `backend/app/services/onboarding_service.py:24-40` | `_TOURS` (ordered step ids per tour), `ADMIN_ONLY`, `MAX_STEPS = 9`, `tours_for(user)` |
| State machine | `frontend/src/context/OnboardingContext.jsx` | Loads and saves progress; derives `tourId/steps/currentStep/index/onCurrentRoute`; actions `start/skipWelcome/resume/goToStep/goToCurrent/next/back/close/finish` |
| API client | `frontend/src/services/onboarding.js` | `GET`/`PUT /auth/me/onboarding` |
| Balloon | `frontend/src/components/onboarding/Coachmark.jsx` | Finds the target, highlights and scrolls to it, places the balloon, handles focus, the jump selector and the bridge |
| Welcome | `frontend/src/components/onboarding/WelcomeDialog.jsx` | Modal on first access: "Take the tour" / "Skip for now" |
| Launchers | `components/auth/UserMenu.jsx:50-54,110-148`, `components/Settings/ToursPanel.jsx` | Resume / Tour of this page / All tours; the list of tours with Start / Resume / Start over |
| Help (?) | `frontend/src/components/onboarding/HelpTip.jsx` | Independent disclosure popover (stages, cycle ruler, "Overdue") |
| Mount | `frontend/src/layouts/MainLayout.jsx:20,47-48` | `<OnboardingProvider key={user.id}>` wraps the layout; `WelcomeDialog` and `Coachmark` render once, after `<Outlet key={scope}>` |
| Styles | `frontend/src/index.css:287-299` | `.tour-target` outline (accent-strong, not on `:focus-visible`); `body.tour-balloon-open main#main { padding-bottom: 50vh }` below 768px |
| Anchors | 41 `data-tour="…"` attributes in 27 files (36 distinct names) | Step targets (inventory in §3.3) |
| API | `backend/app/routes/auth.py:136-145` | `GET/PUT /auth/me/onboarding` (session + anti-CSRF from the `/auth` router) |
| Schemas | `backend/app/schemas/onboarding.py` | `OnboardingResponse`; `OnboardingUpdate` (`extra="forbid"`, partial with `exclude_unset`) |
| Model | `backend/app/models/onboarding.py` | `user_onboarding` (1:1 with `app_user`, `ON DELETE CASCADE`, CHECK `current_step IS NULL OR current_tour IS NOT NULL`) |
| Migrations | `0005_onboarding.py`, `0006_onboarding_tours.py`, CHECK in `0008_integrity_checks.py:38` | Table, `current_tour VARCHAR(16)`, `current_step VARCHAR(8)` |
| Tests | `backend/tests/test_onboarding.py` (16), `test_review_2026_12_06.py:94-111` (1) | API contract, roles, validation, concurrency, cascade |

### 2.2 Data flow

```mermaid
flowchart LR
  subgraph Backend
    CAT[_TOURS + ADMIN_ONLY<br/>onboarding_service.py] --> VIEW[_view: role-filtered tours,<br/>stale tour/step sanitised]
    ROW[(user_onboarding row)] --> VIEW
    PUT[PUT /auth/me/onboarding] -->|validate against catalog,<br/>upsert + SELECT FOR UPDATE| ROW
  end
  VIEW -->|GET / PUT response<br/>role, welcome_seen, active,<br/>current_tour, current_step, tours| CTX
  subgraph Frontend
    CTX[OnboardingContext<br/>data + derived state] --> WEL[WelcomeDialog]
    CTX --> CM[Coachmark]
    CTX --> UM[UserMenu]
    CTX --> TP[ToursPanel]
    META[tours.js<br/>STEP_META / TOURS] --> CM & UM & TP & CTX
    CM -->|querySelectorAll data-tour| DOM[(page DOM)]
    CTX -->|navigate route| RR[react-router]
    UM & TP & WEL & CM -->|start / next / back / close / finish| CTX
    CTX -->|optimistic setData, then PUT| PUT
  end
```

### 2.3 State machine of a tour

Stored state: `{welcome_seen, active, current_tour, current_step}`. Derived on the client (`OnboardingContext.jsx:60-64`):
- `steps = tours[current_tour]`;
- `currentStep = active ? (current_step || steps[0]) : null`;
- `index = steps.indexOf(currentStep)`.

```
                 GET (mount, tab visible again)
  [no row] ──────────────────────────────────────► NEW (welcome_seen=false)
     │  WelcomeDialog: "Skip for now"/Esc ─► IDLE (welcome_seen=true, no tour)
     │  "Take the tour" ─► start("platform")
     ▼
  IDLE ── start(t) [Settings→Tours, "Tour of this page", Welcome] ──► RUNNING(t, step=first)
  RUNNING ── next/back/goToStep(s) ──► RUNNING(t, s)  + navigate(route) if not already on it
  RUNNING ── person navigates away ──► RUNNING but "bridge" view (onCurrentRoute=false) ── "Go there" ─► navigate
  RUNNING ── ✕ / Esc ─► PAUSED (active=false, tour+step kept) ── resume() ─► RUNNING(t, step)
  RUNNING ── Finish (last step) ─► IDLE (active=false, tour=null, step=null)
  RUNNING/PAUSED ── start(other) ─► RUNNING(other, first)       (only one tour at a time)
  any ── reload ─► GET restores RUNNING/PAUSED exactly (route is NOT restored; the bridge appears if needed)
  any ── role change ─► step not in the role's list → step=null (restart from step 1); unknown tour → IDLE
```

Notes:
- **Optimistic writes.** `save()` (`OnboardingContext.jsx:34-45`) merges the patch into local state, then `PUT`s. A sequence counter (`requestSeq`) keeps only the newest response. On failure the UI keeps its local state; the server truth comes back on the next `visibilitychange` (`:52-58`).
- **Navigation.** `goTo()` (`:72-79`) saves first and then calls `navigate(route)` only if `routeMatches` is false. That avoids history spam (fix from the 2026-12-06 review). `routeMatches` (`tours.js:314-323`) is a **prefix** match on the path, plus an exact match on the listed query params.
- **Finishing** leaves no trace: the backend cannot tell "finished" from "never started" (§6.2, L-4).
- **Per account.** `key={user.id}` on the provider remounts it, and resets the state, when the account changes.

### 2.4 Persistence and API

- **Table** `user_onboarding`:
  - `user_id` PK/FK → `app_user.id`, `ON DELETE CASCADE`;
  - `welcome_seen_at timestamptz NULL`;
  - `active bool NOT NULL default false`;
  - `current_tour varchar(16) NULL`;
  - `current_step varchar(8) NULL`;
  - `updated_at`;
  - CHECK `user_onboarding_step_needs_tour`.

  No row means: welcome not seen, nothing running.
- **`GET /auth/me/onboarding`** → `{role, welcome_seen, active, current_tour, current_step, tours: {tourId: [stepId…]}}`. The `tours` value is already filtered by role. `_view` (`onboarding_service.py:47-64`) sanitises the result: an unknown stored tour becomes "none", and a step that is not in the role's list becomes `null`.
- **`PUT /auth/me/onboarding`** body: any subset of `{welcome_seen, active, current_tour, current_step}`. Unknown fields → 422. An unknown tour, a step outside the tour, or an admin-only step for a member → 422.
  - Setting `current_tour` without `current_step` resets the step.
  - `welcome_seen` can never go back to false.
  - The row is created with `INSERT … ON CONFLICT DO NOTHING`, then locked with `SELECT … FOR UPDATE` (`:79-81`). That makes two tabs safe on the first write (tested).
- **Frontend call sites.**
  - `start(t)` → `{welcome_seen: true, active: true, current_tour: t, current_step: first}`;
  - `next/back/goToStep` → `{active: true, current_tour, current_step}`;
  - `close` → `{active: false}`;
  - `finish` → `{active: false, current_tour: null, current_step: null}`;
  - `skipWelcome` → `{welcome_seen: true}`.

### 2.5 How steps target elements

- **Anchors.** `STEP_META[id].target` is one name or an ordered list of `data-tour` names (`tours.js:7-8`). `findTarget` (`Coachmark.jsx:25-32`) returns the first element, in list order, that has `getClientRects().length > 0`. That "visible" test is what lets the same name exist twice: `main-nav` is on both `Topbar.jsx:30` (`hidden md:flex`) and `MobileTabBar.jsx:9` (`md:hidden`).
- **List-item anchors** are passed as a prop only to the first item: `Ideas.jsx:312`, `Planning.jsx:317`, `Cycles.jsx:171` (computed `firstCycleId`). `IdeaCard`, `PlanningCard` and `CycleRow` forward a `"data-tour"` prop.
- **Search with grace** (`Coachmark.jsx:110-147`):
  - the preferred target (rank 0) is accepted immediately;
  - a fallback (rank > 0, e.g. the whole list) only after `FALLBACK_GRACE_MS = 1200`;
  - a `MutationObserver` on `document.body` re-checks on DOM changes;
  - the search stops after `FIND_TIMEOUT_MS = 3000`. With no target, the balloon sits in the corner with the same text.
- **No re-resolution.** Once a target is settled, it is never searched for again while the step stays the same. The effect re-runs only on `onRoute`, `meta.target` or `pathname` changes. See bugs B-3 and B-4.
- **Role variants.** Admin-only steps are removed by the backend. Texts can differ through `adminText`, chosen with the client's `isAdmin`.

### 2.6 Positioning and scrolling

- **Highlight.** The target gets `.tour-target` (an outline that yields to `:focus-visible`). It is scrolled into view: `block: "center"`, or `"start"` when it is taller than 60% of the viewport. The scroll is smooth unless `prefers-reduced-motion` is set (`:150-156`).
- **Desktop (> 767px).** The balloon is `position: fixed`:
  - below the target, or above it when it doesn't fit below;
  - left-aligned with the target and clamped 16px inside the viewport.

  It is recalculated on resize, on scroll (capture phase) and every 500 ms (`:159-192`). A tall target (> 60% of the viewport) puts the balloon in the bottom-right corner. There is no left/right placement and no arrow. Clamping can make the balloon cover the target.
- **Mobile (≤ 767px).**
  - The balloon is always a fixed bottom sheet (`inset-x-4`, above the tab bar, `max-h-[45vh]`, internal scroll) (`:246-248`).
  - The body gets `tour-balloon-open`, which adds `50vh` bottom padding to `main` so the last buttons can be reached (`:196-200`, `index.css:293-299`).
- **Layering.** The balloon is `z-[25]`: below the sticky top bar (z-30) and its menus, above the page. The welcome is `z-[60]`.

### 2.7 Accessibility

- **Welcome.** A real modal: `aria-modal`, focus trapped with `useDialogFocus`, initial focus on "Take the tour", Esc = "Skip for now".
- **Balloon.**
  - `role="dialog"`, `aria-modal="false"`, `aria-labelledby` (title). There is **no `aria-describedby`** for the step text (`Coachmark.jsx:255-257`).
  - It is not focus-trapped (decision D-02).
  - Focus moves into the balloon only when the step changes, not when it reappears after the session-expired modal (`:47-87`, `:203-208`).
  - When the tour closes, focus returns to the last focused element outside the balloon, or to `#main`.
  - Esc closes when focus is inside the balloon.
  - The jump `<select>` applies keyboard choices only on Enter (WCAG 3.2.2 fix, `:210-233`). It has an sr-only label and hint.
  - The ✕ button has an `aria-label`.
- **Motion.** Smooth scrolling is off under reduced motion. The balloon itself has no animation.
- **HelpTip.** A disclosure button (`aria-expanded`, `aria-controls`). It opens on click; Esc, an outside click, scroll and resize close it. Its panel is fixed and clamped to the viewport.

### 2.8 Responsive behavior

- **Breakpoints.** The balloon has a single breakpoint, `MOBILE_MAX = 767`, which matches Tailwind `md`. It decides both how the balloon is placed and which `main-nav` anchor is visible.
- **Audit coverage.** The responsive audit (`docs/tools/responsive-audit/audit.js:63-68`) covers:
  - the welcome;
  - the Tours tab;
  - the balloon on the account-menu step;
  - a fixture with the balloon on P-02 on every screen.

  It reported 0 horizontal-scroll cases. The full Next-to-Finish walk-throughs (37 admin / 34 member steps at 1280px, admin at 375px) were done **ad hoc**. No script for them was committed (`04-plan-and-execution.md` §9 "Verification").

---

## 3. Tour content inventory

### 3.1 Tours

| Tour id | Title | `page` (area prefix for "Tour of this page") | Steps (admin / member) |
|---|---|---|---|
| `platform` | Platform tour | — (launched by the welcome) | 9 / 8 |
| `dashboard` | Dashboard | `/dashboard` | 6 / 6 |
| `ideas` | Ideas | `/ideas` | 5 / 5 |
| `planning` | Planning | `/planning` | 6 / 6 |
| `cycles` | Cycles | `/cycle` | 4 / 4 |
| `settings` | Settings | `/settings` | 7 / 5 |
| **Total** | | | **37 / 34** |

### 3.2 Steps

A = admin only (backend `ADMIN_ONLY`). "admin text" = has an `adminText` variant. Targets separated by "→" are fallbacks, tried in order.

| Step | Route | Target(s) | Title | Purpose |
|---|---|---|---|---|
| P-01 | /dashboard | main-nav | Find your way | The 5 areas, idea → plan → cycle |
| P-02 | /dashboard | stage-funnel | Dashboard: your overview | What the Dashboard shows |
| P-03 **A** | /dashboard | scope-toggle | Everyone or only mine | Admin scope switch |
| P-04 | /ideas | idea-card → ideas-list | Ideas: everything you capture | Cards, stage, filters |
| P-05 | /ideas/new | idea-name | Capture an idea | Only the name is needed; the "+" button opens the form |
| P-06 | /planning | new-planning | Planning: turn ideas into work | Planning status moves the stage |
| P-07 | /cycle | new-cycle | Cycles: ship together | What a cycle is |
| P-08 (admin text) | /settings?tab=profile | settings-tabs | Settings | What is in Settings |
| P-09 | null (any route) | user-menu | Help is always here | Where the tours live |
| D-01 (admin text) | /dashboard | dashboard-filters | Filter the dashboard | Cycle filter (+ scope for admins) |
| D-02 | /dashboard | stage-funnel | From draft to shipped | The stage definitions |
| D-03 | /dashboard | energy | Where your energy goes | Category balance |
| D-04 | /dashboard | deliveries | Next deliveries | Next 7 days + late items |
| D-05 | /dashboard | intensity | Delivery intensity | Busy weeks |
| D-06 | /dashboard | projects | Projects that need you | Open plannings, calendar |
| I-01 (admin text) | /ideas | ideas-header | Your ideas at a glance | Summary counts |
| I-02 | /ideas | idea-filters | Find an idea | Filters, "Show inactive" |
| I-03 | /ideas | idea-card → ideas-list | Open an idea | Open / edit / deactivate |
| I-04 | /ideas/new | idea-name | Capture a new idea | Name required |
| I-05 | /ideas/new | idea-organization | Organize it | Category and owner |
| L-01 | /planning | new-planning | Your plannings | One planning per idea |
| L-02 | /planning | planning-stages | Filter by stage | The stage filter |
| L-03 | /planning | planning-card → planning-list | Open a planning | Checklist, status, dates |
| L-04 | /planning/new | planning-main | Start a planning | Pick the idea |
| L-05 | /planning/new | planning-schedule | Dates and status | Status → stage mapping |
| L-06 | /planning/new | planning-checklist | Break it into steps | The checklist |
| C-01 | /cycle | new-cycle | Create a cycle | Name, start, end |
| C-02 | /cycle | cycle-row → cycle-list | Your cycles | On Course / Previous / ring / Overdue |
| C-03 | /cycle | cycle-filters → cycle-list | Find a cycle | The filters |
| C-04 | /cycle | cycle-row → cycle-list | Inside a cycle | Add to cycle / Unbind (describes the detail screen while staying on the list) |
| S-01 (admin text) | /settings?tab=profile | settings-tabs | Settings tabs | The list of tabs |
| S-02 | /settings?tab=profile | profile | Your profile | Name, email, password, sign out everywhere |
| S-03 (admin text) | /settings?tab=categories | category-add → categories | Categories | Categories and colors (`category-add` is admin-only) |
| S-04 | /settings?tab=appearance | appearance | Make it yours | Accent, text size, light/dark |
| S-05 **A** | /settings?tab=users | invite-user | Invite people | Invitation link, 3-day expiry |
| S-06 **A** | /settings?tab=owners | owners → owners-panel | Owners and accounts | Owners vs accounts |
| S-07 | /settings?tab=tours | tours-list | All the tours | Where the tours live |

### 3.3 Anchors

- **Counts.** There are 36 distinct names (41 attributes, because `main-nav` appears twice and the 3 list-item anchors are set through props). 35 are used by steps. **Unused:** `cycle-add-planning` (`CycleDetailPage.jsx:516`). Every step target has at least one anchor in the code (checked with `comm` over the two lists).
- **Conditional anchors.** These exist only in some states:

  | Anchor | When it exists |
  |---|---|
  | `scope-toggle` | Admins only (`ScopeToggle.jsx:9`) |
  | `category-add` | Admins only (`CategoriesPanel.jsx:133`) |
  | `invite-user` | Only while the invite form is closed (`UsersPanel.jsx:418`) |
  | `owners` | Only when there are owners |
  | `cycle-filters`, `cycle-row` | Only when there are cycles |
  | `idea-card`, `planning-card` | Only when the list is not empty |
  | All Dashboard cards | Only after loading finishes (`Dashboard.jsx:122-149`) |
  | List-page anchors | Absent on `/ideas/new`, `/planning/new`, `/planning/:id` and `/cycle/:id`: those routes render a different screen in place of the list (`Ideas.jsx:223`, `Planning.jsx:185-213`, `Cycles.jsx:120-140`) |

### 3.4 Size limits and rules enforced

| Rule | Where it is enforced |
|---|---|
| ≤ 9 steps per tour (`MAX_STEPS`) | **Test only** (`test_onboarding.py:42-46`); not checked at runtime or on the frontend |
| Tour id ≤ 16 chars, step id ≤ 8 chars | **Database column widths only**. The catalog and the schema don't check them (see B-8) |
| Admin-only steps hidden from members | Backend `tours_for` + PUT validation (tested) |
| A step must belong to the current tour; the tour must exist | PUT validation (tested); DB CHECK for "step needs tour" |
| Texts | Free text, English, hard-coded; no length limit (the mobile balloon scrolls at 45vh) |

---

## 4. How to author a new tour or step today

**Add a step to an existing tour.**
1. Add the anchor in the page component: `data-tour="my-anchor"` on a stable wrapper. For a list item, pass the prop only to the first item and make sure the component forwards it. Add a `-list` fallback for the empty state.
2. `frontend/src/components/onboarding/tours.js`: add `STEP_META["X-NN"] = {title, page, route, target, text, adminText?}`. The id must be ≤ 8 characters.
3. `backend/app/services/onboarding_service.py`: insert the id at the right position in `_TOURS[tour]`; add it to `ADMIN_ONLY` if it is for admins. Keep the tour at 9 steps or fewer.
4. `backend/tests/test_onboarding.py`: update the hard-coded expected lists (`MEMBER_PLATFORM`, `ADMIN_PLATFORM`, the settings lists).
5. If the step's route is a sub-route or uses a query parameter, check `routeMatches` by hand (see B-1).
6. Walk through it manually in the browser at 1280px and 375px, as admin and as member.

**Add a new tour.**
- Do everything above.
- Add a `TOURS` entry in `tours.js` (id ≤ 16 characters, a `page` prefix if it should be the "Tour of this page").
- Add `_TOURS[id]` in the backend. Its position in the dict decides the order of the `tours` object; the frontend displays tours in `TOURS` order.
- Update `TOUR_NAMES` in the test.
- Optionally update the WelcomeDialog copy, which names the areas in hard-coded text (`WelcomeDialog.jsx:271-272`).
- Optionally update the audit fixtures (`docs/tools/responsive-audit/fixtures.js:98-111`).

**Friction.**
- There are 3–5 files in two languages and two containers. Nothing cross-checks the frontend and backend catalogs: a step known to only one side fails silently (B-5).
- Step ids carry no meaning or namespace (`L-` stands for pLanning). Renumbering means editing both sides and the tests. Ids that change between releases also reset or drop users' saved progress (handled by `_view`, but silently).
- Anchor names are free strings. There is no registry, lint or test that every target exists, or that it exists for the role, breakpoint and data state the step expects.
- There is no preview or "lint my tour" mode. The only checks are the manual walk-through and the Playwright scripts used ad hoc during v2.
- Route semantics (prefix match, query params) are implicit. Authors must know how each page renders its sub-routes.

---

## 5. Strengths

1. **Data-agnostic, predictable steps.** No self-completion and no data-dependent branching. This is easy to reason about and test, and it suits a generic generator.
2. **A server-validated, minimal state.** Four fields, partial PUT, `extra="forbid"`, role-aware validation, stale-id sanitising in both `_view` and the PUT (the "closing a vanished tour" fix), an upsert with a row lock, cascade on account deletion, and a DB CHECK. Well tested: 17 tests, including real concurrency.
3. **Robust target resolution.** Ordered fallbacks, a visibility test that handles breakpoint duplicates, a grace delay against "pointing at the list while the cards load", a MutationObserver instead of polling, and a timeout.
4. **Graceful degradation.** A missing target gives a corner balloon with the same text. Off-route gives a bridge with "Go there". A failed save keeps the UI working.
5. **Carefully considered accessibility details.** No focus trap (the real control stays usable), focus restored on close, the Enter-only keyboard jump (WCAG 3.2.2), focus not stolen again after the session modal, an outline that yields to the focus ring, reduced motion respected, sr-only labels.
6. **Mobile handling.** A bottom sheet above the tab bar with reserved page padding, and the safe-area inset respected.
7. **History-friendly navigation.** It only navigates when the route differs.
8. **Several entry points, one engine.** The welcome, the account menu ("Tour of this page" by route prefix), and Settings → Tours with Resume and Start over.
9. **No dependency, and CSP-safe.** Tokens only, so the 10 themes × 2 modes work without extra code.

---

## 6. Weaknesses, bugs and risks

### 6.1 Confirmed bugs (from reading the code; reproduction steps are given, not executed)

| # | Severity | What happens | Where |
|---|---|---|---|
| **B-1** | High | **Prefix route matching sends steps to the wrong screen.** `routeMatches("/ideas", "/ideas/new")` is true, so `goTo` does not navigate. But `/ideas/new`, `/planning/new`, `/planning/:id` and `/cycle/:id` render a form or detail screen *in place of* the list. Reproduce: (a) Back from P-05 to P-04, I-04 to I-03, or L-04 to L-03: the balloon stays on the form, the card or list target is missing, and it sits in the corner ("Each card is an idea…" with no cards); (b) "Tour of this page" from `/ideas/new`, `/planning/new`, `/planning/5` or `/cycle/3`: the first step's target is absent and there is no bridge, because `onCurrentRoute` is true. The comment at `tours.js:317` ("applies on /cycle/3 for the /cycle step") assumes the list is still visible, which is no longer true since the Stage 2 detail pages. | `tours.js:314-319`; `OnboardingContext.jsx:76,89`; `Ideas.jsx:223-232`; `Planning.jsx:185-213`; `Cycles.jsx:120-140` |
| **B-2** | Medium | **Admin scope toggle detaches the target.** `MainLayout` renders `<Outlet key={scope}>`. On P-03 and D-01 (the scope toggle and filters), switching "Everyone / Only mine" remounts the page. The settled `target` is now detached: `place()` sees `!document.contains(target)` → the balloon jumps to the corner and the highlight is lost. Search doesn't run again because `pathname` didn't change. | `MainLayout.jsx:42`; `Coachmark.jsx:147,163` |
| **B-3** | Medium | **The target is never re-resolved after DOM changes.** Same mechanism as B-2. After filtering on I-02, or any list refresh that unmounts the first card, the outline stays on a stale node or the balloon falls to the corner. A slow page that renders its preferred target after the fallback has settled keeps pointing at the fallback. A page slower than 3 s (the Dashboard renders no cards while `loading`) never gets a target. The last case is already listed as a pending item in `02-change-history.md` §8 item 7. | `Coachmark.jsx:110-147`; `Dashboard.jsx:122` |
| **B-4** | Low | **The bridge text is wrong on the right page.** On P-08 and S-01 (`/settings?tab=profile`), clicking another Settings tab, which the step invites, makes `onRoute` false. The balloon then says "This step is on **Settings**" while the person is on Settings. The query param is part of the match, but `meta.page` doesn't mention the tab. | `tours.js:81,255`; `Coachmark.jsx:306-309` |
| **B-5** | Medium (latent) | **Catalog drift fails silently.** A step id returned by the backend but missing from `STEP_META` gives `visible=false` (`Coachmark.jsx:45`): the tour is "active" but invisible, and the jump list shows "undefined". A tour in `_TOURS` that is missing from `TOURS` never appears in Settings → Tours or in the menu. No test cross-checks the two catalogs. | `Coachmark.jsx:45,287`; `ToursPanel.jsx:314-316`; `UserMenu.jsx:51` |
| **B-6** | Low | **An onboarding load error shows "Loading tours..." forever.** `refresh()` swallows errors and leaves `data = null`. The Tours tab shows the loading text with no retry (only a tab visibility change retries), and the menu hides all tour entries. | `OnboardingContext.jsx:24-32`; `ToursPanel.jsx:310-311` |
| **B-7** | Low (inferred) | **The balloon steals focus from autofocused fields.** On P-05 and I-04, `IdeaFormPanel` autofocuses Name (`IdeaFormPanel.jsx:101`), then the balloon's mount effect focuses the balloon (`Coachmark.jsx:203-208`), so the person must click back into the field. Spec §6 asked for the opposite ("If focus is on a field … the balloon does not take it away"). | as cited |
| **B-8** | Low (latent) | **Id lengths are enforced only by the DB.** A future tour id of more than 16 characters, or a step id of more than 8, passes catalog validation and fails at `commit` with a 500 (DataError). | `models/onboarding.py:23,25`; `schemas/onboarding.py:22-25` |
| **B-9** | Low | **`active=true` is stored without a tour.** PUT `{active: true}` with no tour stores `row.active = True` but reports `false` (`_view`). A later PUT `{current_tour: "x"}` without `active` makes the tour active unexpectedly. The UI always sends both, so this is reachable only through the API. | `onboarding_service.py:104-105` vs `:60` |
| **B-10** | Low (inferred) | **Visibility refresh vs in-flight save.** Next (PUT in flight) followed by a quick tab switch issues a GET with a newer sequence number. If the GET is served before the PUT commits, the UI rolls back one step while the server holds the newer one, and the PUT response is discarded. | `OnboardingContext.jsx:24-45` |

### 6.2 Design limitations and risks

- **L-1 · Duplicated, unsynchronised catalog.**
  - Tour ids, step ids and order live in Python. Texts, routes and targets live in JS.
  - The admin/member split lives in two places: `ADMIN_ONLY` on the backend, `adminText` with `isAdmin` on the frontend.
  - Facts are duplicated in copy: "3 days" in S-05 vs `INVITE_TTL = 72h` (`auth_config.py:62`); "five areas" in P-01 vs `NAV_ITEMS`; the tab list in S-01 vs `Settings.jsx:14-23`; the area list in the welcome copy.
- **L-2 · Steps can drift from the UI.**
  - C-04 describes the cycle detail screen ("Add to cycle", "Unbind") but points at a row of the list. The anchor it needs (`cycle-add-planning`) exists and is unused.
  - S-05 points at a button that disappears while the invite form is open.
  - S-03 for members silently falls back to the whole panel (by design).
  - There is no automated check that a step's target exists for the step's role, breakpoint and an empty or full database.
- **L-3 · Interplay with the unsaved-changes guard.** On P-05 / I-04 / L-04…L-06, a person who typed in the form and presses Next triggers `useBlocker` (`useUnsavedChangesGuard.js:28-31`). The step is already saved as the next one, so cancelling the "Leave without saving?" dialog leaves the balloon in bridge mode for the next step. This is consistent but surprising: nothing explains it, and the step changed although the navigation was cancelled.
- **L-4 · No completion or history.**
  - `finish` erases the tour. There is no "completed" badge, no "seen" per step, no analytics, and no way to know which tours were ever taken.
  - Only one tour can be in progress: starting another drops the paused one.
  - There is no `tour_version`, so changed content cannot re-prompt users.
- **L-5 · Positioning is basic.**
  - Below or above only, with no left/right and no arrow. Clamping can cover the target.
  - There is no `IntersectionObserver`: when the target scrolls off-screen, the balloon stays pinned at the clamped edge.
  - It polls every 500 ms, with no `ResizeObserver`.
  - Crossing the 768px breakpoint with a now-hidden target gives an all-zero rect, which puts the balloon at the top-left, partly under the z-30 top bar (inferred).
- **L-6 · Accessibility gaps.** These are still open from review RT-05, RT-13 and spec §6:
  - no `aria-describedby` on the balloon, so the step text may not be announced when focus lands (inferred, depends on the screen reader);
  - the balloon is portalled at the end of `body` and is not a landmark: after using the real control, a keyboard user must tab through the rest of the page to reach Next;
  - no keyboard shortcut to return to the balloon;
  - obscured focus (WCAG 2.4.11) is not handled on mobile (a 45vh sheet);
  - virtual keyboard vs bottom sheet is not handled;
  - the (?) inside `<h3>` becomes part of the section's accessible name (`StageFunnelCard.jsx:8-12`; pending item 7).
- **L-7 · i18n readiness: none.**
  - All copy is hard-coded English in `tours.js` and in the components ("Back", "Next", "Finish", "Go there", "This step is on", "Step N of M", "Close the tour…").
  - Plurals and interpolation are hand-written, e.g. `{steps.length} steps`.
  - A translated platform is planned (`00-index.md` §9). `STEP_META` is close to a message catalog, but the UI strings are not.
- **L-8 · Test coverage gaps.**
  - The frontend has **no** tests for onboarding. `npm test` is `node --test src/utils/` (not vitest), and only `utils/*.test.js` exist.
  - Nothing tests `routeMatches`, `tourForPath`, `stepText`, the state machine, target resolution or focus handling.
  - There is no committed end-to-end walk-through. The backend tests hard-code the step lists instead of deriving them, which is good as a contract but doubles the edit cost.
- **L-9 · Coupling.** `Coachmark` imports `useAuth`, `Button`, Tailwind classes and `STEP_META` directly. `OnboardingContext` imports `STEP_META` and `react-router`. The engine and the content are not separable yet (see §8).
- **L-10 · Schema history.** The `0005_onboarding` committed in `83e91b2` (v1 columns) differs from the current one, which was rewritten in place. Any database that ran the v1 file needs a corrective migration (`02-change-history.md` §8 item 2).
- **L-11 · Text quality.** Overall it is clear and short.
  - Several texts list UI labels that will drift (see L-1).
  - Some texts describe things that are not on screen (C-04; P-06 explains statuses while pointing at the "New Planning" button).
  - The admin/member wording is duplicated in full instead of being composed.

---

## 7. Improvement proposals for this app

| Pri | Proposal | Effort | Why |
|---|---|---|---|
| **P1** | **Fix route matching.** Give each step `match: "exact" \| "prefix"`, defaulting to exact for list routes. Treat `/x/new` and `/x/:id` as "off-route" for list steps, so `goTo` navigates and the bridge shows. Alternatively, have `routeMatches` reject paths whose child segment the page renders as another screen. Add unit tests for `routeMatches` and `tourForPath`. | S | Fixes B-1, the most visible defect (Back and "Tour of this page" land on the wrong screen) |
| **P1** | **Re-resolve the target.** Keep the MutationObserver alive for the whole step. When the current target is detached, or a higher-ranked target appears, swap to it. Drop the hard 3 s give-up, or extend it while the page shows a loading marker such as `aria-busy`. | S–M | Fixes B-2 and B-3 (scope toggle, filtering, slow Dashboard) |
| **P1** | **Make one catalog the source of truth.** Option A: the frontend owns `tours.js` (ids, order, roles), and the backend validates only the format (`^[a-z0-9-]{1,16}$`, `^[A-Z]-\d{2}$`) and stores opaque progress; role gating stays a UX concern, not a security one. Option B: a shared `tours.json` read by both. That needs an extra compose mount, because each container sees only its own folder. At least add a contract test that fails when the two catalogs differ, and a runtime guard that skips unknown step ids instead of rendering nothing. | M | Fixes B-5 and L-1. It is also the foundation for the plugin (§8) |
| **P2** | **Add frontend tests.** Use `node --test` or vitest + jsdom for `routeMatches`, `tourForPath`, the state transitions (`start/next/back/close/finish/resume`) and `findTarget` (visibility, ranks). Commit the Playwright walk-through (all tours × admin/member × 1280/375, with the mocked API from `docs/tools/responsive-audit/fixtures.js`) as a tool, with an "anchor exists" assertion per step. | M | Closes L-8. It is the only guard against L-2 drift |
| **P2** | **Accessibility round.** `aria-describedby` on the step text; do not move focus when the step's own field has autofocus (B-7); a landmark (`role="region" aria-label="Tour"`) or a shortcut such as F6 / Alt+T to jump back to the balloon; `scroll-padding-bottom` equal to the sheet height on mobile; collapse the sheet while a text field has focus on mobile (RT-13). | M | L-6, B-7 |
| **P2** | **Content fixes.** Point C-04 at the detail screen (route `/cycle/:first` is not expressible today, so either add a "first item" route resolver or rewrite the text). Use `cycle-add-planning` or delete it. Make the bridge text tab-aware ("This step is on Settings · Profile"). Remove copied facts: build S-05's "3 days" from config, and P-01 and S-01 from `NAV_ITEMS` / `TABS`. | S | L-2, L-11, B-4 |
| **P2** | **Error state.** The Tours tab shows "Couldn't load the tours. Retry" when `refresh()` fails; keep a small `error` in the context. | S | B-6 |
| **P3** | **Extract UI strings for i18n.** Move the balloon, welcome and panel strings into a message module alongside `STEP_META`. Use keys rather than literal text, with ICU-style plurals. | M | L-7, the planned translation |
| **P3** | **Completion record.** Add a `completed_tours` column (JSONB or a small table `user_tour_completion(user_id, tour_id, version, completed_at)`), a "Done" badge in Settings → Tours, and optionally a `tour_version` to re-offer changed tours. | M | L-4; this needs a decision on scope (see §9) |
| **P3** | **Positioning v2.** Use left/right placements and an arrow; `ResizeObserver` and `IntersectionObserver` instead of 500 ms polling; hide or pin the balloon when the target is off-screen. | M | L-5 |
| **P3** | **Backend hygiene.** `max_length` on the schema fields; `active` stored as false when there is no tour; assert `MAX_STEPS` and the id lengths when the catalog loads. | S | B-8, B-9 |
| **P3** | **Unsaved-changes interplay.** Save the step only after navigation succeeds, by moving the `save` into a `useEffect` on location, or tell the person in the bridge why they are still on the form. | S | L-3 |

---

## 8. Genericity assessment for a reusable plugin

### 8.1 What is app-specific vs generic

| Generic (reusable as-is or with adapters) | App-specific (must be generated or configured per host app) |
|---|---|
| The state model `{welcome_seen, active, current_tour, current_step}` and its transitions | Tour and step content (titles, texts, admin variants) |
| Target resolution: ordered fallbacks, a visibility test, grace delay, timeout, MutationObserver | Anchor names and where they sit in the DOM |
| Balloon behavior: placement, bridge, jump selector, Esc, no focus trap, focus restore, reduced motion, mobile sheet | Styling (Tailwind tokens, `Button`, z-index values relative to the host's top bar) |
| Optimistic persistence with request sequencing; re-read on `visibilitychange` | The persistence backend (FastAPI/SQLAlchemy table, `/auth/me/...` endpoint, CSRF) |
| Server-side validation pattern: catalog-checked PUT, stale-id sanitising, upsert + row lock | Role model (`admin`/`member`, `vis.is_admin`), identity and session |
| `routeMatches` / `tourForPath` concepts | Routes, query-param tabs, sub-route semantics (B-1 shows that these need explicit configuration) |
| The welcome → tour → resume → "tour of this page" → "all tours" entry pattern | Where the entry points live (UserMenu, a Settings tab) |

### 8.2 Proposed framework-agnostic tour definition schema

One file per app, for example `tours/tours.yaml`, compiled to JSON. The ids are stable and namespaced. The text is a message key or an inline default, so that i18n is possible.

```yaml
version: 1                     # schema version
app: bank-of-ideas
defaults:
  maxStepsPerTour: 9
  placement: auto              # auto | top | bottom | left | right | corner
  missingTarget: corner        # corner | skip | wait
  waitForTargetMs: 8000
  routeMatch: exact            # exact | prefix
roles: [admin, member]         # host roles the conditions may refer to
anchors:                       # registry: one place to lint against the DOM
  main-nav:   { description: "Primary navigation", variants: [desktop, mobile] }
  idea-card:  { description: "First idea card", repeated: first }
  ideas-list: { description: "Ideas list container" }
tours:
  - id: platform
    title: { key: tours.platform.title, default: "Platform tour" }
    description: { default: "Where everything is…" }
    trigger: [welcome, menu, settings]     # where it can be launched
    entryRoute: null                       # null = not tied to an area
    steps:
      - id: platform.find-your-way         # stable, namespaced; never renumbered
        route: { path: /dashboard, match: exact }
        target: [main-nav]                 # ordered fallbacks
        placement: auto
        title: { default: "Find your way" }
        body:
          default: "Bank of Ideas has five areas…"
          byRole: { admin: "…admin wording…" }
        when: { roles: [admin, member], viewport: any }   # conditions; viewport: desktop|mobile|any
        waitFor: { selector: "[data-tour=main-nav]", notBusy: "main[aria-busy=true]" }
        advanceOn: null                    # optional: { event: "route", path: /ideas/:id } for learn-by-doing
      - id: platform.scope
        route: { path: /dashboard }
        target: [scope-toggle]
        when: { roles: [admin] }
        title: { default: "Everyone or only mine" }
        body: { default: "…" }
```

Rules the plugin should lint:
- unique ids;
- `≤ maxStepsPerTour` per role;
- every `target` is in `anchors`;
- every anchor exists in the source;
- every `route.path` exists in the router;
- a role-conditioned anchor is not used by a step that is visible to other roles;
- text length ≤ N characters;
- no orphan anchors (would flag `cycle-add-planning`).

### 8.3 Minimal runtime contract (what the host app must provide)

```ts
interface TourHost {
  router: {                                   // router adapter
    getLocation(): { pathname: string; search: string };
    navigate(to: string): void | Promise<boolean>;     // resolve false if blocked (unsaved-changes guard)
    subscribe(cb: () => void): () => void;
  };
  persistence: {                              // persistence adapter
    load(): Promise<TourState | null>;
    save(patch: Partial<TourState>): Promise<TourState>;
  };                                          // ready-made: localStorage, REST (`/me/onboarding`), custom
  user: { roles(): string[]; locale?(): string };
  i18n?: (key: string, fallback: string, vars?: object) => string;
  anchorAttribute?: string;                   // default "data-tour"
  layout?: { mobileMaxWidth: number; zIndex: number; bottomInset?: () => number; topInset?: () => number };
  render?: { Button?: Component; className?: Partial<Record<"balloon"|"title"|"body", string>> };
}
type TourState = { welcomeSeen: boolean; active: boolean; tour: string | null; step: string | null;
                   completed?: Record<string, { version: number; at: string }> };
```

The host also mounts `<TourProvider host catalog>` once, inside the router and inside the authenticated layout, and adds the anchor attributes. The plugin can generate the following for common stacks:
- a REST endpoint + migration (FastAPI/SQLAlchemy, Express/Prisma, Django);
- a localStorage adapter, for apps with no backend.

### 8.4 What a repo scanner needs to detect to propose tours

| Signal | How to detect (examples) | Feeds |
|---|---|---|
| Routes and route tree | React Router objects/JSX (`createBrowserRouter`, `<Route path>`), Next.js `app/`/`pages/`, Vue Router, Angular routes, SvelteKit | Step `route`; tour per area; `match` semantics (list vs `/new` vs `/:id` renders) |
| Primary navigation | `<nav>` elements, arrays like `NAV_ITEMS`, sidebar/tab-bar components; duplicates hidden per breakpoint (`hidden md:flex` / `md:hidden`) | The platform tour's "find your way" step; anchor variants |
| Main entities and CRUD screens | Pairs of list + `/new` + `/:id` routes; API clients/services; backend models and routers (`routes/ideas.py`, ORM models) | One area tour per entity: list → filters → item → create form |
| Forms | `<form>`, inputs with labels, required fields, submit buttons, autofocus | "Capture X" steps; which field to point at; autofocus conflicts |
| Filters and search | Components named `*Filter*`, `<input type=search>`, query-string state | "Find X" steps |
| Empty and loading states | Components or branches named `Empty*`, "No … yet", `loading ?` ternaries | Fallback targets; `waitFor` conditions; texts that work with empty data |
| Roles and permissions | `isAdmin`, `hasRole`, `require_admin`, `adminOnly` flags | `when.roles`; role-specific anchors |
| Settings and tabs | `?tab=` patterns, `role="tablist"` | Settings tour; query-param routes |
| Existing stable hooks | `data-testid`, `id`, `aria-label`, `aria-labelledby` sections | Candidate anchors (prefer adding `data-tour` next to them) |
| Help and docs | README, `docs/`, empty-state copy, tooltips | Draft texts (to be rewritten by a human) |
| Guards | `useBlocker`, `beforeunload`, modals | Navigation adapter must handle blocked navigation |
| Layout constraints | Sticky headers, bottom bars, z-index scale, breakpoints | `layout` config (insets, z-index, mobile width) |

The scanner's output for human review would be:
1. a **proposal** (a list of tours with rationale and step outlines);
2. `tours.yaml`;
3. a **patch** that adds `data-tour` anchors;
4. an adapter stub;
5. a **lint report** (§8.2) plus a generated Playwright walk-through.

### 8.5 What current code can become the reference runtime

- `Coachmark.jsx`: target search (with continuous re-resolution added), placement, mobile sheet, focus handling, Enter-only jump selector, bridge. Remove `useAuth`, `Button` and the Tailwind class strings (inject them through `render`), and remove `STEP_META` (inject the catalog).
- `OnboardingContext.jsx`: the state machine and the optimistic save with sequence numbers. Swap `useNavigate`/`useLocation` for the router adapter and `onboardingApi` for the persistence adapter. Save after a successful navigation (L-3).
- `tours.js` helpers: `routeMatches` with the `match` mode, `tourForPath`, `stepText` (generalised to `byRole` plus i18n).
- `WelcomeDialog.jsx` and `ToursPanel.jsx`: reference "entry point" components, as optional exports.
- `onboarding_service.py`, `schemas/onboarding.py`, the model and the migration: the reference REST persistence adapter for FastAPI/SQLAlchemy. Generalise it to validate ids against the shared catalog, or by format only.
- `test_onboarding.py`: a template for the generated backend contract tests.
- `docs/tools/responsive-audit/` (mocked API + Playwright): a template for the generated walk-through.

`HelpTip.jsx` is generic and small. It could ship as an optional "contextual help" primitive, but it is outside the tour engine.

---

## 9. Open questions for the user

1. **Source of truth.** Should the step order and roles move to the frontend, with the backend storing opaque progress validated only by format (simplest, and matches the plugin), or stay server-side with a shared JSON and a contract test?
2. **Completion.** Do you want to record "completed" per tour (a badge in Settings → Tours, the ability to re-offer a tour after its content changes), or keep today's "Finish erases everything"?
3. **Learn by doing.** v1 had self-completing steps and was replaced at your request. For the plugin, should `advanceOn` (advance when an event or route happens) exist as an *optional* feature, off by default?
4. **Sub-routes.** For list steps reached from `/x/new` or `/x/:id`, should the tour navigate to the list (proposed), or should the step adapt to the screen the person is on?
5. **C-04 "Inside a cycle".** Should it open a real cycle (the first one, if any) and point at "Add to cycle", or stay on the list with reworded text?
6. **Plugin target stacks.** Which stacks must the first version of the plugin support (React Router + FastAPI only, or also Next.js, Vue, Django/Express)? Is localStorage persistence acceptable as the default when the host has no backend?
7. **i18n timing.** Should the tours move to message keys now, ahead of the planned translation, or wait for the app-wide i18n decision?
8. **Analytics.** Is any usage measurement wanted (started, finished, abandoned at step N), or is that out of scope for privacy reasons?
9. **Test investment.** Is it acceptable to add a frontend test runner with a DOM (vitest + jsdom) for the tour engine, given that `npm test` today is plain `node --test` over `src/utils/`?

---

# Part 2 — Upgrade plan

> Written on 2026-12-06, after the analysis in Part 1, and adjusted with the user's feedback the same day.
> **Status: approved by the user on 2026-12-06 and built.** What was done, how it was verified and where it differs from this plan is in Part 3.
> **Language (primary rule):** everything the person sees stays in **English** — tour names, step titles, texts, statuses, buttons and badges. The names quoted below ("About this area", "Updated", "Show me around"…) are the literal English UI strings.

## 1. Goal

A collaborator who takes the tours should:
1. understand **the platform as a whole**: what it is for, and how an idea becomes a planning that ships in a cycle;
2. understand **what each area is for** and when to use it;
3. know **how to do the main tasks correctly**: capture an idea, plan it, put it in a cycle, follow it on the Dashboard.

The tour must feel **fluid**. That means no balloon pointing at nothing, no wrong screen, no lost highlight, no detour through another page to start a tour, and a clear sense of progress and of what to do next.

There are three kinds of people, and all three must be served:
- people who **skip** the tour;
- people who **only read** it;
- people who **want to do** each step themselves.

## 2. Decisions taken by the user (2026-12-06)

| # | Question (Part 1 §9) | Decision |
|---|---|---|
| U-1 | Where does the tour catalog live? | **Frontend only.** `tours.js` owns the tour ids, step order, roles, texts, routes and targets. The backend stores progress and validates only the format of the ids. |
| U-2 | Record that a tour was completed? | **Yes.** Each tour has a **version**. When the content of a tour changes (a platform change), its version goes up and the tour is offered again with the status "Updated". |
| U-3 | "Learn by doing"? | **Yes, optional and off by default.** The default stays "read and press Next". Whoever wants to can choose to do the steps themselves. |
| U-4 | Which stacks should the plugin support? | Open. The plugin must detect the stack itself. **Decided later**, in the plugin's own repository. |
| U-5 | Add vitest + jsdom? | **No.** Pure helpers are tested with the existing `node --test` (`npm test` over `src/utils/`). The full walk-through is checked with Playwright and the mocked API that already exists in `docs/tools/responsive-audit/`. |
| U-6 | Starting a tour from the account menu | **Start it right there.** Today "All tours" sends the person to Settings → Tours, where they must pick the tour again. The menu will list the tours and start the chosen one directly (see §3.4). |
| U-7 | Documents | **One document per change.** The analysis, the plan and the execution log of the upgrade live in this single file (Parts 1, 2 and 3), not in separate files. |

## 3. What changes for the collaborator

### 3.1 Structure of every area tour
Every area tour follows the same order:
1. **"About this area".** What it is for, when to use it, and how it connects to the others (Ideas → Planning → Cycles → Dashboard).
2. **Reading the screen.** What the main parts show.
3. **Doing the main task.** One step per action, in the order the person really does it, pointing at the real button or field.
4. **End card.** "You finished the Ideas tour", with **Start the Planning tour** and **Done** buttons. It always suggests the next tour in the flow.

### 3.2 Text pattern of each step
- **One sentence on what it is, one on how to use it.** About 220 characters at most, so it fits the mobile sheet without scrolling.
- **Button and field names are written exactly as they appear on screen**, in bold.
- **Words are explained only once.** "Stage" (of an idea) and "status" (of a planning) are explained in the platform tour, and the other tours refer back to them.
- **No copied facts that drift.** Tab and area lists come from the code (`TABS`, `NAV_ITEMS`); the invite expiry is said generically ("for a few days").
- **English only**, like the rest of the app.

### 3.3 The balloon
- **Header:** the tour name, plus a thin progress bar ("Ideas · 3 of 7").
- **Learn by doing (U-3):** steps with an action say "**Your turn:** click **New idea**", and the step moves on by itself when the person does it. **Next** stays available, labeled "Skip this step".
- **Focus:** the balloon does not take focus from a field that is already focused, such as the idea **Name** (B-7). The step text is linked to the balloon for screen readers (`aria-describedby`).

### 3.4 Where tours are started, and completion (U-2, U-6)
- **Welcome (first access):** three buttons:
  - **Show me around** — read mode, the default;
  - **Let me try** — learn by doing;
  - **Skip for now**.
- **Account menu (U-6):** a **Tours** group that starts any tour right there, with no detour through Settings. It contains:
  - **Resume tour** (when one was closed midway);
  - **Tour of this page**;
  - the list of all tours, each with its status, starting on click.

  The menu no longer navigates to Settings → Tours.
- **Settings → Tours:** stays as the full view. Each tour shows a status:
  - **Not started**;
  - **In progress (step N of M)**;
  - **Done**;
  - **Updated** — completed in an older version, with new content.

  Each tour also has **Start**, **Resume** and **Start over** buttons, and a **Learn by doing** switch.
- **"Updated" signal:** a small dot on **Tours** in the account menu when a tour you completed has new content. There is no pop-up and no modal; the person decides when to look.

## 4. New step outline

Titles and purposes only. The full texts (in English) are written during execution and reviewed by the user in the app. ★ marks a "learn by doing" step, A marks an admin-only step, and ⟶ marks a new anchor. The limit stays at 9 steps per tour.

**Platform** (8 steps for admins, 7 for members). This is the story of an idea.
| Step | Target | Purpose |
|---|---|---|
| P-01 | main-nav | The map: five areas, and the flow idea → planning → cycle |
| P-02 | ⟶ new-idea (the + button) | Everything starts as an idea; **+** opens the form from anywhere |
| P-03 | new-planning | A planning turns an idea into dated steps; its **status** moves the idea's **stage** |
| P-04 | new-cycle | A cycle groups plannings that ship in the same stretch of time |
| P-05 | stage-funnel | The Dashboard follows everything: stages from Draft to Shipped |
| P-06 A | scope-toggle | Everyone or Only mine |
| P-07 | settings-tabs | Settings: profile, categories, appearance (+ people, for admins) |
| P-08 | user-menu | Help is always here: (?) tips, and every tour in the account menu |
| End card | — | Suggests the Ideas tour |

**Ideas** (7 steps)
| Step | Target | Purpose |
|---|---|---|
| I-01 | ideas-header | About Ideas: what counts as an idea, when to add one, the stages |
| I-02 | idea-filters | Find an idea (stage, name, category, owner, Show inactive) |
| I-03 | idea-card → ideas-list | What opening an idea gives you: edit, create its planning, deactivate |
| I-04 ★ | ⟶ new-idea | Your turn: click **New idea** |
| I-05 ★ | idea-name | Your turn: type a short name (only the name is required) |
| I-06 | idea-organization | Category (its color shows on the Dashboard) and owner |
| I-07 ★ | ⟶ idea-save | Your turn: **Save**. Next: give it a planning |

**Planning** (8 steps)
| Step | Target | Purpose |
|---|---|---|
| L-01 | planning-list | About Planning: one planning per idea; dates, status, checklist |
| L-02 | planning-stages | Filter by stage |
| L-03 | planning-card → planning-list | What opening a planning gives you: tick the checklist, change the status |
| L-04 ★ | new-planning | Your turn: click **New planning** |
| L-05 | planning-main | Pick the idea (only active ideas without a planning) and describe it |
| L-06 | planning-schedule | Dates feed the calendar; status → stage, with one example |
| L-07 | planning-checklist | Break it into steps, each with an optional date |
| L-08 ★ | ⟶ planning-save | Your turn: **Save**. Next: put it in a cycle |

**Cycles** (6 steps)
| Step | Target | Purpose |
|---|---|---|
| C-01 | cycle-list | About Cycles: a sprint, a month; the ring shows progress |
| C-02 | cycle-row → cycle-list | On Course / Previous / Overdue |
| C-03 | cycle-filters → cycle-list | Find a cycle |
| C-04 ★ | new-cycle | Your turn: create a cycle (name, start, end) |
| C-05 | ⟶ cycle-timeline, on **the first cycle's own screen** | Inside a cycle: timeline and plannings |
| C-06 | cycle-add-planning (exists, unused today) | **Add to cycle** brings a planning in; **Unbind** takes it out |

C-05 and C-06 need a **"first item" route** (`/cycle/:first`), resolved from the cycle list in the cache. With no cycle yet, they stay on the list with an alternative text ("Once you have a cycle…").

**Dashboard** (7 steps): a new D-00, "About the Dashboard" (which questions it answers), then today's D-01 to D-06 with the texts reviewed.

**Settings** (7 steps for admins, 5 for members): today's S-01 to S-07 with the texts reviewed. S-01 gets an "about" sentence, and S-07 explains the **Done** / **Updated** statuses.

## 5. What changes in the code

### 5.1 Engine: the fluidity fixes (Part 1 §6)
| Fix | Problem it solves |
|---|---|
| Steps match their route **exactly** by default (`match: "prefix"` when wanted); `/ideas/new` is no longer "on" the `/ideas` step | B-1: wrong screen on Back and on "Tour of this page" |
| The target is looked up again **for the whole step**: when it disappears or a better one appears, the balloon follows; the wait goes beyond 3 s while the page is still loading | B-2 (Everyone / Only mine), B-3 (filters, slow Dashboard) |
| The bridge text names the tab ("This step is on Settings · Users") | B-4 |
| The step is saved only **after** the navigation succeeds; cancelling "Leave without saving?" keeps the tour where it was | L-3 |
| The Tours tab and the menu show "Couldn't load the tours · Retry" | B-6 |
| Unknown step ids are skipped instead of making the tour invisible | B-5 |
| Pure helpers (`routeMatches`, `tourForPath`, step order by role, completion status) move to `frontend/src/utils/tours.js`, tested with `node --test` | L-8, without a new test runner (U-5) |

### 5.2 Frontend catalog (U-1)
- `tours.js` gains, per tour: `version`, an ordered `steps` list, `adminOnly` per step, and `practice` per step (what "Your turn" waits for: a click on the target, a route, or an app event such as `idea:created`).
- The backend `_TOURS` and `ADMIN_ONLY` go away, and `GET /auth/me/onboarding` no longer returns `tours`.

### 5.3 Backend: progress and completion (U-2)
- **PUT `/auth/me/onboarding`** validates only the id formats:
  - tour: lowercase letters, digits and hyphens, ≤ 16 characters;
  - step: `X-NN`, ≤ 8 characters.

  This also closes B-8 and B-9.
- **New field `mode`** (`read` | `practice`) in `user_onboarding`.
- **New table `user_tour_completion`:**
  - columns `(user_id, tour_id, version, completed_at)`;
  - primary key `(user_id, tour_id)`;
  - cascade delete with the account;
  - created by migration `0009_tour_completion`.
- **The API:**
  - `GET` returns `completed: {tour_id: version}`;
  - `POST /auth/me/onboarding/complete {tour, version}` records the completion and closes the tour.
- **Tests:** `test_onboarding.py` is updated to cover format validation, the completion upsert, cascade delete, and member vs admin.

### 5.4 Account menu (U-6)
`UserMenu.jsx`:
- the **All tours** link (to `/settings?tab=tours`) is replaced by a **Tours** group listing every tour with its status;
- a click starts the tour on the spot;
- the group keeps the disclosure pattern and keyboard behavior the menu already has.

### 5.5 Learn by doing (U-3)
- **Events:** a tiny helper, `tourEvents`, fires `idea:created`, `planning:created` and `cycle:created` where the forms already save successfully. That is 3 places, with no change in behavior.
- **Practice mode:** a step with `practice` waits for its event or click, then moves on by itself.
- **Real data:** what the person creates during the tour is real data. It can be edited, deactivated or deleted as usual (data coherence rule), and the first practice step says so.

### 5.6 New anchors
- `new-idea`, on the top bar button and on mobile;
- `idea-save`;
- `planning-save`;
- `cycle-timeline`.

They are only `data-tour` attributes, with no visual change.

## 6. Phases and verification

| Phase | Content | Verification |
|---|---|---|
| 1 | Engine fixes (§5.1), frontend catalog (§5.2), backend progress and completion (§5.3, migration 0009) | `pytest` (all tests), `npm test` (new helper tests), build |
| 2 | Content (§3.1, §3.2, §4); balloon header and end card (§3.3); account menu Tours group (§5.4); Settings → Tours statuses; new anchors | Playwright walk-through with the mocked API (every tour × admin/member × 1280/375 px, "target exists" on every step); responsive audit (no sideways scroll; light, dark and Extra large) |
| 3 | Learn by doing (§5.5); welcome with three choices | Walk-through in practice mode; the user tries the tours in the app |
| 4 | Docs: Part 3 of this file; updates to `00-index.md`, `01-handoff.md` (session log), `02-change-history.md` and `03-decisions-not-adopted.md` (vitest declined; shared JSON catalog rejected; separate analysis/plan/log files replaced by one document) | Check the links between docs |

**Git:**
- all the work goes on a branch from `main`, `arch/tour-upgrade`;
- commits use the LabreCoder identity;
- at the end: push and a PR to `main`, merged with a merge commit (no squash).

## 7. Out of scope (for now)
- The generic plugin and the repository scanner (later, in another repository; the base is Part 1 §8).
- Translating the texts. The catalog stays ready for it, with all strings in one place, but there is no translation yet.
- Usage measurement (started, finished, abandoned).
- Balloon placement to the left or right of the target, with an arrow (Part 1 §7, P3).

---

# Part 3 — Execution log


> Done on 2026-12-06 on branch `arch/tour-upgrade` (from `main` at `db8c51a`), in the main folder with the usual compose (no worktree or preview container).

## 1. What was built, by phase

### Phase 1 — engine, frontend catalog, progress and completion
**Backend**
- `models/onboarding.py`:
  - `UserOnboarding.mode` (`read` | `practice`, CHECK `user_onboarding_mode_valid`);
  - the new model `UserTourCompletion` (`user_id`, `tour_id`, `version`, `completed_at`; PK `(user_id, tour_id)`; `ON DELETE CASCADE`; CHECK `version >= 1`).
- Migration `0009_tour_completion` (applied; `downgrade` → `upgrade` round trip checked).
- `schemas/onboarding.py`:
  - the response gains `mode` and `completed` and loses `tours`;
  - the PUT validates only the formats (tour `^[a-z][a-z0-9-]{0,15}$`, step `^[A-Z]-[0-9]{2}$`), so an id that would not fit the column now gives 422 instead of 500 (B-8);
  - new `TourCompletion` body (`tour`, `version` 1–10000).
- `services/onboarding_service.py`:
  - the catalog (`_TOURS`, `ADMIN_ONLY`, `MAX_STEPS`, `tours_for`) is gone;
  - with no tour, `active` is stored as false and the step is cleared (B-9);
  - new `complete_tour` upserts the version and closes the tour if it is the open one.
- `routes/auth.py`: `POST /auth/me/onboarding/complete` (same session and CSRF rules as the PUT).

**Frontend**
- `utils/tours.js`, new pure helpers tested with `node --test`:
  - `routeMatches`: exact by default, `match: "prefix"`, `:param` segments;
  - `tourForPath`, `stepsFor`, `stepIndex` (an unknown step counts as the first one, B-5);
  - `tourStatus`, `fillText`, `splitBold`, `boldList`, `writeMatches`, `resolveRoute`.
- `components/onboarding/tours.js`: the whole catalog. Each tour has `version`, `next` and an ordered `steps` list; each step has `adminOnly`, `doText`, `practice`, `match`, and the fallbacks for routes with a parameter.
- `router/settingsTabs.js`: the Settings tabs moved out of `pages/Settings.jsx`, so the tours read the same list.
- `context/OnboardingContext.jsx`:
  - steps come from the catalog by role;
  - a step on another screen is saved only after the navigation happens (L-3);
  - finishing calls `complete`;
  - it listens to the app's writes to follow "learn by doing";
  - a failed read exposes `loadError` (B-6);
  - "Inside a cycle" opens the cycle created in the tour, or the first one.
- `services/api.js`: after each successful write, a `boi:write` event on `window` (method, path, response). Only the tours listen to it.

### Phase 2 — content, balloon, end card, account menu, statuses
**New content.** It follows the outline in Part 2 §4: Platform 8/7, Ideas 7, Planning 8, Cycles 6, Dashboard 7, Settings 7/5 (admin/member).
- Every area tour starts with "About …".
- Every UI label in the texts was checked against the screen ("+ New Planning", "+ Create planning", "+ New Cycle", "On Course", "Full calendar", "Invite as user", "Automatic"…).
- `{areas}` and `{settingsTabs}` come from `NAV_ITEMS` and `SETTINGS_TABS`.

**Balloon (`Coachmark.jsx`)**
- Header "Ideas · 3 of 7" with a progress bar (`role="progressbar"`).
- `**bold**` labels.
- The "Your turn" box in practice mode.
- `aria-describedby` on the text.
- The step list moved next to the buttons.
- **The target is looked up for the whole step** (B-2, B-3). It is replaced when it leaves the page or a better one appears. The wait for the fallback uses a timer flag, not `Date.now`.
- **Focus:** the balloon only scrolls when the target is out of view. It does not take focus while the person is typing in a field (B-7); the step is then announced in a polite live region.
- **End card:** "You finished the Ideas tour", with "Start the Planning tour" / "Done".

**Account menu (`UserMenu.jsx`, U-6)**
- "Resume tour", then "Tour of this page".
- "All tours" unfolds the list inside the menu, with each status, and a click starts the tour on the spot.
- A small "Manage tours in Settings" link stays at the end of the list, for the full view and the "Learn by doing" switch.
- A dot on the avatar and an "Updated" chip when a completed tour has new content.

**Settings → Tours (`ToursPanel.jsx`)**
- A badge per tour: Not started / In progress / Done / Updated.
- "Start over" for tours that are done.
- The "Learn by doing" switch.
- "Couldn't load the tours · Retry".

**New anchors:** `new-idea` (top bar "+"), `idea-save`, `planning-save`, `cycle-timeline` (cycle ruler), `dashboard-header`, `users`.

### Phase 3 — learn by doing and the welcome
- **Welcome:** "Show me around" (read mode), "Let me try" (practice mode) and "Skip for now". Both start the platform tour; the mode is stored on the account.
- **Practice steps:**
  - I-04: the "+" opens `/ideas/new`;
  - I-07: `POST /ideas`;
  - L-04: opens `/planning/new`;
  - L-08: `POST /planning`;
  - C-04: `POST /cycle`.

  In practice mode the balloon shows "Your turn: …" and the main button becomes "Skip this step".

## 2. Where it differs from the plan (and why)
| Plan | Built | Why |
|---|---|---|
| I-05 ★ "type a short name" moves on by itself | I-05 shows "Your turn: type a short name, then press Next" and does **not** move on by itself | Moving on at the first typed letter would pull the balloon away while the person types |
| The tour follows the action only in practice mode | It follows the action **in both modes** (e.g. pressing "+" on "Capture a new idea" moves to the next step); only the "Your turn" text and "Skip this step" are practice-only | In read mode, doing the action used to leave the balloon in "This step is on …" (a dead end). Following the person is the fluid behavior, and it asks nothing of whoever only reads |
| Tours page: only Settings → Tours | The account menu also has the list (U-6), plus a "Manage tours in Settings" link | Starting is now direct; the link is only for the "Learn by doing" switch and the full view |
| Area tours have a "reading the screen" part | The Dashboard tour is all "reading" (it has no main task to do) | The Dashboard has no action of its own; its tasks are in the other areas |
| C-05 "timeline and plannings" | C-05 points at the cycle ruler (`cycle-timeline`), and C-06 at "Add to cycle" (falling back to the ruler for read-only cycles) | They are the two parts the person needs to read on the cycle screen |

## 3. Verification
- **Backend:** `pytest`, 182 passed. `test_onboarding.py` was rewritten for format validation, mode, completion upsert, closing on completion, CSRF on the new route, and cascade on account deletion; `test_review_2026_12_06.py` was adjusted to the catalog living in the frontend.
- **Frontend:**
  - `npm test`: 30 passed (11 new, in `utils/tours.test.js`);
  - `vite build` OK (the chunk-size warning was already there before).
- **Walk-through:** `docs/tools/responsive-audit/tour-walk.js` (Playwright, mocked API with a progress store that behaves like the backend), **226 checks, 0 failed**:
  - every tour × admin/member × 1280/375 px, opened from the account menu, with Next pressed to the end card. On every step the balloon is on its screen (no bridge), the target is highlighted and there is no sideways scroll; the completion is stored;
  - "Learn by doing" on the Ideas tour at 1280 and 375: "Skip this step" shows; clicking "+" moves on; Save ends with the end card and stores the completion;
  - the fluidity fixes: Back from I-05 to I-04 goes to `/ideas` with the target (B-1); "Tour of this page" from `/ideas/new` starts on the list (B-1); switching to "Only mine" on D-02 keeps the highlight (B-2).
- **Responsive audit** (`audit.js`): 8 pages (welcome, the tour on several screens, Settings → Tours, the account menu step, Ideas, the new idea form, the Dashboard, the cycle detail) × 12 configurations = 97 results, no sideways scroll, no page errors.
- **Not verified:** a manual pass by the user in the real app with a real account (the welcome, a full "Let me try" run with real data), and screen readers (NVDA/VoiceOver).

## 4. Left out (still open)
- Part 1 B-10 (a quick tab switch during a save can briefly roll the step back) and L-5 (left/right placement, arrow, `IntersectionObserver`).
- i18n of the texts (Part 2 §7).
- A keyboard shortcut back to the balloon (Part 1 L-6).
- The generic plugin: next stage, in another repository (base in Part 1 §8).

## 5. Adjustment after the user's test (2026-12-06)
**What the user found.** The flow worked well, both for doing the steps and for skipping the tour. But the tour box looked too much like the page: light on the light theme, dark on the dark theme, with little difference from the cards. The person might not realize that the box is the tour.

**Options shown.** Three were offered:
- A — a frame and a header band in the theme's accent color;
- B — an inverted box, using the opposite theme;
- C — dimming the page around the target.

**The user chose A + C.**

**What was built (`Coachmark.jsx`, `index.css`).**
- **Frame and band:**
  - the balloon gets a 2px frame in the accent color (`border-accent-600`) and a stronger shadow;
  - its header is a solid band in the accent color with white text: "Guided tour · {tour} · N of M", the progress bar and ✕;
  - the end card uses the same band ("Guided tour · Complete").

  It works in light and dark mode and in all 10 accent themes, because the band follows the color the person chose (the same pairing as the "+ New idea" button).
- **Light dimming of the page (spotlight):**
  - a transparent element with a large shadow is placed over the target. It dims the rest of the page (35% black in light mode, 55% in dark mode) and leaves a hole on the target;
  - `pointer-events: none` keeps the page usable, so "Learn by doing" can still click the real button;
  - it appears only while the target is on screen;
  - the top bar (z-30) stays above it, undimmed, so the main navigation and the account menu stay readable;
  - it follows the target on scroll and resize;
  - the 150ms movement is turned off with `prefers-reduced-motion`.
- **Detail:** the platform step titles lost their manual numbers ("1. Capture an idea" → "Capture an idea"), because the step list showed "2. 1. Capture…"; the band already shows "N of M".

**Verification.**
- Build OK.
- `tour-walk.js`: 226 checks, 0 failed.
- Responsive audit on the tour screens: no sideways scroll.
- Screenshots checked in light and dark mode at 1280px.

## 6. Fix: the balloon flashed in the corner on every Next (2026-12-06)
**What the user saw.** On each Next, a box opened and closed very quickly in the bottom-right corner, and then the balloon showed up in the right place.

**Cause.** Each step mounts a new balloon (`key = step`). For its first frame the target has not been found or measured yet (`pos = null`), and the old rule sent the balloon to the corner whenever `pos` was null. So it painted once in the corner, then jumped next to the target. It happened mostly when the step change came from a non-click update (a navigation, a server response), because React then paints before running the effect that finds the target.

**Fix (`Coachmark.jsx`).**
- The corner is now chosen on purpose (`pos = "corner"`) only in these cases:
  - the target is taller than 60% of the screen;
  - the target is hidden;
  - the search gave up (no target after the wait);
  - the person is off the step's screen (bridge);
  - mobile, where the balloon is always the bottom sheet.
- While the target is still being looked for, or was just found and not yet measured, the balloon is rendered **invisible** (`opacity-0`, `pointer-events-none`). It stays focusable, so the keyboard focus and screen reader behavior do not change, and it appears directly in its place.

**Verification.**
- `tour-walk.js` gained a "no flash" check. On every Next of the Dashboard (6), Platform (7) and Cycles (5) tours, it records the balloon after each DOM change (a `MutationObserver`, which runs before the browser paints) and fails if the new step was ever shown in the corner while its final place is next to the target.
  - The first version sampled once per frame (`requestAnimationFrame`) and missed the flash, so it was replaced.
  - Run against the old balloon: it fails (frames at x 872, the corner).
  - Run against the fixed one: 244 checks, 0 failed.
- Build OK.

## 7. Fix: the old step flashed as a "bridge" when Next changed screen (2026-12-06)
**What the user saw.** After the fix in §6 the flash was still there. The user recorded a slowed-down video. Its frames, extracted with ffmpeg, show a **second box** in the corner for a moment: "Guided tour · Platform tour · 6 of 8 · Everyone or only mine · This step is on Dashboard". That is the old step, on the new screen, as a bridge.

**Cause.** Since L-3, a step on another screen is saved only after the navigation happens. That is right, but it opens a window: in the first render of the new screen, the saved step is still the old one. The old balloon then sees itself "off its screen" and draws the bridge in the corner. The §6 check only looked for the *new* step in the corner, so it missed this one.

**Fix.**
- `OnboardingContext` gained `moving`. It is true from the moment the tour navigates to the next step's screen until that step is saved.
- `Coachmark` hides the balloon while `moving` is true.
- If the navigation is blocked ("Leave without saving?" kept the person on the form), `moving` is reset after 1.5s, and the balloon comes back on the current step.

**Verification.**
- The `tour-walk.js` flash check now also fails on any visible bridge during a Next, and covers the Settings tour (tab changes are screen changes too).
- Against the previous version (`c5fea85`) it fails, with the bridge in the corner on the Settings and Platform Nexts, as in the video. Against the fix: 250 checks, 0 failed.
- Build OK; `npm test` 30/30.
