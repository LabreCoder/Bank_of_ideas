"""Test data for manual testing (DEVELOPMENT ONLY): wipes every table and fills the platform.

Usage (from the project root, with the dev compose running):
    docker compose exec api python -m dev_seed --yes

What it does:
- TRUNCATE of every application table (accounts, sessions, ideas, plannings, cycles, trash...).
  The schema and alembic_version stay as they are.
- Two test accounts (below), 5 categories, 8 ideas per category (one for each state:
  Free, Inactive, and a planning in each of the 6 planning statuses), 2 ideas without a category,
  checklists with due dates around today, and 6 cycles (past, just ended, current, next,
  one owned by the member, one without an owner).

Dates are relative to the day the script runs, so the dashboard always has something late,
something today and something in the next days.

Test accounts (test values only, never use them outside the local dev database):
    admin   admin@test.local    Tulip-Harbor-2026
    member  member@test.local   Maple-Canyon-2026
"""
import os
import sys
from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy import text

import models  # noqa: F401  registers every model
from database.connection import Base, SessionLocal, engine
from models.category import Category
from models.checklist import PlanningChecklistItem
from models.cycle import Cycle, cycle_planning
from models.idea import Idea
from models.owner import Owner
from models.planning import Planning
from models.user import AppUser
from services import auth_service as auth
from services import security

ADMIN = {"email": "admin@test.local", "name": "Alex Turner", "password": "Tulip-Harbor-2026", "role": "admin"}
MEMBER = {"email": "member@test.local", "name": "Sam Rivera", "password": "Maple-Canyon-2026", "role": "member"}
# Owner without an account: only the admin sees their ideas.
GUEST_OWNER = "Jamie Park"

CATEGORIES = [
    ("Development", "Product and platform engineering", "#3B82F6"),
    ("LinkedIn", "Posts, company page and employer branding", "#0A66C2"),
    ("Marketing", "Campaigns, website and content", "#E11D48"),
    ("Operations", "Internal processes and tools", None),  # automatic color
    ("Learning", "Workshops, courses and knowledge sharing", "#16A34A"),
]

# One row per category, in state order:
# Free, Inactive, Not Started, Under Review, Started, In Development, Completed, Cancelled
IDEAS = {
    "Development": [
        ("Dark mode for the public API docs", "Readers asked for it; the docs site already supports themes."),
        ("Migrate CI to self-hosted runners", "Parked: hosted runners are cheap enough for now."),
        ("GraphQL gateway prototype", "Single endpoint for the mobile and web clients."),
        ("Feature flags service", "Turn features on per team without a deploy."),
        ("Automated database backups with retention", "Nightly dumps, 30-day retention, restore drill."),
        ("Full-text search for ideas", "Replace LIKE queries with a PostgreSQL full-text index."),
        ("Upgrade backend to Python 3.13", "Done in November; all tests green."),
        ("Mobile app in React Native", "Cancelled: the responsive web app covers the use cases."),
    ],
    "LinkedIn": [
        ("Carousel series: 5 lessons from shipping weekly", "Five slides, one lesson each."),
        ("LinkedIn newsletter relaunch", "Paused until we have a steady posting rhythm."),
        ("Employee advocacy program", "Ready-to-share posts for the team every week."),
        ("Case study post: warehouse automation client", "Waiting for the client's approval of the numbers."),
        ("Monthly hiring spotlight posts", "One open role per month with a team photo."),
        ("Company page refresh", "New banner, about text and featured section."),
        ("Year-in-review video post", "60-second recap of the year."),
        ("Paid LinkedIn ads test", "Cancelled: budget moved to the webinar."),
    ],
    "Marketing": [
        ("Customer referral program", "Reward customers who bring a new team."),
        ("Podcast sponsorship", "Parked until Q2."),
        ("Webinar: idea management for small teams", "45 minutes, live demo and Q&A."),
        ("New landing page for the product tour", "Shorter page with the 3 main screens."),
        ("Email nurture sequence for trials", "Five emails over the first two weeks."),
        ("Product demo video (2 minutes)", "Screen recording with voice-over."),
        ("Brand guidelines one-pager", "Colors, logo use and tone of voice."),
        ("Trade show booth in March", "Cancelled: costs too high for the expected leads."),
    ],
    "Operations": [
        ("Shared team calendar for vacations", "One place to see who is out."),
        ("Replace the office printer contract", "Parked: contract ends only in 2027."),
        ("Onboarding checklist for new hires", "First week, step by step."),
        ("Supplier review: cloud costs", "Compare the three main providers."),
        ("Quarterly OKR template", "Same format for every team."),
        ("Internal wiki cleanup", "Archive old pages, fix broken links."),
        ("Laptop inventory spreadsheet", "Serial numbers, owners and warranty dates."),
        ("Four-day work week pilot", "Cancelled after the planning review."),
    ],
    "Learning": [
        ("Lunch-and-learn: SQL window functions", "One hour with real examples from our data."),
        ("Book club: Shape Up", "Parked: not enough people this quarter."),
        ("AWS certification study plan", "Cloud Practitioner first, then Solutions Architect."),
        ("Mentoring pairs program", "Pair senior and junior people for 3 months."),
        ("Accessibility basics workshop", "Keyboard, contrast and screen readers."),
        ("Internal course: writing good tickets", "Short videos plus a checklist."),
        ("Git workshop for non-developers", "Branches, commits and pull requests in plain words."),
        ("Conference trip budget", "Cancelled: we will watch the talks online."),
    ],
}

