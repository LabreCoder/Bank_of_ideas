# Welcome tour, tips and help — specification

> **Note (2026-12-06): historical.** The "nothing implemented" below is from that time. A smaller v1 came out of this specification and was later replaced; what holds today is in `docs/tours-and-help/04-plan-and-execution.md` §8 and §9.

> Status: **specification for review by the product owner; nothing implemented.** Written on 2026-12-01 (Claude Desktop session) on the `arch/v3-tour` branch.
> Basis: the request in `docs/tours-and-help/01-original-request.md`; the code read in the `Bank_of_ideas` folder (branch `arch/v3`, with login phases 1B/1C **not yet committed**); `docs/accounts-and-login/01-use-case-specification.md`; `docs/accounts-and-login/04-phases-1b-1c-execution-log.md` §8.
> Rules: `docs/01-handoff.md` §1 (not repeated here). Interface in English; screen texts in quotes.

---

## 0. What the current code changes in the plan

1. **"First access" cannot come from `last_login_at`.** Login and invitation acceptance already fill in that field (`services/auth_service.py`, near lines 455 and 522). That is why the tour needs its own state (§4).
2. **A member does not create categories** (UC-21; `CategoriesPanel.jsx` is read-only for them). "Configure categories (with the color)" becomes an admin-only step. The member gets "give an idea a category" instead, and that step disappears if there are no categories at all.
3. **Appearance stays in the browser.** It is stored in `localStorage` (`context/ThemeContext.jsx`), and light/dark is at the top (`ThemeModeSwitch`), not in the "Appearance" tab. The backend cannot check this step, so it completes through an event in the browser.
4. **Ideas cannot be deleted**, only deactivated with "Deactivate". The tour must not lead the user to create a test idea: the text asks for a real idea, and the tour never creates anything on its own.
5. **The current empty states do not teach.** Ideas shows "No ideas found with the current filters." even when there are no ideas at all; Planning shows "No planning found with the current filters.".
6. **After saving, the app does not open the created item.** Creating an idea or planning calls `goBack()` (goes back to the previous screen), and creating a cycle keeps the list open (`pages/Cycles.jsx`). The tour cannot count on the user landing on the detail, so it uses "bridges" (§3.1).
7. **The drawer and the modals trap focus.** This applies to the idea drawer (`IdeaDetailPanel`, z-40), the `DetailModal` (z-50), the `ConfirmDialog` (z-60) and the `SessionExpiredModal` (z-70). A balloon loose in `body` would end up underneath or outside Tab navigation. That is why the balloon is drawn inside the dialog that contains the target (§5).
8. **`CycleRow` is an entire `<Link>`**, and a (?) button inside a link is invalid HTML. The help for "Overdue" and "planning(s) you can't see" goes on the cycle screen (`CycleDetailPage`).
9. **The user menu (`UserMenu`) is at the top at every size**; the mobile bottom bar only has the 5 modules. That makes it the place to reopen the tour, without adding another icon to the top bar, which at 320px already cuts off the app name ("Bank of Ide…").
10. **"Overdue" is calculated in the backend** (`cycle_service.py`: the end date has passed and the cycle is not "Finished", that is, not all plannings are completed or cancelled). The help text follows the code.
11. **The production CSP is not active yet.** The `default-src 'self'` rule only goes into `nginx.conf` in phase 1D, but the design in this document already respects it.

---

## 1. Goals and non-goals

**Goals**
- Welcome the person on first access and show the path idea → planning (checklist) → cycle → Dashboard, using their own work.
- Teach by doing: each step asks for the real action and moves on when it happens.
- Leave short help at the points that confuse: maturity scale, cycle ruler, "Overdue", plannings the person cannot see, "Show: Everyone / Only mine".
- Store progress in the account, in the backend, so it is the same in any browser.
- Respect each person's situation: role (member or admin), data that already exists and permissions.

**Non-goals**
- Sample data or a "demo mode" (the tour never creates anything).
- Videos, animations, confetti, glow or pulsing effects.
- Translation (the interface stays in English).
- A full help center, search or chat.
- Tour usage metrics.
- Changing the look of existing screens beyond the empty states and the (?); everything uses `components/ui/` and the current tokens.
- Guiding the admin through the migration to accounts (linking owners to accounts, "Assign old cycles"); that belongs to the phase 1D roadmap.

---

## 2. Help moments

| # | Moment | When it appears | When it goes away | How to reopen |
|---|---|---|---|---|
| M1 | Welcome | On the 1st app page after signing in, if `status = new`. Waits for any open modal dialog to close, such as the session-expired one | With "Take the tour", "Skip for now" or Esc (which counts as "Skip for now") | It does not reappear. "Restart tour", in the user menu, starts the tour directly |
| M2 | Guided tour (balloons) | With `status = running`, when the screen is the current step's screen and the target is visible | When the step is completed (moves to the next one); with "Pause tour", ✕ or Esc (becomes `paused`); when all steps are finished | "Resume tour" (in the list), "Show me" (on each item) or "Restart tour" (in the user menu) |
| M3 | "Getting started" list | At the top of the Dashboard, while `status ≠ completed` and the list has not been hidden | When everything is done, it shows "You're all set" until "Dismiss". It also goes away with "Hide this list" | User menu → "Getting started" (shows it again and takes you to the Dashboard) |
| M4 | Empty states that teach | Whenever the screen is empty, with or without the tour | When there is data | Not needed |
| M5 | Help (?) | Always, at the 5 points in §2.5 | With Esc, another click on the (?) or a click outside | Click the (?) again |

