// Fixed values shown as words (docs/translation/01-analysis-plan-and-execution.md, risk R-3).
// The VALUE stays in English as data (database, API, colors and rules use it); only the word on
// screen comes from here, through the helpers in src/utils/labels.js. Keys are slugs of the values.
export default {
  planning: {
    not_started: "Not Started",
    under_review: "Under Review",
    started: "Started",
    in_development: "In Development",
    completed: "Completed",
    cancelled: "Cancelled",
  },
  cycle: {
    waiting_start: "Waiting Start",
    in_progress: "In Progress",
    finished: "Finished",
    overdue: "Overdue",
  },
  stage: {
    draft: "Draft",
    shaping: "Shaping",
    progress: "In progress",
    shipped: "Shipped",
    // UX review D-1: the stage of a cancelled planning (its key stays "archived").
    archived: "Cancelled",
  },
  execution: {
    free: "Free",
    in_planning: "In Planning",
  },
  role: {
    admin: "Admin",
    member: "Member",
  },
  account: {
    active: "Active",
    invited: "Invited",
    invitation_expired: "Invitation expired",
    locked: "Locked",
    deactivated: "Deactivated",
  },
};
