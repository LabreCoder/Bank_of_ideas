// Guided tours (docs/tours-and-help/04-plan-and-execution.md §9): one for the platform and a short one per area.
// The backend says which steps each tour has for the account's role; here live the
// texts, the screen (route) and the target (data-tour) of each step.
//
// - No step depends on the data or marks itself done: the tour shows where
//   each thing is and how to use it; doing the action is optional.
// - target: a name or a list (the first visible one wins). With no target on screen (e.g.
//   empty list), the balloon stays in the corner with the same text.
// - route: null = the step applies on any screen (doesn't change page).
// - adminText: text for admins, when it differs (e.g. Users and Owners are admin-only).

export const TOURS = [
  {
    id: "platform",
    title: "Platform tour",
    description: "Where everything is, and how an idea becomes a planning and ships in a cycle.",
  },
  { id: "dashboard", title: "Dashboard", description: "Read your overview: stages, energy, deliveries and deadlines.", page: "/dashboard" },
  { id: "ideas", title: "Ideas", description: "Browse, filter and capture ideas.", page: "/ideas" },
  { id: "planning", title: "Planning", description: "Turn an idea into dated steps and follow its status.", page: "/planning" },
  { id: "cycles", title: "Cycles", description: "Group plannings you want to ship in the same stretch of time.", page: "/cycle" },
  { id: "settings", title: "Settings", description: "Your profile, categories, appearance and the tours.", page: "/settings" },
];

export const TOUR_BY_ID = Object.fromEntries(TOURS.map((t) => [t.id, t]));

