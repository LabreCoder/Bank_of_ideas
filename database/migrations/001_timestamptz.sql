-- ============================================================
-- 001 — idea.created_at and planning.created_at become TIMESTAMPTZ
--
-- Before: TIMESTAMP (no time zone) in the database, DateTime(timezone=True) in the models.
-- The API returned "naive" dates and the browser read them as local time.
--
-- The existing values were written with NOW() on a server in UTC
-- (SHOW timezone; -> UTC in the db container), so they are interpreted as UTC.
--
-- Apply (once, on databases created before this change):
--   Get-Content database/migrations/001_timestamptz.sql | docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
-- New databases are already born with TIMESTAMPTZ through schema.sql.
-- ============================================================
BEGIN;

ALTER TABLE idea
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN created_at SET DEFAULT NOW();

ALTER TABLE planning
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN created_at SET DEFAULT NOW();

COMMIT;
