# Independent review — `docs/tours-and-help/02-specification.md`

> Date: 2026-12-01. Independent reviewer; nothing was changed outside this file.
> Basis checked (read-only): `Bank_of_ideas` folder (branch `arch/v3`, with 1B/1C not committed): `frontend/src/` (pages, components, context, layouts, router, hooks, `index.css`, `theme-variables.css`), `backend/app/` (models, routes, services, `auth_deps.py`, migrations), `backend/tests/conftest.py`, `frontend/nginx.conf`, `docker-compose.yml`; original request in `docs/tours-and-help/01-original-request.md`; `docs/01-handoff.md` §1.
> Code paths below are relative to `Bank_of_ideas/frontend/src` and `Bank_of_ideas/backend/app`.

**Summary:** 24 findings — **2 high, 14 medium, 8 low**. Almost all the claims in §0 about the code check out (see "What is good"). The problems concentrate on four points: the balloon inside dialogs, the completion and counting rules, the layers and contrast, and a large scope for a first version.

---

## Findings

### RT-01 — Balloon inside the drawer: Tab leaves the dialog
- **Severity:** high
- **Where:** §0 item 7, §5.1 (`Coachmark`), §6 "Focus and keyboard", T-05, M2 criterion "Tab cycles between the drawer and the balloon", §9.3 ("`useDialogFocus` does not change").
- **Problem:** the controller lives in `MainLayout`, so the balloon only reaches the drawer through `createPortal`. In React, events from a portal bubble up through the **React tree** (portal → `TourController` → `MainLayout`), not through the DOM tree. The drawer traps focus in its own `onKeyDown` (`Ideas/IdeaDetailPanel.jsx:106-113`, which calls `trapTab` from `hooks/useDialogFocus.js`). Keyboard input used inside the balloon never reaches that handler. Result:
  - Shift+Tab on the drawer's 1st field goes to the balloon's last button, because `querySelectorAll` sees the balloon in the DOM;
  - Tab on the balloon's last button **leaves the drawer** (`aria-modal="true"`) and goes to the page behind it.

  The acceptance criterion fails, and the app loses the guarantee it has today in its dialogs. For the same reason, the Esc `stopPropagation` described in §6 has no effect: the balloon's Esc would never reach the drawer.
- **Suggested fix:** choose and write down one of the options and update §9.3:
  - (a) **Recommended:** a "slot" (`<TourSlot />`) rendered inside the drawer. The balloon becomes a React child of the `<aside>`, `trapTab` works without changes, and then the Esc `stopPropagation` becomes necessary and correct. In v1 only `IdeaDetailPanel` needs the slot.
  - (b) `Coachmark` handles Tab itself when it is inside a dialog, with a native listener on the container.
  - (c) `useDialogFocus` switches to a native listener.

  It is also necessary to include `[role="alertdialog"]` (used by `ConfirmDialog`) in the "dialog open" detection, and to create a keyboard test for the criterion.

### RT-02 — Completion and counting: blocked steps, facts that go backwards and a wrong total
- **Severity:** high
- **Where:** §3.1 ("Precondition not met… counts toward the total", "a skipped step counts as resolved"), §2.1 ("6 steps"/"8 steps" text), §4.1/§4.3, M2 criterion "the total becomes 5", M3 criterion "You're all set".
- **Problem:**
  1. **The tour may never finish.** If the person skips T-01, then T-02, T-03 and T-05 stay at "Not available yet". They count toward the total and are not "resolved", so "You're all set" and "Dismiss" never appear, and the only way out is "Hide this list".
  2. **Facts go backwards.** They are recalculated on every read, and the app allows undoing what produced them:
     - "Delete planning" (`PlanningDetailPanel`);
     - deleting the only checklist item;
     - "Unbind" from the cycle and deleting the cycle;
     - setting the idea back to "No category";
     - the member handing the idea over to another owner (UC-15).

     Items that were "Done" go back to pending, the "{k} of {N}" decreases, "You're all set" may disappear before "Dismiss" and balloons may come back.
  3. **The total contradicts §3.1.** The acceptance criterion says that T-05 without categories shows as "Not available yet" and that the total becomes 5. According to §3.1, however, "Not available yet" **counts** toward the total, while the step "that does not apply" leaves the total and shows the reason. The welcome has a fixed "6 steps", so it would show 6 when the total is 5.