### 2.1 M1 — Welcome
- **Format:** modal dialog built with the existing `ConfirmDialog` (`tone="primary"`): opened through a portal, with trapped focus, Esc cancels and focus starts on the safe option.
- **Title:** "Welcome aboard, {first name}", with the first name from `owner.name` (no name: "Welcome aboard"). It does not repeat "Welcome to Bank of Ideas", which the invitation screen (`TokenPasswordPage`) already shows.
- **Text for member:** "Bank of Ideas takes an idea from a rough draft to something shipped. A short tour shows you how in 6 steps, using your own work. You can pause at any time."
- **Text for admin:** replaces "6 steps" with "8 steps" and adds "It also covers categories, people and owners, which only admins manage."
- **If the data already shows steps as done:** adds "{k} of them are already done, so the tour skips them."
- **Footer:** "You can find the tour again in your account menu."
- **Buttons:**
  - "Take the tour": changes to `status = running` and opens the first pending step.
  - "Skip for now": changes to `status = paused`; the "Getting started" list (M3) stays on the Dashboard.

### 2.2 M2 — Guided tour
The rules are in §3.1. One balloon appears at a time, and never on top of a modal that does not contain the target.

### 2.3 M3 — "Getting started"
- **Where:** a `.panel` right below the `DashboardHeader`, before the funnel.
- **Title:** "Getting started", followed by a `<small>` with "{done} of {total}".
- **Items:** one per step of the role, in tour order. Each item has:
  - an icon;
  - the title;
  - the state in text: "Done", "Skipped" or "Not available yet: {reason}";
  - the "Show me" button, on pending and skipped items.
- **Header:** "Resume tour" when `paused`; "Pause tour" when `running`.
- **Footer:** "Hide this list", with the supporting sentence "Bring it back from your account menu."
- **All completed:** the panel then shows:
  - "You're all set";
  - "Tips stay one click away: look for the ? icons, or open your account menu.";
  - the "Dismiss" button, which changes to `status = completed` and hides the list.

### 2.4 M4 — Empty states that teach
They use the same look as the current empty states (`text-ui-text-muted` text and a dashed border where one already exists), with at most one button from `components/ui/`.

| Screen (file) | Today | Proposal |
|---|---|---|
| Ideas (`pages/Ideas.jsx`) | "No ideas found with the current filters.", always | **No ideas and no filters:** "No ideas yet" / "Capture anything worth exploring — a video series, a feature, a post. A name is enough to start." + "+ New idea".<br>**Only inactive ideas:** "All your ideas are inactive. Turn on "Show inactive" to see them."<br>**With filters:** the current text + "Clear filters". |
| Planning (`pages/Planning.jsx`) | "No planning found with the current filters." | **No plannings:** "No plannings yet" / "A planning turns an idea into dated steps." + "+ New Planning".<br>**No ideas:** the button becomes "+ New idea". |
| Cycles (`pages/Cycles.jsx`) | "No cycles created yet." | "No cycles yet" / "A cycle groups the plannings you want to ship in the same stretch of time — a sprint, a month, a quarter." + "+ New Cycle". |
| Cycle (`Cycle/CycleDetailPage.jsx`) | "No plannings bound to this cycle yet." | Adds "Pick one below and press Add to cycle."<br>**Empty selector:** "No open planning to add. Completed or cancelled plannings can't join a cycle." + "Planning" link. |
| Dashboard (`Dashboard/CategoryBalanceCard.jsx`) | "No ideas to show yet." | Adds "Each idea becomes a square here, in its category's color." |
| Dashboard (`Dashboard/NextDaysCard.jsx`) | "No deliveries with a due date yet." | Adds "Give a planning a due date and it shows up here." |
| Settings › Categories (`CategoriesPanel.jsx`) | "No categories yet." | **Admin:** adds "Add one so people can group their ideas."<br>**Member:** adds "Only admins can add them." |
| Settings › Users (`UsersPanel.jsx`) | The list shows only the admin, with no explanation | **Only one's own account:** "You're the only one here. Invite someone with + Invite user." |

### 2.5 M5 — Help (?)
The `HelpTip` component (§5) is a (?) button with its own accessible name. It opens a short text right below it, following the *disclosure* pattern (opens on click), not as a mouse-hover *tooltip*.

| Point | Where (file) | Accessible name | Text |
|---|---|---|---|
| Maturity scale | "From draft to shipped" heading (`Dashboard/StageFunnelCard.jsx`) | "About the stages" | "Draft: no plan yet. Shaping: planned, not started. In progress: being produced. Shipped: done. The stage follows the planning's status — you never set it by hand." |
| Cycle ruler | "Cycle ruler" heading (`Cycle/CycleDetailPage.jsx`) | "About the cycle ruler" | "The bar runs from the cycle's start to its end and fills up to today. Each pin is a planning's due date; red pins fall outside the cycle. Select a pin to open the planning." |
| "Overdue" | Next to the badge, in the cycle header (`CycleDetailPage.jsx`; not in `CycleRow`, see §0, item 8) | "What does Overdue mean?" | "The cycle's end date has passed and it isn't finished — a cycle finishes when all its plannings are completed or cancelled. Finish them, remove them from the cycle, or move the end date." |
| "{n} planning(s) you can't see" | Dashed block (`CycleDetailPage.jsx`) | "About plannings you can't see" | "They belong to ideas owned by other people, so their names and details stay hidden. Progress and status count only what you can see." For the cycle owner, adds: "Removing them from this cycle doesn't delete them." |
| "Show: Everyone / Only mine" | `auth/ScopeToggle.jsx` (admin only) | "About Everyone and Only mine" | "Everyone shows the work of all people. Only mine shows ideas you created or own, and your cycles. Your admin powers stay the same. The choice is remembered on this device." |

