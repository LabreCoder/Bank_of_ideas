import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { cycleApi } from "../../services/cycle";
import { useList } from "../../services/queries";
import { useAuth } from "../../context/AuthContext";
import ConfirmDialog from "../Default/ConfirmDialog";
import CycleProgressRing from "./CycleProgressRing";
import CycleRuler from "./CycleRuler";
import HelpTip from "../onboarding/HelpTip";
import { cycleOwnerLabel, hiddenPlanningsLabel, readOnlyCycleMessage } from "./cycleOwner";
import { Badge, Button, Input, Label, Select, StageGlyph, Textarea } from "../ui";
import { useUnsavedChangesGuard } from "../../hooks/useUnsavedChangesGuard";
import { TERMINAL_PLANNING_STATUSES } from "../../utils/planningStatus";
import { STAGES, stageFromPlanningStatus } from "../../utils/stage";
import { formatShortDate } from "../../utils/dateFormat";
import {
  CYCLE_OVERDUE_LABEL,
  CYCLE_OVERDUE_STYLE,
  CYCLE_STATUS_STYLES,
  STATUS_FALLBACK_STYLE,
  cyclePeriodLabel,
  cycleTimeLabel,
} from "../../utils/cycleStatus";

const COLUMNS = ["shaping", "progress", "shipped"];

function planningName(p) {
  return p.idea?.name || `Planning #${p.id}`;
}

// Card of a bound planning: link, deadline, checklist and "Unbind".
// readOnly (someone else's cycle, UC-19): the action becomes "Remove my planning from this cycle".
function BoundPlanning({ planning, onUnbind, disabled, readOnly }) {
  const stage = stageFromPlanningStatus(planning.status);
  const items = planning.checklist_items ?? [];
  const done = items.filter((i) => i.is_done).length;
  const name = planningName(planning);
  return (
    <div className="stage-card flex flex-col gap-1 p-2.5" data-stage={stage}>
      <Link
        to={`/planning/${planning.id}`}
        className="break-words text-sm font-medium text-ui-text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-600"
      >
        {name}
      </Link>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ui-text-muted">
        <span>{planning.due_date ? `Due ${formatShortDate(planning.due_date)}` : "No due date"}</span>
        <span className="num" title="Checklist items done">
          {done}/{items.length} done
        </span>
        {readOnly ? (
          <Button
            variant="danger-text"
            size="inline-xs"
            className="text-left"
            disabled={disabled}
            aria-label={`Remove my planning ${name} from this cycle`}
            onClick={() => onUnbind(planning)}
          >
            Remove my planning from this cycle
          </Button>
        ) : (
          <Button
            variant="danger-text"
            size="inline-xs"
            className="ml-auto"
            disabled={disabled}
            aria-label={`Unbind ${name} from this cycle`}
            onClick={() => onUnbind(planning)}
          >
            Unbind
          </Button>
        )}
      </div>
    </div>
  );
}