- **Suggested fix:**
  - **Lock the "Done" from facts:** when the client sees a true fact, it writes `steps: {"T-0x": "done"}`. Facts only move things forward, never backwards, and "Restart tour" still clears the marks.
  - **Rule for blocked steps:** skipping a prerequisite marks the dependent steps as skipped, or a blocked step starts counting as resolved for completion purposes.
  - **A dedicated label for "does not apply"**, for example "Not needed: No categories yet. Only admins can add them." Fix the acceptance criterion and calculate the welcome's N with `computeSteps`.

### RT-03 — Welcome with the current `ConfirmDialog`: does not fit at 320px and contradicts §9.3
- **Severity:** medium
- **Where:** §2.1 ("built with the existing `ConfirmDialog`"), §6 (320px: `flex-wrap`, full width, `max-h-[85vh]` with scrolling), §9.3 ("`ConfirmDialog` does not change").
- **Problem:** the `ConfirmDialog` footer is `flex justify-end gap-2`, without `flex-wrap` (`Default/ConfirmDialog.jsx:78`), and the card has no maximum height or scrolling. The `fixed inset-0 flex items-center` layer centers it, and content taller than the screen is **cut off at the top and bottom, with no scrolling**.
  - At 320px about 240px of width remain (about 220px in "Extra large"). "Skip for now" and "Take the tour" (`px-4 text-sm`) get squeezed and the text wraps inside the buttons.
  - The admin text (≈330 characters, plus the footer) exceeds the usable height of a small phone.

  §6 asks for exactly what the component does not do, and §9.3 forbids changing it. There are also two details: `role="alertdialog"` is not the right role for a welcome, and a click on the backdrop is equivalent to "Skip for now" (`onMouseDown` on the backdrop), which the specification does not say.
- **Suggested fix:**
  - Either `WelcomeDialog` is its own component (`Card` + `useDialogFocus`, `role="dialog"`, `max-h-[85vh] overflow-y-auto`, buttons with `flex-wrap`);
  - or `ConfirmDialog` gets `flex-wrap` and a maximum height, and leaves the "does not change" list.

  State what happens on a click outside.

### RT-04 — Esc: where it is listened to and what it causes
- **Severity:** medium
- **Where:** §3.1 ("the ✕ and the Esc key are equivalent to 'Pause tour'"), §6, M2 criterion "Esc on any balloon".
- **Problem:**
  1. The specification does not say whether Esc is listened to only with focus on the balloon or on the `document`. If it is on the `document`, it also pauses the tour when the person uses Esc for other things:
     - cancelling the inline category edit (`Settings/CategoriesPanel.jsx:225`);
     - closing the `UserMenu` (listener on the `document`);
     - closing a native `<select>` or the drawer.
  2. **In the drawer**, Esc is the usual close gesture. With focus on the balloon, it "closes only the balloon" and **pauses the whole tour**. Resuming is only possible from the Dashboard (there is no "Resume tour" in the menu). That is a high cost for a reflex key.
- **Suggested fix:**
  - Esc only applies with focus inside the balloon.
  - Esc **hides the current balloon and returns focus to the target**, without pausing; the tour continues on the next step or through a "Show tip".
  - "Pause tour" stays only on the button and the ✕.
  - Consider "Resume tour" in the user menu as well when `paused`.

### RT-05 — Keyboard and screen reader beyond Tab (decision D-02 is sound, with conditions)
- **Severity:** medium
- **Where:** §6 "Focus and keyboard", "Reading order", "Live region"; D-02.
- **Problem:** not trapping focus in the balloon is the right decision, because the step requires using the real control. Four pieces are missing, however:
  1. **The balloon is at the end of `body`.** Keyboard users have to go through the whole page (for example, all the Ideas cards) to reach "Skip this step" or "Pause tour". A non-modal `role="dialog"` does not show up in screen readers' landmarks list.
  2. **Obscured focus (WCAG 2.4.11).** The fixed balloon (near the target on desktop; up to 45vh on mobile) can cover the element receiving focus when the person navigates with Tab.
  3. **Live region outside the modal.** When T-05 completes inside the drawer (`aria-modal`), the "Done: … Next: …" announcement comes out in `MainLayout`, and some readers ignore live regions outside the open modal dialog.
  4. There is no keyboard path from the target to the balloon; `aria-describedby` only reads the text.