---

## 3. Tour steps

### 3.1 Common rules
- **Sequences:**
  - member: T-01, T-02, T-03, T-04, T-05, T-07 (6 steps);
  - admin: T-01, T-02, T-03, T-04, T-06, T-07, T-08, T-09 (8 steps);
  - when there are no categories at all, the admin's T-06 moves to 1st place (D-07);
  - the balloon shows the position in the sequence ("Step 2 of 6"), not the T number.
- **Step types:**
  - *do*: completes when a fact in the data (§4.3), an API call or a theme change shows that the action happened;
  - *read*: completes with "Done" or "Got it".
- **Balloons of each step:** each step has 1 to 3 balloons. Each balloon has a route and a target marked with `data-tour="…"` on the real element. After each navigation, the controller looks for the target with a `MutationObserver`, for up to 5 s, without repeated polling.
- **Bridge:** if the user is outside the current step's route, a fixed balloon appears with the title, a sentence and the "Let's go" button, which navigates to the route. On desktop it sits in the bottom-right corner; on mobile, right above the bottom bar. The tour only changes screens when the user presses a button.
- **Missing target:** if the user is on the right route and the target does not appear within 5 s, a fixed balloon appears that explains the case (described in each step) and offers a link to continue.
- **Mobile:** the balloon is fixed at the bottom, above the bar (§6). Each step only includes mobile notes when something else changes besides that.
- **Balloon controls:**
  - on all of them: "Step k of N", the title and the text;
  - *do* steps: "Skip this step" and "Pause tour";
  - *read* steps: "Back", "Next" (or "Done" on the last balloon) and "Pause tour";
  - the ✕ and the Esc key are equivalent to "Pause tour".
- **Already done according to the data:** the step shows as "Done" and the tour skips it. Someone who already has ideas never gets "Capture your first idea".
- **Precondition not met** (for example, creating a planning without having an idea): the item shows "Not available yet: {reason}" and a link to the missing step. It counts toward the total.
- **Step that does not apply to the person** (a member in a system with no categories): it leaves the total, and the list shows the reason.
- **On completing a step:** the live region announces "Done: {title}. Next: {next title}.", and the next balloon appears when its target is on screen.
- **Skipping:** "Skip this step" marks the step as `skipped`. The item keeps "Show me" in the list, and a skipped step counts as resolved for finishing the tour.

### 3.2 Member steps

**T-01 — "Capture your first idea"** (do)
- **Targets:**
  - (a) the "+ New idea" button at the top (`components/Topbar.jsx`, `data-tour="new-idea"`);
  - (b) on `/ideas/new`, the "Name" field (`Ideas/IdeaFormPanel.jsx`, `data-tour="idea-name"`).
- **Texts:**
  - (a) "Everything starts as an idea. Press the + New idea button at the top — a name is enough to start."
  - (b) "Give it a short name; category and description can wait. Then press Save. Ideas can be deactivated later but not deleted, so use a real one."
- **Completes when:** the `has_idea` fact becomes true.
- **Mobile / missing target:**
  - below `lg`, the button shows only "+" (the label is in `sr-only`), which is why the text says "+ New idea button at the top";
  - if the button is not found, the bridge appears with "Let's go" to `/ideas/new`.
- **Skip:** "Skip this step".

**T-02 — "Plan it, step by step"** (do)
- **Precondition:** `has_idea`.
- **Targets:**
  - (a) the "Plan an idea" bridge, which leads to `/planning/new`;
  - (b) the "Initial checklist" section (`Planning/PlanningFormPanel.jsx`, `data-tour="planning-checklist"`);
  - (c) if the planning was saved without a checklist: a bridge to `/planning`, the list header (`pages/Planning.jsx`, `data-tour="planning-list"`) and, in the detail, the new item field with the "Add" button (`Planning/PlanningDetailPanel.jsx`, `data-tour="checklist-add"`).
- **Texts:**
  - (b) "Pick your idea, then break it into steps — add at least one, like "Write the outline". Dates and status can wait. Then press + Create planning."
  - (c) "Open your planning and add the first step of its checklist. Checklist changes save instantly."
- **Completes when:** `has_planning` **and** `has_checklist_item` are true.
- **Missing target:** the "Idea" selector only lists active ideas without a planning. If it is empty (for example, all ideas inactive), the balloon says "None of your ideas is free to plan. Activate one in Ideas or capture a new one." and offers "+ New idea".
- **Skip:** "Skip this step".

