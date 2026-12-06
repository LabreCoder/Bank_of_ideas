# Redesign plan — Bank of Ideas (frontend)

> **Note (2026-12-06): historical.** Stages 1 and 2 of the redesign are done and on `main`; the status below is the one from that time. Current state in `docs/01-handoff.md`.

> Status: **Stage 1 in progress** — back to the old design (branch `design/v2`, from `origin/main`),
> extraction of base components (`frontend/src/components/ui/`) and accessibility, **without changing the style**.
> The new visual direction (Phases 1–3 and 5) only starts afterwards, with an explicit decision. No commits until requested.
> Base: old design = commit `2aba517` (tree identical to `origin/main`).
> Discarded as a base: `0472f78` "UX01" (local branch `design/ux-refresh`, never published).

---

## Stage 1 — what has already been done (not committed)

**Base components** in `frontend/src/components/ui/`: `Button` (variants primary, secondary, soft, ghost, danger, text, muted, muted-danger, muted-accent, danger-text, accent-text; sizes xs/sm/md/lg/inline), `ButtonLink`, `IconButton` (requires `label`), `Input`/`Select`/`Textarea`/`Label`, `Badge`, `Card`. Usages: 57 Button, 27 Label, 25 Input, 16 Card, 14 Badge, 9 Select, 7 Textarea, 6 IconButton, 2 ButtonLink. `bg-accent-600` dropped from 30 to 12 occurrences (the remaining ones are fills/indicators).

**Accessibility:** keyboard-visible focus (`:focus-visible`), `prefers-reduced-motion`, "Skip to content" link, text size (Settings > Theme), fail-safe `localStorage`, `ui-accent*` contrast tokens (light mode identical; dark readable), `lang="en"`, `type` on every button, `role="tab"`/`aria-selected` on the tabs, `aria-label` on icon buttons and calendar cells, Esc closes the mobile menu, white ring on the Cycles timeline fixed in dark mode, `Sidebar.jsx` (unused) removed, typo `mr-2text-lg` fixed.

**Visual normalizations (small, intentional differences):**
- Settings primary buttons: `accent-500` → `accent-600` (same as the rest of the app); "+ New Idea/Planning/Cycle" lost `shadow-sm` and hover `800` → `700`.
- Idea forms and Dashboard: fields/button `py-2.5` → `py-2` (4px shorter), focus ring `ring-1` → `ring-2`, idea-form selects use the default field background.
- Small inline buttons (edit Save/Cancel, Add, Bind): unified padding in the xs/md sizes.
- "Confirm & Apply Date" (Cycles) was fixed blue → theme accent color.
- Text buttons gained `font-medium`; destructive text actions underline on hover.
- Calendar ‹ › arrows 8px wider; idea detail badges 4px narrower.

**Not done yet (decide first):** 44px touch targets and `fade-in` animation (class used in the pages but with no keyframe) — both change the visuals.

---

## 0. Git rules (primary guideline — applies to all phases)

1. **Never** commit/publish with an `@biosys.com.br` e-mail. Use only the identity from the global `~/.gitconfig`.
2. **No** mention of Claude as a contributor (no `Co-Authored-By`, no "Generated with Claude Code" in PRs).
3. Before every commit: `git config --show-origin user.email` → must come from `C:/Users/jlabre/.gitconfig` and must not be `@biosys.com.br`.

**Situation found (11/22/2026):**

| Item | State |
|---|---|
| Global `~/.gitconfig` | only has `user.useConfigOnly = true` — **no `user.name`/`user.email`**. Any commit today fails until the global identity is set. |
| Local repo config | empty (good — nothing forcing the corporate e-mail) |
| UX01 (`0472f78`) | author `@biosys.com.br` + `Co-Authored-By: Claude` trailer. **Local only** — do not publish as is. |
| `origin/main` on GitHub | **36 commits** already published with author `@biosys.com.br`, most with the Claude trailer (A02 → E03). Fixing it requires rewriting history + force push — the repo owner's decision, outside this plan. |

Suggested protections (to be configured only with approval):
- Turn off Claude Code's automatic attribution in the settings (empty `attribution` for commit and PR).
- `PreToolUse` hook that blocks `git commit` if `user.email` ends in `@biosys.com.br` or if the message contains `Co-Authored-By`.

---

## 1. Diagnosis: what UX01 changed

UX01 mixed **two different things** in a single commit: accessibility fixes (good, aesthetically neutral) and a strong aesthetic layer (probably what was disliked). The strategy is to separate them.

