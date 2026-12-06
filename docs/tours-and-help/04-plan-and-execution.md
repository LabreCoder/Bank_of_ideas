# Plan — welcome tour, "Getting started" and help

> Status: **2026-12-06 — superseded by the tour upgrade (`05-upgrade-analysis-plan-and-execution.md`), which is what holds today.** §8 and §9 below describe the tours before the upgrade (rules that still hold: the tour does not look at the data; it goes forward, back and skips). The user tested v1 (§2 to §7) and did not approve it: with data in the database, steps already came marked and the tour "skipped" parts. Sections 2 to 9 stay as a record.
> Branch `arch/v3-tour`, created on 2026-12-01 from `arch/v3` (`3e61126`). Since 2026-12-05 it lives in the main folder (no worktree or separate preview).
> Basis: `docs/tours-and-help/02-specification.md` (written by an agent; 6 steps for member, 8 for admin, 11 decisions) and `docs/tours-and-help/03-specification-review.md` (independent reviewer; 24 findings: 2 high, 14 medium and 8 low).
> Interface in **English**, current look (components from `components/ui/`), no continuous animation.

---

## 1. The idea in one sentence
Whoever signs in for the first time gets a welcome and a short list of **first steps that mark themselves when the person actually does the thing** (create the idea, the planning, the cycle…). Each item has "Show me", which takes you to the right screen and points at the button.

## 2. Recommendation: start with a smaller v1
The reviewer showed that the specification's full package (balloons inside drawers and modals, an order that changes with the data, 3 kinds of completion, bridges on every screen) comes to **1,200 to 2,000 lines** and concentrates the most serious risks. The v1 below delivers the essentials and **eliminates the two severe findings**.

| | **v1 (recommended)** | v2 (later, if v1 is well received) |
|---|---|---|
| Welcome on 1st access | ✅ "Take the tour" / "Skip for now" | — |
| "Getting started" list | ✅ on the Dashboard, marked by what already exists in the database | — |
| "Show me" | ✅ takes you to the screen and shows **one** balloon pointing at a button **on the page** | balloon inside a drawer/modal |
| Steps | ✅ member: idea, planning, cycle, read the Dashboard, category on an idea, appearance · admin: + create category, invite person, owners | extra steps (calendar, filters) |
| Empty states that teach | ✅ Ideas, Planning, Cycles and the cycle screen | other screens |
| Help (?) | ✅ maturity scale, cycle ruler, "Overdue" | hidden plannings, "Only mine" |
| Progress saved per account (backend) | ✅ `user_onboarding` table + `GET/PUT /auth/me/onboarding` | — |
| Reopen | ✅ user menu: "Getting started" and "Restart tour" | — |

## 3. How v1 resolves the severe findings and the main medium ones
- **RT-01 (high), trapped focus:** the balloon would get into the drawer, but Tab would leave it. v1 **does not draw a balloon inside a drawer or modal**. The "category on an idea" step says "Open an idea → Edit → Category" in the list itself.
- **RT-02 (high), a tour that never ends and items that reopen:**
  - a step, once seen as done, **stays done**: the "Done" is stored and does not go back if the person later deletes the planning;
  - each step can be skipped on its own ("Skip this step");
  - a step that depends on another shows what is missing ("Create an idea first") with a link, instead of locking;
  - the total is counted on the fly, not fixed in the text.
- **RT-03, welcome at 320px:** a dedicated welcome component, with internal scrolling and buttons that wrap. `ConfirmDialog` does not change.
- **RT-04 to RT-07, Esc, keyboard, layers and contrast:**
  - Esc closes only the balloon, it does not pause the tour;
  - the balloon sits below the top bar and the menus;
  - the outline uses `ui-accent-strong` and does not clash with keyboard focus.
- **RT-11, admin in "Only mine":** the tour always uses **the admin's own** data ("Only mine"), with a sentence explaining it.
- **RT-14, two open tabs:** writing to the database uses `INSERT … ON CONFLICT`, and the screen re-reads progress when it becomes visible again.
- **The remaining findings** (texts, missing empty states, route details) are adjustments during development itself. The specification will be updated with the traceability table, as for login.

## 4. Decisions for you (recommendation first)

