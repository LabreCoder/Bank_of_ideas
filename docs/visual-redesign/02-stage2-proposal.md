# Stage 2 — Proposal for a new visual direction

> **Note (2026-12-06): historical.** The proposal was approved and implemented (Stage 2 on `main`, commit `f159401`); the status below is the one from that time. Prototype in `docs/visual-redesign/03-stage2-prototype.html`.

> Status: **proposal for the user's review — nothing approved, nothing implemented.**
> Author: VS Code session, 2026-11-24. Complements the "Design idea bank" (HANDOFF §4.3, Claude Desktop session).

---

## 1. The thesis: an idea is something that matures

Bank of Ideas is a funnel: **idea → planning → cycle → delivery**. Today the interface does not show that. It shows lists of similar cards, with colors for everything:
- 6 planning status colors;
- 2 idea status colors;
- category colors;
- 10 accent themes.

Color has become noise.

The proposal is **a single visual language for the maturity stage**, used everywhere (card, detail, dashboard, calendar, cycle). The 11 ideas from the other session work better as applications of this language than as standalone features.

### Maturity scale (derived from data that already exists, no backend)

| Stage | Rule (current data) | Visual form |
|---|---|---|
| **Draft** | `Free` idea (no planning) | dashed outline, empty background |
| **Shaping** | planning `Not Started` / `Under Review` | thin solid outline |
| **In progress** | planning `Started` / `In Development` | soft background in the theme color + outline |
| **Shipped** | planning `Completed` | filled + ✓ |
| *Archived* | planning `Cancelled` or inactive idea | faded, no emphasis |

The stage is communicated by **shape + label + icon**, never by color alone (WCAG 1.4.1). That is why it works the same in all 10 themes and in light and dark modes.

### Color roles (rule for the design system)
- **Theme color (accent):** only the main action, selection and the "in progress" stage.
- **Category color:** only a dot or small tag, never the card background.
- **Semantic colors:** only alerts. Red for overdue, amber for "due soon".
- The 6 colored planning status badges give way to the **stage indicator**, with the exact status in text.

---

## 2. Visual foundation: three variations of the same thesis

All of them keep the current token architecture (`theme-variables.css`, runtime themes) and the components in `components/ui/`. The difference is in typography, surfaces and density.

| | A. Work notebook *(recommended)* | B. Calm dashboard | C. Paper |
|---|---|---|---|
| Feel | Personal tool, organized, with discreet personality | Neutral, dense, "Linear/Notion" | Warm, editorial, "idea notebook" |
| Typography | Readable sans in the body; numbers/dates in mono | A single sans, small headings | Serif only in page titles |
| Surfaces | Thin borders, almost no shadow, 8px corners | No shadow, dividers instead of cards | Off-white/graphite background, paper shadow |
| Density | Medium | High | Low |
| Risk | Low | Ending up generic | Recalling UX01 (serif) — use very sparingly |

Common principles, learned from the rejection of UX01: **no glows, no gradient text, no pill buttons with glow, no continuous animation, restrained page titles.**

Self-hosted fonts (no Google Fonts at runtime).

---

## 3. Signature elements: curating the 11 ideas

### In Stage 2 (frontend only, reusing existing pieces)
| # | Idea | How it fits | Existing piece |
|---|---|---|---|
| 1 | Ideas that mature | It is the maturity scale itself applied to the card | `IdeaCard`, `PlanningCard` |
| — | **Stage indicator** *(new)* | A `StageIndicator` component in `ui/` (4 segments + label), the same on the card, in the detail header and in the Dashboard funnel | `StageFunnelCard` |
| 5 | Energy mosaic | "Where your energy goes": 1 small square per idea, category color and **stage shape**. With an alternative table for screen readers | `CategoryBalanceCard` |
| 6 | Intensity calendar | Generalizes what the month view already does (`bg-accent-200` for 1 delivery) into a 4-tone `accent-*` scale | `CalendarMonthView` |
| 10 | Cycle ring in the topbar | "Q4 Sprint · 65% · 6 days", clickable, hidden on mobile | `CycleProgressRing` |
| 11 | Inviting empty state | Empty states with 2–3 clickable suggestions | list screens |
| 2 | Timeline (partial version) | In the detail: created → planning created → start → delivery. Without the date of entry into the cycle, which does not exist in the database | `IdeaDetailPanel` |

### Left for a Stage 3 (they are features and need backend work or a product decision)
| # | Idea | Why |
|---|---|---|
| 3 | Forgotten ideas | The database has no `updated_at` or activity log. "Stalled for 41 days" would be a made-up number |
| 9 | Weekly review | Needs a history of status changes ("2 moved forward") |
| 4 | One-gesture capture | `owner_id` is mandatory in the backend. Requires a default owner (the last one used, for example). It is doable, but it is a feature, not visuals |
| 7 | Focus mode | Workflow feature, great, but independent of the visuals |
| 8 | Constellation | Needs a table of relations between ideas |

---

## 4. How to build it: delivery sequence

Each step is small, validated by you on the screens, with the responsiveness audit (`docs/tools/responsive-audit/`), build and tests. Commit only when you ask.

1. **2.0 Static prototype:** Dashboard and Ideas list in HTML, in light and dark modes, with the maturity scale applied in variations A/B/C. You pick a variation, or an explicit mix. **Nothing in the app code changes here.**
2. **2.1 Tokens:**
   - type scale;
   - self-hosted fonts;
   - surfaces, radius and shadow;
   - stage tokens (`--stage-*`);
   - curation of the 10 themes, since yellow and stone are the most fragile in contrast.
3. **2.2 Components:**
   - `StageIndicator`;
   - stage variants in `Card`;
   - replacement of the status badges;
   - fix for the `PlanningCard` footer (pending item from HANDOFF §4.1);
   - decision on the 44px touch targets.
4. **2.3 Pages, in this order:**
   1. Ideas;
   2. Planning;
   3. Dashboard (funnel, mosaic, intensity calendar);
   4. Cycles;
   5. Settings;
   6. empty states.
5. **2.4 Topbar:** active cycle ring; decision on the `fade-in` animation.
6. **2.5 Final review:**
   - contrast in the 20 theme × mode combinations;
   - keyboard;
   - screen reader on the mosaic and the calendar;
   - full audit from 320 to 1920px.

**Stage 3 (later):** `updated_at` and activity log in the backend, which unlock forgotten ideas and the weekly review; quick capture; focus mode; relations between ideas.

---

## 5. Decisions I need from you

1. Does the **maturity scale** thesis make sense as the axis of Stage 2?
2. Variation **A, B or C** (or see the 2.0 prototype before deciding)?
3. Do you agree with moving ideas #3, #4, #7, #8 and #9 to a Stage 3?
4. Do the stage names stay in English in the interface (Draft / Shaping / In progress / Shipped), like the rest of the app?