- **Suggested fix:**
  - Put the balloon in the DOM right after the target's section (`position: fixed` still works, since there is no ancestor with `transform`), or give it a landmark (`role="region" aria-label="Tour"`).
  - Apply `scroll-padding-bottom` equal to the balloon's height while it is open (mobile) and reposition on `focusin`.
  - Have a live region inside the open dialog, or postpone the announcement until it closes.

### RT-06 — Layers: `z-[35]` sits **above** the top bar menus, not below
- **Severity:** medium
- **Where:** §5.1 (`Coachmark`: "above the top bar and the bottom bar (z-30) and below the drawer, the menus (z-40)").
- **Problem:**
  - The top bar is `sticky z-30` with `backdrop-blur` (`Topbar.jsx:13`), which creates its own stacking context. The user menu (`UserMenu.jsx:71`, z-40) and the sound panel (`SoundToggle.jsx:91`, z-50) are **inside** it and, on the page, count as z-30. A balloon with `z-[35]` is drawn on top of them.
  - The T-01(a) target is "+ New idea", next to the avatar. The balloon right below it covers precisely the menu that holds "Getting started", "Restart tour" and "Sign out".
  - The `CycleFilterPopover` (z-20, `Cycle/Filters/CycleFilterPopover.jsx:39`) also ends up underneath the balloon.
  - On desktop, when the target scrolls under the fixed top bar, the balloon (z-35) is drawn on top of the top bar.
- **Suggested fix:**
  - Use `z-[25]` for the balloon. It does not overlap the bottom bar, because it sits above it, and the T-01(a) balloon appears below the top bar.
  - Or hide the balloon while there is a menu or popover with `aria-expanded="true"`.
  - In both cases, hide or pin the balloon when the target leaves the screen (`IntersectionObserver`), and fix the text in §5.1.

### RT-07 — Target outline: insufficient contrast in 2 of the 20 combinations and conflict with focus
- **Severity:** medium
- **Where:** §5.1 ("Target highlight"), §6 "Light/dark", criterion "contrast of at least 3:1 in the 20 combinations".
- **Problem:**
  - **Contrast.** In light mode, `--color-ui-accent` = accent-600 (`theme-variables.css:94`). By my calculation (WCAG), the outline falls below 3:1 in two combinations; the specification's own acceptance criterion fails on them, and in dark mode (accent-400) all of them pass.

    | Theme (light mode) | On the page background (240 240 236) | On the surface (250 250 248) |
    |---|---|---|
    | Yellow (202 138 4) | ≈2.6:1 | ≈2.8:1 |
    | Green (22 163 74) | ≈2.9:1 | — |

  - **Conflict with focus.** The element has a single `outline`. The global `:focus-visible` (`index.css:33-35`, accent-500 with a 2px offset) and `[data-tour-active]` compete for the same property. With "Go to {control}", focus on the target becomes indistinguishable from the highlight, or one of the two disappears.
- **Suggested fix:**
  - Use `--color-ui-accent-strong`: accent-700 in light mode (Yellow ≈4.3:1, Green ≈4.4:1 on the page) and accent-300 in dark mode.
  - Use `[data-tour-active]:not(:focus-visible)` so the focus ring always wins.
  - **Out of scope, but worth telling the owner:** the current focus ring (accent-500) on light Yellow is at ≈1.7:1. The tour will move focus frequently.

### RT-08 — Dynamic order (D-07) renumbers the steps in the middle of the tour
- **Severity:** medium
- **Where:** §3.1 "Sequences", D-07.
- **Problem:** if the order comes from `categories_exist` on every read, it changes midway.
  - When the admin creates the 1st category in T-06 (1st place), `categories_exist` becomes true and the order goes back to the fixed one: T-06 jumps to 5th place, and T-01 goes from "Step 2 of 8" to "Step 1 of 8".
  - If the categories are deleted later, the order flips again.
  - The justification ("The member cannot create a category") does not explain the admin's order. The real reason is the "Category" field in the idea form.
