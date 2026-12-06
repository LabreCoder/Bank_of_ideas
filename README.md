<div align="center">

# 📅 Bank of Ideas

**A self-hosted content planning system — from idea to scheduled post.**

[![Python](https://img.shields.io/badge/Python-3.11-3776AB?style=flat&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=flat&logo=vite&logoColor=white)](https://vitejs.dev/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3-06B6D4?style=flat&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat&logo=docker&logoColor=white)](https://www.docker.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

</div>

---

## 📖 About

**Bank of Ideas** helps you organize the full lifecycle of content creation — from a raw idea to a scheduled post — in one place. It was built to solve a simple problem: ideas get lost in notes apps, spreadsheets get outdated, and nobody remembers what's due for publishing this week.

The system is split into four core areas:

- 💡 **Ideas** — register, edit, and activate/deactivate raw content ideas as they come to mind.
- 🗂️ **Planning** — turn an idea into an actionable plan: details, dates, status, and a checklist (each item with its own optional due date).
- 🔄 **Cycles** — group several plannings under a shared time window (e.g. "August LinkedIn posts") to plan and track batches of content without conflicts or overload.
- 📊 **Dashboard** — indicator cards (ideas, execution status, plannings by status, checklist progress) plus a calendar highlighting upcoming due dates.

---

## ✨ Features

- ✅ Full CRUD for ideas (create, edit, activate/deactivate)
- ✅ Categories and Owners management (Settings)
- ✅ One planning per idea, with details, start/due dates, status (`Not Started`, `Under Review`, `Started`, `In Development`, `Completed`, `Cancelled`), and a checklist with per-item due dates
- ✅ Cycles: bind multiple plannings to a shared date range, with an automatically derived status (`Waiting Start` / `In Progress` / `Finished`) and progress tracking
- ✅ Dashboard with summary indicators and a due-date calendar
- ✅ Light / dark theme toggle
- ✅ Optional ambient sound player
- ✅ Fully containerized (API + database + frontend) with a single command

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Python · FastAPI · Pydantic · Uvicorn |
| **Database** | PostgreSQL |
| **Frontend** | React · Vite · React Router · Tailwind CSS |
| **Infrastructure** | Docker · Docker Compose |

---

## 📂 Project Structure

```bash
.
├── backend
│   └── app
│       ├── database     # DB connection setup
│       ├── models       # SQLAlchemy models (idea, planning, checklist, cycle, category, owner)
│       ├── schemas      # Pydantic request/response schemas
│       ├── routes       # API endpoints
│       └── services     # Business logic / data access
├── database
│   ├── schema.sql       # Table definitions
│   └── seeds.sql        # Initial seed data
├── frontend
│   └── src
│       ├── components   # UI pieces, grouped by domain (Ideas, Planning, Cycle, Dashboard, Settings, ...)
│       ├── context      # Theme and ambient sound providers
│       ├── hooks        # Shared hooks (e.g. filters)
│       ├── layouts      # Shared page layout (Topbar, Sidebar)
│       ├── pages        # Dashboard, Ideas, Planning, Cycles, Settings
│       ├── router       # Route and navigation definitions
│       ├── services     # API clients, one per resource
│       └── utils        # Date/calendar helpers, shared status maps
└── docker-compose.yml
```

---

## 🚀 Getting Started

### Prerequisites

- [Docker](https://www.docker.com/) and Docker Compose installed
- A `.env` file in the project root (see below)

### Environment variables

Copy the example file and set your own password:

```bash
cp .env.example .env
```

```env
DB_USER=bank_user
DB_PASSWORD=change_me
DB_NAME=bank_db
DB_HOST=db        # name of the Postgres service in docker-compose.yml
DB_PORT=5432      # internal Postgres port (inside the Docker network)
```

`DB_HOST` and `DB_PORT` are used by the API **inside** Docker, so they must point to the `db` service and port `5432`.

### Running the project

```bash
# Clone the repository
git clone https://github.com/LabreCoder/Bank_of_ideas.git
cd Bank_of_ideas

# Build and start all services (database, API, and frontend)
docker compose up --build
```

The schema in `database/schema.sql` is applied automatically only the first time the database volume is created. Optional sample data lives in `database/seeds.sql` (enable the commented line in `docker-compose.yml` **before** the first start).

### Database migrations (Alembic)

`database/schema.sql` is the **baseline** (Alembic revision `0001_baseline`). Every later database change is an Alembic revision in `backend/app/migrations/versions/`, applied automatically when the `api` container starts (`alembic upgrade head`). Useful commands:

```bash
docker compose exec api alembic current
docker compose exec api alembic revision --autogenerate -m "describe the change"
docker compose exec api alembic upgrade head
docker compose exec api alembic check   # models vs database: no pending differences?
```

`database/migrations/001_timestamptz.sql` is a one-off SQL script from before Alembic (already part of the baseline).

Once everything is up:

| Service | URL | Purpose |
|---|---|---|
| Frontend | http://localhost:5173 | The actual web app UI |
| API (via frontend proxy) | http://localhost:5173/api/... | What the browser calls (no fixed API URL, no CORS needed) |
| API (direct) | http://localhost:8000 | Backend REST API |
| API Docs | http://localhost:8000/docs | Interactive Swagger UI |

All ports are published on **127.0.0.1 only** (database, API and frontend), so nothing is reachable from other machines on the network. The API requires a signed-in account (on the branches with the login, `arch/v3` and later); the production hardening (HTTPS, real client IP, secrets) is not done yet. The first admin is created on the server with `docker compose exec -it api python -m cli create-admin`. The frontend's Vite dev server proxies `/api/*` to the `api` service (see `frontend/vite.config.js`). Extra CORS origins for direct API calls can be set with `CORS_ORIGINS` (comma-separated) in `.env`.

### Running the backend tests

Tests run inside the `api` container (pytest and httpx are installed in the dev image via `backend/requirements-dev.txt`):

```bash
docker compose exec api pytest -q
```

The tests use a **separate database** named `<DB_NAME>_test`, created automatically in the same `db` container. Tables are created from the SQLAlchemy models and truncated after each test — the main database is never touched. Test files live in `backend/tests/`.

Frontend utility tests (pure functions in `src/utils/`, Node's built-in test runner, no extra dependencies):

```bash
docker compose exec frontend npm test
```

### Production profile

`docker-compose.prod.yml` builds the frontend as static files served by **nginx** (with the same `/api` proxy) and runs the API without `--reload`, with workers and without test tools. It uses its **own** project, containers and database volume (`bank_of_ideas_prod_*`), so it never touches the development database.

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

The app is served at http://127.0.0.1:8080 (set `WEB_BIND` / `WEB_PORT` / `UVICORN_WORKERS` in `.env` to change). The database port is not published.

> ⚠️ The login exists, but the production setup is not finished (`APP_ENV=production`, `APP_ORIGIN`, `AUTH_SECRET_KEY`, real client IP behind nginx, HTTPS). Only set `WEB_BIND=0.0.0.0` (reachable from other machines) on a trusted network.

To stop it (data is kept in the volume): `docker compose -f docker-compose.prod.yml down`.

---

## 📡 API Examples

> These are illustrative examples of how the Ideas endpoints are consumed. Refer to `/docs` for the full, up-to-date contract across all resources (Ideas, Planning, Cycles, Categories, Owners).
> With the login (branch `arch/v3` and later) every call needs the session cookie from `POST /auth/login`, and writes also need the header `X-Requested-With: BankOfIdeas` and an `Origin` (or `Referer`) matching `APP_ORIGIN`; the plain `curl` calls below only work on versions without the login.

**Create a new idea**

```bash
curl -X POST http://localhost:8000/ideas/ \
  -H "Content-Type: application/json" \
  -d '{
    "name": "5 tips for organizing a home office",
    "description": "Short-form post with practical setup tips",
    "category_id": 2,
    "owner_id": 1
  }'
```

**List all active ideas**

```bash
curl "http://localhost:8000/ideas/?active=true"
```

**Toggle an idea's active status**

```bash
curl -X PATCH http://localhost:8000/ideas/14/toggle-active
```

---

## 🗺️ Roadmap

- [ ] Drag-and-drop calendar for rescheduling posts
- [x] Multi-user support with authentication (accounts, login and per-person visibility; branch `arch/v3`, production setup pending)
- [ ] Notifications for upcoming post deadlines
- [ ] Kanban view for Cycles (alternative to the current timeline view)

---

## 🤝 Contributing

This is currently a personal project, but suggestions and issues are welcome — feel free to open an issue or a pull request.

---

## 📄 License

This project is licensed under the [MIT License](./LICENSE).

---

<div align="center">

Made by [**LabreCoder**](https://github.com/LabreCoder)

</div>