UNCATEGORIZED = [
    ("Plants for the office", "A few low-maintenance plants for the meeting room."),
    ("Team retro format with cards", "Try a new format for the next retrospective."),
]

STATES = ["free", "inactive", "Not Started", "Under Review", "Started", "In Development", "Completed", "Cancelled"]

CHECKLISTS = {
    "Development": ["Write the technical spec", "Implement", "Code review", "Deploy to staging", "Release notes"],
    "LinkedIn": ["Outline the post", "Write the copy", "Design the visuals", "Approval", "Publish and reply to comments"],
    "Marketing": ["Brief", "First draft", "Review with sales", "Final version", "Launch"],
    "Operations": ["Collect requirements", "Draft", "Review with managers", "Roll out", "Follow-up after 2 weeks"],
    "Learning": ["Define the agenda", "Prepare the material", "Book the room", "Run the session", "Share the recording"],
}


def _dates(state: str, k: int, today: date):
    """(start, due) for each planning status. k = category index (spreads the dates)."""
    d = lambda n: today + timedelta(days=n)  # noqa: E731
    if state == "Not Started":
        return (None, None) if k == 1 else (d(14 + k), d(18 + 2 * k))
    if state == "Under Review":
        return d(-2 + k), d(3 + 2 * k)
    if state == "Started":
        return d(-5 + k), d(1 + 3 * k)
    if state == "In Development":
        return d(-25 + k), d([-4, -1, 0, 2, 6][k])
    if state == "Completed":
        return d(-35 + k), d(-22 + 2 * k)
    if state == "Cancelled":
        return d(-30 + k), d(-10 + k)
    raise ValueError(state)


def _done_count(state: str, total: int) -> int:
    return {
        "Not Started": 0,
        "Under Review": 1,
        "Started": 1,
        "In Development": total // 2 + 1,
        "Completed": total,
        "Cancelled": 1,
    }[state]


def _ts(day: date) -> datetime:
    return datetime.combine(day, time(10, 0), tzinfo=timezone.utc)


def wipe(db) -> None:
    tables = ", ".join(f'"{t.name}"' for t in Base.metadata.sorted_tables)
    db.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
    db.commit()


def create_account(db, spec) -> AppUser:
    auth.require_valid_password(spec["password"], None, spec["email"], spec["name"])
    owner = Owner(name=spec["name"])
    db.add(owner)
    db.flush()
    now = auth.utcnow()
    user = AppUser(
        email=spec["email"],
        password_hash=security.hash_password(spec["password"]),
        role=spec["role"],
        is_active=True,
        owner_id=owner.id,
        password_changed_at=now,
        notices_seen_at=now,
    )
    db.add(user)
    db.flush()
    if spec["role"] == "admin":
        auth.record_event(db, "admin_created", auth.CLI, target_user_id=user.id, actor_kind="cli")
    return user


