// Owner and visibility texts for cycles (login 1B/1C, UC-19).

// Cycle owner: "Owned by {name}" or "Unassigned" (old cycles, only admin sees them).
export function cycleOwnerLabel(cycle) {
  if (cycle.owner_user_id == null) return "Unassigned";
  return `Owned by ${cycle.owner_name || "another person"}`;
}

// "{n} planning(s) you can't see", with the right plural.
export function hiddenPlanningsLabel(n) {
  return `${n} ${n === 1 ? "planning" : "plannings"} you can't see`;
}

// Message for someone else's cycle (same as the server's 403).
export function readOnlyCycleMessage(cycle) {
  return `This cycle belongs to ${cycle.owner_name || "another person"}. You can only remove your own plannings from it.`;
}