export const STEP_META = {
  // ------------------------------------------------------------ Platform tour
  "P-01": {
    title: "Find your way",
    page: "Dashboard",
    route: "/dashboard",
    target: "main-nav",
    text: "Bank of Ideas has five areas: Dashboard, Ideas, Planning, Cycles and Settings. The flow is simple: capture an idea, plan it, and ship it in a cycle.",
  },
  "P-02": {
    title: "Dashboard: your overview",
    page: "Dashboard",
    route: "/dashboard",
    target: "stage-funnel",
    text: "Start here. It shows where your ideas are (from draft to shipped), where your energy goes and what is due next.",
  },
  "P-03": {
    title: "Everyone or only mine",
    page: "Dashboard",
    route: "/dashboard",
    target: "scope-toggle",
    text: "As an admin you see everyone's work. Switch to Only mine to see just yours. The choice applies to Dashboard, Ideas, Planning and Cycles.",
  },
  "P-04": {
    title: "Ideas: everything you capture",
    page: "Ideas",
    route: "/ideas",
    target: ["idea-card", "ideas-list"],
    text: "Each card is an idea, with its stage and category color. Open one to see details, edit it or create its planning. Filter by stage, name, category or owner.",
  },
  "P-05": {
    title: "Capture an idea",
    page: "New idea",
    route: "/ideas/new",
    target: "idea-name",
    text: "A short name is enough — category and description can wait. The + button at the top opens this form from anywhere. Try it now, or press Next.",
  },
  "P-06": {
    title: "Planning: turn ideas into work",
    page: "Planning",
    route: "/planning",
    target: "new-planning",
    text: "A planning breaks an idea into steps with dates and a status. Its status moves the idea along: Shaping, In progress, Shipped.",
  },
  "P-07": {
    title: "Cycles: ship together",
    page: "Cycles",
    route: "/cycle",
    target: "new-cycle",
    text: "A cycle is a stretch of time — a sprint, a month — with the plannings you want to ship together. Its ring shows how much is done.",
  },
  "P-08": {
    title: "Settings",
    page: "Settings",
    route: "/settings?tab=profile",
    target: "settings-tabs",
    text: "Your profile and password, the categories, how the app looks and sounds, and the Tours tab.",
    adminText: "Your profile, the people (Users) and owners, the categories you manage, how the app looks and sounds, and the Tours tab.",
  },
  "P-09": {
    title: "Help is always here",
    page: null,
    route: null,
    target: "user-menu",
    text: "Your account menu has your profile, the tours and Sign out. Each area has a short tour of its own: open Tour of this page here, or see them all in Settings → Tours.",
  },

  // ------------------------------------------------------------ Dashboard
  "D-01": {
    title: "Filter the dashboard",
    page: "Dashboard",
    route: "/dashboard",
    target: "dashboard-filters",
    text: "Look at one cycle, at plannings with no cycle, or at all of them. Everything below follows this choice.",
    adminText: "Look at one cycle, at plannings with no cycle, or at all of them — and at everyone's work or only yours. Everything below follows these choices.",
  },
  "D-02": {
    title: "From draft to shipped",
    page: "Dashboard",
    route: "/dashboard",
    target: "stage-funnel",
    text: "Each active idea sits in one stage. Draft: no plan yet. Shaping: planned, not started. In progress: being produced. Shipped: done. The stage follows the planning's status.",
  },
  "D-03": {
    title: "Where your energy goes",
    page: "Dashboard",
    route: "/dashboard",
    target: "energy",
    text: "One square per idea, in its category's color. A quick way to see which themes get most of your attention.",
  },
  "D-04": {
    title: "Next deliveries",
    page: "Dashboard",
    route: "/dashboard",
    target: "deliveries",
    text: "The next 7 days and anything late. Pick a day to see what is due, or open a planning straight from here.",
  },
  "D-05": {
    title: "Delivery intensity",
    page: "Dashboard",
    route: "/dashboard",
    target: "intensity",
    text: "How busy the coming weeks are. A quiet week gets a suggestion to start something new.",
  },
  "D-06": {
    title: "Projects that need you",
    page: "Dashboard",
    route: "/dashboard",
    target: "projects",
    text: "Open plannings, closest deadlines first, with the next step of each. Further down, Full calendar shows the month, week or day.",
  },

  // ------------------------------------------------------------ Ideas
  "I-01": {
    title: "Your ideas at a glance",
    page: "Ideas",
    route: "/ideas",
    target: "ideas-header",
    text: "How many ideas you have, how many are in progress and how many are still waiting for a plan.",
    adminText: "How many ideas there are, how many are in progress and how many are still waiting for a plan. Everyone or Only mine changes whose ideas you see.",
  },
  "I-02": {
    title: "Find an idea",
    page: "Ideas",
    route: "/ideas",
    target: "idea-filters",
    text: "Filter by stage, search by name, or narrow by category and owner. Show inactive brings back ideas you deactivated.",
  },
  "I-03": {
    title: "Open an idea",
    page: "Ideas",
    route: "/ideas",
    target: ["idea-card", "ideas-list"],
    text: "A card shows the stage, the category color and the next due date. Open it to edit, create its planning, or deactivate it — ideas are deactivated, never deleted.",
  },
  "I-04": {
    title: "Capture a new idea",
    page: "New idea",
    route: "/ideas/new",
    target: "idea-name",
    text: "Only the name is required. Add a description when the idea needs more context.",
  },
  "I-05": {
    title: "Organize it",
    page: "New idea",
    route: "/ideas/new",
    target: "idea-organization",
    text: "A category groups ideas for everyone and gives them a color on the Dashboard. The owner is the person the idea belongs to.",
  },

  // ------------------------------------------------------------ Planning
  "L-01": {
    title: "Your plannings",
    page: "Planning",
    route: "/planning",
    target: "new-planning",
    text: "Every planning belongs to one idea. Create one here, or from the idea itself with Create planning.",
  },
  "L-02": {
    title: "Filter by stage",
    page: "Planning",
    route: "/planning",
    target: "planning-stages",
    text: "Shaping: not started yet. In progress: being produced. Shipped: completed. Archived: cancelled. The numbers show how many are in each.",
  },
  "L-03": {
    title: "Open a planning",
    page: "Planning",
    route: "/planning",
    target: ["planning-card", "planning-list"],
    text: "Open a planning to tick its checklist, change its status and dates, and see which cycle it is in.",
  },
  "L-04": {
    title: "Start a planning",
    page: "New planning",
    route: "/planning/new",
    target: "planning-main",
    text: "Pick the idea and add the details. Each idea has one planning, so only active ideas without one are listed.",
  },
  "L-05": {
    title: "Dates and status",
    page: "New planning",
    route: "/planning/new",
    target: "planning-schedule",
    text: "Start and due dates feed the Dashboard and the calendar. The status moves the idea's stage: Not started or Under review is Shaping, Started is In progress, Completed is Shipped.",
  },
  "L-06": {
    title: "Break it into steps",
    page: "New planning",
    route: "/planning/new",
    target: "planning-checklist",
    text: "Add the steps, like “Write the outline”, each with an optional date. You tick them off later as the work moves.",
  },

  // ------------------------------------------------------------ Cycles
  "C-01": {
    title: "Create a cycle",
    page: "Cycles",
    route: "/cycle",
    target: "new-cycle",
    text: "A cycle has a name, a start and an end — a sprint, a month, a quarter. Create one, then add plannings to it.",
  },
  "C-02": {
    title: "Your cycles",
    page: "Cycles",
    route: "/cycle",
    target: ["cycle-row", "cycle-list"],
    text: "On Course lists the cycles in progress, Previous the finished ones. The ring shows how much is done, and Overdue means the end date passed before it finished.",
  },
  "C-03": {
    title: "Find a cycle",
    page: "Cycles",
    route: "/cycle",
    target: ["cycle-filters", "cycle-list"],
    text: "Once you have a few cycles, search them by name and filter by deadline, period or the ideas inside them.",
  },
  "C-04": {
    title: "Inside a cycle",
    page: "Cycles",
    route: "/cycle",
    target: ["cycle-row", "cycle-list"],
    text: "Open a cycle to see its timeline and plannings. Add to cycle brings in a planning; Unbind takes one out.",
  },

  // ------------------------------------------------------------ Settings
  "S-01": {
    title: "Settings tabs",
    page: "Settings",
    route: "/settings?tab=profile",
    target: "settings-tabs",
    text: "Profile, Categories, Appearance, Sound and Tours.",
    adminText: "Profile, Categories, Owners, Users, Appearance, Sound and Tours. Owners and Users are only for admins.",
  },
  "S-02": {
    title: "Your profile",
    page: "Settings · Profile",
    route: "/settings?tab=profile",
    target: "profile",
    text: "Change your name, email and password. Signed in somewhere else? Sign out everywhere from here.",
  },
  "S-03": {
    title: "Categories",
    page: "Settings · Categories",
    route: "/settings?tab=categories",
    target: ["category-add", "categories"],
    text: "Categories group ideas for everyone, and their colors show on cards and on the Dashboard. Only admins add or change them.",
    adminText: "Categories group ideas for everyone. Add one and pick its color — or keep Automatic. The color shows on cards and on the Dashboard.",
  },
  "S-04": {
    title: "Make it yours",
    page: "Settings · Appearance",
    route: "/settings?tab=appearance",
    target: "appearance",
    text: "Pick an accent color and a text size; Sound has the ambient sound. Light or dark is the sun/moon switch at the top. Saved on this device only.",
  },
  "S-05": {
    title: "Invite people",
    page: "Settings · Users",
    route: "/settings?tab=users",
    target: "invite-user",
    text: "Accounts are created by invitation. Invite someone and you get a link to send them — it's shown only once and expires in 3 days.",
  },
  "S-06": {
    title: "Owners and accounts",
    page: "Settings · Owners",
    route: "/settings?tab=owners",
    target: ["owners", "owners-panel"],
    text: "Owners are the people ideas belong to. Every account is an owner, and people without an account can own ideas too. Invite as user gives an owner an account.",
  },
  "S-07": {
    title: "All the tours",
    page: "Settings · Tours",
    route: "/settings?tab=tours",
    target: "tours-list",
    text: "Every tour lives here. Start one whenever you need a refresher, or resume the one you closed.",
  },
};

export function stepText(meta, isAdmin) {
  return (isAdmin && meta.adminText) || meta.text;
}

// Tour for the current screen's area (for "Tour of this page" in the user menu).
export function tourForPath(pathname) {
  return TOURS.find((t) => t.page && (pathname === t.page || pathname.startsWith(`${t.page}/`))) || null;
}

export function routeMatches(route, location) {
  if (!route) return true;
  const [path, query] = route.split("?");
  // Also applies on "child" screens (e.g. /cycle/3 for the /cycle step).
  if (location.pathname !== path && !location.pathname.startsWith(`${path}/`)) return false;
  if (!query) return true;
  const want = new URLSearchParams(query);
  const have = new URLSearchParams(location.search);
  return [...want.entries()].every(([k, v]) => have.get(k) === v);
}
