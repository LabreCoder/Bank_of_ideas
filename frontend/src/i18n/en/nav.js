// Main navigation (top bar and mobile bottom bar): one word per area (router/navigationItems.js).
export default {
  dashboard: "Dashboard",
  ideas: "Ideas",
  planning: "Planning",
  cycles: "Cycles",
  settings: "Settings",
  // Phone bottom bar (5 columns of ~62px at 320px): a shorter form when the full word does not fit.
  // The full word stays the accessible name. In English every word fits, so they are the same.
  short: {
    dashboard: "Dashboard",
    ideas: "Ideas",
    planning: "Planning",
    cycles: "Cycles",
    settings: "Settings",
  },
};