- **Suggested fix:** a fixed order for the admin with T-06 first (simpler), or an order decided once at the start of the tour and stored.

### RT-09 — Incomplete state machine (reopening after completion, "Show me", precedence)
- **Severity:** medium
- **Where:** §2 (M1–M3 table), §2.3, §3.1, §4.1/§4.4; coherence rule.
- **Problem:**
  - **After "Dismiss"** (`status = completed`), the "Getting started" menu should "show it again", but the list only appears with `status ≠ completed`. The person can no longer **see** their own progress, which breaks the coherence rule.
  - **"Show me" on a skipped step:** it is not said whether the mark becomes `todo`. The "current step" is not stored either (it is always the 1st pending one), so after an F5 the tour goes back to a different step.
  - **`status = new`:** with the welcome waiting for a modal, the list appears without "Resume" or "Pause".
  - **"Hide this list" with the tour running:** it is not said whether the balloons continue.
  - **Precedence:** what does a skipped step become if it is later done according to the data?
  - **`PUT` transitions:** which ones does the server accept (`status = new` coming from the client? `completed` with pending steps?).
- **Suggested fix:** a table of states × actions × what appears on screen, including:
  - "Getting started" after completion (read-only list with "You're all set" and "Restart tour");
  - "Show me" writes `todo` and sets the current step (in memory, documenting the effect of F5);
  - precedence "fact done > mark";
  - transitions allowed on the server (422 for the others).

### RT-10 — Completion by event (T-06, T-07, T-08) with different rules
- **Severity:** medium
- **Where:** T-06, T-07, T-08; §5.1 (hook in `api.js`, watching `ThemeContext`).
- **Problem:**
  - T-07 only completes "after the step starts"; for T-06 and T-08 it is not said whether a `POST` made outside the step, with the tour paused or in another tab, counts.
  - Done in another tab, the event only counts for the tab that saw it.
  - **Admin of an old instance:** categories are already configured, but T-06 stays pending, because `category` has no author (`models/category.py`) and the fact cannot be derived. This also reduces the welcome's "{k} already done".
- **Suggested fix:**
  - A single rule: **any success records the mark, whether the step is active or not**, while `status ≠ completed`.
  - In T-06, when categories already exist, offer "Keep as is" (as in T-07).
  - For T-07, accept changes made before the step, or only "Keep as is", and drop watching `ThemeContext` if that simplifies things.

### RT-11 — Admin with "Everyone": T-02 and T-03 may not complete, with no warning
- **Severity:** medium
- **Where:** T-02, T-03; §4.3 (facts only about what is mine).
- **Problem:**
  - **T-02:** for the admin in "Everyone", the "Idea" selector lists free ideas from **everyone** (`pages/Planning.jsx:160-163`). Planning someone else's idea does not turn on `has_planning`, and the step stays open with no explanation. `planning` has no author, so the fact has no way to count this.
  - **T-03:** for the admin, `cycle_editable` is true on **every** cycle (`services/visibility.py:70-71`).
    - Someone else's cycle has a selector and "Add to cycle", and adding there does not complete the step.
    - The alternative text "This cycle belongs to someone else", which relies on read-only, never appears for the admin.
    - "The 1st row of an own cycle" cannot use `can_edit`; it needs to compare `owner_user_id === user.id`.
- **Suggested fix:**
  - In the admin's balloon, say "Pick one of your ideas" or suggest "Only mine" during T-02 and T-03.
  - In T-03, use the alternative text when `owner_user_id ≠ user.id`, even on an editable cycle.
  - Write down the "own cycle" rule.

### RT-12 — "Overdue" text does not follow the code
- **Severity:** medium
- **Where:** §0 item 10; §2.5, "Overdue" point.
- **Problem:** the code does `is_overdue = due_date < today and status ≠ "Finished"` (`services/cycle_service.py:112`), with the status calculated **only over the visible plannings** (`cycle_view`). A cycle without plannings is "Waiting Start" (`:44-45`), not "Finished". Consequences:
  - an empty cycle with its end date in the past **is** "Overdue";
  - "remove them from the cycle" (all of them) does **not** clear "Overdue";
  - the badge can differ between people;
  - for someone who sees the cycle in read-only mode, "move the end date" is impossible.
