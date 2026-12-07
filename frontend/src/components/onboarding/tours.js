// Guided tours: the catalog (docs/tours-and-help/05-upgrade-analysis-plan-and-execution.md Part 2).
// Since the upgrade, the frontend owns the whole catalog (decision U-1): tours, step order,
// roles, texts, screens and targets. The backend only stores the person's progress.
//
// This file keeps the STRUCTURE. The texts live in the translation files, i18n/en/tours.js and
// i18n/pt-BR/tours.js (docs/translation/01-analysis-plan-and-execution.md Part 2 §5):
// - tour texts: tours.<tourId>.title / .description;
// - step texts: tours.steps.<stepId>.<field>, with the step id as it is here ("P-01").
// Each text field below is a getter that reads its key in the CURRENT language, so the
// screens (tour.title, step.text…) get the translated text at render time. A field exists on
// a tour or step only when the English file has its key (e.g. adminText on a few steps).
// Translating a tour does not raise its version: the content is the same.
//
// Tour fields:
// - id: lowercase, ≤ 16 characters (the backend checks the format).
// - version: raise it when the tour's content changes in a way worth seeing again;
//   whoever completed an older version sees the tour as "Updated" (decision U-2).
// - page: the area's path, for "Tour of this page" (prefix match).
// - next: the tour suggested on the end card (the flow Ideas → Planning → Cycles → Dashboard).
// - title, description: texts (translation files).
// - At most 9 steps per tour, so no tour gets tiring.
//
// Step fields:
// - id: "X-NN" (one letter per tour, two digits).
// - route: the screen of the step. Exact match unless match: "prefix"; null = any screen.
//   ":cycle" = a cycle's own screen (the one just created in the tour, or the first one);
//   with no cycle yet, fallbackRoute/fallbackTarget/fallbackText are used.
// - target: a `data-tour` name or a list (the first visible one wins).
// - practice: what the step waits for to move on by itself, in either mode:
//   { route } = the person opened that screen; { write } = a successful save
//   (e.g. { method: "POST", path: "/ideas" }).
// - adminOnly: left out of the tour for members.
// - page: null = the step is on any screen (no "This step is on …" bridge); otherwise a text.
// Step texts (translation files):
// - title, page (where the step is, for the "This step is on …" bridge);
// - text / adminText: what it is and how to use it (**bold** = a label on screen, exactly as
//   the screen writes it in that language: utils/tourLabels.test.js).
//   {areas} and {settingsTabs} are filled in from the code, so they never drift.
// - doText: shown in "Learn by doing" mode (the person does the step themselves).
// - fallbackText: the text when the step's screen does not exist yet (see route).
//
// No step depends on the data: with an empty or full database the steps are the same.
import { tx } from "../../i18n/runtime.js";
import enTours from "../../i18n/en/tours.js";

const TOUR_TEXTS = ["title", "description"];
const STEP_TEXTS = ["title", "page", "text", "adminText", "doText", "fallbackText"];

// Adds a getter per text field that has a key in the English file.
function withTexts(object, fields, base, keyPrefix) {
  for (const field of fields) {
    if (typeof base?.[field] !== "string") continue;
    Object.defineProperty(object, field, { enumerable: true, configurable: true, get: () => tx(`${keyPrefix}.${field}`) });
  }
  return object;
}

