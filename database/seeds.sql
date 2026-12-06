-- ============================================================
-- OWNERS
-- ============================================================
INSERT INTO owner (name) VALUES
    ('João Vitor'),
    ('Maria Souza');

-- ============================================================
-- CATEGORIES
-- ============================================================
INSERT INTO category (name, description) VALUES
    ('Cybersecurity', 'Content about ethical hacking, pentesting and security best practices'),
    ('Backend Development', 'Content about Python, FastAPI and systems architecture'),
    ('Frontend Development', 'Content about React, UI and user experience');

-- ============================================================
-- IDEAS
-- (category_id and owner_id below assume the inserts above ran
-- in order and got ids 1, 2, 3 / 1, 2 respectively)
-- ============================================================
INSERT INTO idea (name, description, category_id, owner_id, created_by) VALUES
    ('5 security tips for REST APIs', 'Short post with hardening best practices', 1, 1, 1),
    ('How to structure a FastAPI project in layers', 'Explain the separation between schemas, models and services', 2, 1, 1),
    ('Behind the scenes of Content Planner', 'Show how the project is being built, dev-log style', 3, 2, 2);

-- ============================================================
-- PLANNING
-- Linking idea #1 to a planning row is what makes it show up as
-- "In Planning" — ideas #2 and #3 stay "Free" since nothing
-- references them here.
-- ============================================================
INSERT INTO planning (idea_id, details, start_date, due_date, status) VALUES
    (1, 'Detail the 5 main points and review before publishing', '2026-07-10', '2026-07-15', 'In Development');

-- ============================================================
-- CHECKLIST ITEMS
-- (planning_id below assumes the insert above got id 1)
-- ============================================================
INSERT INTO checklist (planning_id, description, due_date, is_done, position) VALUES
    (1, 'Write a draft of the text', '2026-07-11', TRUE, 0),
    (1, 'Review grammar and clarity', '2026-07-12', FALSE, 1),
    (1, 'Create the cover image', '2026-07-13', FALSE, 2);

-- ============================================================
-- CYCLE
-- create a cycle to group planning rows together (if needed)
-- ============================================================
INSERT INTO cycle (name, description, start_date, due_date) VALUES
    ('Cycle 1', 'First planning cycle', '2026-07-01', '2026-07-31');
INSERT INTO cycle (name, description, start_date, due_date) VALUES
    ('Cycle 2', 'Second planning cycle', '2026-08-01', '2026-08-31');

-- ============================================================
-- CYCLE_PLANNING
-- link planning rows to cycles (if needed)
-- ============================================================
INSERT INTO cycle_planning (cycle_id, planning_id) VALUES
    (1, 1);
