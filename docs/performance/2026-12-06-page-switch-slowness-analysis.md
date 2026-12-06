# Slowness when switching pages: analysis (2026-12-06)

> User report: when switching pages (e.g. Dashboard → Ideas), the data took 4 to 5 s to appear, with only 3 ideas in the database, and loaded again when going back to the previous page.
> Result: the database and the API are fast. The delay was in the frontend development server (Vite) and in the lack of caching in the frontend.

## 1. Measurements

| Layer | How it was measured | Result |
|---|---|---|
| Database (PostgreSQL) | SQL queries of each list, counted and timed inside the API | 1 query per list (3 on `/owner/` and `/users/`), from 1 to 25 ms |
| API (FastAPI) | routes called inside the container itself, with the real database | 20 to 70 ms per list (the first, "cold" call, ~200 ms) |
| Direct call to the API | `curl http://localhost:8000/...` | 20 to 80 ms, even with 5 calls at the same time |
| Call through Vite (as the browser does it) | `curl http://localhost:5173/api/...` | **before:** 150 to 850 ms each; 5 simultaneous calls ended up queued (0.6 → 1.7 s, ~2.1 s in total)<br>**after the fix:** 25 to 80 ms, with occasional spikes of 0.3 to 0.4 s |
| CPU of the idle frontend container | `docker stats` | **before:** ~50%; **after:** ~15% |
| CPU of the idle API container | `docker stats` | ~12% (auto-reload; see §4, item 3) |

The 4 to 5 s observed added up the Vite queue (~2 s per switch) and a responsiveness audit that was running at the same time against the same server, opening pages non-stop.

## 2. Causes, by layer

1. **Database: no problem today.**
   - The lists use a single query, with the relationships loaded together (`joinedload`, no N+1).
   - With 3 ideas, an index or a view would not change anything measurable.
   - Some foreign keys have no index. See §3.3.
2. **API: no problem.** The session is checked with an index lookup (`user_session.token_hash`), and `last_seen_at` is only written every 5 minutes.
3. **Browser → API link: this was the bottleneck.**
   - In development, the browser calls `/api` on Vite itself, which forwards it to the API (proxy).
   - In Docker on Windows, the project folder (bind mount, inside OneDrive) does not notify the container when a file changes, so Vite was doing **polling**: checking all ~160 files (and the old `dist/`) every 100 ms.
   - This kept Node so busy that the proxy calls got queued.
4. **Frontend: keeps nothing between pages.**
   - Each page, when it opens, fetches again all the lists it needs (Ideas: 4 calls; Planning: 5; Dashboard: 4; Cycles: 2).
   - Meanwhile, it shows "Loading…" until the last one arrives.
   - The calls already go out in parallel (`Promise.all`), which is good: the wait is that of the slowest call, not the sum.

## 3. What was done (2026-12-06, with the user's approval)

### 3.1 Development server (Vite)
- `frontend/vite.config.js`:
  - polling every 1 s (previously 100 ms);
  - binary files every 3 s;
  - `dist/` ignored.
- Hot-reload still works: the page updates about 1 s after saving.
- Measurement afterwards: see §1. For it to take effect, the frontend must be restarted: `docker compose restart frontend`.

### 3.2 Frontend cache (TanStack Query)
The pattern used is *stale-while-revalidate*: when going back to a page, the last stored list appears immediately, and a new fetch runs in the background if it is older than 30 s.

- **Where it lives:**
  - `frontend/src/queryClient.js`: configuration and invalidation;
  - `frontend/src/services/queries.js`: the lists and the `useList` hook;
  - `QueryClientProvider` in `main.jsx`.
- **Lists in the cache:** `ideas`, `planning` and `cycle` have the "Everyone / Only mine" scope in the key, so one choice never shows the other's list. `category`, `owner` and `users` use a single key.
- **Who uses it:**
  - the Dashboard, Ideas, Planning and Cycles pages;
  - the active cycle badge in the top bar, which used to fetch `/cycle/` on every page switch;
  - the Settings panels: Categories, Owners and Users.
- **How each page uses it:** `useList(name)` returns `[list, setList, query]`, in the same shape as the previous `useState`. Local updates after a save stay the same and already update the cache.
- **Invalidation:**
  - Any successful save marks all lists as stale.
  - The lists of the open screen are fetched again right away; the others, the next time a screen uses them.
  - The `/auth` calls (login, tour, password) are left out; editing the profile (PUT `/auth/me`) is included.
