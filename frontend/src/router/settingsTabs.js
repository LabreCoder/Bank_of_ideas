// Settings tabs (login phase 1C, F6–F8). "Owners" and "Users" are admin-only
// (UC-21, UC-11). The open tab lives in ?tab=, so the user menu can
// open "Profile" and "Users" directly. The guided tours read this list too, so
// their texts never name a tab that doesn't exist.
// labelKey: the tab name on screen (i18n settings.tabs.*), also read by the tour texts
// ({settingsTabs} in context/OnboardingContext.jsx).
export const SETTINGS_TABS = [
  { id: "profile", labelKey: "settings.tabs.profile" },
  { id: "categories", labelKey: "settings.tabs.categories" },
  { id: "owners", labelKey: "settings.tabs.owners", adminOnly: true },
  { id: "users", labelKey: "settings.tabs.users", adminOnly: true },
  { id: "appearance", labelKey: "settings.tabs.appearance" },
  { id: "sound", labelKey: "settings.tabs.sound" },
  // Guided tours (docs/tours-and-help/04-plan-and-execution.md §9).
  { id: "tours", labelKey: "settings.tabs.tours" },
];

// UX review (UX-27): Settings opens on the first tab, Profile (every account has it; for
// members, Categories is read-only).
export const DEFAULT_SETTINGS_TAB = "profile";
