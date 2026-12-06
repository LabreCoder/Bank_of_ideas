# Welcome, tour and help — record for the future

> **Note (2026-12-06): historical.** This is the user's original request. It became the specification (`02-specification.md`), reviewed in `03-specification-review.md` and planned and executed in `04-plan-and-execution.md` (what holds today: §8 and §9 of that plan).

> Status: **idea recorded, nothing planned in detail, nothing implemented.**
> Origin: user request on 2026-11-30 (Claude Desktop session).
> Depends on login (see `docs/accounts-and-login/`): the tour needs to know who the user is and whether it is their first access.
> The whole interface in **English**, like the rest of the platform.

## Problem
The platform is complete, but it does not welcome the user: there is no welcome, no tips, no explanation of how the pieces connect (idea → planning → cycle → dashboard).

## What the user asked for
1. **Welcome on first access.**
2. **Guided tour** teaching how to:
   - create the first idea;
   - create the first planning (and the checklist);
   - create the first cycle and bind a planning to it;
   - read the Dashboard (maturity scale, energy by category, upcoming days);
   - configure categories (including the color);
   - change the appearance (accent color, light/dark, text size).
3. **Tips and help** spread around, so the user feels comfortable.

## First design ideas (to be discussed)
- **Step-by-step, optional tour:** "Take the tour" / "Skip for now", with progress (1 of 6) and the option to resume later in Settings or in a help menu.
- **Learning by doing:** each step asks for the real action (e.g. "Create your first idea") and moves on when it happens, instead of just showing balloons.
- **First-steps list** on the Dashboard while the tour is not finished ("Getting started · 2 of 6"), which disappears when completed and can be reopened.
- **Empty states that teach:** fits idea #11 from the design idea bank ("Inviting empty state").
- **Help icon (?)** at key points (maturity scale, cycle ruler, "Overdue") with a short sentence.
- **Progress saved per user** (in the backend, tied to the account), so the tour is not repeated in another browser.

## Cautions
- Accessible: keyboard navigation, Esc closes, focus trapped in the balloon, respects `prefers-reduced-motion`, works on mobile (bottom bar) and in "Extra large".
- No continuous animations or glows (lessons from UX01).
- The master may have their own tour about user management (depends on the login design).

## Prerequisites
- Login and user profile (to store "tour completed" and "first access").
- Decide whether the tour uses a library (e.g. assess weight and accessibility) or in-house components in `frontend/src/components/ui/`.