**T-03 — "Group plannings in a cycle"** (do)
- **Precondition:** `has_planning`.
- **Targets:**
  - (a) on `/cycle`, the "+ New Cycle" button (`pages/Cycles.jsx`, `data-tour="new-cycle"`);
  - (b) if the person's own cycle has already been created and is empty: the 1st row of an own cycle (`Cycle/CycleRow.jsx`, on the `<Link>`, `data-tour="own-cycle"`);
  - (c) on `/cycle/:id`, the "Planning to add to this cycle" selector and the "Add to cycle" button (`Cycle/CycleDetailPage.jsx`, `data-tour="cycle-add-planning"`).
- **Texts:**
  - (a) "A cycle is a stretch of time — a sprint, a month — for the plannings you want to ship together. A name and a start date are enough."
  - (b) "Open your cycle to add plannings to it."
  - (c) "Pick a planning and press Add to cycle. If it has no due date, you can use the cycle's end date."
- **Completes when:** the `owns_cycle_with_planning` fact becomes true.
- **Missing target:**
  - the "New Cycle" modal (z-50) sits on top of the balloon, and the form itself already explains what to do;
  - after "Create cycle", the list stays open, and the tour moves on to balloon (b);
  - empty selector: shows the empty-state text (§2.4) and "Go to Planning";
  - someone else's cycle (read-only, no selector): "This cycle belongs to someone else. Open one of yours." and "Go to Cycles".
- **Skip:** "Skip this step".

**T-04 — "Read your Dashboard"** (read, 3 balloons)
- **Targets on `/dashboard`:**
  - (a) `Dashboard/StageFunnelCard.jsx` (`data-tour="stage-funnel"`);
  - (b) `CategoryBalanceCard.jsx` (`data-tour="energy"`);
  - (c) `NextDaysCard.jsx` (`data-tour="next-deliveries"`).
- **Texts:**
  - (a) "From draft to shipped: each active idea sits in one stage — Draft, Shaping, In progress or Shipped. The stage follows its planning."
  - (b) "Where your energy goes: one square per idea, in its category's color."
  - (c) "Next deliveries: the next 7 days and anything late. Select a day to see what's due."
- **Completes when:** the user presses "Done" on balloon (c) or opens a day in "Next deliveries" during the step.
- **Mobile / missing target:**
  - on mobile the cards are stacked, and the tour scrolls the page to each balloon's card;
  - while the Dashboard is loading, the tour waits; after 5 s, it shows "Your Dashboard is still loading." and "Try again".
- **When to do it:** it can be done at any time, but it makes more sense after T-03, when there is already data.
- **Skip:** "Pause tour" or "Skip this step" on the last balloon.

**T-05 — "Give an idea a category"** (do; member only)
- **Precondition:** `has_idea`.
- **No categories in the system** (`categories_exist = false`): the step does not apply and shows "No categories yet. Only admins can add them."
- **Targets:**
  - (a) on `/ideas`, the 1st card (`Ideas/IdeaCard.jsx`, `data-tour="idea-card"`);
  - (b) in the drawer, the "Edit" button (`Ideas/IdeaDetailPanel.jsx`, `data-tour="idea-edit"`);
  - (c) in edit mode, the "Category" field (`data-tour="idea-category"`).
- **Texts:**
  - (a) "Open an idea to give it a category."
  - (b) "Press Edit."
  - (c) "Pick a category. Categories are shared by everyone and only admins change them; their colors show on the Dashboard."
- **Completes when:** the `has_categorized_idea` fact becomes true. It already holds if the person picked a category when creating the idea in T-01.
- **Missing target:**
  - the drawer is a modal dialog (trapped focus, z-40), so the balloon is drawn inside it (§5);
  - if the list is empty because of filters: "Clear filters to see your ideas.".
- **Skip:** "Skip this step".

**T-07 — "Make it yours"** (do or confirm)
- **Target:** on `/settings?tab=appearance`, the "Accent color" group (`Settings/ThemePanel.jsx`, `data-tour="appearance"`).
- **Text:** "Pick an accent color and a text size. For light or dark, use the sun/moon switch at the top. These choices are saved on this device only."
- **Completes when:** after the step starts, the user changes `theme`, `mode` or `textSize` in `ThemeContext`, or presses "Keep as is".
- **Skip:** "Keep as is" (counts as done) or "Skip this step".

### 3.3 Admin steps
T-01 to T-04 and T-07 are the same as the member's. In place of T-05, the steps below come in.

If the role changes (admin becomes member), the admin-only steps leave the sequence on the next read; the stored marks remain.

**T-06 — "Create a category and pick its color"** (do)
- **Target:** on `/settings?tab=categories`, the creation form with the `CategoryColorPicker` (`Settings/CategoriesPanel.jsx`, `data-tour="category-add"`). If there are already categories, the target is the "Edit {name}" pencil of the 1st category.
- **Text:** "Categories group ideas for everyone, and only admins manage them. Add one and pick its color — or keep Automatic. The color shows on cards and on the Dashboard."
- **Text when there are already categories:** "Use the pencil to change a category's color."
- **Completes when:** `POST /category/` or `PUT /category/{id}` responds successfully (API event).
- **Skip:** "Skip this step".

