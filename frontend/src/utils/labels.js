// Words for fixed values (docs/translation/01-analysis-plan-and-execution.md, risk R-3).
// The value stays in English as data — the database, the API, the colors (planningStatus.js,
// cycleStatus.js) and the rules compare it. Only the word shown on screen is translated here.
// An unknown value is shown as it came, so a new status never shows up blank.
import { tx } from "../i18n/runtime.js";

// "Not Started" -> "not_started"
function slug(value) {
  return String(value).trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

function label(group, value) {
  if (value == null || value === "") return "";
  return tx(`status.${group}.${slug(value)}`, { defaultValue: String(value) });
}

// Planning status: "Not Started", "Under Review", "Started", "In Development", "Completed", "Cancelled".
export const planningStatusLabel = (value) => label("planning", value);

// Cycle status: "Waiting Start", "In Progress", "Finished"; and the "Overdue" indicator.
export const cycleStatusLabel = (value) => label("cycle", value);
export const overdueLabel = () => label("cycle", "overdue");

// Idea stage id (src/utils/stage.js): "draft", "shaping", "progress", "shipped", "archived".
export const stageLabel = (id) => label("stage", id);

// Idea execution status: "Free", "In Planning".
export const executionStatusLabel = (value) => label("execution", value);

// Account role: "admin", "member".
export const roleLabel = (role) => label("role", role);

// Account status: "Active", "Invited", "Invitation expired", "Locked", "Deactivated".
export const accountStatusLabel = (value) => label("account", value);