| # | Question | Recommendation |
|---|---|---|
| 1 (RT-16) | Scope | **Smaller v1** (section 2) |
| 2 (D-01) | Is the tour mandatory? | **Optional:** "Take the tour" / "Skip for now" |
| 3 (D-05) | After "Skip for now", does the list stay on the Dashboard? | **Yes**, until completed or "Hide this list" |
| 4 (D-03) | Where to reopen? | **User menu** ("Getting started", "Restart tour") |
| 5 (D-09) | People who already have an account when the tour launches | **See the welcome once**, with what they have already done marked as done |
| 6 (D-02) | Focus trapped in the balloon? | **No**: only in the welcome. Trapped in the balloon, the person cannot reach the button the step asks for |
| 7 | How to test the tour in Docker without disturbing the main folder | **One folder at a time:** when testing the tour, I shut down the app from the main folder and bring up the one from the `-tour` folder, with the **same database** (your data and accounts). Alternative: another set of containers with their own ports and an empty database |

## 5. Order of work
0. **Prerequisite, only on your request:**
   - you validate login (1B + 1C) and ask for it to be committed on `arch/v3`;
   - I bring that commit into `arch/v3-tour` (local merge).

   Without that, the tour has no `AuthContext`, no user menu and no `/auth/*` routes.
1. **Backend:**
   - migration `0005_onboarding` (`user_onboarding` table, one row per account, deleted together with the account);
   - `GET/PUT /auth/me/onboarding`, with the "facts" calculated from the person's own visible data;
   - tests.
2. **Frontend base:** `OnboardingContext`, welcome, "Getting started" list, page balloon and (?).
3. **Steps, empty states and (?)** on the screens (`data-tour` attributes and buttons).
4. **Verification:**
   - build and tests;
   - responsiveness audit with the tour states;
   - `coherence-auditor`, because progress must be viewable, redoable and resettable;
   - independent review;
   - hands-on test in the browser with you.

## 6. Existing files v1 touches (notice in advance)
- **Backend:** `models/__init__.py` and `routes/auth.py` (2 new routes).
- **Frontend:**
  - `layouts/MainLayout.jsx`, `components/auth/UserMenu.jsx` (2 items) and `components/ui/index.js`;
  - `pages/Dashboard.jsx`, `Ideas.jsx`, `Planning.jsx` and `Cycles.jsx` (list, empty states, `data-tour`);
  - `Dashboard/StageFunnelCard.jsx` and `Cycle/CycleDetailPage.jsx` (the (?));
  - `Settings/ThemePanel.jsx`, `CategoriesPanel.jsx`, `UsersPanel.jsx` and `OwnersPanel.jsx` (only `data-tour`).
- **Tool:** `docs/tools/responsive-audit/*`.

Nothing outside this list without notice.

## 7. Execution of v1 (2026-12-01, Claude Desktop session)

**Prerequisite:** login 1B + 1C was committed on `arch/v3` (`8edd5c2` backend, `603d8da` frontend) and brought into `arch/v3-tour` by fast-forward.

**Backend:**
- `models/onboarding.py` and migration `0005_onboarding` (`user_onboarding` table, deleted together with the account);
- `services/onboarding_service.py`, with the facts calculated only over the person's own data and the "done" fixed once the fact is seen;
- `schemas/onboarding.py`;
- `GET/PUT /auth/me/onboarding` in `routes/auth.py`;
- `tests/test_onboarding.py`: 14 tests, including steps that do not reopen, isolation between accounts, cascade and two tabs at the same time. **168 tests passing.**

**Frontend:**
- `context/OnboardingContext.jsx` and `services/onboarding.js`;
- `components/onboarding/`: `steps.js` (texts, screens and targets), `WelcomeDialog`, `GettingStarted`, `Coachmark` (balloon and bridge) and `HelpTip`;
- user menu with "Getting started" and "Restart tour";
- `api.js` notifies the tour after each creation or edit;
- `data-tour` targets, empty states (Ideas, Planning, Cycles, cycle) and 3 (?) (stages, cycle ruler, "Overdue").

