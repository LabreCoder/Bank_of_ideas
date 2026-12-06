# Database, backend and frontend review (2026-12-06)

> At the user's request, three independent agents reviewed the project, each one on a layer:
> database (structure, keys, indexes, types), backend and frontend.
> The agents only read and reported. Each finding was checked in the code before being fixed.
> Everything was done on the `arch/v3-tour` branch, without a commit.

## 1. Summary

| Layer | Result |
|---|---|
| Database | Healthy. The database matches the models (`alembic check`), every table has a primary key, every FK is validated, all dates and times are `timestamptz` and the business uniqueness rules exist. Rules (CHECK) that only the code enforced were missing, and two FKs had no index. |
| Backend | No access flaws: a member cannot reach what is not theirs, on any route. There were 4 real bugs, some configuration risks for production and convention items. |
| Frontend | The cache is correct (keys, scope, account switch). The bugs were in typed text getting lost (details, tour, expired session) and in the accessibility of the tour and the account menu. |

## 2. What was fixed

### Database (migration `0008_integrity_checks`)
Before the migration a backup was made at `C:\Users\jlabre\Backups\Bank_of_ideas-banco-local-antes-0008_integrity_checks-2026-12-06.sql`.

No row violated the new rules before applying them. The models have the same rules, and `alembic check` reports no difference.

- **CHECKs** (the database blocks impossible data even if the code forgets):
  - planning due date ≥ start;
  - cycle due date ≥ start;
  - planning status only with the app's 6 values;
  - checklist position ≥ 0;
  - category color in the `#RRGGBB` format;
  - tour step only with a tour;
  - log `actor_kind` only `cli` or empty.
- **`cycle.created_at` NOT NULL:** it was the only `created_at` that accepted empty values, and an empty one would bring down `GET /cycle/` with a 500 error.
- **Indexes:**
  - `auth_token.user_id` and `auth_token.created_by_user_id`, the two FKs that still had no index;
  - `auth_event (target_user_id, at)` instead of `target_user_id` alone: it serves the FK and the account notices query.
- **`auth_event.details`:** the JSON `null` became a real NULL (6 rows; the meaning is the same), and the model now writes NULL.

### Backend
| Problem | Fix |
|---|---|
| **Binding a planning to a cycle, with the proposed due date confirmed.** The due date was only checked against the cycle period. It stored a due date before the planning's start, or outside another cycle the planning was already in, and after that any edit of the planning gave 422. | The proposed due date also respects the planning's start and its other cycles; if it does not fit, it responds 409 with the conflict format the screen already handles. |
| Two identical binds at the same time (double click, two tabs) gave 500. | Responds 400 "already bound", like the normal case. |
| Someone else's cycle showed the description and how many plannings I cannot see. UC-19 says: only name, period, owner and my plannings. | For those who cannot edit the cycle, the description comes back empty and the count comes back 0. The old test, which expected the count, was fixed. |
| A stored tour that no longer exists prevented even closing the tour (422). | It counts as "no tour", as already happened on read. |
| A NUL character in text and an integer ≥ 2³¹ gave 500 (including on login). | They respond 422. A simultaneous-write conflict on a unique rule (e.g. e-mail) responds 409 instead of 500. |
| Moving a checklist item (`position`) left repeated positions. | It reorders and renumbers, as it already did when adding. A negative position gives 422. |
| Unused imports in `checklist_service.py` and `routes/planning.py`. | Removed. |

**New tests:** `backend/tests/test_review_2026_12_06.py` (10 tests) and the adjustment in `test_visibility.py`.

### Frontend
| Problem | Fix |
|---|---|
| **In the idea detail, saving one field erased what was being typed in another** (e.g. changing the category while typing the name). | When the idea changes, only the fields the person is not editing follow the server. |
| With the session expired, the failed save erased the text, even though the notice said it was still there. This applied to the idea detail and to editing a checklist item. | It keeps the draft and shows "Not saved"; after signing in again, saving works. |
| The tour (or any navigation) discarded half-filled "New idea" and "New planning" forms without warning. | Both forms ask "Leave without saving?", as the planning detail already did. |
| Each tour step on the same page created a history entry, and the browser's "Back" seemed not to work. | The tour only navigates when the step is on another page. |
| "Go to step" with the keyboard: on Windows, the arrow key already changed the step (and the page). | With the keyboard the choice applies on Enter; with the mouse, immediately. |
| When closing the tour or the account menu, focus fell onto `<body>`. After signing in again, the balloon took focus away from the field. | Focus goes back to where it was. The account menu became the "disclosure" pattern (without `role="menu"`, which promised arrow-key navigation the menu does not have). |
| Planning and Cycle: a background update (cache, another tab) left the screen "unsaved" and Save rewrote stale values. | Untouched fields follow the server; the checklist is only updated when none of its actions is in progress. |
| `/planning?cycle=3` showed "This cycle could not be loaded" for an instant. | It waits for the cycle list to arrive. |
| Cache: the scope ("Everyone / Only mine") came from a global variable, and some buttons cancelled and repeated the fetch the save had already started. | The scope comes from the cache key, and the waits reuse the fetch in progress. |
| The idea drawer, opened by a direct link, stayed under the top bar for 220 ms (effect of the fade). | The drawer is rendered in `<body>` (portal). |
| A new item in Categories, Owners and Users "jumped" position right after being added. | It is inserted in the same order as the server. |
| Minor items. | <ul><li>the tour balloon was redrawn every 500 ms;</li><li>the cycle owner selector fetched the account list on its own (it now uses the cache);</li><li>"Back" after deleting a cycle landed on "not found";</li><li>dead code in the Dashboard;</li><li>the tour target was on every cycle row, instead of only on the first.</li></ul> |

