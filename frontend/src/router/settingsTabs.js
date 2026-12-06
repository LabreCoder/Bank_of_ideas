// Settings tabs (login phase 1C, F6–F8). "Owners" and "Users" are admin-only
// (UC-21, UC-11). The open tab lives in ?tab=, so the user menu can
// open "Profile" and "Users" directly. The guided tours read this list too, so
// their texts never name a tab that doesn't exist.
export const SETTINGS_TABS = [
  { id: "profile", label: "Profile" },
  { id: "categories", label: "Categories" },
  { id: "owners", label: "Owners", adminOnly: true },
  { id: "users", label: "Users", adminOnly: true },
  { id: "appearance", label: "Appearance" },
  { id: "sound", label: "Sound" },
  // Guided tours (docs/tours-and-help/04-plan-and-execution.md §9).
  { id: "tours", label: "Tours" },
];

export const DEFAULT_SETTINGS_TAB = "categories";