export default function CycleDetailPage({
  cycle,
  availablePlannings,
  planningCycleNames,
  onUpdated,
  onDeleted,
}) {
  const navigate = useNavigate();
  const fieldId = useId(); // links <label htmlFor> to the fields
  const { isAdmin } = useAuth();

  // UC-19: someone else's cycle with my planning → read-only; I can only
  // remove my own plannings from it.
  const readOnly = cycle.can_edit === false;
  const hiddenCount = cycle.hidden_plannings || 0;

  const [name, setName] = useState(cycle.name);
  const [description, setDescription] = useState(cycle.description || "");
  const [startDate, setStartDate] = useState(cycle.start_date || "");
  const [dueDate, setDueDate] = useState(cycle.due_date || "");
  // Admin: "Cycle owner" ("" = Unassigned).
  const [ownerId, setOwnerId] = useState(cycle.owner_user_id == null ? "" : String(cycle.owner_user_id));
  // Accounts for the "Cycle owner" selector (admin only): the same cached list that
  // Settings → Users uses (services/queries.js). null = still loading.
  const [, , usersQuery] = useList("users", { enabled: isAdmin });
  const users = usersQuery.data
    ? Array.isArray(usersQuery.data)
      ? usersQuery.data
      : usersQuery.data.items ?? []
    : null;
  const usersError = usersQuery.error ? usersQuery.error.message || "Failed to load users." : null;

  const [selectedPlanningId, setSelectedPlanningId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [confirmationPrompt, setConfirmationPrompt] = useState(null);
  const [bindConflict, setBindConflict] = useState(null);
  const [conflictPrompt, setConflictPrompt] = useState(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [savedRecently, setSavedRecently] = useState(false);
  const [removingMine, setRemovingMine] = useState(null); // planning to remove (someone else's cycle)
  const [confirmingRemoveHidden, setConfirmingRemoveHidden] = useState(false);

  // Cycle change (another URL): restart the draft. Binding/unbinding
  // updates `cycle` but must not erase what the user is typing.
  useEffect(() => {
    setName(cycle.name);
    setDescription(cycle.description || "");
    setStartDate(cycle.start_date || "");
    setDueDate(cycle.due_date || "");
    setOwnerId(cycle.owner_user_id == null ? "" : String(cycle.owner_user_id));
    setSelectedPlanningId("");
    setError(null);
    setConfirmationPrompt(null);
    setBindConflict(null);
    setConflictPrompt(null);
    setSavedRecently(false);
    setRemovingMine(null);
    setConfirmingRemoveHidden(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cycle.id]);

  // The same cycle updated (bind, list updated in the background by the cache, another
  // tab): only the fields the person hasn't touched follow the server. Before, the
  // background update left the screen "unsaved" and Save rewrote old
  // values (review of 2026-12-06).
  const lastServer = useRef(null);
  useEffect(() => {
    const next = {
      id: cycle.id,
      name: cycle.name,
      description: cycle.description || "",
      startDate: cycle.start_date || "",
      dueDate: cycle.due_date || "",
      ownerId: cycle.owner_user_id == null ? "" : String(cycle.owner_user_id),
    };
    const prev = lastServer.current;
    lastServer.current = next;
    if (!prev || prev.id !== next.id) return; // another cycle: the effect above restarts everything
    const follow = (key) => (current) => (current === prev[key] ? next[key] : current);
    setName(follow("name"));
    setDescription(follow("description"));
    setStartDate(follow("startDate"));
    setDueDate(follow("dueDate"));
    setOwnerId(follow("ownerId"));
  }, [cycle]);

  const ownerChanged = isAdmin && ownerId !== (cycle.owner_user_id == null ? "" : String(cycle.owner_user_id));

  const dirty =
    !readOnly &&
    (name.trim() !== cycle.name ||
      description.trim() !== (cycle.description || "") ||
      startDate !== (cycle.start_date || "") ||
      (dueDate || "") !== (cycle.due_date || "") ||
      ownerChanged);

  const { allowNextNavigation, leaveDialog } = useUnsavedChangesGuard(dirty);

  // D09: a single "Save" sends name, description, start and end (and the owner, if the
  // admin changed it). The backend validates everything together and saves nothing on conflict (409).
  const handleSave = async () => {
    if (!name.trim()) {
      setError("Name is required.");
      return;
    }
    if (!startDate) {
      setError("Start date is required.");
      return;
    }
    setSaving(true);
    setError(null);
    setConflictPrompt(null);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        start_date: startDate,
        due_date: dueDate || null,
      };
      if (ownerChanged) payload.owner_user_id = ownerId === "" ? null : Number(ownerId);
      const updated = await cycleApi.update(cycle.id, payload);
      onUpdated(updated);
      setName(updated.name);
      setDescription(updated.description || "");
      setStartDate(updated.start_date || "");
      setDueDate(updated.due_date || "");
      setOwnerId(updated.owner_user_id == null ? "" : String(updated.owner_user_id));
      setSavedRecently(true);
    } catch (err) {
      // 409: the new dates leave bound plannings outside the period.
      if (err.status === 409 && err.detail?.conflicts) {
        setConflictPrompt(err.detail.conflicts);
      } else {
        setError(err.message || "Failed to update the cycle.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleBind = async (confirmCandidate = false) => {
    if (!selectedPlanningId) return;
    setSaving(true);
    setError(null);
    setConfirmationPrompt(null);
    setBindConflict(null);
    try {
      const updated = await cycleApi.bindPlanning(cycle.id, selectedPlanningId, confirmCandidate);
      onUpdated(updated);
      setSelectedPlanningId("");
    } catch (err) {
      if (err.status === 422 && err.detail?.requires_confirmation) {
        setConfirmationPrompt(err.detail);
      } else if (err.status === 409) {
        // Date conflict → "Edit planning". The 409 "This planning isn't visible
        // to the cycle owner." has nothing to edit in the planning: only the message.
        const conflictId = err.detail?.conflicts?.[0]?.planning_id;
        setBindConflict({
          message: err.message,
          planningId: err.detail?.conflicts ? conflictId || null : null,
        });
      } else {
        setError(err.message || "Failed to bind planning.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUnbind = async (planningId) => {
    setSaving(true);
    setError(null);
    try {
      const updated = await cycleApi.unbindPlanning(cycle.id, planningId);
      onUpdated(updated);
    } catch (err) {
      setError(err.message || "Failed to unbind planning.");
    } finally {
      setSaving(false);
    }
  };

  // Someone else's cycle: "Remove my planning from this cycle". With none of my
  // plannings left, the cycle no longer appears to me → back to the list.
  const handleRemoveMine = async () => {
    if (!removingMine) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await cycleApi.unbindPlanning(cycle.id, removingMine.id);
      setRemovingMine(null);
      if ((updated.plannings ?? []).length === 0) {
        onDeleted(cycle.id);
        navigate("/cycle", { replace: true });
        return;
      }
      onUpdated(updated);
    } catch (err) {
      setError(err.message || "Failed to remove your planning from this cycle.");
      setRemovingMine(null);
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveHidden = async () => {
    setSaving(true);
    setError(null);
    try {
      const updated = await cycleApi.removeHiddenPlannings(cycle.id);
      onUpdated(updated);
    } catch (err) {
      setError(err.message || "Failed to remove the plannings you can't see.");
    } finally {
      setConfirmingRemoveHidden(false);
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      await cycleApi.delete(cycle.id);
      setConfirmingDelete(false);
      // Unsaved changes no longer make sense: release navigation.
      allowNextNavigation();
      onDeleted(cycle.id);
      navigate("/cycle", { replace: true });
    } catch (err) {
      setError(err.message || "Failed to delete cycle.");
      setConfirmingDelete(false);
      setSaving(false);
    }
  };

  const bound = cycle.plannings ?? [];
  const boundIds = new Set(bound.map((p) => p.id));
  // D09: completed/canceled plannings are not in the binding list.
  const unassigned = (availablePlannings ?? []).filter(
    (p) => !boundIds.has(p.id) && !TERMINAL_PLANNING_STATUSES.has(p.status)
  );
  const byStage = (stage) => bound.filter((p) => stageFromPlanningStatus(p.status) === stage);
  const archived = byStage("archived");
  const onPlanningAction = readOnly ? (p) => setRemovingMine(p) : (p) => handleUnbind(p.id);

  const statusClass = CYCLE_STATUS_STYLES[cycle.status] || STATUS_FALLBACK_STYLE;
  const pct = Math.round(cycle.progress_percentage || 0);
  const selectedName = (() => {
    const p = unassigned.find((x) => String(x.id) === String(selectedPlanningId));
    return p ? planningName(p) : "This planning";
  })();

  // "Cycle owner": "Unassigned" + active accounts. If the current owner is not in the
  // list (deactivated account), it appears anyway so the value doesn't vanish.
  const ownerOptions = (users ?? []).filter((u) => u.is_active);
  const currentOwnerMissing =
    cycle.owner_user_id != null && !ownerOptions.some((u) => u.id === cycle.owner_user_id);

  return (
    <div className="animate-fade-in flex flex-col gap-4">
      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm text-ui-text-muted">
        <Link to="/cycle" className="shrink-0 hover:text-ui-text-primary hover:underline">
          ← Cycles
        </Link>
        <span aria-hidden="true">/</span>
        <span className="min-w-0 truncate text-ui-text-primary" aria-current="page">
          {cycle.name}
        </span>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="break-words text-xl font-semibold text-ui-text-primary">{cycle.name}</h2>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ui-text-secondary">
            <Badge toneClass={statusClass}>{cycle.status}</Badge>
            {cycle.is_overdue && (
              <span className="inline-flex items-center gap-1">
                <Badge toneClass={CYCLE_OVERDUE_STYLE} title="The end date has passed and the cycle is not finished">
                  {CYCLE_OVERDUE_LABEL}
                </Badge>
                <HelpTip label="What does Overdue mean?">
                  The cycle&apos;s end date has passed and it isn&apos;t finished. A cycle finishes when all the plannings
                  you can see in it are completed or cancelled; a cycle with no plannings never finishes.{" "}
                  {readOnly
                    ? "Only the cycle's owner can move its end date."
                    : "Finish them or move the end date."}
                </HelpTip>
              </span>
            )}
            <span className="num">{cyclePeriodLabel(cycle)}</span>
            <span>{cycleTimeLabel(cycle)}</span>
            {(readOnly || isAdmin) && <span className="break-words">{cycleOwnerLabel(cycle)}</span>}
          </p>
          {cycle.description && (
            <p className="mt-3 whitespace-pre-line break-words text-ui-text-secondary">{cycle.description}</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <CycleProgressRing percentage={cycle.progress_percentage} size={72} strokeWidth={7} />
          <p className="text-sm">
            <span className="block text-ui-text-primary">
              <b className="num">{cycle.completed_plannings}</b> / <span className="num">{cycle.total_plannings}</span>{" "}
              plannings done
            </span>
            <span className="text-xs text-ui-text-muted">{pct}% checklist done</span>
            {hiddenCount > 0 && (
              <span className="block text-xs text-ui-text-muted">Counts only the plannings you can see.</span>
            )}
          </p>
        </div>
      </header>

      {readOnly && (
        <p
          role="note"
          className="rounded-md border border-status-blue-border bg-status-blue-bg p-3 text-sm text-status-blue-fg"
        >
          {readOnlyCycleMessage(cycle)}
        </p>
      )}

      <section className="panel" aria-labelledby={`${fieldId}-ruler`} data-tour="cycle-timeline">
        <h3 id={`${fieldId}-ruler`} className="panel-title">
          Cycle ruler
          <HelpTip label="About the cycle ruler">
            The bar runs from the cycle&apos;s start to its end and fills up to today. Each pin is a planning&apos;s due
            date; red pins fall outside the cycle.
          </HelpTip>
          <small>due dates across the period</small>
        </h3>
        <div className="p-4">
          <CycleRuler cycle={cycle} />
        </div>
      </section>

      {error && (
        <p role="alert" className="text-sm text-status-red-fg">
          {error}
        </p>
      )}

      <div className={`grid grid-cols-1 gap-4 ${readOnly ? "" : "lg:grid-cols-[minmax(0,1fr)_21rem]"}`}>
        <section className="panel" aria-labelledby={`${fieldId}-plannings`}>
          <h3 id={`${fieldId}-plannings`} className="panel-title">
            Plannings <small>{readOnly ? `${bound.length} of yours in this cycle` : `${bound.length} in this cycle`}</small>
            {bound.length > 0 && (
              <Link
                to={`/planning?cycle=${cycle.id}`}
                className="ml-auto text-sm font-normal text-ui-accent hover:text-ui-accent-strong"
              >
                Open all in Planning →
              </Link>
            )}
          </h3>
          <div className="flex flex-col gap-4 p-4">
            {bound.length === 0 ? (
              <p className="rounded-md border border-dashed border-ui-border p-4 text-center text-sm text-ui-text-muted">
                {hiddenCount > 0 ? "No plannings you can see in this cycle." : "No plannings bound to this cycle yet."}
                {hiddenCount === 0 && !readOnly && (
                  <span className="mt-1 block">Pick one below and press Add to cycle.</span>
                )}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {COLUMNS.map((stage) => {
                  const list = byStage(stage);
                  return (
                    <div key={stage} className="flex min-w-0 flex-col gap-2">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-ui-text-secondary">
                        <StageGlyph stage={stage} /> {STAGES[stage].label}
                        <span className="num font-normal text-ui-text-muted">{list.length}</span>
                      </p>
                      {list.length === 0 ? (
                        <p className="text-xs text-ui-text-muted">—</p>
                      ) : (
                        list.map((p) => (
                          <BoundPlanning
                            key={p.id}
                            planning={p}
                            onUnbind={onPlanningAction}
                            disabled={saving}
                            readOnly={readOnly}
                          />
                        ))
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {archived.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-ui-text-secondary">
                  <StageGlyph stage="archived" /> {STAGES.archived.label}
                  <span className="num font-normal text-ui-text-muted">{archived.length}</span>
                </p>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                  {archived.map((p) => (
                    <BoundPlanning
                      key={p.id}
                      planning={p}
                      onUnbind={onPlanningAction}
                      disabled={saving}
                      readOnly={readOnly}
                    />
                  ))}
                </div>
              </div>
            )}

            {hiddenCount > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-dashed border-ui-border p-3 text-sm">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="num font-medium text-ui-text-primary">{hiddenPlanningsLabel(hiddenCount)}</p>
                  <p className="text-xs text-ui-text-muted">
                    {readOnly
                      ? "They belong to other people, so their names and details are hidden."
                      : "They belong to other people, so their names and details are hidden. Progress and status count only the plannings you can see."}
                  </p>
                </div>
                {!readOnly && (
                  <Button
                    variant="danger-text"
                    size="inline-xs"
                    className="text-left"
                    disabled={saving}
                    onClick={() => setConfirmingRemoveHidden(true)}
                  >
                    Remove plannings you can't see from this cycle
                  </Button>
                )}
              </div>
            )}

            {!readOnly && (
              <div data-tour="cycle-add-planning" className="flex flex-col gap-2 border-t border-ui-border pt-4">
                <div className="flex gap-2">
                  <Select
                    value={selectedPlanningId}
                    onChange={(e) => setSelectedPlanningId(e.target.value)}
                    aria-label="Planning to add to this cycle"
                    fullWidth={false}
                    className="min-w-0 flex-1"
                  >
                    <option value="">Select a planning to add...</option>
                    {unassigned.map((p) => {
                      // D09: N:N is still allowed, but the user sees when the
                      // planning already belongs to another cycle.
                      const others = (planningCycleNames?.get(p.id) ?? [])
                        .filter((c) => c.id !== cycle.id)
                        .map((c) => c.name);
                      return (
                        <option key={p.id} value={p.id}>
                          {planningName(p)}
                          {p.due_date ? ` — due ${formatShortDate(p.due_date)}` : " — no due date"}
                          {others.length > 0 ? ` — also in: ${others.join(", ")}` : ""}
                        </option>
                      );
                    })}
                  </Select>
                  <Button className="shrink-0" onClick={() => handleBind(false)} disabled={!selectedPlanningId || saving}>
                    Add to cycle
                  </Button>
                </div>

                {confirmationPrompt && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center gap-2 rounded-md border border-status-blue-border bg-status-blue-bg p-3 text-sm text-status-blue-fg"
                  >
                    <span className="min-w-0 flex-1 basis-56">
                      <b>{selectedName}</b> has no due date. Use the cycle end (
                      <span className="num">
                        {formatShortDate(confirmationPrompt.candidate_due_date || cycle.due_date)}
                      </span>
                      ) as its due date?
                    </span>
                    <Button variant="secondary" size="xs" onClick={() => setConfirmationPrompt(null)}>
                      Dismiss
                    </Button>
                    <Button size="xs" disabled={saving} onClick={() => handleBind(true)}>
                      Confirm &amp; apply date
                    </Button>
                  </div>
                )}

                {bindConflict && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center gap-2 rounded-md border border-status-red-border bg-status-red-bg p-3 text-sm text-status-red-fg"
                  >
                    <span className="min-w-0 flex-1 basis-56">{bindConflict.message}</span>
                    <Button variant="secondary" size="xs" onClick={() => setBindConflict(null)}>
                      Dismiss
                    </Button>
                    {bindConflict.planningId && (
                      <Link
                        to={`/planning/${bindConflict.planningId}`}
                        className="rounded-md border border-ui-border px-2 py-1 text-xs text-ui-text-primary hover:bg-ui-surface-2"
                      >
                        Edit planning
                      </Link>
                    )}
                  </div>
                )}

                <p className="text-xs text-ui-text-muted">
                  Shipped and archived plannings can't be added to a cycle.
                  {isAdmin && " Only plannings the cycle owner can see can be added."}
                </p>
              </div>
            )}
          </div>
        </section>

        {!readOnly && (
          <aside className="panel" aria-labelledby={`${fieldId}-edit`}>
            <h3 id={`${fieldId}-edit`} className="panel-title">
              Cycle
            </h3>
            <div className="flex flex-col gap-4 p-4">
              <div>
                <Label htmlFor={`${fieldId}-name`}>Name</Label>
                <Input id={`${fieldId}-name`} type="text" maxLength={255} value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <div>
                  <Label htmlFor={`${fieldId}-start`}>Start</Label>
                  <Input id={`${fieldId}-start`} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor={`${fieldId}-end`}>End (optional)</Label>
                  <Input id={`${fieldId}-end`} type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                </div>
              </div>
              <div>
                <Label htmlFor={`${fieldId}-desc`}>Description</Label>
                <Textarea
                  id={`${fieldId}-desc`}
                  rows={3}
                  placeholder="Goal of this cycle"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              {isAdmin && (
                <div>
                  <Label htmlFor={`${fieldId}-owner`}>Cycle owner</Label>
                  <Select
                    id={`${fieldId}-owner`}
                    value={ownerId}
                    onChange={(e) => setOwnerId(e.target.value)}
                    disabled={users === null && !usersError}
                  >
                    <option value="">Unassigned</option>
                    {currentOwnerMissing && (
                      <option value={String(cycle.owner_user_id)}>
                        {cycle.owner_name || `User #${cycle.owner_user_id}`}
                        {users !== null ? " (deactivated)" : ""}
                      </option>
                    )}
                    {ownerOptions.map((u) => (
                      <option key={u.id} value={String(u.id)}>
                        {u.name}
                        {u.status && u.status !== "Active" ? ` (${u.status})` : ""}
                      </option>
                    ))}
                  </Select>
                  <p className="mt-1 text-xs text-ui-text-muted">
                    {usersError
                      ? usersError
                      : "The owner can edit this cycle. Unassigned cycles are visible only to admins."}
                  </p>
                </div>
              )}

              {conflictPrompt && (
                <div className="rounded-md border border-status-amber-border bg-status-amber-bg p-3 text-sm text-status-amber-fg">
                  <p className="mb-1 font-semibold">These cycle dates conflict with bound plannings:</p>
                  <ul className="mb-2 list-disc pl-5 text-xs">
                    {conflictPrompt.map((c, i) => (
                      // A conflict with a planning I can't see comes with planning_id 0
                      // and name "A planning you can't see": no link.
                      <li key={`${c.planning_id}-${i}`} className="break-words">
                        {c.idea_name}: due {formatShortDate(c.candidate_due_date)} — {c.message}
                        {c.planning_id ? (
                          <>
                            {" "}
                            <Link to={`/planning/${c.planning_id}`} className="font-medium underline">
                              edit planning
                            </Link>
                          </>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                  <p className="mb-2 text-xs">
                    Fix this by editing the conflicting planning's due date, or pick different cycle dates.
                    {conflictPrompt.some((c) => !c.planning_id) &&
                      " A planning you can't see can't be edited by you: pick different dates, or remove the plannings you can't see from this cycle."}
                  </p>
                  <Button variant="text" size="xs" onClick={() => setConflictPrompt(null)}>
                    Dismiss
                  </Button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span
                  role="status"
                  className={`text-xs font-medium ${dirty ? "text-status-amber-fg" : "text-status-emerald-fg"}`}
                >
                  {dirty ? "Unsaved changes" : savedRecently ? "Saved" : "All changes saved"}
                </span>
                <Button onClick={handleSave} disabled={saving || !dirty}>
                  {saving ? "Saving..." : "Save"}
                </Button>
              </div>

              <div className="border-t border-ui-border pt-3">
                {confirmingDelete ? (
                  <div className="flex flex-col gap-2 rounded-md border border-status-red-border bg-status-red-bg p-3 text-sm text-status-red-fg">
                    <span>Delete this cycle? The plannings stay; only the grouping is removed.</span>
                    {hiddenCount > 0 && (
                      <span>
                        This cycle also has {hiddenPlanningsLabel(hiddenCount)}. They will be removed from the cycle,
                        not deleted.
                      </span>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button variant="secondary" size="xs" onClick={() => setConfirmingDelete(false)} disabled={saving}>
                        Cancel
                      </Button>
                      <Button variant="danger" size="xs" onClick={handleDelete} disabled={saving}>
                        Delete cycle
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button variant="danger-text" size="inline" onClick={() => setConfirmingDelete(true)}>
                    Delete cycle
                  </Button>
                )}
              </div>
            </div>
          </aside>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(removingMine)}
        title="Remove your planning from this cycle?"
        message={
          removingMine
            ? `"${planningName(removingMine)}" will leave "${cycle.name}". The planning itself is kept; only its link to this cycle is removed.`
            : ""
        }
        confirmLabel="Remove"
        busy={saving}
        onConfirm={handleRemoveMine}
        onCancel={() => setRemovingMine(null)}
      />

      <ConfirmDialog
        open={confirmingRemoveHidden}
        title="Remove plannings you can't see?"
        message={`${hiddenPlanningsLabel(hiddenCount)} will be removed from this cycle. They are not deleted: their owners keep them.`}
        confirmLabel="Remove"
        busy={saving}
        onConfirm={handleRemoveHidden}
        onCancel={() => setConfirmingRemoveHidden(false)}
      />

      <ConfirmDialog
        open={leaveDialog.open}
        title="Discard changes?"
        message="Your unsaved changes to this cycle will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onConfirm={leaveDialog.onConfirm}
        onCancel={leaveDialog.onCancel}
      />
    </div>
  );
}
