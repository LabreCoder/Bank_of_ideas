# UX review (heuristics, duplicates, first click, competitors): analysis, plan and execution

> One document for the whole change (rule U-7 of the tour upgrade):
> - **Part 1: Analysis** (2026-12-14). A heuristic review of every screen, an inventory of duplicate controls, a first-click test and a competitive scan. **§7:** the same day, with the app running, the findings were checked on screen. **§8:** a read-only walk through every screen with the real data (11 more findings, UX-46 to UX-56).
> - **Part 2: Plan.** Phases, the decisions the user still has to make, and verification. **Status: proposal. Nothing approved yet.**
> - **Part 3: Execution log.** Empty until work starts.
>
> Reviewed code: branch `arch/i18n` at `7d056ab` (same as `origin/arch/i18n`). **All the work of this review (every phase) lives on one branch, `ux/review`** (user decision, 2026-12-14), one commit per phase; the project-wide summary of the plan is in `docs/01-handoff.md`, section "Current work". UI strings are quoted in English from `frontend/src/i18n/en/*`. Paths are relative to `frontend/src/` unless they start with `docs/` or `backend/`.

---

# Part 1: Analysis

## 1. Method and limits

| What | How |
|---|---|
| Code review | Three read-only reviewers covered the screens: (a) shell, navigation, Dashboard, auth and shared components; (b) Ideas and Planning; (c) Cycles and Settings. Each applied Nielsen's 10 heuristics plus basic accessibility, and listed every pattern (header, primary action, edit and delete, confirmation, feedback, loading, empty state, back/close, filters). The most severe findings were then checked by hand in the code (§3 marks them "verified"). |
| Screens | First pass: the 1280 px light screenshots in `docs/tools/responsive-audit/shots/`, from the 2026-12-06/07 runs. They predate the translation: back then the top bar still had "+ New idea", which on `arch/i18n` was replaced by the language menu (`components/Topbar.jsx:80-82`). **Second pass (§7):** with Docker running, fresh screenshots of the current code and a script that reproduces the findings on screen (`docs/tools/responsive-audit/ux-check.js`). |
| First click | **Expert simulation, not a test with people.** For 13 typical tasks, the most likely first click was predicted from the screen's information scent (labels, position, visual weight). §5 explains how to run the real test. |
| Competitors | A web scan of CoSchedule, Planable, Notion, Trello, Asana, Linear, ClickUp and Aha! Ideas, using official help pages. Anything that could not be confirmed is marked as such (§6). |
| Severity | Nielsen scale: **4** catastrophe, **3** major (fix soon), **2** minor (fix when possible), **1** cosmetic, **0** not a problem. |

## 2. The ten problems that matter most

1. **An idea that stops has three names and two hiding places (UX-01, sev 3).** The button says "Deactivate", the list toggle says "Show inactive", and the stage tab "Archived" holds **cancelled plannings**, not deactivated ideas. Both look the same: a faded card. Someone who wants to "archive" an idea clicks the wrong thing.
2. **Two or three status vocabularies on the same card (UX-02, sev 3).** A card reads "In progress · In Development" (stage · planning status). On Cycles, "In Progress" (capitalised, orange) is a *cycle* status, with the same words and another meaning.
3. **The app never confirms what just happened (UX-03, sev 3).** There is no toast system at all (verified by grep). Creating, deleting, binding, unbinding and deactivating give no message. A new item is not highlighted, and a planning created from the idea drawer sends you back to the idea, so you never see it.
4. **Three ways of saving, sometimes on one screen (UX-04, sev 3).** The idea drawer saves each field on blur. The planning and cycle forms need "Save". The checklist "save[s] instantly". On the planning page the left half saves by itself and the right half does not. Typing a new checklist item even switches on "Unsaved changes" in the *Plan* panel.
5. **The Dashboard calendar contradicts itself (UX-05, sev 3, verified).** Clicking a day in "Next deliveries" or "Delivery intensity" does nothing if the "Full calendar" further down was last left in Day view (`pages/Dashboard.jsx:102-105`). Month counts planning due dates, while Week and Day count checklist items. The month hint ("Glyphs and counts show plannings with items due that day") is wrong.
6. **"Close" signs you out (UX-06, sev 3, verified).** In the session-expired dialog, "Close" and Esc call `signOut()` and go to the login screen (`components/auth/SessionExpiredModal.jsx:40-44, 72-76`), right after the dialog says "What you typed is still here."
7. **Two "Clear filters" buttons that do different things (UX-07, sev 3, verified).** On Ideas, the filter bar button does not reset the stage tab, but the empty-state button does (`pages/Ideas.jsx:174-178`). The bar button also hides when the only filter is a tab.
8. **Irreversible actions with no undo, confirmed in four different ways (UX-08, sev 2).** "Unbind" acts at once with no confirmation, while "Remove my planning from this cycle" asks first. Some confirmations are inline boxes and others are dialogs, and the button order flips (Cancel → Delete on cycles, Delete → Cancel on plannings).
9. **The most frequent action is far away (UX-15, sev 2).** Since "+ New idea" left the top bar, an idea can only be created from the Ideas page. Every competitor offers a global "+ New" and a keyboard shortcut.
10. **A server error looks like an empty account (UX-16, sev 2).** If loading fails, the lists come back empty (`services/queries.js:63`): the cards say "No open plannings." next to an error with no "Retry".

**Added after the walk-through with real data (§8):** **cycles in the past say false things (UX-46, sev 3).** A cycle from August reads "Waiting Start · Overdue · starts today" in December, and one that ended 136 days ago is still the "active cycle" in the top bar.

## 3. Every finding, by heuristic

H1 visibility of system status · H2 match with the real world · H3 user control and freedom · H4 consistency and standards · H5 error prevention · H6 recognition rather than recall · H7 flexibility and efficiency · H8 minimalist design · H9 error recovery · H10 help · A11y accessibility.

### 3.1 Major (severity 3)

| ID | Screen | Heur. | Problem and evidence | Fix |
|---|---|---|---|---|
| UX-01 | Ideas, Planning | H2 H4 | The end of an idea's life has three names: "Deactivate" (`i18n/en/ideas.js:65`), "Show inactive" (filter) and "Archived". "Archived" is actually the stage of a *Cancelled* planning (`utils/stage.js:7, 37`). Inactive ideas and archived plannings share the faded look (`index.css:117-118`). Planning shows the "Archived" tab **and** the "Show inactive" toggle side by side. Verified. | Decision D-1 (Part 2). One word per concept, one visual per concept, and a tab or toggle that really shows "my stopped ideas". |
| UX-02 | Ideas, Planning, Cycles, Dashboard | H2 H4 H6 | Stage (Draft/Shaping/In progress/Shipped/Archived), planning status (Not Started… Cancelled) and cycle status (Waiting Start/In Progress/Finished) show up together ("In progress · In Development", `components/ui/Stage.jsx:146`). Casing differs too: "In progress" (stage) vs "In Progress" (cycle) (`i18n/en/status.js:13, 20`). Nothing explains the difference. | Decision D-2: show the stage on cards and the planning status only on the planning page; give cycles their own words ("Upcoming / Running / Ended"); add a HelpTip. |
| UX-03 | All | H1 | No toast or global message. Create (`pages/Ideas.jsx:193-197`, `pages/Planning.jsx:157-166`), delete (`Planning.jsx:173-185`, `components/Cycle/CycleDetailPage.jsx:302-310`), bind/unbind (`CycleDetailPage.jsx:65-74`) and Settings saves (Categories, Owners, Users) end silently. | Phase 1: one toast component (`aria-live="polite"`), with "Undo" where possible and "Open" after a create; scroll to and highlight the new card. |
| UX-04 | Ideas drawer, Planning page, Cycle page, Settings | H4 H1 | Blur autosave with "Saving…/Saved" (`components/Ideas/IdeaDetailPanel.jsx:141-187`); "Save" plus "Changes saved successfully!" (`components/Planning/PlanningDetailPanel.jsx:538-547`); instant checklist ("Checklist changes save instantly."); "Save" plus "All changes saved" on the cycle page. `dirty = fieldsDirty \|\| pendingNewItem` (`PlanningDetailPanel.jsx:125-126`): typing a new checklist item marks the Plan panel as unsaved, and "Save" adds the item. | Decision D-3. Recommendation: autosave with a "Saved" indicator in every detail view (as the drawer already does); explicit submit only for *creating*. Until then, keep the pending item out of the Plan panel's state. |
| UX-05 | Dashboard | H1 H4 | Card clicks depend on `calendarView` (`pages/Dashboard.jsx:102-105`), which is stored in localStorage. Month uses `dueMap` (`components/Calendar/CalendarMonthView.jsx:29`) while Week and Day use checklist items (`components/Calendar/calendarViewUtils.js:7-17`). The hint text is wrong (`i18n/en/dashboard.js:131`). Verified. | The cards always open the modal in "due date" mode. Pick one meaning for the three views (or label each one), and fix the hint. |
| UX-06 | Session-expired dialog | H3 H5 | "Close" and Esc sign you out and lose what you typed, despite "What you typed is still here." (`i18n/en/auth.js:216`). Verified. | Rename it "Sign out", and make Esc do nothing (the dialog only leaves through "Sign in" or "Sign out"). |
| UX-07 | Ideas | H4 H1 | Same label, different results. `resetFilters` vs `clearAllFilters` (`pages/Ideas.jsx:174-178`); `activeCount` ignores the tab (`hooks/useIdeaFilters.js:17`). Verified. | One clear action that resets search, selects and tab; count the tab as a filter. |

### 3.2 Minor (severity 2)

