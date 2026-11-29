import { useEffect, useId, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { cycleApi } from "../../services/cycle";
import ConfirmDialog from "../Default/ConfirmDialog";
import CycleProgressRing from "./CycleProgressRing";
import CycleRuler from "./CycleRuler";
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

// Cartão de um planning vinculado: link, prazo, checklist e "Unbind".
function BoundPlanning({ planning, onUnbind, disabled }) {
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
        <Button
          variant="danger-text"
          size="inline-xs"
          className="ml-auto"
          disabled={disabled}
          aria-label={`Unbind ${name} from this cycle`}
          onClick={() => onUnbind(planning.id)}
        >
          Unbind
        </Button>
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
  const fieldId = useId(); // liga <label htmlFor> aos campos

  const [name, setName] = useState(cycle.name);
  const [description, setDescription] = useState(cycle.description || "");
  const [startDate, setStartDate] = useState(cycle.start_date || "");
  const [dueDate, setDueDate] = useState(cycle.due_date || "");

  const [selectedPlanningId, setSelectedPlanningId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [confirmationPrompt, setConfirmationPrompt] = useState(null);
  const [bindConflict, setBindConflict] = useState(null);
  const [conflictPrompt, setConflictPrompt] = useState(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [savedRecently, setSavedRecently] = useState(false);

  // Troca de ciclo (outra URL): recomeça o rascunho. Vincular/desvincular
  // atualiza `cycle` mas não deve apagar o que o usuário está digitando.
  useEffect(() => {
    setName(cycle.name);
    setDescription(cycle.description || "");
    setStartDate(cycle.start_date || "");
    setDueDate(cycle.due_date || "");
    setSelectedPlanningId("");
    setError(null);
    setConfirmationPrompt(null);
    setBindConflict(null);
    setConflictPrompt(null);
    setSavedRecently(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cycle.id]);

  const dirty =
    name.trim() !== cycle.name ||
    description.trim() !== (cycle.description || "") ||
    startDate !== (cycle.start_date || "") ||
    (dueDate || "") !== (cycle.due_date || "");

  const { allowNextNavigation, leaveDialog } = useUnsavedChangesGuard(dirty);

  // D09: um único "Save" envia nome, descrição, início e fim. O backend
  // valida tudo junto e não salva nada se houver conflito (409).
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
      const updated = await cycleApi.update(cycle.id, {
        name: name.trim(),
        description: description.trim() || null,
        start_date: startDate,
        due_date: dueDate || null,
      });
      onUpdated(updated);
      setName(updated.name);
      setDescription(updated.description || "");
      setStartDate(updated.start_date || "");
      setDueDate(updated.due_date || "");
      setSavedRecently(true);
    } catch (err) {
      // 409: as novas datas deixam plannings vinculados fora do período.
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
        setBindConflict({
          message: err.message,
          planningId: err.detail?.conflicts?.[0]?.planning_id ?? Number(selectedPlanningId),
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

  const handleDelete = async () => {
    setSaving(true);
    try {
      await cycleApi.delete(cycle.id);
      setConfirmingDelete(false);
      // As alterações não salvas deixam de fazer sentido: libera a navegação.
      allowNextNavigation();
      onDeleted(cycle.id);
      navigate("/cycle");
    } catch (err) {
      setError(err.message || "Failed to delete cycle.");
      setConfirmingDelete(false);
      setSaving(false);
    }
  };

  const bound = cycle.plannings ?? [];
  const boundIds = new Set(bound.map((p) => p.id));
  // D09: plannings concluídos/cancelados não entram na lista de vínculo.
  const unassigned = (availablePlannings ?? []).filter(
    (p) => !boundIds.has(p.id) && !TERMINAL_PLANNING_STATUSES.has(p.status)
  );
  const byStage = (stage) => bound.filter((p) => stageFromPlanningStatus(p.status) === stage);
  const archived = byStage("archived");

  const statusClass = CYCLE_STATUS_STYLES[cycle.status] || STATUS_FALLBACK_STYLE;
  const pct = Math.round(cycle.progress_percentage || 0);
  const selectedName = (() => {
    const p = unassigned.find((x) => String(x.id) === String(selectedPlanningId));
    return p ? planningName(p) : "This planning";
  })();

  return (
    <div className="flex flex-col gap-4">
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
              <Badge toneClass={CYCLE_OVERDUE_STYLE} title="The end date has passed and the cycle is not finished">
                {CYCLE_OVERDUE_LABEL}
              </Badge>
            )}
            <span className="num">{cyclePeriodLabel(cycle)}</span>
            <span>{cycleTimeLabel(cycle)}</span>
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
          </p>
        </div>
      </header>

      <section className="panel" aria-labelledby={`${fieldId}-ruler`}>
        <h3 id={`${fieldId}-ruler`} className="panel-title">
          Cycle ruler <small>due dates across the period</small>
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <section className="panel" aria-labelledby={`${fieldId}-plannings`}>
          <h3 id={`${fieldId}-plannings`} className="panel-title">
            Plannings <small>{bound.length} in this cycle</small>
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
                No plannings bound to this cycle yet.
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
                          <BoundPlanning key={p.id} planning={p} onUnbind={handleUnbind} disabled={saving} />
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
                    <BoundPlanning key={p.id} planning={p} onUnbind={handleUnbind} disabled={saving} />
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2 border-t border-ui-border pt-4">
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
                    // D09: N:N continua permitido, mas o usuário vê quando o
                    // planning já pertence a outro ciclo.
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
                  <Link
                    to={`/planning/${bindConflict.planningId}`}
                    className="rounded-md border border-ui-border px-2 py-1 text-xs text-ui-text-primary hover:bg-ui-surface-2"
                  >
                    Edit planning
                  </Link>
                </div>
              )}

              <p className="text-xs text-ui-text-muted">Shipped and archived plannings can't be added to a cycle.</p>
            </div>
          </div>
        </section>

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

            {conflictPrompt && (
              <div className="rounded-md border border-status-amber-border bg-status-amber-bg p-3 text-sm text-status-amber-fg">
                <p className="mb-1 font-semibold">These cycle dates conflict with bound plannings:</p>
                <ul className="mb-2 list-disc pl-5 text-xs">
                  {conflictPrompt.map((c) => (
                    <li key={c.planning_id}>
                      {c.idea_name}: due {formatShortDate(c.candidate_due_date)} — {c.message}{" "}
                      <Link to={`/planning/${c.planning_id}`} className="font-medium underline">
                        edit planning
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="mb-2 text-xs">
                  Fix this by editing the conflicting planning's due date, or pick different cycle dates.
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
      </div>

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