- **Suggested fix:** text close to "The end date has passed and not every planning in this cycle is completed or cancelled (an empty cycle counts too). Complete or cancel them, or move the end date.":
  - without "move the end date" for read-only viewers;
  - with "Counts only the plannings you can see." when `hidden_plannings > 0`.

### RT-13 — Mobile: virtual keyboard and a bridge that stays on screen
- **Severity:** medium
- **Where:** §3.1 "Bridge" and "Mobile", §6 "Below 768px"; T-01(b), T-02(b), T-05(c).
- **Problem:**
  - **Keyboard.** The "Name" field opens with `autoFocus` (`Ideas/IdeaFormPanel.jsx:88`). With the virtual keyboard open, a `fixed` balloon at the bottom (relative to the *layout viewport*) may cover the field or be hidden behind the keyboard, depending on the browser. No scenario handles this.
  - **Bridge.** It appears on every screen outside the route, while `running`, and takes up to 45vh above the bar. `main` only reserves `pb-24` for the bar (`layouts/MainLayout.jsx:34`), so the last items of lists may become unreachable under the balloon.
  - **Hard-coded number.** The `52px` in the formula repeats an internal value of `MobileTabBar`.
- **Suggested fix:**
  - Below 768px, collapse the balloon into a one-line strip ("Show tip") while a text field has focus, or use `visualViewport`.
  - Add space at the bottom of the page equal to the balloon's height (ResizeObserver).
  - Put the bar height in a shared CSS variable.
  - Test on a real phone or emulator.

### RT-14 — Persistence: race on the 1st `PUT`, non-atomic merge and stale tab
- **Severity:** medium
- **Where:** §4.2, §4.4 ("merges by key"), §4.7; "two tabs" criterion.
- **Problem:**
  - "The row is created on the first `PUT`": two tabs on first access generate two `INSERT`s, and one of them hits a PK violation (500).
  - Merging in Python (read, change, write) loses marks under concurrency. The acceptance criterion passes sequentially, but not in parallel.
  - Tab A does not find out what tab B did: it shows balloons for steps already done, or a tour that B paused.
  - The tests create the database with `Base.metadata.create_all` (`tests/conftest.py:81-82`), not with Alembic. If `ondelete="CASCADE"` and the `CHECK` are only in the migration, the cascade test passes in production and fails in the tests, or the other way around.
  - `anonymize` and `delete_user` use `db.delete(user)` (`services/user_service.py:380, 405`). A `relationship` without `passive_deletes=True` would make the ORM try to null the FK, which here is the PK.
- **Suggested fix:**
  - `INSERT … ON CONFLICT (user_id) DO UPDATE`, with the merge in SQL: `steps = (steps || :set) - :unset`.
  - Re-read the state on `visibilitychange`/`focus`.
  - FK, `CHECK` and defaults identical in the model and the migration; no `relationship`, or one with `passive_deletes=True`.
  - `updated_at` written in the service.

### RT-15 — Acceptance criteria: contradictions and gaps
- **Severity:** medium
- **Where:** §7.
- **Problem:**
  - **Three criteria cannot pass as they stand:** T-05 / total 5 (RT-02), "Tab cycles" (RT-01) and 3:1 contrast with the chosen token (RT-07).
  - **Criteria are missing for:**
    - T-03 completion and alternative texts;
    - T-06 (`POST` and `PUT`), T-07 ("Keep as is" and theme change), T-09;
    - "Restart tour" (clears the marks; the facts remain "Done");
    - "Hide this list" and the menu after "Dismiss";
    - role change; facts that go backwards;
    - the balloon on mobile above the bar, without covering the focused field;
    - a `PUT` that fails and is resent; a `GET` that fails (the app carries on without the tour);
    - session expiring with a balloon open; scope of Esc.
  - "Two tabs" needs to become a concrete test: two simultaneous `PUT`s and both marks stored.
- **Suggested fix:** add these criteria in Given/When/Then and adjust the three contradictory ones after deciding RT-01, RT-02 and RT-07.