const CATALOG = [
  {
    id: "platform",
    version: 2,
    next: "ideas",
    steps: [
      { id: "P-01", route: "/dashboard", target: "main-nav" },
      { id: "P-02", route: "/ideas", target: ["new-idea", "ideas-header"] },
      { id: "P-03", route: "/planning", target: ["new-planning", "planning-list"] },
      { id: "P-04", route: "/cycle", target: ["new-cycle", "cycle-list"] },
      { id: "P-05", route: "/dashboard", target: "stage-funnel" },
      { id: "P-06", adminOnly: true, route: "/dashboard", target: "scope-toggle" },
      { id: "P-07", route: "/settings", target: "settings-tabs" },
      { id: "P-08", page: null, route: null, target: "user-menu" },
    ],
  },
  {
    id: "ideas",
    version: 2,
    page: "/ideas",
    next: "planning",
    steps: [
      { id: "I-01", route: "/ideas", target: "ideas-header" },
      { id: "I-02", route: "/ideas", target: "idea-filters" },
      { id: "I-03", route: "/ideas", target: ["idea-card", "ideas-list"] },
      { id: "I-04", route: "/ideas", target: "new-idea", practice: { route: "/ideas/new" } },
      { id: "I-05", route: "/ideas/new", target: "idea-name" },
      { id: "I-06", route: "/ideas/new", target: "idea-organization" },
      { id: "I-07", route: "/ideas/new", target: "idea-save", practice: { write: { method: "POST", path: "/ideas" } } },
    ],
  },
  {
    id: "planning",
    version: 1,
    page: "/planning",
    next: "cycles",
    steps: [
      { id: "L-01", route: "/planning", target: "planning-list" },
      { id: "L-02", route: "/planning", target: "planning-stages" },
      { id: "L-03", route: "/planning", target: ["planning-card", "planning-list"] },
      { id: "L-04", route: "/planning", target: "new-planning", practice: { route: "/planning/new" } },
      { id: "L-05", route: "/planning/new", target: "planning-main" },
      { id: "L-06", route: "/planning/new", target: "planning-schedule" },
      { id: "L-07", route: "/planning/new", target: "planning-checklist" },
      { id: "L-08", route: "/planning/new", target: "planning-save", practice: { write: { method: "POST", path: "/planning" } } },
    ],
  },
  {
    id: "cycles",
    version: 1,
    page: "/cycle",
    next: "dashboard",
    steps: [
      { id: "C-01", route: "/cycle", target: "cycle-list" },
      { id: "C-02", route: "/cycle", target: ["cycle-row", "cycle-list"] },
      { id: "C-03", route: "/cycle", target: ["cycle-filters", "cycle-list"] },
      { id: "C-04", route: "/cycle", target: "new-cycle", practice: { write: { method: "POST", path: "/cycle" } } },
      { id: "C-05", route: "/cycle/:cycle", target: "cycle-timeline", fallbackRoute: "/cycle", fallbackTarget: "cycle-list" },
      {
        id: "C-06",
        route: "/cycle/:cycle",
        target: ["cycle-add-planning", "cycle-timeline"],
        fallbackRoute: "/cycle",
        fallbackTarget: "cycle-list",
      },
    ],
  },
  {
    id: "dashboard",
    version: 1,
    page: "/dashboard",
    next: "settings",
    steps: [
      { id: "D-01", route: "/dashboard", target: "dashboard-header" },
      { id: "D-02", route: "/dashboard", target: "dashboard-filters" },
      { id: "D-03", route: "/dashboard", target: "stage-funnel" },
      { id: "D-04", route: "/dashboard", target: "energy" },
      { id: "D-05", route: "/dashboard", target: "deliveries" },
      { id: "D-06", route: "/dashboard", target: "intensity" },
      { id: "D-07", route: "/dashboard", target: "projects" },
    ],
  },
  {
    id: "settings",
    version: 1,
    page: "/settings",
    next: null,
    steps: [
      { id: "S-01", route: "/settings", target: "settings-tabs" },
      { id: "S-02", route: "/settings?tab=profile", target: "profile" },
      { id: "S-03", route: "/settings?tab=categories", target: ["category-add", "categories"] },
      { id: "S-04", route: "/settings?tab=appearance", target: "appearance" },
      { id: "S-05", adminOnly: true, route: "/settings?tab=users", target: ["invite-user", "users"] },
      { id: "S-06", adminOnly: true, route: "/settings?tab=owners", target: ["owners", "owners-panel"] },
      { id: "S-07", route: "/settings?tab=tours", target: "tours-list" },
    ],
  },
];

export const TOURS = CATALOG.map((tour) => {
  withTexts(tour, TOUR_TEXTS, enTours[tour.id], `tours.${tour.id}`);
  tour.steps.forEach((step) => withTexts(step, STEP_TEXTS, enTours.steps[step.id], `tours.steps.${step.id}`));
  return tour;
});

export const TOUR_BY_ID = Object.fromEntries(TOURS.map((t) => [t.id, t]));