def seed(db) -> dict:
    today = date.today()
    admin = create_account(db, ADMIN)
    member = create_account(db, MEMBER)
    guest = Owner(name=GUEST_OWNER)
    db.add(guest)
    db.flush()

    categories = {}
    for name, description, color in CATEGORIES:
        c = Category(name=name, description=description, color=color)
        db.add(c)
        categories[name] = c
    db.flush()

    plannings = []  # (planning, owner_account_or_None)
    for k, (cat_name, rows) in enumerate(IDEAS.items()):
        for i, ((name, description), state) in enumerate(zip(rows, STATES)):
            # Alternate owners so the member has ideas in every state; the guest owner gets two.
            if (cat_name, state) in {("Operations", "free"), ("Learning", "Not Started")}:
                owner, account = guest, None
            elif (i + k) % 2 == 1:
                owner, account = member.owner, member
            else:
                owner, account = admin.owner, admin
            start, due = (None, None) if state in ("free", "inactive") else _dates(state, k, today)
            created = (start or today) - timedelta(days=3 + i)
            idea = Idea(
                name=name,
                description=description,
                category_id=categories[cat_name].id,
                owner_id=owner.id,
                is_active=(state != "inactive"),
                created_at=_ts(created),
                created_by_user_id=(account or admin).id,
            )
            db.add(idea)
            db.flush()
            if state in ("free", "inactive"):
                continue
            planning = Planning(
                idea_id=idea.id,
                details=f"{description} Owner: {owner.name}.",
                start_date=start,
                due_date=due,
                status=state,
                created_at=_ts(created + timedelta(days=1)),
            )
            db.add(planning)
            db.flush()
            steps = CHECKLISTS[cat_name][: 3 + (i + k) % 3]
            done = _done_count(state, len(steps))
            for pos, step in enumerate(steps):
                item_due = None
                if start and due:
                    span = (due - start).days
                    item_due = start + timedelta(days=round(span * (pos + 1) / len(steps)))
                db.add(PlanningChecklistItem(
                    planning_id=planning.id, description=step, due_date=item_due,
                    is_done=pos < done, position=pos,
                ))
            plannings.append((planning, account))

    for name, description in UNCATEGORIZED:
        db.add(Idea(name=name, description=description, category_id=None, owner_id=member.owner_id,
                    created_at=_ts(today - timedelta(days=2)), created_by_user_id=member.id))
    db.flush()

    d = lambda n: today + timedelta(days=n)  # noqa: E731
    week = today - timedelta(days=today.weekday())  # Monday of this week
    cycles = [
        # (name, description, start, due, owner)
        ("Sprint 47", "Two-week sprint. Closed.", week - timedelta(days=28), week - timedelta(days=15), admin),
        ("Sprint 48", "Two-week sprint that just ended; some work slipped.", week - timedelta(days=14),
         week - timedelta(days=1), admin),
        ("Sprint 49", "Current sprint.", week, week + timedelta(days=13), admin),
        ("Sprint 50", "Next sprint, still being planned.", week + timedelta(days=14), week + timedelta(days=27), admin),
        ("December content plan", "Posts and campaigns for December.", today.replace(day=1),
         (today.replace(day=28) + timedelta(days=4)).replace(day=1) - timedelta(days=1), member),
        ("Q1 roadmap", "Cycle without an owner (created before accounts).", d(17), d(107), None),
    ]
    cycle_rows = []
    for name, description, start, due, owner in cycles:
        c = Cycle(name=name, description=description, start_date=start, due_date=due,
                  owner_user_id=owner.id if owner else None, created_at=_ts(start - timedelta(days=3)))
        db.add(c)
        cycle_rows.append((c, owner))
    db.flush()

    links = 0
    for planning, account in plannings:
        if not planning.due_date:
            continue
        cat = planning.idea.category.name
        for c, owner in cycle_rows:
            if not (c.start_date <= planning.due_date <= c.due_date):
                continue
            if owner is member and not (account is member and cat in ("LinkedIn", "Marketing")):
                continue  # the member's cycle only holds the member's content work
            if owner is None and planning.status != "Not Started":
                continue
            if c.name == "Q1 roadmap" and planning.idea.category.name not in ("Development", "Operations"):
                continue
            db.execute(cycle_planning.insert().values(cycle_id=c.id, planning_id=planning.id))
            links += 1

    db.commit()
    return {
        "categories": len(categories),
        "ideas": db.query(Idea).count(),
        "plannings": db.query(Planning).count(),
        "checklist items": db.query(PlanningChecklistItem).count(),
        "cycles": db.query(Cycle).count(),
        "cycle links": links,
    }


def production_reason():
    """Why this looks like a production API (then the seed refuses to run), or None.

    APP_ENV is "development" unless set (auth_config.py); docker-compose.prod.yml runs the API
    with UVICORN_RELOAD=false. Either one is enough to refuse: this script erases everything.
    """
    app_env = os.getenv("APP_ENV", "development").strip().lower()
    if app_env != "development":
        return f"APP_ENV is {app_env!r}"
    if os.getenv("UVICORN_RELOAD", "").strip().lower() == "false":
        return "UVICORN_RELOAD is 'false' (production compose)"
    return None


def main(argv=None) -> None:
    argv = sys.argv[1:] if argv is None else argv
    reason = production_reason()
    if reason:
        print(f"Refused: {reason}. dev_seed only runs against the development database.")
        sys.exit(1)
    if "--yes" not in argv:
        print("This ERASES every account, idea, planning and cycle. Run again with --yes to confirm.")
        sys.exit(1)
    db = SessionLocal()
    try:
        wipe(db)
        counts = seed(db)
        print("Seeded: " + ", ".join(f"{v} {k}" for k, v in counts.items()))
        print(f"Admin: {ADMIN['email']}  Member: {MEMBER['email']}  (passwords in dev_seed.py)")
    finally:
        db.close()


if __name__ == "__main__":
    main()