### RT-16 — Large scope for a small app; the estimate is low
- **Severity:** medium
- **Where:** §5.1 ("500 to 700 lines"), §5.2, D-04, D-11.
- **Problem:** the package adds up to many pieces:
  - 9 steps, with 1 to 3 balloons and alternative texts each;
  - bridges on every screen and a balloon drawn inside dialogs;
  - dynamic order and 3 kinds of completion (fact, API event, theme event);
  - hook in `api.js`, in-house positioning (flip upwards, edges, resize, scroll, mobile mode) and a `MutationObserver` with a 5 s wait;
  - 8 empty states, 5 (?), `data-tour` in about 20 files and audit fixtures.

  A realistic number is between 1,200 and 2,000 lines of frontend, plus tests. The comparison with libraries is correct (in-house components remain the right choice because of the CSP, focus and the look), but "positioning a balloon is little code" underestimates RT-01, RT-06 and RT-13, which apply to the in-house solution too. `tour_version` and `welcome_seen_at` are not needed right now: `status ≠ new` already indicates the welcome was seen.
- **Suggested fix — a smaller v1:**
  - **In v1:**
    - backend (table + `GET/PUT`, which are cheap and justified by the shared computer);
    - welcome;
    - "Getting started" list driven by the facts (with the RT-02 lock);
    - "Show me" that leads to the route and shows **one** balloon on page targets, with no balloon inside dialogs (T-05 says "Open an idea → Edit → Category" in the list itself);
    - empty states for Ideas, Planning, Cycles and the cycle screen;
    - (?) only on the scale, the ruler and "Overdue".
  - **Left for v2:** balloon in dialogs, T-04 with 3 balloons, dynamic order, completion by theme event, automatic bridges on every screen, (?) for hidden plannings and "Only mine", `tour_version`.

  It is option (b) of D-04, expanded.

### RT-17 — `HelpTip` "right after the button in the DOM" does not fit the chosen places
- **Severity:** low
- **Where:** §2.5, §6 "(?) button".
- **Problem:** the chosen points cannot hold a text right after the button:
  - **scale:** the "From draft to shipped" heading is an `h3.panel-title` with `display:flex` and a link at the end (`Dashboard/StageFunnelCard.jsx:7-11`, `index.css:172`);
  - **"Overdue":** the badge is inside a flex `<p>` (`Cycle/CycleDetailPage.jsx:337-346`);
  - **`ScopeToggle`:** it is a flex row.

  Putting the text right after the button would leave a `<div>` inside an `<h3>`/`<p>` (invalid HTML), or the text would go into the heading's accessible name; it would also push flex rows at 320px.
- **Suggested fix:** `HelpTip` in two parts — the trigger in the heading and the panel as a sibling right after the heading or row (`aria-controls`) — or a positioned non-modal panel with the same *disclosure* semantics. Check at 320px.

### RT-18 — Texts that repeat what is already on screen
- **Severity:** low
- **Where:** §2.5 "{n} planning(s) you can't see"; §2.4 Categories (member) and the cycle screen.
- **Problem:**
  - **Hidden plannings.** The (?) repeats the text already visible under the dashed block (`CycleDetailPage.jsx:462-466`), the header note "Counts only the plannings you can see." and the removal dialog's "They are not deleted: their owners keep them.".
  - **Categories (member).** The addition "Only admins can add them." repeats the note already at the top of the panel (`CategoriesPanel.jsx:34, 138-142`).
  - **Empty cycle selector.** "Completed or cancelled plannings can't join a cycle." sits right above "Shipped and archived plannings can't be added to a cycle." (`CycleDetailPage.jsx:554-556`): the same rule with different vocabulary.
- **Suggested fix:** remove the hidden-plannings (?) and the member addition; in the cycle, use the stage vocabulary (Shipped/Archived) and do not repeat the rule.

