// Owner and visibility texts for cycles (login 1B/1C, UC-19).
import { tx } from "../../i18n/runtime.js";

const ownerName = (cycle) => cycle.owner_name || tx("cycles.owner.anotherPerson");

// Cycle owner: "Owned by {name}" or "Unassigned" (old cycles, only admin sees them).
export function cycleOwnerLabel(cycle) {
  if (cycle.owner_user_id == null) return tx("cycles.owner.unassigned");
  return tx("cycles.owner.ownedBy", { name: ownerName(cycle) });
}

// "{n} planning(s) you can't see", with the right plural.
export function hiddenPlanningsLabel(n) {
  return tx("cycles.owner.hidden", { count: n });
}

// Message for someone else's cycle (same as the server's 403).
export function readOnlyCycleMessage(cycle) {
  return tx("cycles.owner.readOnly", { name: ownerName(cycle) });
}