### 1.1 UX01 aesthetics — candidates for discarding

| Change | Where | Visual effect |
|---|---|---|
| Fraunces (serif) in headings + Plus Jakarta Sans in the body, via Google Fonts | `index.html`, `tailwind.config.js` | "Editorial" tone, headings up to `text-6xl`; external dependency in a self-hosted app |
| Gradient text (`.text-gradient-accent`) | `DashboardHeader` | "Real momentum." colored in a gradient |
| "Aurora" background (radial halos in the theme color) | `index.css`, `MainLayout` | Constant background glow, changes with each of the 10 themes |
| Pill buttons (`rounded-full`) with `shadow-glow` and `hover:-translate-y-0.5` | `PageHeader`, `DashboardHeader`, filters | "Landing page" look, flashy |
| `rounded-2xl` cards with shadow, hover elevation and a colored category strip at the top | `.card-interactive`, `IdeaCard`, `PlanningCard` | More noise per card |
| Time-of-day greeting + pulsing dot (`animate-ping`) | `DashboardHeader` | Continuous motion on the home screen |
| Large `PageHeader` (mono eyebrow + 5xl display title + subtitle) on every list | `Ideas`, `Planning`, `Cycles`, `Settings` | Lots of vertical space before the content |

### 1.2 UX01 accessibility/robustness — candidates for reuse (independent of the visuals)

- Global visible focus (`:focus-visible`) and `prefers-reduced-motion`.
- "Skip to content" link + `<main id="main">`.
- `localStorage` in `try/catch` and validation of the saved theme (`ThemeContext`).
- Adjustable text size (Default / Large / Extra large) — scaling via `rem`.
- 44px touch targets; contrast fixes (`text-accent-700` in dark mode, `bg-accent-50` in dark mode).
- `lang="en"` (the interface is in English).
- `fade-in` keyframe (it was already used in the code and did not exist in the config).
- Removal of `Sidebar.jsx` (unused) and typo `mr-2text-lg`.
- Features to decide depending on the new direction: command palette (Ctrl/Cmd+K), bottom bar on mobile, `Icon` component.

Reuse always by **copying a file/snippet** (`git checkout 0472f78 -- <file>` or `git cherry-pick -n`), producing new commits with the correct identity — never reusing the UX01 commit itself.

### 1.3 Strengths of the old design (keep)

- **Theme architecture based on CSS variables** (`theme-variables.css` + `tailwind.config.js`): `ui-*` and `status-*` tokens and the `accent-50…900` scale swapped at runtime by `data-theme`/`data-mode`. It is the best base for a redesign — changing the aesthetics is, to a large extent, changing token values.
- Sober look: simple topbar, `rounded-lg` cards with a border, little shadow.

### 1.4 Structural problem (applies to any direction)

The style is **repeated inline** instead of concentrated in components: `bg-accent-600` appears **30 times in 23 files**; the same primary button was hand-written in `PageHeader` and `DashboardHeader`. That is why UX01 had to touch 35 files — and any future redesign will too.

➡ **Strategy: "refactor, then restyle".** First extract primitives (`Button`, `Card`, `Badge`, `Input/Select`, `PageHeader`, `Modal`) **keeping the old look pixel for pixel**; after that, the redesign becomes a matter of changing tokens + ~6 components.

---

## 2. Phased strategy

### Phase 0 — Safe preparation (no commits)
- [ ] Set the global identity: `git config --global user.name "…"` / `user.email "…"` (personal).
- [ ] Turn off Claude Code attribution + protection hook (section 0).
- [ ] Go back to the old design **without losing UX01**: `git switch -c design/v2 origin/main` (creates a branch, does not create a commit). `design/ux-refresh` stays intact as a "parts box".

### Phase 1 — Visual baseline
- [ ] Bring the app up (`docker compose up`) with sample data (`database/seeds.sql`).
- [ ] Capture screens of the old design **and** of UX01: Dashboard, Ideas, Idea detail, Planning, Cycles, Settings — light and dark mode, desktop and mobile (~375px).
- [ ] Note on each screen: what works, what bothers (user).

### Phase 2 — References and directions
- [ ] Moodboard of 8–12 reference products, with the *why* for each (density, typography, navigation, cards, calendar).
- [ ] Distill into **3 distinct directions** (see section 3), each with: principles, palette, typography, radius/shadow, density, card and button example.
- [ ] Static prototype (HTML or Figma) of **Dashboard + Ideas list** in each direction, in both modes.
- [ ] User picks a direction (or an explicit mix).