### RT-19 — Small inaccuracies in the texts and in §4.7
- **Severity:** low
- **Where:** T-04(a), §2.5 (scale and "Only mine"), T-03(c), T-03 "Missing target", §4.7.
- **Problem:**
  - **Funnel.** It excludes ideas with a cancelled planning, which become "Archived" (`utils/dashboardMetrics.js:84`). "each active idea sits in one stage" is not exact, and the scale's (?) omits "Archived", which appears in the Ideas and Planning tabs.
  - **"Only mine … and your cycles".** `cycle_clause` also includes other people's cycles that contain your plannings (`visibility.py:80-85`).
  - **T-03(c).** "you can use the cycle's end date" only applies when the cycle has an end date, which is optional.
  - **"the form itself already explains".** `CycleFormModal` does not mark name and start as required; the error only appears after submitting.
  - **§4.7.** When signing in with another account, `SessionExpiredModal` already reloads the page (`window.location.assign("/dashboard")`, `:50-52`). The same account, however, signing in again after a 401 on the tour `GET`, does not re-read the state (the known 1C limitation).
- **Suggested fix:**
  - add "Archived: the planning was cancelled; it leaves the funnel";
  - "cycles you own or that include your plannings";
  - make the T-03(c) text conditional on the end date;
  - adjust the sentence about the form;
  - re-read the tour when `sessionExpired` goes from true to false.

### RT-20 — `aria-describedby` on the target erases existing hints and does not work on containers
- **Severity:** low
- **Where:** §6 ("the target gets `aria-describedby`"), §3.1 ("Go to {control}").
- **Problem:**
  - For the member, the "Category" and "Owner" selectors already have `aria-describedby` with the lock sentences (`IdeaFormPanel.jsx:124,143`; `IdeaDetailPanel.jsx:301,320`). Replacing the attribute erases those explanations.
  - Several targets are non-focusable containers — `stage-funnel`, `energy`, `next-deliveries`, `appearance`, `owners`, `planning-checklist` —, where the attribute is not read and "Go to" cannot set focus.
- **Suggested fix:**
  - Append the id to the existing value and restore the original value on leaving.
  - On a container, point "Go to" at the 1st control (for example, the 1st "Accent color" radio) or use a temporary `tabindex="-1"`.

### RT-21 — Empty states: missing cases
- **Severity:** low
- **Where:** §2.4; T-05 "Missing target".
- **Problem:**
  - **Admin in "Only mine"** with no ideas of their own sees "No ideas yet" even though there are other people's ideas. The same applies to Planning and Cycles.
  - **Stage tab other than "All"** (Ideas): it does not count in `activeCount`, and "Clear filters" (`resetFilters`) does not reset the tab.
  - **"Only inactive ideas".** The default filter `active = "true"` does not count as a filter. Detection must be explicit (`ideas.length > 0 && ideas.every(i => !i.is_active)`), and "Clear filters to see your ideas" (T-05) would not solve this case.
- **Suggested fix:**
  - a "You have no ideas yet. Switch Show to Everyone to see everyone's." variant in "Only mine";
  - "No ideas in this stage" + go back to "All";
  - write down the detection rule;
  - in T-05, use the "Show inactive" text.

### RT-22 — Account situations not covered
- **Severity:** low
- **Where:** §3.3 (role change), §4.6, §4.7.
- **Problem:**
  - **Promotion from member to admin.** With `completed`, steps T-06, T-08 and T-09 never appear; without `completed`, they appear as pending. This has not been decided.
  - **Stale role in the frontend.** The role is only updated through `/auth/me` (page load), so the frontend may show admin steps to someone who became a member.
  - **Deactivated and reactivated:** it is not stated that progress stays stored.
  - **Member with old ideas** (`legacy_ideas_pending`, UC-15): T-01 asks for the "first idea" while the old ideas are waiting to be assigned.
  - **Admin of an old instance:** "Unassigned" cycles leave `owns_cycle` false (fine, "Assign old cycles" is a non-goal, but it is worth saying).
- **Suggested fix:**
  - Decide on promotion (suggestion: it does not reopen; "Restart tour" solves it).
  - Return `role` in `GET /auth/me/onboarding` or calculate the steps on the server.
  - One sentence for deactivation and reactivation.
  - One line in T-01 when `legacy_ideas_pending` is true.
- **Checked and correct:** an anonymized or deleted account removes the row by cascade (`db.delete(user)` in both routes).

