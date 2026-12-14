// Shared pieces of the app frame: top bar, menus, dialogs, not-found, progress, stage chips,
// and the names of the theme colors, text sizes and ambient sounds.
export default {
  skipToContent: "Skip to content",
  topbar: {
    mainNav: "Main",
    languageButton: "Language: {{language}}",
  },
  // Ring of the cycle in progress (components/ActiveCycleBadge.jsx).
  activeCycle: {
    noEndDate: "no end date",
    // UX-29: cycles say "overdue" everywhere (Cycles list, badge); plannings say "late".
    daysLate_one: "{{count}} day overdue",
    daysLate_other: "{{count}} days overdue",
    endsToday: "ends today",
    daysLeft_one: "{{count}} day left",
    daysLeft_other: "{{count}} days left",
    open: "Open active cycle {{name}}: {{pct}}% done, {{when}}",
  },
  sound: {
    title: "Ambient sound",
    openPlaying: "Ambient sound: playing. Open sound controls",
    openOff: "Ambient sound: off. Open sound controls",
    play: "Play",
    pause: "Pause",
    track: "Track",
    volume: "Volume",
    // context/SoundContext.jsx (AMBIENT_SOUNDS ids).
    tracks: {
      none: "None",
      piano: "Piano",
      soft: "Soft",
    },
  },
  themeSwitch: {
    label: "Dark mode",
    hint: "Drag the sun to the moon (or press Space)",
  },
  // context/ThemeContext.jsx (AVAILABLE_THEMES and TEXT_SIZES ids).
  appearance: {
    themes: {
      cyan: "Cyan",
      indigo: "Blue",
      green: "Green",
      magenta: "Magenta",
      pink: "Pink",
      red: "Red",
      yellow: "Yellow",
      orange: "Orange",
      purple: "Purple",
      stone: "Stone",
    },
    textSizes: {
      default: "Default",
      large: "Large",
      xlarge: "Extra large",
    },
  },
  userMenu: {
    button: "Account menu for {{name}}",
    buttonUpdated: "Account menu for {{name}} (a tour you took was updated)",
    profile: "Profile",
    users: "Users",
    resumeTour: "Resume tour",
    resumeTourDetail: "({{tour}} · step {{step}} of {{total}})",
    pageTour: "Tour of this page",
    allTours: "All tours",
    manageTours: "Manage tours in Settings",
    signOut: "Sign out",
    signOutError: "Couldn't sign out. Check your connection and try again.",
  },
  // Admin's "Show: Everyone / Only mine" (components/auth/ScopeToggle.jsx).
  scope: {
    label: "Show:",
    all: "Everyone",
    mine: "Only mine",
  },
  notice: {
    dismiss: "Dismiss",
    dismissLabel: "Dismiss notice",
  },
  confirm: {
    working: "Working…",
  },
  detailModal: {
    dirtyMessage: "You have unsaved changes. Close without saving?",
    discardTitle: "Discard changes?",
    discard: "Discard",
    keepEditing: "Keep editing",
  },
  notFound: {
    hint: "It may have been removed, or the link is incorrect.",
    goTo: "Go to {{list}}",
  },
  progress: {
    ofTotal: "/ {{total}} completed",
  },
  stage: {
    inactive: "Inactive",
  },
};
