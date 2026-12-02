// Textos de dono e visibilidade dos ciclos (login 1B/1C, UC-19).

// Dono do ciclo: "Owned by {name}" ou "Unassigned" (ciclos antigos, só admin vê).
export function cycleOwnerLabel(cycle) {
  if (cycle.owner_user_id == null) return "Unassigned";
  return `Owned by ${cycle.owner_name || "another person"}`;
}

// "{n} planning(s) you can't see", com plural certo.
export function hiddenPlanningsLabel(n) {
  return `${n} ${n === 1 ? "planning" : "plannings"} you can't see`;
}

// Mensagem de ciclo alheio (igual ao 403 do servidor).
export function readOnlyCycleMessage(cycle) {
  return `This cycle belongs to ${cycle.owner_name || "another person"}. You can only remove your own plannings from it.`;
}