**T-08 — "Invite a person"** (do or "Got it")
- **Target:** on `/settings?tab=users`, the "+ Invite user" button (`Settings/UsersPanel.jsx`, `data-tour="invite-user"`).
- **Text:** "Accounts are created by invitation. Invite someone and you get a link to send them — it's shown only once and expires in 3 days."
- **Completes when:** `POST /users/` responds successfully, or the admin presses "Got it". "Got it" exists because inviting someone just for the tour would create a real account.
- **Skip:** "Got it" (counts as done) or "Skip this step".

**T-09 — "Owners and accounts"** (read)
- **Target:** on `/settings?tab=owners`, the list (`Settings/OwnersPanel.jsx`, `data-tour="owners"`).
- **Text:** "Owners are the people ideas belong to. Every account is an owner, and people without an account can own ideas too. Invite as user gives an owner an account. Members don't see this tab."
- **Completes when:** the admin presses "Got it".
- **Skip:** "Skip this step".

---

## 4. Persistence

### 4.1 What to store (per account)
- `status`: starts at `new`, moves to `running` or `paused` and ends at `completed`.
- `welcome_seen_at`: when the welcome was seen.
- `checklist_hidden`: whether the "Getting started" list was hidden.
- `steps`: marks made by the person themselves on each step:
  - `done`: *read* steps, and steps T-06, T-07 and T-08, which complete by event;
  - `skipped`: skipped steps.
- `tour_version`: version of the tour script. Allows a future "what's new" without reopening the whole tour.

Do not store:
- what the data itself already says (the facts in §4.3);
- the appearance, which stays per device (`docs/accounts-and-login/01-use-case-specification.md` §5).

### 4.2 Model and minimal migration (`0005_onboarding`, `down_revision = "0004_auth"`)
```
user_onboarding
  user_id          INTEGER PRIMARY KEY REFERENCES app_user(id) ON DELETE CASCADE
  tour_version     SMALLINT    NOT NULL DEFAULT 1
  status           VARCHAR(10) NOT NULL DEFAULT 'new'
                   CHECK (status IN ('new','running','paused','completed'))
  welcome_seen_at  TIMESTAMPTZ NULL
  checklist_hidden BOOLEAN     NOT NULL DEFAULT false
  steps            JSONB       NOT NULL DEFAULT '{}'   -- {"T-04": "done", "T-02": "skipped"}
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
```
- **Its own table (1:1), not columns in `app_user`:** the login table stores only account data. When the account is deleted or anonymized, the tour row is deleted with it (cascade).
- **No row backfill in the migration:** an account without a row uses the default (`new`). The row is created on the first `PUT`.
- **`downgrade()`:** drops the table; only tour progress is lost.

### 4.3 Derived facts (calculated on every read, never stored)
The facts always consider only what belongs to the person (`visibility.mine_idea_clause`), even for an admin with "Everyone" turned on.

| Fact | Rule |
|---|---|
| `has_idea` | There is an idea of mine: I created it or its owner is mine, active or not |
| `has_planning` | There is a planning for an idea of mine |
| `has_checklist_item` | There is a checklist item in a planning for an idea of mine |
| `owns_cycle` | There is a cycle with `owner_user_id` equal to mine |
| `owns_cycle_with_planning` | There is a cycle of mine with at least 1 bound planning |
| `has_categorized_idea` | There is an idea of mine with a category |
| `categories_exist` | There is at least one category |

These are simple `EXISTS` queries, 7 per read.

### 4.4 Routes (in the current `/auth` router, which already requires a session and checks anti-CSRF)
- **`GET /auth/me/onboarding`** returns `{ tour_version, status, welcome_seen, checklist_hidden, steps, facts }`.
- **`PUT /auth/me/onboarding`** receives only the fields that change and merges by key, so that two tabs do not erase each other's marks:
  - `status`;
  - `welcome_seen: true`;
  - `checklist_hidden`;
  - `steps: {"T-04": "done" | "skipped" | "todo"}`, where `todo` undoes the mark;
  - `restart: true`, which clears `steps`, changes to `status = running` and shows the list again.
- **Validation:** ids outside the T-01…T-09 list or invalid values respond 422.
- **`PUT` response:** the same body as the `GET`.
- **Who has access:** only the account itself. There is no admin route to read another person's tour.
- **Why separate routes, and not a field in `/auth/me` (D-06):** `/auth/me` is already used in login, in the invitation and in the session modal. The facts need to be read again after each creation, without fetching the whole profile.

### 4.5 Why not use only `localStorage`
- **The request is for progress per account**, the same in any browser.
- **Shared computer:** `localStorage` belongs to the browser, not to the person. "Sign out" does not clear it, and the next account would inherit the state.
- **Only the backend knows certain facts:** "first access" and "already has ideas" depend on the account and on data filtered by visibility.
- **Private mode or blocked storage lose the state:** `ThemeContext` already handles that failure. With the tour stored in the browser, the welcome would appear on every visit.

`localStorage` and `sessionStorage` are left only for session conveniences; none is needed right now.

### 4.6 Old data
- **Admin linked to an owner that already had ideas (UC-18):** `has_idea` and `has_planning` already hold, so T-01 and T-02 show as "Done", and the welcome says how many steps were skipped.
- **Member invited for an old owner:** same situation, through that owner's ideas.
- **Accounts that already exist when the tour launches:** see the welcome once (D-09).