**Verification:**
- **Hands-on test in the preview (http://localhost:5174, its own database):**
  - the welcome recognizes 3 steps already done by an owner with data;
  - the "Let's go" bridge leads to the step's screen and the balloon points at the target;
  - the cycle step completes on its own;
  - "Got it" moves forward;
  - changing the accent color completes the appearance step;
  - "Pause tour" and "Restart tour" work.
- **Independent code review:** 1 high finding, 6 medium and 6 low. Fixed:
  - a blocked step can be skipped in the list (the tour always ends);
  - "Getting started" works after "Dismiss";
  - Esc and ✕ close only the balloon and return focus;
  - the tour re-reads when `?tab=` changes and after each creation or edit;
  - the cycle step counts inside `/cycle/:id` ("Add to cycle");
  - mobile: balloon with a maximum height and space reserved at the end of the page;
  - a locked read reloads the row (`populate_existing`);
  - chain of blocked steps;
  - out-of-order responses are discarded;
  - the (?) stays inside the screen and opens upwards near the bottom;
  - the "Overdue" text changes for read-only viewers of the cycle;
  - sentence for the admin: "The tour counts your own work…".
- **Not fixed (low):**
  - the (?) inside the heading goes into the section's accessible name;
  - the target search gives up after 3 s on a very slow page (it shows a tip);
  - if saving step T-07 fails, the theme change is not resent.
- **Left for v2 (section 2):** balloon inside a drawer/modal, dynamic step order, the remaining empty states and (?).

## 8. Tour v2: guided step-by-step (2026-12-05) — **the rules hold today; the steps were replaced by §9**

**Why it changed.** The user tested v1 with a database that already had data (from tests and from the seed). Requests:
- the tour must not consider steps "done" because the database already has data;
- it has to be available at any time, for anyone;
- it has to be possible to go forward, back and skip, even on steps the person has already done;
- no separate folder or containers just to test the tour.

**Rules:**
- **It does not look at the data.** With an empty or a full database, the steps and texts are the same. No step marks itself, and there is no "blocked" or "does not apply".
- **Always available.** The user menu has:
  - "Take the tour", which starts from step 1 (becomes "Start the tour over" when there is already a stored step);
  - "Resume tour (step N of M)", which appears when the person closed it midway.
- **Free navigation.** The balloon has:
  - Back and Next (Finish on the last step);
  - a "Step N of M · title" list to jump straight to any step;
  - ✕ or Esc to close.

  Each step change takes you to the step's screen.
- **Doing is optional.** The balloon points at the place and explains. The person can use the real button (the balloon does not trap focus) or just carry on with Next.
- **Left the step's screen?** The balloon becomes a "bridge": "This step is on *Screen*", with "Go there", Back and Next.
- **Missing target** (for example, the ideas list is empty in the category step): the balloon sits in the corner with the same text.
- **Welcome:** appears once per account, with "Take the tour" or "Skip for now". The text is the same for any database.
- **Steps per role:** the same as v1. Member: T-01, T-02, T-03, T-04, T-05 and T-07. Admin: T-01, T-02, T-03, T-04, T-06, T-07, T-08 and T-09. The texts were rewritten to explain, not to demand an action.

**What is stored (`user_onboarding` table, one row per account, deleted with the account):**
- `welcome_seen_at`;
- `active` (tour open);
- `current_step` (where it is or where it stopped; null = from the beginning).

The v1 columns `status`, `checklist_hidden` and `steps` were removed. `0005_onboarding` was redone in place, because it had not yet been applied to the main database.

**API:**
- `GET /auth/me/onboarding` returns `{role, welcome_seen, active, current_step, steps}`;
- `PUT` accepts only `welcome_seen`, `active` and `current_step`. A step from another role gives 422, and so does an unknown field;
- if the account changes role, a `current_step` that does not exist in the new role goes back to null.

**Removed from v1:**
- the Dashboard's "Getting started" list;
- the "facts" calculated in the database;
- the done/skipped marking;
- the `api.js` notice after each save;
- automatic completion of the appearance step;
- the worktree, the preview on port 5174 and `preview-tour.ps1`.

**Kept:**
- the help (?);
- the empty states that teach;
- the `data-tour` targets;
- the mobile behavior (balloon fixed at the bottom, with reserved space).

**Verification:**
- 166 backend tests passing (12 for the tour, including "existing data does not change the tour");
- frontend build ok;
- browser test: with the user, at http://localhost:5173.

## 9. Several tours: platform + one per area (2026-12-05) — **this is what holds today**

**User request** (approved §8):
- besides "how to fill in", explain where each area is and what it shows (Dashboard, Ideas, Planning, Cycles);
- a tours section in Settings, with one tour per area;
- no tour with 20 or 30 steps.

The user left the design to me, with no questions, and will review it later at http://localhost:5173.

**Design:**
- **Platform tour** (the one from the welcome): overview. It shows one stop per area, the idea → planning → cycle flow and where to find help. It has 8 steps for member and 9 for admin (the extra one is "Everyone / Only mine").
- **A short tour per area**, with what the screen shows and how to fill it in:

  | Tour | Steps | Content |
  |---|---|---|
  | Dashboard | 6 | filters (cycle and, for admin, Everyone/Only mine), stages, energy by category, upcoming deliveries, intensity, projects and calendar |
  | Ideas | 5 | summary, filters, card (open, edit, deactivate), form (name), organization (category and owner) |
  | Planning | 6 | list and "+ New Planning", filter by stage, card, form (idea), dates and status → stage, checklist |
  | Cycles | 4 | create, list (On Course/Previous, ring, Overdue), filters, inside the cycle (Add to cycle, Unbind) |
  | Settings | 5 (member) / 7 (admin) | tabs, profile, categories, appearance and sound, Users and Owners (admin), Tours |

- **Limit:** no tour goes beyond 9 steps (`MAX_STEPS` in the backend, with a test).
- **Where to open:**
  - **Settings → Tours** (new tab, for everyone): the list of tours, with the number of steps, "Start" and, for a tour closed midway, "Resume (stopped at step N)" and "Start over";
  - **account menu:** "Resume tour (tour · step N of M)", "Tour of this page" (the tour of the area the person is in) and "All tours".
- **Balloon:** shows the tour name at the top and "Step N of M · title" as a selector to go to any step. It keeps Back, Next/Finish and ✕/Esc. The text changes for admin when needed (`adminText`).
- **Targets:**
  - each step points at a `data-tour` element; the balloon uses the first **visible** one (the top menu disappears on mobile, the bottom bar on desktop);
  - a fallback target (for example, the whole list, when the list is empty) is only used after 1.2 s, to give the cards time to load;
  - a target taller than 60% of the screen: the balloon goes to the corner and the screen scrolls to the start of the target.
- **No tour looks at the data** (rules from §8): steps and texts are the same with an empty or a full database.

**Data (migration `0006_onboarding_tours`, on top of 0005 already applied to the main database):**
- new column `user_onboarding.current_tour`. The stored step now belongs to the indicated tour;
- `GET /auth/me/onboarding` returns `{role, welcome_seen, active, current_tour, current_step, tours: {tour: [steps]}}`;
- `PUT` accepts `welcome_seen`, `active`, `current_tour` and `current_step`. An unknown tour, a step from another tour or an admin-only step for a member give 422;
- switching tours without specifying the step starts from the first one;
- if the account changes role and the stored step no longer exists, the tour restarts from the beginning.

**Files:**
- **Backend:**
  - `services/onboarding_service.py` (tour catalog);
  - `schemas/onboarding.py`, `models/onboarding.py`, `routes/auth.py`;
  - migration 0006;
  - `tests/test_onboarding.py` (16 tests).
- **Frontend:**
  - `components/onboarding/tours.js` (formerly `steps.js`: tours, texts, screens, targets);
  - `context/OnboardingContext.jsx`, `Coachmark.jsx`, `WelcomeDialog.jsx`;
  - `components/Settings/ToursPanel.jsx` (new) and `pages/Settings.jsx` (Tours tab);
  - `components/auth/UserMenu.jsx`;
  - `data-tour` targets in `Topbar`, `MobileTabBar`, `ScopeToggle`, Dashboard cards, `Ideas`, `IdeaFormPanel`, `Planning`, `PlanningCard`, `PlanningFormPanel`, `Cycles`, `CycleRow`, `ProfilePanel`, `CategoriesPanel` and `OwnersPanel`.
- **Audit:** `fixtures.js` and `audit.js` (`settings-tours` and `tour-account-menu` screens).

**Verification:**
- backend: 170 tests passing;
- frontend: build and tests ok;
- **full walkthrough in the browser (Playwright, stateful mocked API):** every tour with Next until Finish, as admin and member at 1280 px and as admin at 375 px. On all 37 steps (admin) and 34 (member):
  - the balloon appeared inside the screen;
  - it found the right target, never the fallback when the list had items;
  - Finish closed the tour;
  - Back, the step selector and Esc worked;
  - no page errors.
- responsiveness audit: 0 of 302 combinations scroll sideways (27 screens, including the Tours tab and the account menu balloon), and the extras flagged no problems.