- **Accounts:**
  - On sign-out, or if the session belongs to another account, the cache is cleared; nothing from one account appears for another.
  - When signing in again to the same account (expired session), the cache stays and is updated in the background, without closing what was open.
- **Left out** (rarely opened, they keep fetching every time):
  - the detail opened directly from the URL (GET `/ideas/{id}` and `/planning/{id}`);
  - the account list of the "Cycle owner" selector in the cycle detail;
  - the security log.
- **Verification** (headless browser, with a mocked API and a 150 ms delay per call):

  | Action | API calls | Showed "Loading" |
  |---|---|---|
  | Go back to Dashboard, Planning, Cycles, Ideas or Settings | 0 | no |
  | Ideas for the first time, coming from the Dashboard | only `/owner/`, the only missing list | yes, until it arrived |
  | Add a category | the screen's lists were fetched again (`/category/` and `/cycle/`) | no |
  | Go to Ideas after the save | the stale lists were updated in the background | no |
  | Switch to "Only mine" | the lists with `?scope=mine` | yes, the first time |

  No page errors. Frontend build and tests passed.

### 3.3 Indexes (migration `0007_fk_indexes`)
- Indexes created:
  - `idea.category_id`, `idea.owner_id`, `idea.created_by`;
  - `checklist.planning_id`;
  - `cycle_planning.planning_id` (the primary key starts with `cycle_id`, so it does not help when searching by planning);
  - `auth_event.actor_user_id`, the security log, which is the fastest-growing table.
- The models have `index=True` on the same columns, so the test database is identical.
- Backup before the migration: `C:\Users\jlabre\Backups\Bank_of_ideas-banco-local-antes-0007_fk_indexes-2026-12-06.sql`.
- The migration was applied and tested in both directions (downgrade and upgrade). The data stayed intact, and the 170 backend tests passed.

### 3.4 To use on another machine (after `git pull`)
1. **New library.** The frontend's `node_modules` lives in an anonymous Docker volume, which survives a rebuild. That is why the new library (`@tanstack/react-query`) only gets in with one of these commands:
   - `docker compose up -d --build -V frontend` (`-V` recreates that volume);
   - or `docker compose exec frontend npm ci` and then `docker compose restart frontend`.

   Without that, the screen stays blank with the error "Failed to resolve import @tanstack/react-query".
2. **Migrations.** `docker compose restart api` applies the pending migrations; `alembic upgrade head` runs on startup. Back up the database first.

## 4. Possible next steps

1. **Database view: not recommended now.**
   - A *view* is just a saved, named query; the database runs the same thing, so it does not make anything faster.
   - A *materialized view* stores the ready-made result, but it needs to be updated (*refresh*) and may show stale data.
   - It is only worth it for heavy reports, which is not the case here.
2. **Pagination, when the lists grow.** Today each list returns everything. With hundreds of ideas, it is worth fetching in pages (e.g. 50 at a time) or filtering on the server.
3. **Development environment.**
   - Ideally the repository would be outside OneDrive (e.g. `C:\dev\Bank_of_ideas`, or inside WSL), where Docker sees changes without polling. It also avoids OneDrive syncing `.git` and other large folders on every change.
   - The API reloads with the same kind of polling (uvicorn `--reload`, ~12% CPU while idle); it can be spaced out with `--reload-delay`.
   - None of this affects production, which uses neither the Vite server nor `--reload`.

## 5. Glossary

- **Proxy:** an intermediary that receives the call and forwards it. Here, Vite receives `/api/...` and forwards it to the API.
- **Bind mount:** a computer folder "lent" to the container. The container sees the files, but on Windows it is not notified when they change.
- **Polling:** asking from time to time whether something has changed, instead of being notified.
- **Hot-reload (HMR):** the page updates itself when a file is saved.
- **Cache:** a stored copy of a response, so it does not have to be fetched again.
- **Stale-while-revalidate:** shows the stored copy (maybe a little stale) immediately and fetches the new one in the background.
- **Cache invalidation:** marking the copy as stale after a change, so the next read fetches again.
- **Index:** a database structure that finds rows without reading the whole table, like a book's index.
- **View / materialized view:** a saved, named query / a saved query with its result stored.
- **N+1:** fetching a list (1 query) and then an extra query for each item (N). Here it is already avoided with `joinedload`.
- **Pagination:** returning the list in parts, instead of everything at once.
