import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Trans, useTranslation } from "react-i18next";
import { cycleApi } from "../../services/cycle";
import { useList } from "../../services/queries";
import { useAuth } from "../../context/AuthContext";
import ConfirmDialog from "../Default/ConfirmDialog";
import CloseCycleDialog from "./CloseCycleDialog";
import { trashApi } from "../../services/trash";
import { localDateToKey } from "../../utils/calendar";
import { useToast } from "../../context/ToastContext";
import CycleProgressRing from "./CycleProgressRing";
import CycleRuler from "./CycleRuler";
import HelpTip from "../onboarding/HelpTip";
import { cycleOwnerLabel, hiddenPlanningsLabel, readOnlyCycleMessage } from "./cycleOwner";
import { Badge, Button, DateInput, Input, Label, Select, StageGlyph, Textarea } from "../ui";
import { useUnsavedChangesGuard } from "../../hooks/useUnsavedChangesGuard";
import { TERMINAL_PLANNING_STATUSES } from "../../utils/planningStatus";
import { stageFromPlanningStatus } from "../../utils/stage";
import { accountStatusLabel, cycleStatusLabel, overdueLabel, stageLabel } from "../../utils/labels";
import { formatShortDate } from "../../utils/dateFormat";
import {
  CYCLE_OVERDUE_STYLE,
  CYCLE_STATUS_STYLES,
  STATUS_FALLBACK_STYLE,
  cyclePeriodLabel,
  cycleTimeLabel,
} from "../../utils/cycleStatus";

const COLUMNS = ["shaping", "progress", "shipped"];

function planningName(p, t) {
  return p.idea?.name || t("cycles.planningFallback", { id: p.id });
}