| ID | Screen | Heur. | Problem and evidence | Fix |
|---|---|---|---|---|
| UX-08 | Cycle page, Planning page, Settings | H3 H4 | "Unbind" acts with no confirmation and no undo, and does not revert a due date it changed through "Confirm & apply date" (`CycleDetailPage.jsx:326`). "Remove my planning from this cycle" confirms (`:739`). "Delete cycle" uses an inline box (Cancel → Delete, `:711-727`); "Delete planning" also uses an inline box but Delete → Cancel (`PlanningDetailPanel.jsx:587-593`); checklist items use a modal `ConfirmDialog`; Users edit is Save → Cancel. | A single pattern: reversible actions are immediate, followed by an "Undo" toast; irreversible ones use `ConfirmDialog`; the button order is always Cancel (left), action (right). |
| UX-09 | New idea, New planning | H8 | **Duplicate exits.** New idea has three: "← Ideas", "✕ Cancel" (header) and "Cancel" (footer), all `onClose` (`components/Ideas/IdeaFormPanel.jsx:70, 83, 178`). New planning has two. Verified. | Keep the breadcrumb and the footer "Cancel". Remove the header "✕ Cancel". |
| UX-10 | Ideas, Planning, Cycles, Settings | H4 | **Four ways to create** and **two ways to open details**. Ideas and plannings are created on a page; cycles in a modal that leaves you on the list (`components/Cycle/CycleFormModal.jsx:49`, `pages/Cycles.jsx:91-94`), even though adding plannings only works on the cycle page; categories, owners and users inline. An idea's detail opens in a drawer over the list (verified on screen), while planning and cycle details are pages. | Decision D-4. At the very least, after "Create cycle", go to `/cycle/:id`. |
| UX-11 | Dashboard, "Week of" | H4 H5 | **Duplicates that lie.** "+ A quick recap post", "+ A newsletter" and "+ A behind-the-scenes photo" all open `/ideas/new` blank (`components/Dashboard/EmptyWeekCard.jsx:21-25`). Verified. | Pre-fill the name (`/ideas/new?name=…`), or use a single "+ New idea" with the suggestions as text. |
| UX-12 | Top bar + Settings → Sound | H4 H8 | **Harmful duplicate.** The top bar has volume and no "None", and picking a track starts it (`components/SoundToggle.jsx:106-143, 375-378`). Settings has "None", no volume, and picking does not play (`components/Settings/SoundPanel.jsx:18-39`). Users see a developer note: "This lives here temporarily for testing — it'll move to a topbar icon later." (`i18n/en/settings.js:248`). Verified. | Remove the Sound tab (or make it a mirror of the top-bar control) and delete the note. |
| UX-13 | Top bar, Profile, auth screens | H1 H4 | Three language controls (a flag list, a panel, a native select). The top bar hides save errors: `.catch(() => {})` (`components/LanguageMenu.jsx:49`). Profile does show "Couldn't save it to your account…". | Keep the top-bar shortcut, but show the same error message; use one picking style. |
| UX-14 | Settings → Appearance | H6 H4 | Dark mode lives only in the top bar. Appearance says "Light and dark mode: use the sun/moon switch in the top bar." (`i18n/en/settings.js:236`). The switch's instructions are only in a `title` tooltip, which touch screens never show. | Add Light / Dark / System to Appearance (same `useTheme`, so it stays in sync). |
| UX-15 | Shell | H7 | No global create. The comment at `components/Topbar.jsx:80-82` records that "+ New idea" moved to the Ideas header. The Dashboard has no create button except the misleading suggestions (UX-11). No shortcut and no search (only Esc is handled). | Decision D-5: a global "+ New" (idea / planning / cycle) with a key ("N"), and a command palette later (Phase 3). |
| UX-16 | Dashboard, Ideas, Cycles | H9 H1 | A load error renders as empty lists (`services/queries.js:63`). The banner has no `role="alert"` and no "Retry" (`pages/Dashboard.jsx:120-124`, `pages/Ideas.jsx:308`, `pages/Cycles.jsx:210`), even though `refetch` exists. | `role="alert"` + "Retry"; hide the cards while there is an error. |
| UX-17 | Planning, Cycles, forms | H5 H9 A11y | No `min` on end/due dates (`components/Planning/PlanningFormPanel.jsx:160-172`, `CycleFormModal.jsx:76-90`, `CycleDetailPage.jsx:618-622`). The backend rejects them later ("due_date cannot be earlier than start_date", `backend/app/schemas/planning.py:21`). Errors show in the footer, not next to the field, with no `aria-invalid` (`IdeaFormPanel.jsx:177`). Required fields are not marked. | `min={start}`, an inline error next to the field with `aria-describedby`, required fields marked, and focus moved to the first invalid field. |
| UX-18 | Settings, Ideas drawer, checklist | H3 | Text gets lost without warning. No Settings panel uses `useUnsavedChangesGuard`, and switching tabs unmounts the panel (`pages/Settings.jsx:58-66`). Esc on the idea drawer closes it before the blur save (`IdeaDetailPanel.jsx:131-135`, inferred). An open checklist-item edit does not count as dirty (`PlanningDetailPanel.jsx:120-126`). | Extend the guard to these three places, or flush pending saves when closing. |
| UX-19 | Categories, Owners, Users | H5 | Confirm, then get refused. Deleting something in use is confirmed and then refused by the server (in-use notice). Owners show "N ideas" but keep the trash icon active; Users always offer "Delete" (`components/Settings/UsersPanel.jsx:285`). | Disable it up front with the reason ("Used by 4 ideas"), and show the count on categories. |
| UX-20 | Settings → Users | H5 H8 | Each row has up to 6 identical buttons; Edit sits next to Deactivate, Delete and Anonymize (`UsersPanel.jsx:293-296`). Nothing marks the irreversible ones. | "Edit" visible, the rest in a "More" menu, destructive ones in the danger style. |
| UX-21 | Shell | H1 A11y | `document.title` is always "Bank of Ideas" (`index.html:7`). The logo is an `<h1>` on every page (`Topbar.jsx:29`). Pages use `<h2>`, except Planning, which uses `<h1>` (so two h1s). | One `<h1>` per page and a title that follows the page ("Ideas · Bank of Ideas"). |
| UX-22 | Admin pages | H1 | "Show: Everyone / Only mine" is saved across sessions (`context/AuthContext.jsx:155-160`), and its only signal is the selected pill. Switching remounts the page and drops the Dashboard cycle filter (`pages/Dashboard.jsx:52`). | When "Only mine" is on, say so in the subtitle; save the cycle filter too. |
| UX-23 | Planning, Cycles | H4 H9 | Three filter styles. Planning draws its own stage pills, with no glyphs, and a cycle chip with a text "✕" (`pages/Planning.jsx:248-290`). Ideas uses `FilterBar` with glyphs. Cycles uses a "Filters" popover. Planning's "No planning found with the current filters." has no action (`Planning.jsx:322-325`). | Planning uses `FilterBar` with tabs and the cycle as an `ActiveChip`; the empty state gets "Clear filters". |
| UX-24 | Cycles | H2 H4 | The "On Course" section also holds "Waiting Start" cycles (`pages/Cycles.jsx:77`). Create says "Start Date" / "Due Date (Optional)" while edit says "Start" / "End (optional)" (`i18n/en/cycles.js:136-137, 204-205`). "+ New Cycle" and "+ New Planning" vs "+ New idea". A finished tab still shows an empty "On Course" box (`Cycles.jsx:262-263`). | "Active" (or split the section), sentence case everywhere ("+ New cycle", "+ New planning"), one pair of terms "Start date / End date", hide empty sections when a tab filters. |
| UX-25 | Dashboard | H2 H4 | One concept, four names: "Projects that need you", "All {{total}} active plans →", "No open plannings.", "Project / next step" (`i18n/en/dashboard.js:59, 79-89, 153`). | Use "planning(s)" everywhere, like the tab. |
| UX-26 | Planning → idea | H3 | "View idea" opens `/ideas/:id`; closing the drawer always goes to `/ideas` (`pages/Ideas.jsx:247`), not back to the planning. | `goBack()` when there is internal history. |
| UX-27 | Settings | H6 A11y | The default tab is "categories" (`router/settingsTabs.js:18`) while "Profile" comes first, and for members Categories is read-only. `?tab=users` sends a member to Categories without saying why. Tabs lack `aria-controls`, `tabpanel` and arrow keys (`pages/Settings.jsx:39-56`). | Default to Profile (or the last tab); explain an unavailable tab; complete the WAI-ARIA tabs pattern. |
| UX-28 | Ideas drawer | H1 H9 | An error when deactivating is written to the page banner, which is hidden behind the drawer (`pages/Ideas.jsx:219, 308-312`). | Show it inside the drawer (`role="alert"`). |

### 3.3 Cosmetic (severity 1)

| ID | Screen | Problem and evidence | Fix |
|---|---|---|---|
| UX-29 | Cycles, top bar, cards | The same state has four wordings: "3 days overdue", "ended 3 days ago", "3 days late", "3d late". Plural bug in English only: `daysLate_one: "{{count}} days late"` produces "1 days late" (`i18n/en/layout.js:12`, verified); pt-BR is right ("1 dia de atraso"). | One phrase in both languages; fix the English plural. |
| UX-30 | Shared | Dialogs close in five ways ("✕", top "Close", bottom "Close", "Dismiss", "Skip for now"); disclosure arrows differ ("▸" vs chevron); "✓" means "selected" in the language menu and "shipped" in the energy tiles. | ✕ at top right (with an accessible name) for closing, and a text button only for real decisions; one chevron. |
| UX-31 | Copy | "Loading..." vs "Loading…"; "Retry" vs "Try again"; "It was not possible to…" vs "Couldn't…"; "Remove {{name}}" (trash icon) vs "Delete category" (dialog, `i18n/en/settings.js:34`); lowercase "remove" in the planning form. | One ellipsis character, "Try again", the "Couldn't…" voice, a single verb "Delete". |
| UX-32 | Top bar | Five controls to the right of the tabs (cycle, sound, language, light/dark, avatar). On phones the cycle ring has no text (`components/ActiveCycleBadge.jsx:57`). | Decision D-6: move sound and language into a "Preferences" menu; give the ring an accessible label. |
| UX-33 | Tours | In the menu's "All tours", any click restarts the tour, even a finished one (`components/auth/UserMenu.jsx:278`), while Settings labels it "Start over". "Learn by doing" is visible only in Settings → Tours. | Use the same labels in the menu (Resume / Start over) and show whether "Learn by doing" is on. |
| UX-34 | Calendar | Week view opens empty days, which Month disables; the modal shows internal labels ("Week day details", `i18n/en/dashboard.js:111-112`). | Disable empty days; label it "Day details". |
| UX-35 | Dashboard | Energy tiles show the idea only in a `title` (`components/Dashboard/CategoryBalanceCard.jsx:29-31`); funnel stages do not filter Ideas; "+N more in Planning" is not a link (`components/Dashboard/NextDaysCard.jsx:90`). | Make them links (Ideas filtered by stage or category). |
| UX-36 | Ideas | The card is a `<button>` containing an `<h3>` and a `<p>` (`components/Ideas/IdeaCard.jsx:376-419`); its accessible name is the whole card. | `Link` to `/ideas/:id`, as `PlanningCard` does. |
| UX-37 | Cycle page | Ruler pins outside the period are clamped to the ends, and pins on the same day stack (`components/Cycle/CycleRuler.jsx:21, 55`, inferred visually). | Group them with a count. |
| UX-38 | Invite / reset | The password rule and the match check only run on submit (`pages/auth/TokenPasswordPage.jsx:75-78, 150`). | Check as the user types; link the rule with `aria-describedby`. |
| UX-39 | Cycles | The period chip shows raw ISO dates (`components/Cycle/Filters/CycleFilterBar.jsx:269`); declining a confirmation is labelled "Dismiss" (`CycleDetailPage.jsx:567`). | `formatShortDate`; "Cancel". |
| UX-40 | `ConfirmDialog` | Without a label, the button says "Delete", even when `tone="primary"` (`components/Default/ConfirmDialog.jsx:86`). | Make `confirmLabel` required. |
| UX-41 | Planning | The subtitle "{{count}} plannings" counts hidden ones too (`pages/Planning.jsx:139`); no "N results" after filtering. | Count what is visible; "N of M". |
| UX-42 | Ideas | "All your ideas are inactive. Turn on Show inactive to see them." gives no button (`pages/Ideas.jsx:51-56`). | An inline "Show inactive" button. |
| UX-43 | Ideas, Planning | No HelpTip on these two screens (only on Dashboard and Cycles); stage vs status is never explained; "Show inactive" on Planning filters by the *idea's* state. | A HelpTip next to the stage tabs (ties in with D-2). |

