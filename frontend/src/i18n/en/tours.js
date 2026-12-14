// Guided tour texts (en). The structure (order, screens, targets, roles) is in
// components/onboarding/tours.js, which reads these texts by key at render time.
// Keys: tours.<tourId>.title / .description, and tours.steps.<stepId>.<field> with the step id
// as it is in tours.js ("P-01"; i18next splits keys on "." only, so the hyphen is safe).
// Step fields: title, page, text, adminText, doText, fallbackText (see tours.js).
// - **bold** = a label on screen: in each language it must be that language's label exactly
//   (utils/tourLabels.test.js, risk R-2).
// - {areas} and {settingsTabs} (single braces) are filled in by context/OnboardingContext.jsx
//   with the translated menu and tab names; they are not i18next values.
export default {
  // Last joint of a list ("A, B and C"): utils/tours.js boldList.
  list: { and: "and" },
  platform: {
    title: "Platform tour",
    description: "What Bank of Ideas is for, and how an idea becomes a planning that ships in a cycle.",
  },
  ideas: {
    title: "Ideas",
    description: "What an idea is, how to find one, and how to capture a new one.",
  },
  planning: {
    title: "Planning",
    description: "Turn an idea into dated steps, and follow its status.",
  },
  cycles: {
    title: "Cycles",
    description: "Group the plannings you want to ship in the same stretch of time.",
  },
  dashboard: {
    title: "Dashboard",
    description: "Read your overview: stages, energy, deliveries and deadlines.",
  },
  settings: {
    title: "Settings",
    description: "Your profile, categories, appearance and the tours.",
  },
  steps: {
    // Platform tour
    "P-01": {
      title: "Welcome to Bank of Ideas",
      page: "Dashboard",
      text: "This is where ideas become shipped work. There are five areas: {areas}. The next steps follow one idea through them.",
    },
    "P-02": {
      title: "Capture an idea",
      page: "Ideas",
      text: "Everything starts as an idea. **+ New idea**, here in **Ideas**, opens the form; a short name is enough. Your ideas are listed on this page.",
    },
    "P-03": {
      title: "Plan it",
      page: "Planning",
      text: "A planning turns one idea into work: dates, a checklist and a **status**. As the status moves, the idea's **stage** moves too: Shaping, In progress, Shipped.",
    },
    "P-04": {
      title: "Ship it in a cycle",
      page: "Cycles",
      text: "A cycle is a stretch of time, like a sprint or a month, with the plannings you want to ship in it. Its ring shows how much is done.",
    },
    "P-05": {
      title: "Follow it on the Dashboard",
      page: "Dashboard",
      text: "The Dashboard shows where every idea is, from **Draft** (no plan yet) to **Shipped**, and what is due next. It is the best place to start your day.",
    },
    "P-06": {
      title: "Everyone or only mine",
      page: "Dashboard",
      text: "As an admin you see everyone's work. Switch to **Only mine** to see just yours; the choice applies to Dashboard, Ideas, Planning and Cycles.",
    },
    "P-07": {
      title: "Settings",
      page: "Settings",
      text: "Your account and the shared setup live in **Settings**, one tab each: {settingsTabs}.",
    },
    "P-08": {
      title: "Help is always here",
      text: "Your account menu has every tour: **Tour of this page**, or any tour from the list. The **(?)** next to a title explains that part of the screen.",
    },
    // Ideas
    "I-01": {
      title: "About Ideas",
      page: "Ideas",
      text: "An idea is anything worth doing: a video, a feature, an improvement. Capture it here first. Each idea has a **stage**, from Draft to Shipped.",
      adminText: "An idea is anything worth doing: a video, a feature, an improvement. Each one has a **stage**, from Draft to Shipped. **Everyone / Only mine** changes whose ideas you see.",
    },
    "I-02": {
      title: "Find an idea",
      page: "Ideas",
      text: "Filter by stage, search by name, or narrow by category and owner. **Show inactive** brings back ideas you deactivated.",
    },
    "I-03": {
      title: "Open an idea",
      page: "Ideas",
      text: "Click a card to see the idea. From there you edit it, create its planning or deactivate it. Ideas are deactivated, never deleted, so nothing is lost.",
    },
    "I-04": {
      title: "Capture a new idea",
      page: "Ideas",
      text: "**+ New idea** opens the form to capture one.",
      doText: "**Your turn:** click **+ New idea**.",
    },
    "I-05": {
      title: "Give it a name",
      page: "New idea",
      text: "Only the name is required: something short you will recognize later. Add a description when the idea needs more context.",
      doText: "**Your turn:** type a short name, then press **Next**. A description is optional.",
    },
    "I-06": {
      title: "Organize it",
      page: "New idea",
      text: "A **category** groups ideas for everyone and gives them a color on the Dashboard. The **owner** is the person the idea belongs to.",
    },
    "I-07": {
      title: "Save it",
      page: "New idea",
      text: "**Save** adds the idea to the list as a **Draft**. Next comes its planning, in the Planning tour.",
      doText: "**Your turn:** press **Save**. The idea is real: you can edit or deactivate it later.",
    },
    // Planning
    "L-01": {
      title: "About Planning",
      page: "Planning",
      text: "A planning is the plan for one idea: start and due dates, a checklist of steps and a **status**. Each idea has at most one planning.",
    },
    "L-02": {
      title: "Filter by stage",
      page: "Planning",
      text: "**Shaping**: not started yet. **In progress**: being produced. **Shipped**: completed. **Archived**: cancelled. The numbers show how many are in each.",
    },
    "L-03": {
      title: "Open a planning",
      page: "Planning",
      text: "Click a planning to tick its checklist, change its status and dates, and see which cycle it is in.",
    },
    "L-04": {
      title: "Start a planning",
      page: "Planning",
      text: "**+ New planning** starts one. You can also start from an idea, with **+ Create planning**.",
      doText: "**Your turn:** click **+ New planning**.",
    },
    "L-05": {
      title: "Pick the idea",
      page: "New planning",
      text: "Choose the idea this planning is for (only active ideas without a planning are listed) and describe what will be done.",
      doText: "**Your turn:** pick the idea and describe the work, then press **Next**.",
    },
    "L-06": {
      title: "Dates and status",
      page: "New planning",
      text: "Dates feed the Dashboard and the calendar. The status moves the idea: **Not started** keeps it Shaping, **Started** makes it In progress, **Completed** makes it Shipped.",
    },
    "L-07": {
      title: "Break it into steps",
      page: "New planning",
      text: "Add the steps, like “Write the outline”, each with an optional date. You tick them off as the work moves.",
    },
    "L-08": {
      title: "Create it",
      page: "New planning",
      text: "**+ Create planning** saves it. Next, put it in a cycle, in the Cycles tour.",
      doText: "**Your turn:** press **+ Create planning**. The planning is real: you can edit or delete it later.",
    },
    // Cycles
    "C-01": {
      title: "About Cycles",
      page: "Cycles",
      text: "A cycle is a stretch of time, like a sprint, a month or a quarter, with the plannings you want to ship in it. Its ring shows how much is done.",
    },
    "C-02": {
      title: "Your cycles",
      page: "Cycles",
      text: "**On Course** lists the cycles in progress, **Previous** the finished ones. **Overdue** means the end date passed before the cycle finished.",
    },
    "C-03": {
      title: "Find a cycle",
      page: "Cycles",
      text: "Once you have a few cycles, search them by name and filter by deadline, period or the ideas inside them.",
    },
    "C-04": {
      title: "Create a cycle",
      page: "Cycles",
      text: "**+ New cycle** asks for a name, a start date and an end date.",
      doText: "**Your turn:** click **+ New cycle**, fill in the name and dates, and create it.",
    },
    "C-05": {
      title: "Inside a cycle",
      page: "a cycle",
      text: "Each cycle has its own screen. The ruler runs from its start to its end, and each pin is a planning's due date.",
      fallbackText: "Once you have a cycle, open it from this list: its screen shows a timeline with the due date of each planning in it.",
    },
    "C-06": {
      title: "Add plannings",
      page: "a cycle",
      text: "**Add to cycle** brings a planning in; **Unbind** takes one out. The cycle's progress follows the checklists of its plannings.",
      fallbackText: "Inside a cycle, **Add to cycle** brings a planning in and **Unbind** takes one out.",
    },
    // Dashboard
    "D-01": {
      title: "About the Dashboard",
      page: "Dashboard",
      text: "The Dashboard answers three questions: where are my ideas, what is due soon, and where is my time going. Click any item to act on it.",
    },
    "D-02": {
      title: "Filter the dashboard",
      page: "Dashboard",
      text: "Look at one cycle, at plannings with no cycle, or at all of them. Everything below follows this choice.",
      adminText: "Look at one cycle, at plannings with no cycle, or at all of them, and at everyone's work or only yours. Everything below follows these choices.",
    },
    "D-03": {
      title: "From draft to shipped",
      page: "Dashboard",
      text: "Each active idea sits in one stage. **Draft**: no plan yet. **Shaping**: planned, not started. **In progress**: being produced. **Shipped**: done.",
    },
    "D-04": {
      title: "Where your energy goes",
      page: "Dashboard",
      text: "One square per idea, in its category's color: a quick way to see which themes get most of your attention.",
    },
    "D-05": {
      title: "Next deliveries",
      page: "Dashboard",
      text: "The next 7 days and anything late. Pick a day to see what is due, or open a planning straight from here.",
    },
    "D-06": {
      title: "Delivery intensity",
      page: "Dashboard",
      text: "How busy the coming weeks are. A quiet week gets a suggestion to start something new.",
    },
    "D-07": {
      title: "Plannings that need you",
      page: "Dashboard",
      text: "Open plannings, closest deadlines first, with the next step of each. Further down, **Full calendar** shows the month, week or day.",
    },
    // Settings
    "S-01": {
      title: "About Settings",
      page: "Settings",
      text: "Your account and the shared setup live here, one tab each: {settingsTabs}.",
    },
    "S-02": {
      title: "Your profile",
      page: "Settings · Profile",
      text: "Change your name, email and password. Signed in somewhere else? Sign out everywhere from here.",
    },
    "S-03": {
      title: "Categories",
      page: "Settings · Categories",
      text: "Categories group ideas for everyone, and their colors show on cards and on the Dashboard. Only admins add or change them.",
      adminText: "Categories group ideas for everyone. Add one and pick its color, or keep **Automatic**. The color shows on cards and on the Dashboard.",
    },
    "S-04": {
      title: "Make it yours",
      page: "Settings · Appearance",
      text: "Pick an accent color and a text size; **Sound** has the ambient sound. Light or dark is the sun/moon switch at the top. Saved on this device only.",
    },
    "S-05": {
      title: "Invite people",
      page: "Settings · Users",
      text: "Accounts are created by invitation. Invite someone and you get a link to send them; it is shown only once and expires after a few days.",
    },
    "S-06": {
      title: "Owners and accounts",
      page: "Settings · Owners",
      text: "Owners are the people ideas belong to. Every account is an owner, and people without an account can own ideas too. **Invite as user** gives an owner an account.",
    },
    "S-07": {
      title: "All the tours",
      page: "Settings · Tours",
      text: "Every tour is listed here with its status. **Updated** means its content changed since you took it. Turn on **Learn by doing** to try each step yourself.",
    },
  },
};