// Card of a bound planning: link, deadline, checklist and "Unbind".
// readOnly (someone else's cycle, UC-19): the action becomes "Remove my planning from this cycle".
function BoundPlanning({ planning, onUnbind, disabled, readOnly }) {
  const { t } = useTranslation();
  const stage = stageFromPlanningStatus(planning.status);
  const items = planning.checklist_items ?? [];
  const done = items.filter((i) => i.is_done).length;
  const name = planningName(planning, t);
  return (
    <div className="stage-card flex flex-col gap-1 p-2.5" data-stage={stage}>
      <Link
        to={`/planning/${planning.id}`}
        className="break-words text-sm font-medium text-ui-text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-600"
      >
        {name}
      </Link>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ui-text-muted">
        <span>{planning.due_date ? t("cycles.detail.dueOn", { date: formatShortDate(planning.due_date) }) : t("common.dates.noDueDate")}</span>
        <span className="num" title={t("cycles.detail.checklistDoneTitle")}>
          {t("cycles.detail.checklistDone", { done, total: items.length })}
        </span>
        {readOnly ? (
          <Button
            variant="danger-text"
            size="inline-xs"
            className="text-left"
            disabled={disabled}
            aria-label={t("cycles.detail.removeMineLabel", { name })}
            onClick={() => onUnbind(planning)}
          >
            {t("cycles.detail.removeMine")}
          </Button>
        ) : (
          <Button
            variant="danger-text"
            size="inline-xs"
            className="ml-auto"
            disabled={disabled}
            aria-label={t("cycles.detail.unbindLabel", { name })}
            onClick={() => onUnbind(planning)}
          >
            {t("cycles.detail.unbind")}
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
  const { t } = useTranslation();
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
  // UX review (UX-17): an end before the start is caught next to the field, before "Save".
  const dateError = startDate && dueDate && dueDate < startDate ? t("validation.endBeforeStart") : null;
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
  const usersError = usersQuery.error ? usersQuery.error.message || t("cycles.detail.usersError") : null;

  const [selectedPlanningId, setSelectedPlanningId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [confirmationPrompt, setConfirmationPrompt] = useState(null);
  const [bindConflict, setBindConflict] = useState(null);
  const [conflictPrompt, setConflictPrompt] = useState(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [closing, setClosing] = useState(false);
  const [allCycles] = useList("cycle");
  const { notify } = useToast();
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

  // UX review D-3: dates and owner save as soon as they change (and are valid); name and
  // description save on blur (see the fields). After a server update the fields equal the
  // server again, so these don't fire twice.
  const datesChanged = startDate !== (cycle.start_date || "") || (dueDate || "") !== (cycle.due_date || "");
  useEffect(() => {
    if (readOnly || saving || !datesChanged || !startDate) return;
    if (dueDate && dueDate < startDate) return;
    handleSave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, dueDate]);
  useEffect(() => {
    if (readOnly || saving || !ownerChanged) return;
    handleSave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId]);

  // D09: a single "Save" sends name, description, start and end (and the owner, if the
  // admin changed it). The backend validates everything together and saves nothing on conflict (409).
  const handleSave = async () => {
    if (dateError) return;
    if (!name.trim()) {
      setError(t("cycles.detail.nameRequired"));
      return;
    }
    if (!startDate) {
      setError(t("cycles.detail.startRequired"));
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
        setError(err.message || t("cycles.detail.updateError"));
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
      notify({ message: t("cycles.toast.bound") });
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
        setError(err.message || t("cycles.detail.bindError"));
      }
    } finally {
      setSaving(false);
    }
  };

  // UX review (UX-08): "Unbind" acts at once and the toast offers "Undo", which binds the
  // planning again (accepting the date the cycle proposes, as the planning was already in it).
  const handleUnbind = async (planningId) => {
    setSaving(true);
    setError(null);
    try {
      const updated = await cycleApi.unbindPlanning(cycle.id, planningId);
      onUpdated(updated);
      notify({
        message: t("cycles.toast.unbound"),
        action: {
          label: t("common.toast.undo"),
          onClick: () =>
            cycleApi
              .bindPlanning(cycle.id, planningId, true)
              .then(onUpdated)
              .catch((err) => notify({ tone: "error", message: err.message || t("cycles.detail.bindError") })),
        },
      });
    } catch (err) {
      setError(err.message || t("cycles.detail.unbindError"));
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
      setError(err.message || t("cycles.detail.removeMineError"));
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
      setError(err.message || t("cycles.detail.removeHiddenError"));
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
      // UX review Phase 3: the cycle went to the trash, so "Undo" restores it from there.
      const deletedId = cycle.id;
      notify({
        message: t("cycles.toast.deleted"),
        action: {
          label: t("common.toast.undo"),
          onClick: () =>
            trashApi
              .restoreLatest("cycle", deletedId)
              .then(() => notify({ message: t("cycles.toast.restored") }))
              .catch((err) => notify({ tone: "error", message: err.message || t("settings.trash.restoreError") })),
        },
      });
      navigate("/cycle", { replace: true });
    } catch (err) {
      setError(err.message || t("cycles.detail.deleteError"));
      setConfirmingDelete(false);
      setSaving(false);
    }
  };

  const bound = cycle.plannings ?? [];
  // UX review Phase 3 (close an overdue cycle): what is left, and where it can go.
  const unfinished = bound.filter((p) => !TERMINAL_PLANNING_STATUSES.has(p.status));
  const todayKey = localDateToKey(new Date());
  const closeTargets = (allCycles ?? []).filter(
    (c) =>
      c.id !== cycle.id &&
      c.status !== "Finished" &&
      c.can_edit !== false &&
      (!c.due_date || c.due_date >= todayKey)
  );
  const boundIds = new Set(bound.map((p) => p.id));
  // D09: completed/canceled plannings are not in the binding list.
  const unassigned = (availablePlannings ?? []).filter(
    (p) => !boundIds.has(p.id) && !TERMINAL_PLANNING_STATUSES.has(p.status)
  );
  const byStage = (stage) => bound.filter((p) => stageFromPlanningStatus(p.status) === stage);
  const archived = byStage("archived");
  const onPlanningAction = readOnly ? (p) => setRemovingMine(p) : (p) => handleUnbind(p.id);

  const statusClass = CYCLE_STATUS_STYLES[cycle.status] || STATUS_FALLBACK_STYLE;
  // UX review (UX-47): "N% checklist done" is the share of checklist items done in the
  // plannings shown here (the ring next to it is the share of completed plannings).
  const boundItems = bound.flatMap((p) => p.checklist_items ?? []);
  const checklistPct = boundItems.length
    ? Math.round((boundItems.filter((i) => i.is_done).length / boundItems.length) * 100)
    : 0;
  const selectedName = (() => {
    const p = unassigned.find((x) => String(x.id) === String(selectedPlanningId));
    return p ? planningName(p, t) : t("cycles.detail.thisPlanning");
  })();

  // "Cycle owner": "Unassigned" + active accounts. If the current owner is not in the
  // list (deactivated account), it appears anyway so the value doesn't vanish.
  const ownerOptions = (users ?? []).filter((u) => u.is_active);
  const currentOwnerMissing =
    cycle.owner_user_id != null && !ownerOptions.some((u) => u.id === cycle.owner_user_id);

  return (
    <div className="animate-fade-in flex flex-col gap-4">
      <nav aria-label={t("cycles.detail.breadcrumb")} className="flex min-w-0 items-center gap-2 text-sm text-ui-text-muted">
        <Link to="/cycle" className="shrink-0 hover:text-ui-text-primary hover:underline">
          {t("cycles.detail.back")}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="min-w-0 truncate text-ui-text-primary" aria-current="page">
          {cycle.name}
        </span>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <h1 className="break-words text-xl font-semibold text-ui-text-primary">{cycle.name}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ui-text-secondary">
            <Badge toneClass={statusClass}>{cycleStatusLabel(cycle.status)}</Badge>
            {cycle.is_overdue && (
              <span className="inline-flex items-center gap-1">
                <Badge toneClass={CYCLE_OVERDUE_STYLE} title={t("cycles.overdueTitle")}>
                  {overdueLabel()}
                </Badge>
                <HelpTip label={t("cycles.detail.overdueHelpLabel")}>
                  {t("cycles.detail.overdueHelp")}{" "}
                  {readOnly
                    ? t("cycles.detail.overdueHelpReadOnly")
                    : t("cycles.detail.overdueHelpEdit")}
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
              <Trans
                i18nKey="cycles.detail.planningsDone"
                values={{ done: cycle.completed_plannings, total: cycle.total_plannings }}
                components={{ b: <b className="num" />, n: <span className="num" /> }}
              />
            </span>
            <span className="text-xs text-ui-text-muted">{t("cycles.detail.checklistPercent", { pct: checklistPct })}</span>
            {hiddenCount > 0 && (
              <span className="block text-xs text-ui-text-muted">{t("cycles.detail.visibleOnly")}</span>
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

      {/* UX review Phase 3: an overdue cycle with unfinished plannings offers to close it. */}
      {!readOnly && cycle.is_overdue && unfinished.length > 0 && (
        <div
          role="note"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-status-red-border bg-status-red-bg p-3 text-sm text-status-red-fg"
        >
          <span className="min-w-0 flex-1 basis-64">{t("cycles.close.banner", { count: unfinished.length })}</span>
          <Button variant="secondary" size="sm" className="shrink-0 bg-ui-surface" onClick={() => setClosing(true)}>
            {t("cycles.close.open")}
          </Button>
        </div>
      )}
      {closing && (
        <CloseCycleDialog
          cycle={cycle}
          unfinished={unfinished}
          targets={closeTargets}
          planningName={(p) => planningName(p, t)}
          onClose={() => setClosing(false)}
          onDone={({ updated, failed, choice, target }) => {
            setClosing(false);
            if (updated) onUpdated(updated);
            const done = unfinished.length - failed.length;
            if (done > 0) {
              notify({
                message:
                  choice === "move"
                    ? t("cycles.close.doneMove", { count: done, cycle: target?.name ?? "" })
                    : choice === "remove"
                      ? t("cycles.close.doneRemove", { count: done })
                      : t("cycles.close.doneComplete", { count: done }),
              });
            }
            if (failed.length > 0) {
              notify({
                tone: "error",
                message: t("cycles.close.failed", {
                  count: failed.length,
                  names: failed.map((f) => f.name).join(", "),
                  reason: failed[0].message,
                }),
              });
            }
          }}
        />
      )}

      <section className="panel" aria-labelledby={`${fieldId}-ruler`} data-tour="cycle-timeline">
        <h3 id={`${fieldId}-ruler`} className="panel-title">
          {t("cycles.detail.rulerTitle")}
          <HelpTip label={t("cycles.detail.rulerHelpLabel")}>
            {t("cycles.detail.rulerHelp")}
          </HelpTip>
          <small>{t("cycles.detail.rulerHint")}</small>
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
            {t("cycles.detail.planningsTitle")} <small>{readOnly ? t("cycles.detail.countMine", { count: bound.length }) : t("cycles.detail.countAll", { count: bound.length })}</small>
            {bound.length > 0 && (
              <Link
                to={`/planning?cycle=${cycle.id}`}
                className="ml-auto text-sm font-normal text-ui-accent hover:text-ui-accent-strong"
              >
                {t("cycles.detail.openAll")}
              </Link>
            )}
          </h3>
          <div className="flex flex-col gap-4 p-4">
            {bound.length === 0 ? (
              <p className="rounded-md border border-dashed border-ui-border p-4 text-center text-sm text-ui-text-muted">
                {hiddenCount > 0 ? t("cycles.detail.noneVisible") : t("cycles.detail.noneBound")}
                {hiddenCount === 0 && !readOnly && (
                  <span className="mt-1 block">{t("cycles.detail.pickHint")}</span>
                )}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {COLUMNS.map((stage) => {
                  const list = byStage(stage);
                  return (
                    <div key={stage} className="flex min-w-0 flex-col gap-2">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-ui-text-secondary">
                        <StageGlyph stage={stage} /> {stageLabel(stage)}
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
                  <StageGlyph stage="archived" /> {stageLabel("archived")}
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
                      ? t("cycles.detail.hiddenNote")
                      : t("cycles.detail.hiddenNoteProgress")}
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
                    {t("cycles.detail.removeHidden")}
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
                    aria-label={t("cycles.detail.addSelectLabel")}
                    fullWidth={false}
                    className="min-w-0 flex-1"
                  >
                    <option value="">{t("cycles.detail.addSelectPlaceholder")}</option>
                    {unassigned.map((p) => {
                      // D09: N:N is still allowed, but the user sees when the
                      // planning already belongs to another cycle.
                      const others = (planningCycleNames?.get(p.id) ?? [])
                        .filter((c) => c.id !== cycle.id)
                        .map((c) => c.name);
                      return (
                        <option key={p.id} value={p.id}>
                          {planningName(p, t)}
                          {` — ${
                            p.due_date
                              ? t("cycles.detail.optionDue", { date: formatShortDate(p.due_date) })
                              : t("cycles.detail.optionNoDue")
                          }`}
                          {others.length > 0 ? ` — ${t("cycles.detail.optionAlsoIn", { names: others.join(", ") })}` : ""}
                        </option>
                      );
                    })}
                  </Select>
                  <Button className="shrink-0" onClick={() => handleBind(false)} disabled={!selectedPlanningId || saving}>
                    {t("cycles.detail.addToCycle")}
                  </Button>
                </div>

                {confirmationPrompt && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center gap-2 rounded-md border border-status-blue-border bg-status-blue-bg p-3 text-sm text-status-blue-fg"
                  >
                    <span className="min-w-0 flex-1 basis-56">
                      {/* The planning name is a component, not a {{value}}: what people typed is never parsed as markup. */}
                      <Trans
                        i18nKey="cycles.detail.confirmNoDue"
                        values={{ date: formatShortDate(confirmationPrompt.candidate_due_date || cycle.due_date) }}
                        components={{ name: <b>{selectedName}</b>, n: <span className="num" /> }}
                      />
                    </span>
                    <Button variant="secondary" size="xs" onClick={() => setConfirmationPrompt(null)}>
                      {t("common.actions.cancel")}
                    </Button>
                    <Button size="xs" disabled={saving} onClick={() => handleBind(true)}>
                      {t("cycles.detail.confirmApply")}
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
                      {t("cycles.page.dismiss")}
                    </Button>
                    {bindConflict.planningId && (
                      <Link
                        to={`/planning/${bindConflict.planningId}`}
                        className="rounded-md border border-ui-border px-2 py-1 text-xs text-ui-text-primary hover:bg-ui-surface-2"
                      >
                        {t("cycles.detail.editPlanning")}
                      </Link>
                    )}
                  </div>
                )}

                <p className="text-xs text-ui-text-muted">
                  {t("cycles.detail.addRules")}
                  {isAdmin && ` ${t("cycles.detail.addRulesAdmin")}`}
                </p>
              </div>
            )}
          </div>
        </section>

        {!readOnly && (
          <aside className="panel" aria-labelledby={`${fieldId}-edit`}>
            <h3 id={`${fieldId}-edit`} className="panel-title">
              {t("cycles.detail.editTitle")}
            </h3>
            <div className="flex flex-col gap-4 p-4">
              <div>
                <Label htmlFor={`${fieldId}-name`}>{t("cycles.detail.name")}</Label>
                <Input
                  id={`${fieldId}-name`}
                  type="text"
                  maxLength={255}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={() => dirty && handleSave()}
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <div>
                  <Label required htmlFor={`${fieldId}-start`}>{t("cycles.detail.start")}</Label>
                  <DateInput id={`${fieldId}-start`} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor={`${fieldId}-end`}>{t("cycles.detail.endOptional")}</Label>
                  <DateInput
                    id={`${fieldId}-end`}
                    value={dueDate}
                    min={startDate || undefined}
                    error={dateError}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor={`${fieldId}-desc`}>{t("cycles.detail.description")}</Label>
                <Textarea
                  id={`${fieldId}-desc`}
                  rows={3}
                  placeholder={t("cycles.detail.descriptionPlaceholder")}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  onBlur={() => dirty && handleSave()}
                />
              </div>

              {isAdmin && (
                <div>
                  <Label htmlFor={`${fieldId}-owner`}>{t("cycles.detail.owner")}</Label>
                  <Select
                    id={`${fieldId}-owner`}
                    value={ownerId}
                    onChange={(e) => setOwnerId(e.target.value)}
                    disabled={users === null && !usersError}
                  >
                    <option value="">{t("cycles.owner.unassigned")}</option>
                    {currentOwnerMissing && (
                      <option value={String(cycle.owner_user_id)}>
                        {cycle.owner_name || t("cycles.detail.userFallback", { id: cycle.owner_user_id })}
                        {users !== null ? ` ${t("cycles.detail.deactivated")}` : ""}
                      </option>
                    )}
                    {ownerOptions.map((u) => (
                      <option key={u.id} value={String(u.id)}>
                        {u.name}
                        {u.status && u.status !== "Active" ? ` (${accountStatusLabel(u.status)})` : ""}
                      </option>
                    ))}
                  </Select>
                  <p className="mt-1 text-xs text-ui-text-muted">
                    {usersError
                      ? usersError
                      : t("cycles.detail.ownerHint")}
                  </p>
                </div>
              )}

              {conflictPrompt && (
                <div className="rounded-md border border-status-amber-border bg-status-amber-bg p-3 text-sm text-status-amber-fg">
                  <p className="mb-1 font-semibold">{t("cycles.detail.conflictTitle")}</p>
                  <ul className="mb-2 list-disc pl-5 text-xs">
                    {conflictPrompt.map((c, i) => (
                      // A conflict with a planning I can't see comes with planning_id 0
                      // and name "A planning you can't see": no link.
                      <li key={`${c.planning_id}-${i}`} className="break-words">
                        {t("cycles.detail.conflictItem", { name: c.idea_name, date: formatShortDate(c.candidate_due_date), message: c.message })}
                        {c.planning_id ? (
                          <>
                            {" "}
                            <Link to={`/planning/${c.planning_id}`} className="font-medium underline">
                              {t("cycles.detail.conflictEdit")}
                            </Link>
                          </>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                  <p className="mb-2 text-xs">
                    {t("cycles.detail.conflictFix")}
                    {conflictPrompt.some((c) => !c.planning_id) &&
                      ` ${t("cycles.detail.conflictFixHidden")}`}
                  </p>
                  <Button variant="text" size="xs" onClick={() => setConflictPrompt(null)}>
                    {t("cycles.page.dismiss")}
                  </Button>
                </div>
              )}

              {/* UX review D-3: the cycle saves itself (name and description when the field is left,
                  dates and owner when they change). The line says what the autosave did; after a
                  failure (e.g. a date conflict) "Try again" sends the same values. */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span
                  role="status"
                  aria-live="polite"
                  className={`text-xs font-medium ${
                    saving ? "text-ui-text-muted" : dirty ? "text-status-amber-fg" : "text-status-emerald-fg"
                  }`}
                >
                  {saving
                    ? t("common.actions.saving")
                    : dirty
                      ? t("common.states.notSaved")
                      : savedRecently
                        ? t("common.states.saved")
                        : t("cycles.detail.allSaved")}
                </span>
                {dirty && !saving && (error || conflictPrompt) && !dateError && (
                  <Button variant="secondary" size="xs" onClick={handleSave}>
                    {t("common.actions.retry")}
                  </Button>
                )}
              </div>

              <div className="border-t border-ui-border pt-3">
                {/* UX review (UX-08): confirmed in the shared ConfirmDialog (below). */}
                <Button variant="danger-text" size="inline" onClick={() => setConfirmingDelete(true)}>
                  {t("cycles.detail.deleteCycle")}
                </Button>
              </div>
            </div>
          </aside>
        )}
      </div>

      <ConfirmDialog
        open={confirmingDelete}
        title={t("cycles.detail.deleteTitle")}
        message={
          <>
            <p>{t("cycles.detail.deleteConfirm")}</p>
            {hiddenCount > 0 && <p className="mt-2">{t("cycles.detail.deleteHidden", { count: hiddenCount })}</p>}
          </>
        }
        confirmLabel={t("cycles.detail.deleteCycle")}
        busy={saving}
        onConfirm={handleDelete}
        onCancel={() => setConfirmingDelete(false)}
      />
      <ConfirmDialog
        open={Boolean(removingMine)}
        title={t("cycles.detail.removeMineTitle")}
        message={
          removingMine
            ? t("cycles.detail.removeMineMessage", { planning: planningName(removingMine, t), cycle: cycle.name })
            : ""
        }
        confirmLabel={t("common.actions.remove")}
        busy={saving}
        onConfirm={handleRemoveMine}
        onCancel={() => setRemovingMine(null)}
      />

      <ConfirmDialog
        open={confirmingRemoveHidden}
        title={t("cycles.detail.removeHiddenTitle")}
        message={t("cycles.detail.removeHiddenMessage", { count: hiddenCount })}
        confirmLabel={t("common.actions.remove")}
        busy={saving}
        onConfirm={handleRemoveHidden}
        onCancel={() => setConfirmingRemoveHidden(false)}
      />

      <ConfirmDialog
        open={leaveDialog.open}
        title={t("cycles.detail.discardTitle")}
        message={t("cycles.detail.discardMessage")}
        confirmLabel={t("cycles.detail.discard")}
        cancelLabel={t("cycles.detail.keepEditing")}
        onConfirm={leaveDialog.onConfirm}
        onCancel={leaveDialog.onCancel}
      />
    </div>
  );
}