## 4. Duplicate controls on the same screen

| Screen | Duplicate | Verdict |
|---|---|---|
| New idea | "← Ideas", "✕ Cancel" and "Cancel": three exits (UX-09) | **Harmful**: three choices for one action, and the header one competes with "Save" |
| Ideas | Two "Clear filters" buttons that do different things (UX-07) | **Harmful**: same label, different result |
| Dashboard, "Week of" | Three suggestion buttons that open the same blank form (UX-11) | **Harmful**: they promise something they do not do |
| Dashboard | "Next deliveries" (7 days) + "Delivery intensity" (5 weeks) + "Full calendar" (month/week/day): three calendars, with different click behaviour and counts (UX-05) | **Harmful** as it stands. Acceptable once all three count the same thing and behave the same |
| Planning | Stage tab "Archived" + "Show inactive" toggle (UX-01) | **Harmful**: they look like the same filter but aren't |
| Top bar + Settings | Sound in two places with different controls (UX-12) | **Harmful**: they disagree |
| Top bar + Profile + auth | Language in three places (UX-13) | Acceptable shortcut, but feedback must match |
| User menu + Settings | "Profile", "Users", "Tour of this page", "All tours" also exist as Settings tabs | Acceptable shortcut (UX-33 is about labels only) |
| Idea drawer | "Open planning →" and "Edit checklist in Planning →" go to the same page | Acceptable: the second is contextual |
| Planning page | Checklist checkbox + "Mark done" on the next step | Acceptable: a shortcut for the most common action |
| Ideas / Planning | "+ New …" in the header and again in the empty state | Acceptable: a common empty-state pattern |
| Cycle page | Planning card, ruler pin and "Open all in Planning →" lead to Planning | Acceptable |
| Shell | Logo and "Dashboard" tab; top tabs and mobile bar (never shown together) | Acceptable |

**Icons.** No icon carries two different *actions*. Two *meaning* clashes: "✓" (selected vs shipped) and the slashed circle used for "Archived" while the inactive idea has no icon of its own (UX-01, UX-30). Edit is a pencil in Categories, Owners and the checklist, but the word "Edit" in Users and the idea drawer.

## 5. First-click test

### 5.1 Simulation (expert prediction, 1280 px, admin account)

✅ the first click is very likely right · ⚠️ right only after some hesitation, or the path has a trap later on · ❌ the first click is likely wrong.

| # | Task (as you would say it to a participant) | Start | Correct first click | Predicted first click | Result | Why |
|---|---|---|---|---|---|---|
| T1 | "You just had an idea. Write it down." | Dashboard | "Ideas" tab (then "+ New idea") | "Ideas" tab; some try "+ A quick recap post" | ⚠️ | Two clicks for the most common task; the suggestions open a blank form (UX-11, UX-15) |
| T2 | "Turn the 'Carousel' idea into a plan." | Ideas | The "Carousel" card (then "+ Create planning") | The card | ✅ | Good scent; "+ New Planning" on Planning also works |
| T3 | "You won't do 'Uncategorized brainstorm' anymore. Put it away without losing it." | Ideas | The card (then "Deactivate") | The "Archived" tab, or looking for "Archive/Delete" | ❌ | "Archived" is a filter of cancelled plannings; the action is called "Deactivate" (UX-01) |
| T4 | "Mark the next step of 'Quick tips' as done." | Dashboard | The "Quick tips" row in "Projects that need you" | The row | ✅ | The row shows "Next: …" |
| T5 | "Move the due date of 'Quick tips' to Nov 30." | Planning | The card (then Due, then "Save") | The card | ⚠️ | The first click is right, but the left half of the page saves by itself, so "Save" is easy to forget (UX-04); the guard catches it |
| T6 | "Put 'Quick tips' into the Q4 cycle." | Planning page of 'Quick tips' | "Cycles" tab (cycle, then "Select a planning to add…") | The "Cycles" section of the planning page | ❌ | That section only lists cycles; there is no "Add to cycle" there |
| T7 | "Switch the interface to Portuguese." | Any | Flag "EN" in the top bar | The flag | ✅ | Clear icon |
| T8 | "Turn on dark mode." | Settings → Appearance | The sun/moon switch in the top bar | Something inside Appearance | ❌ | Appearance only has text pointing to the top bar (UX-14) |
| T9 | "Watch the tour of this screen again." | Ideas | Avatar "AN" (then "Tour of this page") | A "?" next to a title, or Settings → Tours | ⚠️ | Help sits in the account menu, where people seldom look; the "?" only explains |
| T10 | "Invite a colleague." | Dashboard | "Settings" tab, or avatar → "Users" | "Settings" tab | ⚠️ | Settings opens on Categories, so a second click is needed (UX-27) |
| T11 | "What is due on Nov 24?" (Full calendar left in Day view) | Dashboard | "24" in "Next deliveries" | "24" | ❌ | Right click, nothing happens (UX-05; reproduced on screen, §7) |
| T12 | "Create the 'January' cycle and add two plannings." | Cycles | "+ New Cycle" | "+ New Cycle" | ⚠️ | After creating you stay on the list and have to find the cycle to add plannings (UX-10) |
| T13 | "Stop the music." (phone) | Any | The sound icon in the top bar | The icon | ✅ | |

**Summary:** 4 ✅, 5 ⚠️, 4 ❌. The failures cluster around **vocabulary** (T3), **actions in the wrong place** (T6, T8) and **hidden state** (T11).

### 5.2 How to run the real test

- **Who:** 5 to 8 people who have never used the app (an internal content team), plus 2 members to compare.
- **Tool:** static screenshots in a first-click tool (Lyssna, Maze or Optimal Workshop "Chalkmark"), or in person on the local app with screen recording.
- **What to record:** where the first click lands, the time to the first click, and the participant's confidence (1 to 7). A task passes at ≥ 80 % correct first clicks.
- **Script:** the 13 tasks above, in random order, said in the participant's language (pt-BR for the team), and never using the words on the screen ("put away", not "deactivate").
- **After:** a SUS questionnaire, so the next round has a number to compare against.

## 6. Competitive scan

| Pattern | CoSchedule | Planable | Notion | Trello | Asana | Linear | ClickUp | Aha! Ideas | **Bank of Ideas today** |
|---|---|---|---|---|---|---|---|---|---|
| Global create + shortcut | ? | ? | "New" | Quick add | Tab+Q | `C`, keeps drafts | `T`, Ctrl+K | — | **No** (only on the Ideas page) |
| Command palette / search | ? | ? | Yes | — | — | Ctrl+K | Ctrl+K | — | **No** |
| Idea → plan | Unscheduled Bin → drag to a date | Draft → Approved → Scheduled | Same record, other views | Inbox → board | — | Triage: Accept / Decline / Duplicate | — | "Promote" with a pre-filled form; the idea follows the record | "+ Create planning", the idea's stage follows the planning (close to Aha!) |
| Calendar: drag to change date | Yes | ? | Yes, plus a "No date" list | Planner | Yes | — | Yes | — | **No** |
| Undo after deleting | ? | Unapprove | Trash, 30 days | Archive first; delete only from the archive | ~10 s undo box (forum) + 30-day restore | ? | Trash, 30 days | — | **No**; deletes are final |
| Sprints / cycles | — | — | — | — | — | Automatic, unfinished work rolls over | Closing asks: next sprint / backlog / close | — | Manual; nothing happens when a cycle ends |
| Detail beside the list | ? | ? | Side peek | Modal | Side panel | Side panel | Modal / panel | — | Drawer (idea) **and** page (planning, cycle) |
| Settings split | ? | ? | Personal vs workspace, searchable | ? | ? | Account vs administration vs teams | Workspace vs account | — | Everything in one row of tabs |

Sources (official help pages unless noted otherwise):
- CoSchedule Unscheduled Bin: https://coschedule.com/support/calendar/use-the-calendar/manage-the-unscheduled-bin
- Notion calendars and "No date": https://www.notion.com/help/calendars
- Notion trash: https://www.notion.com/help/duplicate-delete-and-restore-content
- Notion account settings: https://www.notion.com/help/account-settings
- Trello archive and delete: https://support.atlassian.com/trello/docs/archiving-and-deleting-cards
- Asana calendar: https://help.asana.com/hc/en-us/articles/14101579279131-Calendar-view
- Asana shortcuts: https://help.asana.com/s/article/keyboard-shortcuts
- Asana undo box: https://forum.asana.com/t/undo-actions/35 (forum reply from Asana staff, not official docs)
- Linear creating issues: https://linear.app/docs/creating-issues
- Linear triage: https://linear.app/docs/triage
- Linear cycles: https://linear.app/docs/use-cycles
- ClickUp Command Center: https://help.clickup.com/hc/en-us/articles/6311306331415-Command-Center
- ClickUp trash: https://help.clickup.com/hc/en-us/articles/6311742742423-Restore-items-from-the-Trash
- ClickUp sprint spillover: https://help.clickup.com/hc/en-us/articles/6303829495703-Manage-sprint-spillover-tasks
- Aha! promote: https://support.aha.io/aha-roadmaps/support-articles/ideas/promote-ideas-directly-to-your-roadmap~7444634607254628693

"?" = not confirmed. Planable's calendar help page refused automated access (403).