**Not applied, on purpose:** passing TanStack's `signal` to `fetch`, as the reviewer suggested.
- With it, the fetch is cancelled when the screen that requested it goes away. On a quick page switch, that throws away a response that was about to fill the cache.
- In development mode, each first fetch went out twice (measured).
- A request already sent reaches the server anyway.

## 3. What was not fixed: user decisions (by importance)

1. **Production configuration, before the phase 1D deploy:**
   - `docker-compose.prod.yml` does not set `APP_ENV=production`. Because of that `/docs` would be public, the secret key would be the development one and `APP_ORIGIN` would stay at `localhost:5173`, which would block every POST, including login;
   - `APP_ORIGIN`, `AUTH_SECRET_KEY` and `FORWARDED_ALLOW_IPS` are missing from `.env.example`.
   - Suggestion: the API refuses to start in production without these values.
2. **Visitor's real IP (SEC-08):** nginx appends to `X-Forwarded-For` and uvicorn does not trust it. So every request seems to come from nginx, and the limit of 100 failures per IP becomes a global limit: one person would block login for everyone. Fix: `proxy_set_header X-Forwarded-For $remote_addr;` plus `FORWARDED_ALLOW_IPS` (phase 1D).
3. **The API uses the PostgreSQL superuser.** The local `.env` has `DB_USER=password`; it looks like user and password were swapped. Recommendation: a dedicated, non-superuser user, owner of the tables, for the API and Alembic.
4. **"Overdue" time zone:** the server uses the date in UTC. For someone in UTC-3, from 9 p.m. on a cycle due today already shows as late. The time zone needs to be decided (configured on the server or calculated on screen).
5. **Common password list (SEC-02):** it has about 60 entries; the specification asks for about 10,000 (phase 1D).
6. **Standardize the error codes:** 422 for validation and 409 for conflict. Today the same rule responds 400 in one place and 422 in another. It touches the frontend too.
7. **Activating/deactivating an idea and ticking a checklist item** invert the current value. A double click, or two tabs, undoes the action. The alternative is to send the desired value.
8. **Product decisions:**
   - unique category name, case-insensitive (today it is possible to have "Backend" and "backend");
   - length limit for owner and category names and for the checklist item description.
9. **Migrations from scratch:** `0001` is empty, and a new database is created from `database/schema.sql`. On a managed PostgreSQL, without that script, `alembic upgrade head` would fail. Suggestion: make `0001` real and test `upgrade head` on an empty database.
10. **`PUT /planning/{id}` with `checklist_items`** deletes the items that are not in the list; a stale tab would delete new items. The frontend does not use this field; the best option is to remove it.
11. **`0005` was rewritten after commit `83e91b2`.** The branch has no upstream, so it has probably never run outside this machine. If it ran on another database, that database needs a corrective migration.
12. **Minor items:**
    - `naming_convention` in `Base.metadata`;
    - identity columns instead of serial;
    - `inet` type for IPs;
    - duplicated helpers across the services;
    - `list_users` makes 1 to 2 queries per person;
    - unused owner fallback in `idea_services.py`.

## 4. Verification
- **Backend:** 180 tests passing (170 before plus 10 new). `0008` was applied to the local database and tested in both directions, and `alembic check` reports no difference.
- **Frontend:**
  - build ok; `npm test` with 19 of 19. The right command is `npm test` (`node --test`); the `npx vitest` used before does not find the tests;
  - in the browser, with the mocked API: 8 of 8 checks of the fixes. The idea does not lose text; the tour does not fill the history; the arrow key does not jump steps and Enter applies; focus goes back; "Leave without saving?" appears and "Stay" keeps the text; Esc in the menu returns focus;
  - the cache is unchanged: 0 calls when going back to a page, one call per list;
  - the tours walkthrough passed: 111 steps, all with the target found and the balloon inside the screen;
  - responsiveness audit on the 11 touched screens: 0 of 132 with sideways scrolling, and the extras with no problems.