### Phase 3 — Design system (tokens)
- [ ] Keep the variables architecture; redefine values: surfaces, borders, text, status.
- [ ] Fixed type scale (e.g. 12/14/16/20/24/32) and **self-hosted fonts** (no Google Fonts at runtime).
- [ ] Radius, shadow/elevation, spacing and motion tokens.
- [ ] Review the **10 accent themes × 2 modes = 20 combinations**: every decision must work in all of them, or reduce/curate the theme list (e.g. yellow and stone are the most fragile in contrast).

### Phase 4 — Primitives (refactoring with no visual change)
- [ ] Extract `Button` (primary/secondary/ghost/danger), `Card`, `Badge` (status), `Field` (input/select/textarea), `PageHeader`, `Modal`.
- [ ] Replace the inline usages. Acceptance criterion: screenshots identical to Phase 1.
- [ ] This is where the UX01 accessibility fixes come in (section 1.2), also without changing the aesthetics.

### Phase 5 — Apply the new direction, incrementally
Suggested order, one small commit per step (identity checked at each one):
1. Tokens + fonts → 2. Layout/Topbar/navigation → 3. Primitives → 4. Dashboard → 5. Ideas (list + detail) → 6. Planning → 7. Cycles → 8. Calendar → 9. Settings/Appearance.

Each step: before/after screenshot in both modes + mobile.

### Phase 6 — Review
- [ ] WCAG AA contrast in the 20 theme×mode combinations.
- [ ] Keyboard (focus, Esc in modals, tab order), basic screen reader.
- [ ] Responsive (375 / 768 / 1280 / 1700).
- [ ] Consistency: no color/radius/shadow outside the tokens (grep for hex values and stray `rounded-`).

---

## 3. Candidate directions (starting point for Phase 2)

> **Update 2026-11-24:** the most recent and detailed Stage 2 proposal is in `docs/visual-redesign/02-stage2-proposal.md` (maturity-scale thesis + variations A/B/C). The table below stays as history.

| | A. Calm workspace | B. Idea notebook | C. Live dashboard |
|---|---|---|---|
| Inspiration | Linear, Notion, Height, Things 3 | Bear, iA Writer, Notion Calendar, Readwise | Raycast, Arc, Vercel dashboard |
| Feel | Work tool, focus, dense | Paper, ink, personal — fits a "bank of ideas" | Technological, high-contrast, energy |
| Surfaces | Neutral grays, thin borders, almost no shadow | Warm off-white / graphite, subtle texture | Deep dark, thin glowing borders |
| Typography | Geometric sans (Inter/Geist), small headings | Reading serif in headings, sans in the body | Sans + mono for numbers/dates |
| Accent color | Used only for the primary action and selection | Ink tones (blue, red, green) | Strong accent, discreet gradients in charts |
| Navigation | Collapsible sidebar | Simple topbar | Compact sidebar with icons |
| Risk | Ending up generic | Looking like a "blog", less dense | Repeating UX01's excesses |

It does not have to be one of these — they are meant to provoke the choice.

---

## 4. Proposed agents (`.claude/agents/`, to be created after approval)

| Agent | Role | Tools | Deliverable |
|---|---|---|---|
| `design-researcher` | Researches references, builds the moodboard and the 3 directions | WebSearch, WebFetch, Read | `docs/visual-redesign/references.md` |
| `design-system-architect` | Translates the chosen direction into tokens (`theme-variables.css`, `tailwind.config.js`) and type scale | Read, Edit, Write | Tokens + design system doc |
| `ui-implementer` | Extracts primitives (Phase 4) and applies the direction page by page (Phase 5) | Read, Edit, Write, Bash | Changes per page, without committing |
| `ui-reviewer` | Independent review: contrast, focus, responsive, adherence to tokens; gives no opinion on taste | Read, Grep, Glob, Bash | List of findings per file/line |

All with the section 0 rules in the prompt; none of them commits — commits only from the main session, on request.

---

## 5. Pending decisions (user)

1. What bothered you most about UX01? (serif typography, glows/gradients, pill buttons, heading size, cards, bottom navigation/palette…)
2. Are there sites/apps you already like as a reference?
3. Keep the 10 accent themes or curate down to a few?
4. Which UX01 features stay: Ctrl+K palette, bottom bar on mobile, text size?
5. Global git identity to configure (personal name/e-mail).