**Patterns worth adopting (in order of value for this app):**
1. **An undo toast** after deactivating, unbinding or deleting a checklist item, plus a **trash with restore** for what is truly deleted. This also fits the data-coherence rule.
2. **A global "+ New" with a key**, plus Ctrl+K search and navigation.
3. **One detail pattern**: a side panel over the list (Notion's side peek, Linear), so you never lose your place.
4. **Calendar drag-and-drop to change a due date**, and a "No date" tray next to the calendar.
5. **Closing a cycle asks** what to do with unfinished plannings (next cycle / no cycle / mark done).
6. **Settings split into "Personal"** (profile, language, appearance, sound, tours) **and "Workspace"** (categories, owners, users).
7. **Checklist templates with relative dates** ("3 days before due"), as in CoSchedule.
8. **A triage queue for new ideas** (Accept / Set aside / Duplicate), as in Linear. Only if the team grows.

## 7. On-screen verification (2026-12-14, app running)

**How.** `docker compose up -d` on `arch/i18n` (`7d056ab`). Signing in to the local app needs the user's password, so the checks ran on the same frontend through the mocked API of the responsive audit (fixtures, admin account, date fixed at 2026-11-22), with no tour open. Script: `docs/tools/responsive-audit/ux-check.js`. Run it like `audit.js` (`docs/01-handoff.md` §4.1) with `node ux-check.js`; screenshots and `log.json` go to `shots/ux/en/`, which git ignores. It is meant to be run again after each phase (Part 2, Phase 4).

**Result: no finding from the code review was disproved.** Every finding that can be seen on screen was reproduced:

| Finding | What the script did | What happened |
|---|---|---|
| UX-01 | Opened Planning and an idea's drawer | Planning shows the tabs "All, Shaping, In progress, Shipped, **Archived**" **and** the "Show inactive" toggle. The drawer offers "Close, Edit, **Deactivate**, Open planning →, Edit checklist in Planning →". In pt-BR the same split: "Desativar", "Mostrar inativas", "Arquivada". |
| UX-03 | Created an idea | Back on `/ideas`, with no message; the only live text is the unchanged summary. |
| UX-04 | Typed "Draft a caption" in the checklist's "New item" | The *Plan* panel switched to "Unsaved changes" and its "Save" turned on. |
| UX-05 | Clicked Nov 22 in "Next deliveries", with the full calendar saved as Month and then as Day | Month: the day dialog opens. Day: **nothing happens**. |
| UX-06 | Let the session expire on "Mark done", with text typed in "New item", then pressed Esc | The dialog said "What you typed is still here." and offered "Close" / "Sign in"; Esc went to `/login?next=/planning/1` and the text was lost. |
| UX-07 | Picked the "Draft" tab, then searched "zzz" | With only the tab: no "Clear filters" in the bar. With the search: **two** "Clear filters" on screen at once (bar and empty state), plus the "×" in the search field. The bar's button left the tab on "Draft". |
| UX-08 | Clicked "Unbind"; opened the delete confirmation of a cycle and of a planning | Unbind: no confirmation and no message. Cycle: inline box, "Cancel" → "Delete cycle". Planning: inline box, "Delete planning" → "Cancel" (opposite order). |
| UX-09 | Listed the exits of New idea | "← Ideas", "✕ Cancel", "Cancel". |
| UX-10 | Created a cycle in the modal | The modal closed and the page stayed on `/cycle`, with no message. |
| UX-11 | Clicked "+ A quick recap post" | `/ideas/new` with an empty name; all three suggestions point to the same address. |
| UX-12 | Opened Settings → Sound | The note "This lives here temporarily for testing…" is on screen. |
| UX-14 | Opened Settings → Appearance | Only the text pointing to the sun/moon switch. |
| UX-16 | Made the ideas and plannings lists fail (500) | After the retries (~3 s of "Loading…"), Ideas shows the error **and** "No ideas yet / Capture anything worth exploring… / + New idea"; Planning shows "No plannings yet"; the Dashboard shows zeros everywhere. No `role="alert"` and no "Try again" on any of the three. |
| UX-21 | Read `document.title` and the `<h1>`s on 17 screens | The title is "Bank of Ideas" on all of them. "Bank of Ideas" is an `<h1>` everywhere; New idea, Planning, the planning page and New planning have a second `<h1>`; the other screens have none of their own. |
| UX-27 | Opened `/settings` | The open tab is "Categories". |

**New findings seen only on screen:**

| ID | Screen | Heur. | Sev. | Problem | Fix |
|---|---|---|---|---|---|
| UX-44 | Ideas | H1 H4 | 1 | While searching, the tab counts follow the results ("All 0") but the subtitle keeps the total ("11 ideas · 3 in progress…"): two numbers for "how many ideas" on one screen. | One rule: tabs show "N of M", or the subtitle says "0 of 11 match". |
| UX-45 | Dashboard, Ideas, Planning | H1 | 2 | While loading, and after an error, the subtitles and tab counts show zeros ("0 active ideas · 0 due this week", "All 0"), which read like real data. | Show a placeholder (skeleton or "—") until the data arrives; on error, hide the numbers. Goes with UX-16 in Phase 1. |

**What this check does not cover:** the real database (it uses fixtures), sign-in, and the other widths. The 12 widths and modes are covered by `audit.js`.

## 8. Walk-through with real data (2026-12-14, signed in)

**How.** The user signed in to the local app (admin, interface in English, dark mode) and asked for every screen to be walked in the app's browser. Viewed at 1280 × 900, plus 375 px (phone) on Ideas and the planning page: Dashboard (full calendar opened and closed again), Ideas (both drawers, "Show inactive", New idea), Planning (list, the planning page, New planning), Cycles (list, both cycle pages, "Filters", the New Cycle modal), all seven Settings tabs, the account menu, the sound popover and the language menu. **Read-only:** forms were opened and left with "Back", Esc or Cancel; nothing was saved, picked or deleted; the browser size was reset at the end. The database at the time: 4 ideas, 1 planning (due Jul 15, 2026), 2 cycles (July and August 2026), 3 categories, 2 owners, 1 user.

**Confirmed again with real data:** UX-01 (the "Archived" tab next to "Show inactive"), UX-02 ("In progress · In Development" on the only planning), UX-12 (sound popover without "None"; the developer note in Settings → Sound), UX-14, UX-19 (categories show no idea count), UX-24 ("Start Date / Due Date (Optional)" in the modal vs "Start / End (optional)" on the page), UX-27 (opens on Categories), UX-29 (yet more wordings for late: "152d late", "Jul 15, 2026 (late)", "Jul 15 · late", "155 days late", "136 days overdue", "ended 136 days ago", "136 days late").

**New findings that only real data showed:**

| ID | Screen | Heur. | Sev. | Problem and evidence | Fix |
|---|---|---|---|---|---|
| UX-46 | Cycles, cycle page, top bar | H1 H2 | **3** | **Cycles in the past say false things.** "Ciclo 2" (Aug 01 – Aug 31, 2026, no plannings) shows "Waiting Start" + "Overdue" + **"starts today"** in December. Cause: the status comes only from the plannings (`backend/app/services/cycle_service.py:51-71`), and the time label turns any start in the past into "starts today" (`utils/cycleStatus.js:41-43`, `n <= 0`). "Ciclo 1" ended 136 days ago but is still "In Progress", "Finished 0", and the top bar calls it the **active cycle** ("Open active cycle Ciclo 1: 0% done, 136 days late"). | Fix the label: "started N days ago" / "ended N days ago". Show in the top bar only a cycle whose dates include today. When a cycle's end date has passed, show "Ended · N plannings unfinished" and offer to close it (competitor pattern 5, §6). |
| UX-47 | Cycle page | H1 H2 | 2 | **A label that means something else.** "0% checklist done" next to the ring is the share of *completed plannings* (`CycleDetailPage.jsx:329, 389`, `progress_percentage`); the cycle's only planning has 1 of 3 items done. | Compute the checklist share, or say "0% of plannings completed". |
| UX-48 | Every date field | H4 | 2 | **Dates in two formats on one screen.** Native date fields follow the browser's language, not the app's: with the interface in English they show "dd/mm/aaaa" and "10/07/2026", next to "Jul 10, 2026" in the rest of the page (planning page, New planning, checklist "Due", cycle page and modal, cycle filters). `<html lang>` already follows the app's language (`i18n/index.js:79`); Chrome ignores it for these fields. | Decision D-8: a small date picker of our own that uses the app's format, or keep the native field and show the chosen date in the app's format next to it. |
| UX-49 | Dashboard, Planning | H1 H2 | 2 | **Late work is hidden by the summaries.** The Dashboard says "0 due this week", and "Delivery intensity", "Week of" and the full calendar are empty, while a planning is 152 days late (only "Next deliveries" lists it). The Planning subtitle calls it "next due: 5 dicas de segurança para APIs REST, Jul 15, 2026". | Subtitle "1 late · 0 due this week"; "next due" only for future dates; a "Late" marker or a row in the calendars. |
| UX-50 | Dashboard | H8 | 2 | **Little data, a lot of empty boxes.** With one planning, most of the screen is three empty calendars (week strip, 5-week intensity, full calendar) plus the empty "Week of" card. | Ties in with UX-05: one calendar with one meaning; hide or fold the intensity grid when it has nothing to show. |
| UX-51 | Settings → Owners / Users | H2 H4 | 2 | **People are managed in two tabs.** Owners lists 2 people ("Linked to … · 3 ideas", "No account · 1 idea · Invite as user"), Users lists 1, and the rules cross over ("Owners linked to an account can't be deleted here. Delete that account first in Users, or rename the owner instead."). | Decision D-9: one "People" tab with a column for the account (none / invited / active), or at least a link to the other tab on each row. |
| UX-52 | Dashboard | H4 | 1 | Plural bug in both languages: "All 1 active plans →" / "Todos os 1 planejamentos ativos →" (`allPlans` uses `{{total}}`, not `count`; `i18n/en/dashboard.js:81`). | `_one` / `_other` keys with `count`. |
| UX-53 | Idea drawer | H2 | 1 | The timeline is ordered by event type and shows no year, so it reads "Idea created Nov 28 · Planning created Nov 28 · Production started Jul 10 · Due Jul 15" (a start date typed before the idea existed). | Sort by date, or show the year when the dates are not in order. |
| UX-54 | Create forms, planning page | H4 | 1 | The breadcrumb's back label depends on how you got there: "← Back" when coming from inside the app, "← Ideas" / "← Planning" when the address was opened directly. | Always name the destination ("← Ideas"). |
| UX-55 | New planning | H5 | 1 | A planning can be created already "Completed" or "Cancelled". | Offer only the opening statuses when creating (Not Started, Under Review, Started). |
| UX-56 | Ideas (phone) | H8 | 1 | At 375 px the title, scope, "+ New idea", five stage pills on three lines, search, two selects and "Show inactive" push the first card to about 60 % of the screen height. | On phones, fold the filters into one "Filters" button with a count, as Cycles does (also UX-23). |

---

# Part 2: Plan (proposal)

## 1. Decisions for the user

These need an answer before Phase 2. Phase 0 does not depend on any of them; Phase 1 needs only D-7 (toast) and D-8 (dates).

| # | Question | Options | Recommendation |
|---|---|---|---|
| D-1 | What is an idea that has stopped called? | (a) "Archive / Archived ideas", with the cancelled planning's stage renamed "Cancelled"; (b) keep "Deactivate / Inactive" and rename the stage "Cancelled" | **(a)**: "Archive" is the word people look for (T3). The cancelled planning becomes "Cancelled" **Approved by the user on 2026-12-14 (recommendation).** |
| D-2 | How many statuses show on a card? | (a) stage only on cards and lists, the planning status only on the planning page; (b) both, as today, plus a HelpTip | **(a)**, with a HelpTip on the stage tabs **Approved by the user on 2026-12-14 (recommendation).** |
| D-3 | Saving model in detail views | (a) autosave + "Saved" everywhere (as the idea drawer does); (b) a "Save" button everywhere | **(a)**: matches the checklist and the drawer; explicit submit only when creating **Approved by the user on 2026-12-14 (recommendation).** |
| D-4 | Detail pattern | (a) side panel over the list for idea, planning and cycle; (b) a page for all three | **(a)** for idea and planning; the cycle stays a page (it is a work screen), but its creation leads to it **Approved by the user on 2026-12-14 (recommendation).** |
| D-5 | Global create | (a) a "+ New" menu in the top bar (Idea / Planning / Cycle) + the "N" key; (b) only "+ New idea" back in the top bar | **(a)**, freeing space with D-6 |
| D-6 | Top bar | (a) sound and language move into a "Preferences" menu; (b) everything stays | **(a)** **Approved by the user on 2026-12-14 (recommendation).** |
| D-7 | New visual pieces | A toast, a "More" menu and a trash need a new component (handoff rule: no new style without a request) | Approve the **toast** in Phase 1; the trash in Phase 3 **Approved by the user on 2026-12-14 (toast).** |
| D-8 | Date fields (UX-48) | (a) our own small date picker in the app's format; (b) keep the native field and show the chosen date in the app's format next to it | **(b)** first (cheap, no new component); (a) only if the team asks for it **Approved by the user on 2026-12-14: (b).** |
| D-9 | People (UX-51) | (a) one "People" tab (owners and accounts together); (b) keep two tabs, with links between them | **(a)**, in Phase 2 together with the Personal / Workspace split **Approved by the user on 2026-12-14 (recommendation).** |

## 2. Phases

Every phase has texts in **en and pt-BR** (`i18n/<lang>/*`, test `utils/i18nResources.test.js`), and **updates the tours** whose targets or texts change (`components/onboarding/tours.js`, then the `/tour-guiado:conferir` skill).

### Phase 0: quick wins (copy and bugs, no decisions needed; ~1 session)
| Item | Findings |
|---|---|
| Delete the developer note in Sound | UX-12 (part) |
| "Close" → "Sign out" in the session-expired dialog; Esc does nothing | UX-06 |
| The Dashboard cards always open the day modal; fix the month hint | UX-05 (part) |
| One "Clear filters" that also resets the tab; Planning's empty state gets the button | UX-07, UX-23 (part) |
| Remove the header "✕ Cancel" in New idea | UX-09 |
| Pre-fill the name in the "Week of" suggestions | UX-11 |
| Sentence case and single terms: "+ New planning", "+ New cycle", "Start date / End date", "planning(s)" on the Dashboard, "Delete" everywhere, "Try again", "…", "Couldn't…" | UX-24, UX-25, UX-31 |
| Overdue phrasing + fix the "1 days late" plural | UX-29 |
| `document.title` per page; one `<h1>` per page | UX-21 |
| Top-bar language menu shows the save error | UX-13 |
| `confirmLabel` required; period chip with formatted dates; "Cancel" instead of "Dismiss" | UX-39, UX-40 |
| After "Create cycle", go to the cycle page | UX-10 (part) |
| Settings default tab = Profile | UX-27 (part) |
| Cycle time label for past dates ("started / ended N days ago"); the top bar shows only a cycle whose dates include today | UX-46 (part) |
| "0% checklist done" → real checklist share, or relabel | UX-47 |
| "All 1 active plans" plural (en and pt-BR); breadcrumb always names the destination; opening statuses only in New planning | UX-52, UX-54, UX-55 |

### Phase 1: feedback and control (needs D-7 for the toast; ~2 sessions)
| Item | Findings |
|---|---|
| A toast component (`components/ui/Toast`), `aria-live`, with optional "Undo" and "Open" actions; used for create, save in Settings, delete, deactivate, bind and unbind | UX-03, UX-08 |
| Highlight and scroll to the item just created; a planning created from the idea drawer leads to the planning | UX-03 |
| Unbind and checklist removal become immediate with "Undo"; unbinding offers to revert the date it applied | UX-08 |
| One confirmation pattern (`ConfirmDialog`, Cancel on the left) for what cannot be undone | UX-08 |
| Error banners with `role="alert"` + "Try again"; no false empty states and no zeros while loading | UX-16, UX-28, UX-45 |
| Unsaved-changes guard in Settings, the idea drawer (Esc) and checklist editing | UX-18 |
| Date validation (`min`) and errors next to the field; required fields marked | UX-17, UX-38 |
| Disable deleting what is in use, with the reason | UX-19 |
| Late work visible in the summaries ("1 late · 0 due this week"; "next due" only for future dates) | UX-49 |
| Date fields show the chosen date in the app's format (per D-8) | UX-48 |

### Phase 2: vocabulary and consistency (needs D-1 to D-4, D-6; ~2–3 sessions)
| Item | Findings |
|---|---|
| Apply D-1 (archive / cancelled) and D-2 (statuses), with a HelpTip and a glossary in `docs/translation` §6 | UX-01, UX-02, UX-43 |
| Apply D-3 (single save model) | UX-04 |
| Apply D-4 (detail in a side panel); "View idea" goes back to the planning | UX-10, UX-26 |
| Planning uses the shared `FilterBar`; the cycle as an `ActiveChip` | UX-23 |
| Cycles: rename "On Course", hide empty sections, status legend | UX-24 |
| Settings in two groups ("Personal" / "Workspace"); Light/Dark/System in Appearance; remove the Sound tab; complete the tabs ARIA; one "People" tab (D-9) | UX-12, UX-14, UX-27, UX-51 |
| Cycles whose end date has passed: "Ended · N plannings unfinished" and an offer to close them | UX-46 (rest) |
| Phone: filters folded into one "Filters" button | UX-56 |
| Top bar per D-6; accessible name on the cycle ring | UX-32 |
| Users: "Edit" + "More" menu; danger style | UX-20 |
| Close and disclosure patterns; "✓" with one meaning | UX-30 |
| Tours: the same labels in the menu and in Settings; show "Learn by doing" | UX-33 |
| Remaining small items | UX-22, UX-34 to UX-37, UX-41, UX-42, UX-44, UX-53 |

### Phase 3: efficiency, inspired by competitors (optional, one decision per item)
- A global "+ New" with the "N" key (D-5), then Ctrl+K for search and navigation (UX-15).
- One meaning for the three calendars, plus drag to change a due date and a "No date" tray (UX-05, UX-50).
- Closing a cycle asks what to do with unfinished plannings.
- A trash with 30-day restore for what is deleted (checklist items, plannings, cycles).
- Checklist templates with relative dates.

**Chosen by the user on 2026-12-14:**
- **Keys and the global "+ New":** D-5 approved, with **N** (idea), **P** (planning) and **C** (cycle). The keys must not fire while typing.
- **Closing an overdue cycle.**
- **The trash** (plannings and cycles; checklist items keep their "Undo").
- **Calendar drag-and-drop** with the "No date" tray.
- **The Phase 2 leftovers:** UX-30 (part), UX-35, UX-37, UX-56.
- **Not now:** Ctrl+K search, checklist templates.

The design is in the handoff ("Current work", Phase 3), and the log in Part 3.

### Phase 4: validation (after Phases 1 and 2)
- The real first-click test (§5.2) with the same 13 tasks; target ≥ 80 % per task, and no ❌ left.
- SUS before Phase 1 and after Phase 2.
- Regression: frontend build and `npm test`, backend `pytest`, the responsive audit (`docs/tools/responsive-audit/audit.js` + `extras.js`) and `tour-walk.js` in en and pt-BR.
- `ux-check.js` again: each finding fixed should flip in `shots/ux/en/log.json` (e.g. UX-05 `dialogOpened: true` in Day view, UX-06 Esc stays on the page). Update its checks when labels change.

## 3. Risks

- **Tours:** renaming buttons or moving controls breaks steps (targets `data-tour` and texts). Each phase closes with `/tour-guiado:atualizar` and `tour-walk.js`.
- **Translation:** every new word needs a pt-BR term in the glossary (`docs/translation/01-analysis-plan-and-execution.md` §6).
- **Data coherence:** "Undo" and the trash have to respect the rule that everything can be viewed, edited and removed (`docs/00-index.md` §9). D-1 changes only names, not data.
- **Status words in the database** (`"Cancelled"`, `"In Progress"`) stay the same; only the label on screen changes.

---

# Part 3: Execution log

## Phase 0: quick wins (2026-12-14)

The user approved Phase 0 on 2026-12-14. Branch `ux/review` (created as `ux/phase-0-quick-wins` from `arch/i18n` `7d056ab`, in the main folder, and renamed the same day when the user chose one branch for the whole review). No database change. **Committed** at the user's request before Phase 1 started ("fix(ux): apply Phase 0 quick wins and add the UX review"; local, not pushed).

### What changed

| Finding | Change | Where |
|---|---|---|
| UX-06 | The session-expired dialog's button says "Sign out" / "Sair"; Esc does nothing (it used to sign out and lose the typed text). | `components/auth/SessionExpiredModal.jsx`; `auth.sessionExpired.signOut` |
| UX-05 (part) | "Next deliveries" and "Delivery intensity" always open the day in due-date mode, whatever view the full calendar was left in; only the full calendar uses its own view. Month hint: "Glyphs and counts show plannings due that day". | `pages/Dashboard.jsx`; `dashboard.calendar.hints.month` |
| UX-46 (part) | A "Waiting Start" cycle whose start date has passed no longer says "starts today": "started N days ago", or "N days overdue" once its end has passed. The top-bar ring shows only an "In Progress" cycle whose dates include today. | `utils/cycleStatus.js`, `components/ActiveCycleBadge.jsx`; `cycles.time.startedAgo` |
| UX-47 | "N% checklist done" on the cycle page is now the share of checklist items done in the plannings shown (it was the share of completed plannings). | `components/Cycle/CycleDetailPage.jsx` |
| UX-10 (part) | After "Create cycle", the new cycle's page opens. | `pages/Cycles.jsx` |
| UX-07, UX-23 (part) | On Ideas and Planning, both "Clear filters" buttons also reset the stage tab, and a tab other than "All" counts as a filter (the bar's button appears). Planning's "No planning found with the current filters." gets the "Clear filters" button. The cycle filter keeps its own ✕. | `pages/Ideas.jsx`, `pages/Planning.jsx` |
| UX-09 | New idea: the header's "✕ Cancel" was removed (the back link and the footer "Cancel" remain). | `components/Ideas/IdeaFormPanel.jsx` |
| UX-11 | The "Week of" suggestions open New idea with the suggestion as the name (`/ideas/new?name=…`); leaving without changes does not ask. | `components/Dashboard/EmptyWeekCard.jsx`, `IdeaFormPanel.jsx`, `pages/Ideas.jsx` |
| UX-54 | The back link of New idea, New planning and the planning page always names its destination ("← Ideas", "← Planning"); it still goes back through the history. | `pages/Ideas.jsx`, `pages/Planning.jsx` |
| UX-55 | New planning offers only the open statuses (Not Started, Under Review, Started, In Development); "Completed" and "Cancelled" are chosen later on the planning page. | `utils/planningStatus.js` (`OPENING_PLANNING_STATUS_OPTIONS`), `PlanningFormPanel.jsx` |
| UX-27 (part) | Settings opens on Profile. | `router/settingsTabs.js` |
| UX-12 (part) | The developer note in Settings → Sound was removed (both languages). | `components/Settings/SoundPanel.jsx` |
| UX-13 | If the top-bar language menu cannot save the language to the account, a notice says so at the top of the page (same text as in Profile). | `components/LanguageMenu.jsx`; `addNotice` in `context/AuthContext.jsx` |
| UX-40 | `ConfirmDialog` without a label says "Confirm", never "Delete" (all current callers pass a label). | `components/Default/ConfirmDialog.jsx` |
| UX-39 | Cycle period chip in the app's date format; the decline button of the bind prompt says "Cancel" (was "Dismiss"). | `CycleFilterBar.jsx`, `CycleDetailPage.jsx` |
| UX-21 | Browser tab title per screen ("Ideas · Bank of Ideas", the idea / planning / cycle name on its page, sign-in screens too). "Bank of Ideas" in the top bar is no longer a heading; each page has one `<h1>` (Dashboard, Ideas, Cycles, Settings and the cycle page were `<h2>`). | `hooks/usePageTitle.js` (new), pages, `AuthShell.jsx`, `NotFoundMessage.jsx`, `Topbar.jsx` |
| UX-24, UX-25, UX-31, UX-52 | Texts (en and pt-BR), listed below. | `i18n/en/*`, `i18n/pt-BR/*` |
| UX-29 | Cycles say "overdue" everywhere (the top-bar ring said "late"); plannings keep "late". English plural fixed ("1 day overdue"). | `layout.activeCycle.daysLate` |

**Texts.** Rule now: sentence case, one term per thing.

- **Casing:** "+ New Planning" → "+ New planning"; "+ New Cycle" / "New Cycle" → "+ New cycle" / "New cycle".
- **Cycle dates:** "Start Date" / "Due Date (Optional)" (create) and "Start" / "End (optional)" (edit) → "Start date" / "End date (optional)" in both. pt-BR: "Data de início" / "Data de término (opcional)" in both. The cycle sort option "Due date" → "End date".
- **Dashboard:** "Projects that need you" → "Plannings that need you" (also the title of tour step D-07). "Project / next step" → "Planning / next step". "All N active plans →" → "N active planning →" (one) / "All N active plannings →" (several), with real plurals in both languages.
- **Delete vs Remove:** "Delete" when the data goes away (checklist item, category, owner: trash icons, dialogs and their errors); "Remove" when only a link goes (from a cycle, a filter chip, an item from the draft list of New planning, now capitalised). pt-BR: "Excluir" / "Remover".
- **Errors:**
  - English errors all use "Couldn't …" (they mixed "It was not possible to …" and "Failed to …").
  - pt-BR errors all use "Não foi possível …" (cycles said "Falha ao …").
  - "Retry" → "Try again".
- **Ellipsis:** "…" instead of "..." in both languages.

The tours quote the new labels ("+ New planning", "+ New cycle"); their versions were not raised (a reworded label is not new content, rule in `components/onboarding/tours.js`).

**Tools updated:** `audit.js` and `text-snapshot.js` look for "+ New cycle" case-insensitively. `ux-check.js` (§7) was updated the same way.

### Verification

- **Frontend tests** (`docker compose exec frontend npm test`): 38 passed, 0 failed (this includes the translation keys test and the tour labels test).
- **Production build** (`npx vite build`): OK. Vite reported its large-chunk size warning.
- **`text-snapshot.js` before/after, en and pt-BR:** every difference is one of the planned changes (168 in en, 148 in pt-BR, mostly the ellipsis and the trash-icon labels repeated per row). Nothing else on screen changed.
- **`tour-walk.js`:** 250 checks, 0 failed in en; the same in pt-BR.
- **Responsive audit:**
  - `audit.js` on every page, because the top bar (on every screen) changed: 300 runs (25 pages × 12 widths and modes), no sideways scroll, no page error.
  - `extras.js`: 12 groups (menus, modals, popovers, phone bar), 0 issues.
- **`ux-check.js`** (§7), compared with before:

  | Check | Before | After |
  |---|---|---|
  | UX-05: Day view, click on a card | No dialog | Dialog opens |
  | UX-06: Esc | Went to `/login` | Stays on `/planning/1`; the button says "Sign out" |
  | UX-07: tab only | No "Clear filters" in the bar | The bar's button is there; clearing goes back to "All" |
  | UX-09: exits | Three | "← Ideas", "Cancel" |
  | UX-10: after creating a cycle | Stayed on `/cycle` | Goes to `/cycle/99` |
  | UX-11: suggestion | Empty name | "A quick recap post" |
  | UX-12: developer note | Shown | Gone |

  UX-01, 03, 04, 08, 14 and 16 are unchanged, as planned (Phases 1 and 2).
- **Real data** (app browser, signed in, read only):
  - "Ciclo 2" now says "105 days overdue" (was "starts today").
  - The top bar no longer offers the cycle that ended 136 days ago as the active cycle.
  - "Ciclo 1" shows "33% checklist done" (1 of 3 items; it was 0%).
  - The Dashboard shows "Plannings that need you" and "1 active planning →".
  - The browser tabs read "Cycles · Bank of Ideas", "Ciclo 1 · Bank of Ideas" and "Dashboard · Bank of Ideas".
- **Pre-commit checks** (mocked API, one-off script):
  - `/settings` opens on "Profile", with the tab titled "Settings · Bank of Ideas".
  - The top-bar language menu, with the save answering 500, switches to Portuguese and shows "Não foi possível salvar na sua conta. Vale só neste navegador." with "Dispensar" at the top of the page; when the save works, no notice appears.
  - The sign-in screen's tab reads "Entrar · Bank of Ideas" (seen in the app browser).

### Left for the next phases

Everything else in Part 2 stays as planned: the toast and undo (Phase 1), vocabulary and save model (Phase 2, decisions D-1 to D-9). The status "In Progress" of a cycle whose end date has passed (UX-46, rest) still needs the "Ended · N plannings unfinished" display and the offer to close it (Phase 2).

## Phase 1: feedback and control (2026-12-14)

Started the same day, after the user approved D-7 (the toast) and D-8 (b) (keep the native date field and show the date in the app's format). Phase 0 was committed first (`96dced2`), at the user's request, so each phase is its own commit. Same branch, `ux/review`. No migration.

### What changed

| Finding | Change | Where |
|---|---|---|
| UX-03 | **Toasts.** One provider for every page. A toast confirms what just happened, with an optional action, and the region is `aria-live`. A toast with an action stays 10 s, a plain one 5 s; hovering or focusing it pauses the timer; at most 3 show at once. Above the phone's bottom bar, under dialogs. | `context/ToastContext.jsx` (new), `layouts/MainLayout.jsx` |
| UX-03 | **Ideas:** "Idea created" with "Open", and the new card is ringed and scrolled into view for 4 s. "Idea deactivated" / "Idea activated" with "Undo" (the drawer's own "Deactivated." / "Activated." lines were removed; it still explains when the idea will leave the list). | `pages/Ideas.jsx`, `IdeaCard.jsx`, `IdeaDetailPanel.jsx` |
| UX-03 | **Planning:** after "+ Create planning" the new planning's page opens (also from the idea drawer, which used to land back on the idea), with "Planning created". "Planning deleted" after a delete. | `pages/Planning.jsx` |
| UX-03 | **Cycles:** "Cycle created" (the page opens, Phase 0), "Added to this cycle", "Removed from this cycle" (with "Undo"), "Cycle deleted". | `pages/Cycles.jsx`, `CycleDetailPage.jsx` |
| UX-03 | **Settings:** toasts for category added / saved / deleted, owner added / saved / deleted, user saved. Profile keeps its inline "Profile saved." next to the form. | `CategoriesPanel.jsx`, `OwnersPanel.jsx`, `UsersPanel.jsx` |
| UX-08 | **Undo instead of a confirmation.** Deleting a checklist item is immediate; "Undo" puts it back in the same position, ticked again if it was done (a new item with the same text and date: the API accepts a position). "Unbind" is immediate; "Undo" binds the planning again, accepting the date the cycle proposes. | `PlanningDetailPanel.jsx`, `CycleDetailPage.jsx` |
| UX-08 | **One confirmation pattern.** "Delete planning" and "Delete cycle" moved from inline red boxes to the shared `ConfirmDialog` (title, message, Cancel on the left, the action on the right). Users edit is now Cancel → Save. | same files, `UsersPanel.jsx` |
| UX-16, UX-28, UX-45 | **Errors.** A shared `ErrorBanner` with `role="alert"` and "Try again" (it refetches the lists) on Dashboard, Ideas, Planning and Cycles. While it shows, the cards, filters, tab counts and subtitle are hidden, so a failed load no longer reads "No ideas yet" or "0 active ideas". The subtitles also stay empty while loading. An error when deactivating shows inside the drawer. | `components/Default/ErrorBanner.jsx` (new), the four pages, `IdeaDetailPanel.jsx` |
| UX-18 | **No lost text.** Each Settings panel (Profile, Categories, Owners, Users) reports unsaved text with `hooks/useReportDirty.js` (new). Settings then asks "Leave without saving?" before switching tabs (the guard ignored `?tab=` changes) and before leaving. Esc in the idea drawer first blurs the field, so its save on blur runs. An open checklist-item edit with changes counts for the leave warning, without turning on the Plan panel's "Unsaved changes". | `pages/Settings.jsx`, the panels, `IdeaDetailPanel.jsx`, `PlanningDetailPanel.jsx` |
| UX-17, UX-48 | **Dates.** A shared `DateInput`: the native field plus the chosen date in the app's format below it ("Dec 10, 2026"), and an optional error under the field (`aria-invalid`, `aria-describedby`). Used in New planning, the planning page (start, due, checklist due dates), the cycle modal and the cycle page. An end before the start shows "The end date can't be before the start date." and disables Create / Save; the end field gets `min`. | `components/ui/DateInput.jsx` (new) and those screens |
| UX-17 | **Required fields** are marked: `Label required` adds a red "*" and "(Required)" for screen readers. Used for the idea name and owner, the planning's idea, and the cycle name and start date. New idea: "The idea must have a name." shows under the field, which gets the focus. | `components/ui/Field.jsx`, `IdeaFormPanel.jsx`, `PlanningFormPanel.jsx`, `CycleFormModal.jsx`, `CycleDetailPage.jsx` |
| UX-38 | **Invite / reset password:** the 12-character rule turns red and the field is `aria-invalid` while it is too short. "Passwords don't match." shows under the confirmation as soon as both differ. The button stays off until both are fine. | `pages/auth/TokenPasswordPage.jsx`, `PasswordField` in `AuthShell.jsx` |
| UX-19 | **Deleting what is in use is disabled up front.** The API now gives admins the number of ideas per category (`idea_count`, `CategoryListItem`) and tells whether an account has ideas or cycles (`has_data` on users). Categories show "N ideas"; the trash icon of a category or owner in use is disabled, and its name says why ("Delete Video (used by 2 ideas: move them first)"). A user's "Delete" is disabled when the account has data, with the reason. Members get `idea_count: null`, as for owners. | `backend/app/schemas/category.py`, `services/category_service.py`, `routes/category.py`, `schemas/auth.py`, `services/user_service.py`; the three panels |
| UX-49 | **Late work in the summaries.** Dashboard: "Monday, Dec 14 · 4 active ideas · 1 late · 0 due this week" (the "late" part only when something is late). Planning: "1 planning · 1 late", and "next due" only for a future date. | `utils/dashboardMetrics.js`, `pages/Planning.jsx` |

**Texts** (en and pt-BR):
- the toast messages and their region;
- "Delete planning?" / "Delete cycle?" titles (the cycle message no longer repeats the question);
- the date rule, "(Required)", the in-use reasons and the "late" counts.

Removed because they were no longer used: the checklist-item confirmation texts, the inline planning-delete label, and the drawer's "Deactivated." / "Activated.".

### Deviations from the plan

- **Unbind does not offer to revert a due date** the bind had applied. The server does not keep the earlier date, so there is nothing to go back to. "Undo" binds the planning again instead. Left for Phase 2, if wanted, with a server change.
- **A planning created from the list also opens its page**, not only one created from the idea drawer, so both behave the same.
- **Two mistakes of mine, fixed before verification:**
  - A scripted edit wrote a literal `$1` in 9 files, replacing an import line or a function header in each. The lines were restored and every removed line was checked against the Phase 0 commit before the tests.
  - A new text key (`validation.required`) collided with an existing one; it was renamed to `requiredMark`.

### Verification

- **Backend** `pytest`: 220 passed (217 + 3 new in `backend/tests/test_ux_review_2026_12_14.py`):
  - categories give admins `idea_count` and members `null`;
  - users say `has_data`, which matches the server's own delete rule.
- **Frontend** `npm test`: 39 of 39 (new: the Dashboard subtitle counts late plannings). Build OK.
- **`ux-check.js`**, extended with the Phase 1 checks:
  - toast after creating an idea ("Idea created · Open"), after deactivating ("Idea deactivated · Undo"), after creating a cycle, and after "Unbind" ("Removed from this cycle · Undo");
  - delete confirmations now read "Cancel" → "Delete cycle" / "Delete planning";
  - checklist delete with no dialog, then "Undo" restores the same order with the ticks;
  - Settings asks "Leave without saving?" on a tab switch and keeps the text after "Stay";
  - New planning with the end before the start shows the error and disables "Create", with "Dec 10, 2026" / "Dec 01, 2026" under the fields;
  - required labels read "Idea * (Required)";
  - a failed load shows the alert with "Try again" and no "No ideas yet", and "Try again" brings the 11 cards back;
  - the invite page shows the mismatch, marks the short password invalid and keeps the button off.
- **`text-snapshot.js`** against Phase 0: 51 differences in each language, all planned. That is the "Notifications" region on each page, "*" and "(Required)" on the required labels, and the dates under the date fields. (This run still had the key collision; it was fixed and the labels re-checked with `ux-check.js`.)
- **`tour-walk.js`**: 250 checks, 0 failed, in en and pt-BR.
- **Responsive audit**: 300 runs with no sideways scroll; extras: 12 groups, 0 issues.
- **Real data** (app browser, signed in with the user's account at their request, read only):
  - Dashboard "Monday, Dec 14 · 4 active ideas · 1 late · 0 due this week"; Planning "1 planning · 1 late";
  - the planning page shows "Jul 10, 2026" / "Jul 15, 2026" under the date fields (the browser draws "10/07/2026");
  - Settings → Categories shows "2 ideas" and "Delete Cibersegurança (used by 2 ideas: move them first)", disabled; Owners: "Delete Maria Souza (used by 1 idea: move it first)", disabled.
- **Not checked on screen:** the user-delete button with real accounts. There is only one account, the user's own, which never shows "Delete". It is covered by the backend test.

### Left for the next phases

- **Phase 2:** waits on decisions D-1 to D-6 and D-9.
- **Phase 3:** optional.
- **Phase 4:** the real first-click test with people, using the 13 tasks.

## Phase 2: vocabulary and consistency (2026-12-14)

Phase 1 was committed first (`5120e13`) at the user's request. Then the user accepted the recommendations for D-1 to D-4, D-6 and D-9. D-5, the global "+ New", stays with Phase 3. Same branch, `ux/review`. No migration, no backend change in this phase. Done in three blocks.

### Block A: vocabulary, cards, cycles, small fixes

| Finding | Change |
|---|---|
| UX-01, D-1 | An idea that stopped is **archived**: "Archive" / "Restore", "Show archived", "Idea archived" / "Idea restored", the tag on its card "Archived". The stage of a cancelled planning is now "Cancelled" (it was "Archived"); its data key stays `archived`. The same in pt-BR ("Arquivar", "Restaurar", "Mostrar arquivadas", "Cancelada"), in the funnel help, the cycle rules and the tours. |
| UX-02, D-2 | Cards, lists, the idea drawer, the day dialog and the Dashboard table show **only the stage**. The planning status ("In Development"…) stays on the planning itself. |
| UX-43 | A "(?)" next to the Ideas and Planning titles explains the stages, using the funnel's text, now longer: it adds "Cancelled", says the stage follows the planning status, and says where archived ideas are. |
| UX-24 | Cycles: the section "On Course" is now **"Active"** ("Ativos"). It no longer shows empty when a status tab filters it out. A "(?)" next to the title explains the cycle statuses and "Overdue". |
| UX-46 (rest) | An overdue cycle's row says "**N plannings unfinished**". Offering to close the cycle, and what to do with the unfinished plannings, is the rollover of Phase 3. |
| UX-23 | Planning uses the **same filter bar as Ideas**: stage tabs with their glyphs, and the cycle filter as one more chip with the same ✕ (`extraChips` in `IdeaFilterBar`). The tour target `planning-stages` moved to the bar's wrapper. |
| UX-42 | "All your ideas are archived…" comes with a "Show archived" button. |
| UX-22 | The Dashboard subtitle says "Only mine" when an admin left it on. The cycle filter is remembered like the scope, and a cycle that no longer exists falls back to "All cycles". |
| UX-36 | The idea card is a link to `/ideas/:id`, no longer a `<button>` holding a heading. |
| UX-26 | Closing the idea drawer goes back through the history: after "View idea", back to the planning. |
| UX-34 | Empty days in the week view are disabled; the day dialog is always "Day details". |
| UX-41, UX-44 | With filters on, the Ideas and Planning subtitles add "showing N of M", counted on the same base as the summary. |
| UX-53 | The idea timeline shows the year when its dates are out of order or not in this year. |

### Block B: top bar and Settings

| Finding | Change |
|---|---|
| UX-32, D-6 | **"Preferences"** in the top bar (`components/PreferencesMenu.jsx`, new) holds the language and the ambient sound, which used to be two buttons; the top bar went from five controls to four. The panel offers "None", Play/Pause and the volume. The button is ringed in the accent color while a sound plays. A language that can't be saved to the account still shows the notice (UX-13). |
| UX-12 | The Settings **"Sound" tab is gone**. There is now one sound control. `SoundToggle.jsx`, `LanguageMenu.jsx` and `SoundPanel.jsx` were removed. |
| UX-14 | Settings → Appearance has **Light / Dark / Same as this device** (new "system" preference in `ThemeContext`, which follows the operating system). The top-bar switch still picks light or dark directly. |
| Settings split | The tabs come in two groups, **"Personal"** (Profile, Appearance, Tours) and **"Workspace"** (Categories, People). The subtitle says so. On phones the groups wrap. |
| UX-51, D-9 | **"People"** (admins) joins Users and Owners in one tab: the accounts first, then the owners. `?tab=users` and `?tab=owners` still open it, so links and tour steps keep working. The account menu's "Users" is now "People". |
| UX-27 | The Settings tabs follow the WAI-ARIA pattern: `aria-controls`, a `tabpanel`, the arrow keys and Home / End move between the tabs (across both groups), and only the open tab is in the Tab order. |
| UX-20 | User rows: "Edit" and the action the account's state calls for (Unlock, Reactivate, Create new invitation link) stay visible. The rest is in a **"More"** menu (`components/ui/MoreMenu.jsx`, new), with Deactivate, Delete and Anonymize in red. "Delete" stays disabled, with the reason, for an account with data. |
| UX-33, UX-30 (part) | The account menu's tour list shows each tour's status and the same action word as Settings ("Resume", "Start over", "Start"). A tour closed midway resumes there; it used to restart. It also says whether "Learn by doing" is on. Its disclosure arrow is now the same chevron as the other menus. |

### Block C: autosave and the planning side panel

| Finding | Change |
|---|---|
| UX-04, D-3 | **The planning saves itself**: the status when it changes, the dates when one is picked (and the end is not before the start), the details when the field is left. The "Save" button and "Unsaved changes" are gone. The Plan panel's header now says "Saving…" / "Saved" / "Not saved", as the idea drawer does, and a failed save offers "Try again". Typing a checklist item no longer marks the plan as unsaved. |
| D-3 | **The cycle saves itself** too: name and description when the field is left, dates and owner when they change. A date conflict still shows its explanation, the line says "Not saved", and "Try again" sends the values again. |
| UX-10, D-4 | **The planning opens in a side panel over the list** (`components/Default/SidePanel.jsx`, new), as the idea already did; the list stays behind it. The URL is still `/planning/:id`. Esc and a click on the backdrop close it through the history, and the leave warning still applies. In the panel the planning has a "Close" button and an `<h2>` instead of the breadcrumb. The cycle stays a page (it is a work screen). |

**Texts** (en and pt-BR):
- the archived / cancelled words;
- "Active" and the cycle-status help, "N plannings unfinished";
- "showing N of M";
- Preferences, the theme modes, People, the two groups and the new Settings subtitle;
- "More" and "More actions — name", the menu's "on" / "off";
- the tour texts that named "On Course", "Sound", "Show inactive", "deactivate" and "Archived"; the tour pages "Settings · Users / Owners" became "Settings · People".

Removed because no longer used:
- the sound and language button labels;
- the Settings sound texts and the "Sound" tab name;
- "Week day details" / "Month day details";
- the planning page's "Unsaved changes" / "Changes saved successfully!";
- the cycle page's "Unsaved changes";
- the old Planning stage-filter labels.

**Tools updated:**
- `audit.js` and `text-snapshot.js`: the People tab instead of Sound and Owners.
- `extras.js`: it opens Preferences instead of the sound button.
- `ux-check.js`: the session dialog is picked by name now that the planning panel is a dialog too, and the toast is read from its region; it also checks Preferences and the theme modes.

### Deviations from the plan

- **Not done in this phase**, listed for later:
  - UX-56, phone filters folded into one button;
  - UX-35, Dashboard tiles and funnel as links;
  - UX-37, grouping ruler pins;
  - UX-30, one close button style for every dialog, and "✓" with a single meaning. Only the chevron was done.
- **Closing an overdue cycle** (the offer in UX-46) is left to the Phase 3 rollover, which decides what happens to unfinished plannings.
- **A mistake of mine, fixed before verification.** The first full check found the new Settings tab bar 29 px wider than a 320 px screen. The groups could not wrap, while the bar itself is meant to wrap on phones. They now wrap, and the audit of every Settings screen is clean.

### Verification

- **Frontend** `npm test`: 39 of 39 (the tour labels test caught the "On Course" tour text, then passed). Build OK. **Backend** untouched in this phase (last run: 220 passed).
- **`ux-check.js`**, all as expected:
  - Preferences shows "LANGUAGE English ✓ Português (Brasil) · AMBIENT SOUND Play · None Piano Soft · Volume", and the Settings tabs are Profile, Appearance, Tours, Categories, People;
  - Appearance offers Light / Dark / Same as this device;
  - Planning has the tabs "All, Shaping, In progress, Shipped, Cancelled" and "Show archived";
  - the idea drawer offers "Archive", and archiving shows "Idea archived · Undo";
  - the planning panel has no "Save" button, and typing a checklist item marks nothing unsaved;
  - the delete confirmations, the checklist "Undo", the session dialog (Esc keeps the page), the Settings leave warning, the dates, the required marks, "Try again" and the password checks are as in Phase 1.
- **`text-snapshot.js`** against the state before Phase 2 (772 differences in English): every one is planned. Most come from the pages whose set changed (Sound tab out, People in, the list now behind the planning panel). The rest: the top-bar buttons, the stage-only cards, the archived / cancelled words, the help buttons, the user-row actions.
- **`tour-walk.js`**: 250 checks, 0 failed, in en and pt-BR.
- **Responsive audit**:
  - the first run found the Settings overflow above (21 runs at 320 px) and 3 runs that still clicked the removed Owners tab;
  - after the fix, the 7 Settings pages show 0 overflow in 84 runs, and the other pages had none in the first run;
  - extras: 12 groups, 0 issues.
- **Real data** (app browser, signed in, read only):
  - Settings shows "Personal: Profile, Appearance, Tours" and "Workspace: Categories, People";
  - Cycles shows the "Active" section and "1 planning unfinished" on Ciclo 1;
  - the planning opens in the side panel over the list, with "Close" and no "Save".

### Left for the next phases

- **Phase 3:** optional, one decision per item. That includes D-5, the global "+ New", and the cycle rollover.
- **Phase 4:** the real first-click test with people.
- **Leftovers of Phase 2:** UX-30 (part), UX-35, UX-37, UX-56.

## Phase 3: efficiency, from the competitors (2026-12-14)

The user chose four items on 2026-12-14 (global "+ New" with keys, closing an overdue cycle, trash with restore, calendar drag-and-drop) plus the Phase 2 leftovers. Ctrl+K search and checklist templates stay out.

### What changed

- **Global "+ New" with keys (D-5).** A "+ New" menu in the top bar (`components/NewMenu.jsx`) with Idea / Planning / Cycle, each showing its key. **N**, **P** and **C** open the forms from any screen (`useCreateShortcuts`, mounted in `MainLayout`). The user's condition, that the keys never fire while typing, is met: they are ignored in inputs, text areas, selects, editable areas and ARIA text boxes / combo boxes / search boxes, with Ctrl / Alt / Meta held, on key repeat, and while a dialog or menu is open. "C" opens Cycles with the create dialog (`/cycle?new=1`, the parameter is removed after opening).
- **Closing an overdue cycle.** When a cycle's end date has passed and some plannings are not completed or cancelled, the cycle page shows a banner with "Close cycle…". The dialog (`components/Cycle/CloseCycleDialog.jsx`) lists them and asks what to do: move them to another open cycle (only cycles not finished, not ended and editable are offered; when there is none it says so), take them out of the cycle, or mark them completed. It uses the existing API and reports the result, or what failed, in a toast.
- **Trash with restore (migration `0011_trash`).**
  - Server: a `trash_item` table keeps a JSON snapshot of each deleted planning (with its checklist and cycle links) or cycle (with its planning links), so no other query changes. `GET /trash/` lists what you deleted (admins: everything, with who deleted it); `POST /trash/{id}/restore` re-creates the item, with the same id when it is free, and re-links the cycles / plannings whose dates still fit (the others come back in `skipped`); `DELETE /trash/{id}` deletes it for good. Restoring a planning is refused with a reason (409) when its idea is gone, hidden, or already has another planning. Items older than 30 days are purged when the trash is read.
  - Screen: Settings → Personal → **Trash** (`components/Settings/TrashPanel.jsx`) lists each item with its kind, deletion date, days left (and who deleted it, for admins), "Restore" and "Delete forever" (with confirmation). The "Planning deleted" / "Cycle deleted" toasts get "Undo", which restores from the trash. The delete confirmations no longer say "This cannot be undone"; they say the item stays in the trash for 30 days.
- **Calendar drag-and-drop.** In the Dashboard's full calendar (month view, from tablet width up), a planning chip can be dragged to another day: the due date changes and a toast says "Due date moved to …" with "Undo". A **"No date"** tray next to the month lists the open plannings without a due date; drag one to a day to give it a date, or drag a planning to the tray to clear its date. A refused change (end before start, a cycle conflict) shows the server's reason in an error toast and nothing moves. The day cells keep their button for the day dialog, and the keyboard way stays the date field in the planning panel.
- **Phase 2 leftovers.**
  - UX-56: on phones, the category, owner and "Show archived" filters of Ideas and Planning fold behind one "Filters" button that shows how many are on; from tablet width up nothing changes.
  - UX-35: each funnel stage on the Dashboard opens Ideas filtered by that stage (`/ideas?stage=…`), each category in "Where the energy goes" opens Ideas filtered by it, and "+N more in Planning" is a link.
  - UX-37: ruler pins on the same spot (same day, or clamped to an end because they fall outside the cycle) are grouped into one pin with the count, which opens the cycle's plannings in Planning; before, only the last one could be seen or clicked.
  - UX-30: the day dialog's "Close" now looks like the others (secondary, top right). "✓" keeps two meanings only: shipped (Dashboard tiles) and the selected option inside a menu (the usual convention).

### Deviations from the plan

- **Drag-and-drop is in the month view only.** The plan said month and week. The week view counts checklist items per day, not plannings, so dragging there would move a whole planning from a row that shows one of its items. Left for later if people ask for it.
- **The database backup was taken right after migration `0011` instead of before it** (my slip). The migration only adds a table, and the data was checked intact after it (`C:\Users\jlabre\Backups\Bank_of_ideas-banco-local-apos-0011_trash-2026-12-14.sql`).

### Verification

- Backend: `pytest` 227 passed, including 7 new trash tests (`tests/test_trash.py`): a planning comes back whole (same id, checklist with its done marks, cycle link); restore refused when the idea has another planning; a cycle comes back with its plannings, skipping the deleted ones and those whose dates moved out; each person sees only what they deleted and admins see everything; items older than 30 days are purged; delete forever.
- Frontend: `npm test` 39, build OK.
- `ux-check.js` (new Phase 3 checks):
  - keys: N opens `/ideas/new`; typing "np c" in the search only types; C opens Cycles with the create dialog; P does nothing while that dialog is open; the menu shows "Idea N · Planning P · Cycle C";
  - calendar: dragging a planning to Nov 25 sends `{"due_date":"2026-11-25"}` and shows "Due date moved to Nov 25 · Undo"; the "No date" tray is there;
  - trash: the tab is listed under Personal, the item shows kind, date, who deleted it and days left, and Restore shows "Planning restored";
  - UX-35: the Draft stage opens `/ideas?stage=draft` with the Draft tab selected.
- `text-snapshot.js` against Phase 2, en and pt-BR: only planned differences (the "+ New" button, the funnel link labels, the ruler group label, the Trash tab and its page, the Settings intro that now mentions the trash). The new Trash page was added to `text-snapshot.js` and `audit.js` (with fixtures in `fixtures.js`).
- `tour-walk.js`: 250 checks, 0 failures, in both languages (the Settings tab list in the tours is built from the code, so "Trash" appears by itself).
- Responsive audit: 300 runs (25 pages × 12 widths and modes, the Trash page included), 0 overflow; extras: 12 groups, 0 issues.
- Real data (app browser, signed in, read only): the overdue Ciclo 1 shows the banner and the "Close cycle" dialog (with "There is no other open cycle to move them to"), closed with Esc without changes; Settings → Trash is empty; the funnel and category links point to the filtered Ideas list, and `/ideas?stage=progress` shows the one planning in progress.
- A slip in my first `ux-check` run: the drag check matched the same day in the three Dashboard calendars; scoped to the month calendar and re-run.

## After Phase 3: Settings side menu (2026-12-14)

**Why.** Checking the app in their own browser, the user tried to click "PERSONAL" and "WORKSPACE" in Settings: the group titles added in Phase 2 sat on the tab line with the same weight as the tabs, so they looked like tabs that did nothing. The page subtitle repeated the grouping.

**Chosen by the user** from a canvas of options (A to F, then four side-menu variants, then three icon colour treatments): a **side menu with coloured icons** ("D3", colour "option 2"), without the Personal / Workspace titles and without the page subtitle.

**What changed.**
- `pages/Settings.jsx`: the tab bar became a side menu (from tablet width up; on phones it sits on top and wraps). Order: Profile, Appearance, Tours, Trash, Categories, People (People for admins only). Still the WAI-ARIA tabs pattern; arrow keys up / down and left / right, Home / End.
- `components/Settings/SettingsNavIcon.jsx` (new): one icon per item; colours in `index.css` (`.settings-icon-*`, outside `@layer` because the class names are built at run time), darker shades in light mode for contrast.
- Categories and People show "Shared with everyone in the workspace." above their panel, in place of the group titles.
- Texts: `settings.page.subtitleAdmin` / `subtitleMember` and `settings.groups.*` removed, `settings.page.sharedNote` added (en and pt-BR); `SETTINGS_GROUPS` removed (the `group` field stays, used for the shared note).

**Verification.** `npm test` 39, build OK; `ux-check` (Settings tabs, unsaved-text guard when switching, trash) as expected; `text-snapshot` against Phase 3: only the removed titles and subtitle, the menu label and the shared note; `tour-walk` 250/0 in both languages; responsive audit 300 runs, 0 overflow, extras 0 issues; the light-mode capture checked; real data (app browser): dark mode at desktop width and the phone layout, no sideways scroll.
- A slip: the first build showed grey icons, because Tailwind dropped the colour classes that were inside `@layer components`. Moved outside the layer and checked again.
- From now on, at the user's request (2026-12-14), checks cover only what changed, lightly; a full run only when asked.
