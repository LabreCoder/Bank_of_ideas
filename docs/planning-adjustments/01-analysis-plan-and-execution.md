# Planning adjustments (2026-12-30): analysis, plan and execution

> One document for this change (Part 1 the request and analysis, Part 2 the plan and decisions, Part 3 the execution log). UI strings are quoted in English; the Portuguese texts live in `frontend/src/i18n/pt-BR/`.
> Branch: **`feat/planning-adjustments`**, from `main` (`a09b8af`). Decided by the user on 2026-12-30: these are features and fixes, not UX review work, so they get their own branch. The first two commits were made on `ux/review` and moved here before any push; `ux/review` went back to `107953c`, as on GitHub.

---

## Part 1 — Request and analysis

On 2026-12-30 the user asked for four changes, "one part at a time".

| # | Request (summary) | What the code did |
|---|---|---|
| 1 | In **New planning**, a checklist item can't be edited once added, and after adding it the due date sits on the left, right after the text. It should look like it does in a saved planning. | `PlanningFormPanel.jsx` drew the draft items as plain text + date + a "Remove" text button, keyed by position. The saved planning (`PlanningDetailPanel.jsx`) has its own row: text, date on the right, pencil and trash, editing in the row. |
| 2 | When the planning's details are empty, show the idea's description in the field, faded (light and dark themes), as an example/guide; typing over it replaces it. | The planning API did not send the idea's description (`PlanningIdeaSummary` had only id, name, category, owner, is_active). |
| 3 | Shipped ideas and plannings look almost the same as In progress on the Ideas and Planning pages. | `.stage-card[data-stage="progress"]` and `[data-stage="shipped"]` in `index.css` both use the accent border; only the background tint changes (7% vs 16%). The stage chip is the same accent color. |
| 4 | Make the app reachable outside the personal machine (home server + Tailscale), possibly with Portainer managing all the user's Docker stacks, as a separate project. | Not a code change here. `docker-compose.prod.yml` (production profile: nginx frontend, API without reload, isolated database) already exists and is the starting point. |

Found while testing item 1: pressing **Enter in the checklist item's date field** submitted the whole New planning form and created the planning (the text field already turned Enter into "Add").

---

## Part 2 — Plan and decisions

- **Item 1.** One shared row component, `components/Planning/ChecklistItemRow.jsx`, used by both screens, so an item looks and edits the same before and after the planning exists. In New planning there is no checkbox (an item of a planning that doesn't exist yet can't be done). Draft items get a local id (`draft-N`) so editing and removing don't depend on the position. An item still open for editing when "+ Create planning" is clicked is saved with its new text. Enter in either date field adds or saves the item instead of submitting the form.
- **Item 2.** The idea's description becomes the **placeholder** of the empty "Details" field, in New planning (for the chosen idea) and in the saved planning. The global `::placeholder` color (`text-ui-text-muted`) makes it faded in both themes. It is **not saved**: the planning's details stay empty until someone types. A line under the field says so ("The faded text is the idea's description, shown as a guide. Type to replace it.") and offers **"Use it as a start"**, which copies the text into the field for editing (added because a placeholder can only be replaced, not edited). Backend: `description` added to `PlanningIdeaSummary` (no migration).
  - **Revised by the user on 2026-12-30** (side chat, quoted: "Gravar sozinho ao criar e usar Tab, tirar o botão"): (1) on "+ Create planning", an empty Details field saves the idea's description as the planning's details; (2) Tab in the empty field puts the text in the field with the cursor at the end, to edit it (only the first Tab while it is empty; Shift+Tab is never taken); (3) the "Use it as a start" button is gone. A planning that already exists keeps the guide and Tab, with no automatic saving.