### 4.7 Failures
- **The `GET` fails:** there is no tour in this session, and the app carries on normally. It tries again on the next load.
- **The `PUT` fails:** the state stays in memory and is sent again on the next change. Nothing blocks usage.
- **The session expires in the middle of the tour:** the session modal (z-70) sits on top of everything. If the person signs in with another account, the tour state is read again for that account (the provider uses `key = user.id`).

---

## 5. Components

### 5.1 Proposal: in-house components
| New file | Role |
|---|---|
| `utils/onboarding.js` (+ `.test.js`) | Defines the steps (ids, roles, texts, balloons and completion rule) and the pure function `computeSteps(role, facts, steps)`. Tested with the `node --test` the project already uses |
| `services/onboarding.js` | `get()` and `update()` |
| `context/OnboardingContext.jsx` | Holds the state, the facts and the actions (`start`, `pause`, `skip`, `markDone`, `restart`, `hideChecklist`). Re-reads the facts after each successful API change (new hook in `api.js`) and watches `ThemeContext` for T-07 |
| `components/onboarding/TourController.jsx` | Picks the current balloon, finds the target, sets `data-tour-active` and shows the balloon. Hides the balloon when a modal dialog that does not contain the target opens |
| `components/onboarding/Coachmark.jsx` | The balloon. Goes into `body`, or **inside the dialog that contains the target**. Sits near the target from 768px up, or fixed at the bottom below that and for bridges. Uses `z-[35]`: above the top bar and the bottom bar (z-30) and below the drawer, the menus (z-40) and the modals |
| `components/onboarding/GettingStartedPanel.jsx` | The Dashboard list, with `.panel`, `.panel-title` and `Button` |
| `components/onboarding/WelcomeDialog.jsx` | The welcome, using the existing `ConfirmDialog` |
| `components/ui/HelpTip.jsx` | The (?) button and the text; exported in `components/ui/index.js` |

**Target highlight:** a single rule in `index.css`, `[data-tour-active] { outline: 2px solid rgb(var(--color-ui-accent)); outline-offset: 3px; }`. There is no animated shadow and no dimming of the page.

**Estimated size (assumption):** 500 to 700 lines of frontend.

### 5.2 External library or in-house components
| Criterion | Tour libraries (react-joyride, driver.js, Shepherd.js, Intro.js) | In-house components |
|---|---|---|
| "Learning by doing" | Built for "Next/Back"; moving on when the action happens in the data would have to be written separately | Built that way from the start: facts + events |
| Focus and app layers | The balloon goes into `body` and stays outside the Tab navigation of the drawer and the modals (`useDialogFocus`) | The balloon goes inside the target's dialog |
| Look | Their own CSS, which would have to be overridden; several dim the page with a layer (*overlay*) | `ui-*` tokens, 10 colors, light/dark and "Extra large" |
| Weight | New dependency (today there are only 4 in `dependencies`), some with extra positioning libraries | No new dependency |
| CSP `default-src 'self'` | Works if the CSS comes in the bundle. Breaks if the library injects `<style>` at runtime, which would require `'unsafe-inline'` (check each one) | Compiled Tailwind classes and `style` applied by React (CSSOM), which the CSP allows |
| License | Intro.js is AGPL or paid; the others must be checked in the chosen version | No license question |

**Recommendation: in-house components.** The core of the request (moving on through the real action, respecting roles and old data) would have to be written anyway. What a library would solve (positioning a balloon) is little code, and it would make focus, the look and the CSP worse.

---

## 6. Accessibility and responsiveness

**Focus and keyboard**
- **Welcome:** modal with trapped focus (`ConfirmDialog` pattern). Esc counts as "Skip for now", and focus goes back to where it was.
- **Balloons do not trap focus (D-02)**, because the user needs to use the real control:
  - each balloon is `role="dialog"` with `aria-modal="false"`, `aria-labelledby` (title) and `aria-describedby` (text);
  - the target gets `aria-describedby` pointing to the balloon text, and the screen reader reads the tip when the control receives focus.
- **"Go to {control}" and Esc:**
  - each balloon has the "Go to {control}" button, which puts focus on the target;
  - Esc closes the balloon (pauses the tour) and returns focus to the target;
  - inside a drawer or modal, the balloon's Esc uses `stopPropagation` so it does not also close the dialog underneath.
- **When focus goes to the balloon:**
  - when the user opened it ("Take the tour", "Show me", "Next", "Let's go");
  - when focus was lost (for example, it ended up on `body` after saving and going back).
  - If focus is on a field (like "Name", which opens with `autoFocus`), the balloon does not take it away; only the live region announces.
- **Reading order:** the "Getting started" list comes right after the Dashboard's `<h2>`. The balloon sits at the end of `body` (or of the dialog) and is linked to the target through the `aria-*` attributes described above.
- **(?) button:**
  - it is a `<button type="button">` with `aria-expanded`, `aria-controls` and its own name ("About the stages");
  - the text appears right after the button in the DOM;
  - Esc closes it and returns focus to the (?);
  - the touch area is at least 24×24 px (WCAG 2.5.8).
- **State in text:** each list item states its state in text ("Done", "Skipped", "Not available yet: …"), never by icon or color alone.
- **Live region:** a single one, in `MainLayout` (`role="status"`, non-interrupting), for the "Done: … Next: …" announcements.

**Motion**
- Nothing is animated: balloon and list appear without a transition.
- Scrolling to the target always uses `scrollIntoView` with `behavior: "auto"`, with no smooth scrolling.
- The global `prefers-reduced-motion` rule in `index.css` already cuts any transition.

