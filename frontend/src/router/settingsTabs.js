// Settings tabs. The open tab lives in ?tab=, so the user menu can open "Profile" and "People"
// directly. The guided tours read this list too, so their texts never name a tab that doesn't
// exist. labelKey: the tab name on screen (i18n settings.tabs.*), also read by the tour texts
// ({settingsTabs} in context/OnboardingContext.jsx).
//
// UX review, Phase 2 (docs/ux-review/01-analysis-plan-and-execution.md), decisions approved by the
// user on 2026-12-14:
// - group: "personal" (your own settings) or "workspace" (shared by everyone, mostly admins);
// - D-9: "Owners" and "Users" became one admin tab, "People" (accounts and owners together);
// - D-6: the "Sound" tab is gone; language and ambient sound live in the top bar's "Preferences".
export const SETTINGS_GROUPS = [
  { id: "personal", labelKey: "settings.groups.personal" },
  { id: "workspace", labelKey: "settings.groups.workspace" },
];

export const SETTINGS_TABS = [
  { id: "profile", labelKey: "settings.tabs.profile", group: "personal" },
  { id: "appearance", labelKey: "settings.tabs.appearance", group: "personal" },
  // Guided tours (docs/tours-and-help/04-plan-and-execution.md §9).
  { id: "tours", labelKey: "settings.tabs.tours", group: "personal" },
  // UX review Phase 3: deleted plannings and cycles, restorable for 30 days.
  { id: "trash", labelKey: "settings.tabs.trash", group: "personal" },
  { id: "categories", labelKey: "settings.tabs.categories", group: "workspace" },
  { id: "people", labelKey: "settings.tabs.people", group: "workspace", adminOnly: true },
];

// Old addresses keep working (links, bookmarks, tour steps): ?tab=users / ?tab=owners open People.
export const SETTINGS_TAB_ALIASES = { users: "people", owners: "people", sound: "profile" };

// UX review (UX-27): Settings opens on the first tab, Profile (every account has it; for
// members, Categories is read-only).
export const DEFAULT_SETTINGS_TAB = "profile";