### RT-23 — Routes and the `api.js` hook: implementation details
- **Severity:** low
- **Where:** §4.4 ("current `/auth` router, which already requires a session"), §5.1 (`OnboardingContext`), §9.3 (`services/api.js`).
- **Problem:**
  - **Session.** The `/auth` router only has `csrf_protect` (`routes/auth.py:31`), which does not even act on `GET` (`auth_deps.py:57`). The session is required route by route (`Depends(current_user)`). Forgetting this leaves the `GET` open.
  - **Unfiltered hook.** It would cause a loop on the tour's own `PUT` and re-reads on `/auth/*`, and it would fire on every field auto-saved in the drawer and on every checklist tick.
- **Suggested fix:**
  - Explicit `Depends(current_user)` on both routes, with a 401 test.
  - The hook ignores `GET`, `/auth/*` and `/auth/me/onboarding`, groups nearby calls (*debounce*) and stops when `status = completed`.
  - Record that a 401 on this route opens the session modal, which is the desired behavior.

### RT-24 — New visuals without a preview, and icons against the CSP
- **Severity:** low
- **Where:** D-11, §5.1 ("an icon" per list item), §0 item 11; `docs/01-handoff.md` §1.4.
- **Problem:**
  - **Preview.** D-11 shows the owner only the empty states and the (?). The balloon, the target outline and the "Getting started" panel are also new visuals (rule §1.4).
  - **CSP.** If the icons are imported `.svg` files, Vite inlines those smaller than 4 KB as `data:` URIs, and that will be blocked by the `default-src 'self'` of phase 1D.
- **Suggested fix:** include the balloon, outline and list in the preview for the owner (for example, as states in the responsiveness audit) and use inline SVG in JSX, as `navigationItems.js` and `MobileTabBar` already do.

---

## What is good
- **§0 checks out against the code:**
  - `last_login_at` written on login and on invitation (`auth_service.py:455, 522`);
  - creating an idea or planning calls `goBack()`, and creating a cycle keeps the list;
  - the current empty texts are correct;
  - layers z-40, z-50, z-60 and z-70; `CycleRow` as a `<Link>`; `UserMenu` at the top at every size;
  - CSP still inactive in `nginx.conf`; 4 dependencies; 154 tests and 19/19 in 1B/1C.
- **The tour never creates data:**
  - it asks for a real idea (ideas cannot be deleted);
  - "Got it" on the invitation, so as not to create an account just for the tour;
  - no step leads to test data.
- **The facts are derived with `mine_idea_clause`, even for the admin.** There is no route to read another person's tour, nothing leaks between users (`categories_exist` is public to everyone), and the cascade covers deletion and anonymization (checked).
- **Progress stays in the backend per account.** The shared-computer and private-mode argument is correct, and appearance stays per device, as `docs/accounts-and-login/01-use-case-specification.md` requires.
- **D-02 (not trapping focus in the balloon) is sound:** the step requires the real control. It is conditional on RT-01, RT-04 and RT-05.
- **Motion and CSP:** no animation or dimming; `scrollIntoView` with `behavior: "auto"`, which respects the global `prefers-reduced-motion` rule; width in `rem`, which grows with "Extra large"; styles via CSSOM and compiled classes, compatible with the CSP.
- **Choices of place and mechanism:**
  - the (?) outside `CycleRow` (button inside a link);
  - the tour reopened from the user menu, with no new icon in the 320px top bar;
  - bridges instead of automatic navigation;
  - in-house components instead of a library.
- **Tests:** `computeSteps` as a pure function testable with the `node --test` the project already uses.
- **Prerequisites and environment:** dependency on 1B/1C, `alembic heads` and the container and port conflict well raised in §9.1.

## Final recommendation
**Needs adjustments before planning.**
1. Resolve the two high findings:
   - how the balloon gets into a dialog (RT-01; I recommend the `<TourSlot />` slot);
   - the completion and counting rules (RT-02).
2. Close the state machine and completion by event (RT-08, RT-09, RT-10).
3. Fix the design of layers, contrast, Esc and keyboard (RT-04 to RT-07) and the welcome (RT-03).
4. **Choose the v1 scope (RT-16).** With the smaller v1, a good share of the risks (RT-01, RT-08, RT-10, RT-13) gets out of the way.

The remaining findings (texts, empty states, route and persistence details) can be resolved in the implementation plan itself.