**Responsiveness**
- **From 768px up:**
  - the balloon sits near the target (below, or above if there is not enough room);
  - maximum width of `22rem` (in rem, so it grows with "Text size");
  - the position is recalculated on `resize` and `scroll` (`ResizeObserver` and a passive listener);
  - it always stays 16px from the screen edges.
- **Below 768px (where the `MobileTabBar` exists):**
  - the balloon is fixed at the bottom, with `inset-x-4`, right above the bar: `bottom: calc(52px + 0.25rem + env(safe-area-inset-bottom) + 0.5rem)`;
  - maximum height of 45vh, with internal scrolling;
  - the page scrolls until the target is in the top third.
- **320px with "Extra large":**
  - the buttons in the balloon, the list and the welcome wrap (`flex-wrap`, full width below 640px);
  - the welcome uses `max-h-[85vh]` with internal scrolling;
  - no new icon goes into the top bar.
- **Light/dark and the 10 accent colors:**
  - tokens only: `bg-ui-surface`, `border-ui-border`, `text-ui-text-*` and `Button`;
  - the target outline uses `--color-ui-accent`, which is already adjusted for each mode;
  - inside `.topbar-dark`, the outline inherits the dark variables;
  - check an outline contrast of at least 3:1 in the 20 combinations (for example, "Yellow" in light mode).

---

## 7. Acceptance criteria

**M1 — Welcome**
- Given a new member (`status = new`) When they sign in for the 1st time Then they see "Welcome aboard, {first name}" with "6 steps", focus stays in the dialog and Esc is equivalent to "Skip for now".
- Given a new admin Then the text says "8 steps" and mentions categories, people and owners.
- Given an account that already has ideas through the linked owner When the welcome opens Then it says how many steps are already done.
- Given the session-expired modal open and the `new` state Then the welcome waits for the modal to close.
- Given the person chose any option When they sign in from another browser Then the welcome does not appear.

**M2 — Tour**
- Given T-01 active When the user saves an idea with a name Then T-01 becomes "Done", the live region announces "Done: Capture your first idea. Next: Plan it, step by step." and the bridge to T-02 appears.
- Given T-02 active When the user creates the planning without a checklist Then the step stays open and the balloon leads to "Add" in the detail; When they add an item Then the step completes.
- Given the user on `/ideas/new` with focus on "Name" When the balloon appears Then focus stays on "Name" and the screen reader reads the tip when the field is focused.
- Given T-05 active When the idea drawer opens Then the balloon is inside it, Tab cycles between the drawer and the balloon, and Esc closes only the balloon.
- Given a member in a system with no categories Then T-05 shows as "Not available yet" and the total becomes 5.
- Given the "New Cycle" modal open Then no balloon appears; When the modal closes Then the balloon comes back.
- Given Esc on any balloon Then `status = paused` and no balloon reappears until "Resume tour" or "Show me".
- Given an admin When they complete T-08 with "Got it" Then no account is created.

**M3 — Getting started**
- Given `status ≠ completed` and the list not hidden Then the Dashboard shows "Getting started · {k} of {N}" before the funnel.
- Given "Hide this list" Then the list disappears in all browsers and comes back via the user menu → "Getting started".
- Given all steps resolved Then "You're all set" appears until "Dismiss"; after that, `status = completed`.
- Given a skipped step When the user presses "Show me" Then the tour resumes at that step.

**M4 — Empty states**
- Given a member with no ideas When they open Ideas Then they see "No ideas yet" and "+ New idea", and not "No ideas found with the current filters.".
- Given only inactive ideas Then the screen shows the sentence telling them to turn on "Show inactive".
- Given active filters with no results Then the screen keeps the current text and adds "Clear filters".

**M5 — Help (?)**
- Given focus on the scale's (?) When the user presses Enter Then the text opens right below, with `aria-expanded="true"`; When they press Esc Then the text closes and focus stays on the (?).
- Given a tap on mobile Then the (?) opens and closes without depending on mouse hover.
- Given a member Then the (?) for "Show: Everyone / Only mine" does not exist (the selector does not appear for them either).

**Persistence**
- Given an account without a row When it calls `GET /auth/me/onboarding` Then it receives `status = "new"` and the correct facts.
- Given a `PUT` with `steps: {"T-99": "done"}` Then the response is 422.
- Given two tabs marking different steps Then both marks are stored.
- Given an anonymized or deleted account Then the tour row goes with it (cascade).
- Given a member Then the facts never count other people's data (test with someone else's idea).

**Accessibility and responsiveness**
- The responsiveness audit, including the tour states (balloon, list, welcome and (?)), gives 0 horizontal scrolling from 320 to 1920px, in light and dark modes and with "Extra large".
- There is no continuous animation; with `prefers-reduced-motion`, there is no transition.
- The target outline has a contrast of at least 3:1 in the 20 theme and mode combinations.

---

## 8. Open decisions