- **Item 3.** A visual change, so it waited for the user's choice (rule 4); **the user chose A on 2026-12-30**. Options shown on 2026-12-30: **A** green for done (success tokens `status-emerald-*`, border + tint + chip), recommended; **B** same accent, stronger shape (2px border, solid "✓ Shipped" pill, no tint); **C** quiet done (neutral card, green "✓ Shipped" pill). Whatever is chosen changes `.stage-card` / `.stage-chip` for `shipped`, so it applies everywhere cards show a stage (Ideas, Planning, calendar, cycle, Dashboard). Note for A: with the "green" accent theme, In progress is green too; the filled check icon and the full meter still tell them apart.
- **Item 4.** Advice given in the chat (separate project in `C:\Users\jlabre\Projetos\`, not inside `homelab-security`); nothing built here.

---

## Part 3 — Execution log

**2026-12-30 — items 1 and 2 done, item 3 waiting for the user's choice.**
- New: `frontend/src/components/Planning/ChecklistItemRow.jsx`, `frontend/src/components/Planning/DetailsGuide.jsx`.
- Changed: `PlanningFormPanel.jsx` (draft list with the shared row, editing, Enter in the date field, details guide), `PlanningDetailPanel.jsx` (shared row, details guide), `backend/app/schemas/planning.py` (`description` in the idea summary), `i18n/en|pt-BR/planning.js` (`detailsGuide`, `detailsUseGuide` added; the unused `form.removeItem` removed).
- Checked:
  - frontend `npm test` 39/39 and a production build; backend `pytest` 227 passed;
  - in the app (local test account from `dev_seed.py`): add with Enter in the text and in the date field, date on the right, pencil/trash, edit with Enter, faded guide in dark and light, "Use it as a start", saved planning unchanged apart from the guide.
- Test data: the Enter bug created a planning for "Dark mode for the public API docs" in the local database; it was deleted (it sits in the Trash for 30 days).
- Another machine: `docker compose restart api` is not needed (the API reloads), no migration, no new dependency.

**2026-12-30 (later) — item 3 done: the user chose option A (green for done).**
- `index.css`: `.stage-card[data-stage="shipped"]` uses `--color-status-emerald-fg` for the border and `--color-status-emerald-bg` for the fill; `.stage-chip[data-stage="shipped"]` and the meter (`.stage-meter[data-stage="shipped"] i.on`) use the green too. `StageMeter` now carries `data-stage`.
- For the same look everywhere, the calendar chip (`PlanningChip.jsx`) and the calendar legend (`CalendarLegend.jsx`) also paint Shipped green. The Dashboard funnel and the cycle tiles use `.stage-card`, so they follow on their own.
- `CategoryBalanceCard` keeps the category color.
- Checked: `npm test` 39/39, build (the new `border-status-emerald-fg` class is generated); Planning list and Dashboard funnel in dark and light.

**2026-12-30 (later) — checklist progress bar green only when complete (user request).**
- The checklist progress bar turns green (`bg-status-emerald-fg`) when, and only when, every item is done (`total > 0 && done === total`); otherwise it keeps the accent. Applied to the three checklist bars: `PlanningCard.jsx`, `CalendarDayView.jsx`, `DayIdeasModal.jsx` (`components/Default/ProgressBar.jsx` is not used anywhere and was left alone).
- Checked: `npm test` 39/39, build; on the Planning list only the 100 % bars are green (all five shipped plannings here are 4/4), the rest stay accent.
- Committed at the user's request (not pushed), separate from the older pending items (test data seed and the responsive audit fix), which got their own commit. Both now live on `feat/planning-adjustments`.

**2026-12-30 (later) — item 2 revised: save on create, Tab to accept, no button.**
- `DetailsGuide.jsx`: the button is gone; it is now the hint line plus `acceptGuideOnTab`, the Tab handler both screens use. `PlanningFormPanel.jsx` sends `details: typed text || idea description || null`.
- Texts: `planning.detailsGuideNew` (New planning: "If you leave it empty, the idea's description is saved. Press Tab to edit it.") and `planning.detailsGuide` (existing planning: "…shown as a guide. Press Tab to edit it."); `detailsUseGuide` removed. Portuguese in `pt-BR/planning.js`.
- Checked: `npm test` 39/39, build. In the app, New planning: Tab puts the text in with the cursor at the end (38/38) and hides the hint, a second Tab moves to "Start"; created with Details empty, the API returned the idea's description as `details` (test planning 32, then deleted, in the Trash). The existing-planning case uses the same handler but was not exercised in the app: no planning in the test data has empty details.
- Committed at the user's request as its own commit on `feat/planning-adjustments` (not pushed).