| # | Question | Options | Recommendation |
|---|---|---|---|
| D-01 | Is the tour mandatory? | (a) Optional: "Take the tour" / "Skip for now" + list.<br>(b) Mandatory on 1st access.<br>(c) No welcome, only the list. | (a) |
| D-02 | Is focus trapped in the balloon (requested in `docs/tours-and-help/01-original-request.md`)? | (a) Trapped only in the welcome; the balloons do not trap and have "Go to …".<br>(b) Trapped in all balloons. | (a). With focus trapped in the balloon, the user cannot reach the real control the step asks for |
| D-03 | Where to reopen the tour? | (a) User menu: "Getting started" and "Restart tour".<br>(b) A new (?) at the top.<br>(c) A "Help" tab in Settings. | (a). It exists at every screen size and does not crowd the top bar at 320px |
| D-04 | How many steps? | (a) 6 for member and 8 for admin.<br>(b) A core of 4 (idea, planning, cycle, Dashboard) and the rest only in the list.<br>(c) More steps (calendar, filters). | (a) |
| D-05 | Does the list stay after "Skip for now"? | (a) Yes, until completed or until "Hide this list".<br>(b) "Skip for now" hides everything. | (a) |
| D-06 | Where does the tour state live? | (a) `user_onboarding` table + `GET/PUT /auth/me/onboarding`.<br>(b) JSONB column in `app_user`.<br>(c) Field in `/auth/me`. | (a) |
| D-07 | If there are no categories, does T-06 come first for the admin? | (a) Yes, the order changes according to the data.<br>(b) Fixed order. | (a). The member cannot create a category |
| D-08 | Do the reading steps (T-04, T-09) and the invitation (T-08) complete with "Done" / "Got it"? | (a) Yes.<br>(b) Require an action. | (a). Avoids creating accounts or data just for the tour |
| D-09 | What to do with accounts that already exist at launch? | (a) Welcome once, with the steps already done marked.<br>(b) The migration marks `completed` for whoever has already signed in. | (a) |
| D-10 | Language? | (a) English.<br>(b) Translation (i18n). | (a) |
| D-11 | Do the empty states and the (?) ship together with the tour? | (a) Yes, in the same delivery, showing the owner first.<br>(b) Separate them. | (a) |

---

## 9. Impact

### 9.1 Dependency on login
- **The tour depends on the code from phases 1B/1C:** `AuthContext`, `UserMenu`, `ScopeToggle`, `visibility.py`, `/auth/*` routes and the Settings panels. That code is only in the `arch/v3` working tree (not committed), and `arch/v3-tour` (`3e61126`) does not have it yet.
- **Before implementing:**
  1. The owner validates 1B/1C and asks for the commit on `arch/v3`.
  2. Bring that commit into `arch/v3-tour` (`git merge arch/v3`, only on request).
  3. Check that `alembic heads` = `0004_auth`; the new migration will be `0005_onboarding`.
  4. Run the baseline: backend with 154 tests passing, frontend with build ok and 19/19.
- **Environment:**
  - `docker-compose.yml` pins the container names (`bank_ideas_db`, `bank_ideas_api`, `bank_ideas_frontend`) and ports 5432, 8000 and 5173;
  - bringing up the compose in the `-tour` folder while the main folder is up causes a conflict, and the database would be another, empty volume;
  - options: test one folder at a time, or use separate names and ports in an override. Ask the owner first.

### 9.2 Backend
- **New files:** `models/onboarding.py`, `schemas/onboarding.py`, `services/onboarding_service.py`, `migrations/versions/0005_onboarding.py`, `tests/test_onboarding.py`.
- **Changed files:**
  - `models/__init__.py`: register the model;
  - `routes/auth.py`: the 2 new routes.
- `services/visibility.py` is only reused, with no change.

### 9.3 Frontend
- **New files:** those in §5.1.
- **Changed files** (to receive a `data-tour` attribute, (?) button, empty state or mount point):
  - `layouts/MainLayout.jsx` (provider, controller and live region), `services/api.js` (notice of a successful change), `components/auth/UserMenu.jsx` (2 items), `components/auth/ScopeToggle.jsx` ((?)), `components/ui/index.js`, `index.css` (outline rule);
  - `components/Topbar.jsx`; `pages/Dashboard.jsx`, `Dashboard/StageFunnelCard.jsx`, `CategoryBalanceCard.jsx`, `NextDaysCard.jsx`;
  - `pages/Ideas.jsx`, `Ideas/IdeaCard.jsx` (accept `data-tour`), `Ideas/IdeaFormPanel.jsx`, `Ideas/IdeaDetailPanel.jsx`;
  - `pages/Planning.jsx`, `Planning/PlanningFormPanel.jsx`, `Planning/PlanningDetailPanel.jsx`;
  - `pages/Cycles.jsx`, `Cycle/CycleRow.jsx`, `Cycle/CycleDetailPage.jsx`;
  - `Settings/CategoriesPanel.jsx`, `ThemePanel.jsx`, `UsersPanel.jsx`, `OwnersPanel.jsx`.
- **Files that do not change:** `ThemeContext`, `ThemeModeSwitch`, `MobileTabBar`, `ConfirmDialog`, `useDialogFocus`.

### 9.4 Docs and verification
- `docs/tools/responsive-audit/{audit.js, extras.js, fixtures.js}`: include the tour states and a fixture for `/auth/me/onboarding`.
- Run the `responsive-auditor` and the `coherence-auditor`. Tour progress is visible in the list, editable ("Show me", "Skip this step", "Restart tour") and removable (restart, or account deletion).
- Update `docs/01-handoff.md` at the end, only on request.
