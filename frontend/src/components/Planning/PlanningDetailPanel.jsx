import { useState, useEffect, useRef, useId } from "react";
import { Link } from "react-router-dom";
import { Trans, useTranslation } from "react-i18next";
import { formatShortDate, formatMediumDate } from "../../utils/dateFormat";
import { planningApi } from "../../services/planning";
import { checklistApi } from "../../services/checklist";
import { useUnsavedChangesGuard } from "../../hooks/useUnsavedChangesGuard";
import { PLANNING_STATUS_OPTIONS } from "../../utils/planningStatus";
import { planningStatusLabel } from "../../utils/labels";
import { stageFromPlanningStatus } from "../../utils/stage";
import ConfirmDialog from "../Default/ConfirmDialog";
import {
  Button,
  IconButton,
  Input,
  InactiveTag,
  Label,
  Select,
  StageChip,
  StageMeter,
  Textarea,
} from "../ui";
import { checklistProgress, daysLate, lateLabel, nextUndoneItem } from "./planningHelpers";

function PencilIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M3 6h18" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    </svg>
  );
}

// Items created on the client use a string id ("tmp-N") until the server returns the real id.
const isTempId = (id) => typeof id === "string";

// D01: the checklist saves immediately (as in the idea detail), with optimistic
// updates and rollback on error. Only the planning fields (status,
// dates, details) depend on the Save button.
export default function PlanningDetailPanel({
  planning,
  cycles = [],
  backLabel,
  onClose,
  onUpdated,
  onDeleted,
}) {
  const { t } = useTranslation();
  const fieldId = useId(); // D10: links <label htmlFor> to the fields
  const [checklistItems, setChecklistItems] = useState(planning.checklist_items || []);
  const tempIdCounter = useRef(0);
  // Only the response of the most recent operation replaces the local list; late
  // responses from earlier clicks don't "undo" a newer click.
  const checklistOpSeq = useRef(0);

  const [status, setStatus] = useState(planning.status);
  const [startDate, setStartDate] = useState(planning.start_date || "");
  const [dueDate, setDueDate] = useState(planning.due_date || "");
  const [details, setDetails] = useState(planning.details || "");

  const [newItem, setNewItem] = useState({ description: "", due_date: "" });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const [editingItemId, setEditingItemId] = useState(null);
  const [editItem, setEditItem] = useState({ description: "", due_date: "" });

  // Another planning (another URL): restart everything. The same planning updated
  // (save, list updated in the background by the cache, another tab): only the fields
  // the person hasn't touched follow the server, and the checklist only when none of
  // its actions is in progress. That way a background update doesn't erase what was
  // typed or make the screen look "unsaved" (review of 2026-12-06).
  const lastServer = useRef(null);
  const checklistOpsInFlight = useRef(0);
  useEffect(() => {
    const next = {
      id: planning.id,
      status: planning.status,
      startDate: planning.start_date || "",
      dueDate: planning.due_date || "",
      details: planning.details || "",
    };
    const prev = lastServer.current;
    lastServer.current = next;
    if (!prev || prev.id !== next.id) {
      setChecklistItems(planning.checklist_items || []);
      setStatus(next.status);
      setStartDate(next.startDate);
      setDueDate(next.dueDate);
      setDetails(next.details);
      return;
    }
    const follow = (key) => (current) => (current === prev[key] ? next[key] : current);
    setStatus(follow("status"));
    setStartDate(follow("startDate"));
    setDueDate(follow("dueDate"));
    setDetails(follow("details"));
    if (checklistOpsInFlight.current === 0) setChecklistItems(planning.checklist_items || []);
  }, [planning]);

  const nextTempId = () => {
    tempIdCounter.current += 1;
    return `tmp-${tempIdCounter.current}`;
  };

  // Planning fields that differ from what is saved (the checklist doesn't count:
  // it is already saved on every action). Text typed in "New item" and not
  // added also counts, so it isn't lost without warning.
  const fieldsDirty =
    status !== planning.status ||
    (details.trim() || null) !== (planning.details || null) ||
    (startDate || null) !== (planning.start_date || null) ||
    (dueDate || null) !== (planning.due_date || null);
  const pendingNewItem = newItem.description.trim() !== "";
  const dirty = fieldsDirty || pendingNewItem;

  // Back/close navigate (D02); the confirmation for pending changes comes from the guard.
  const { allowNextNavigation, leaveDialog } = useUnsavedChangesGuard(dirty);
  const handleClose = onClose;

  // Runs a checklist action: applies the optimistic state, calls the API and
  // uses the response (full planning) as the truth; on error, goes back to the previous one.
  const runChecklistOp = async (optimisticUpdate, request, errorMessage) => {
    const previous = checklistItems;
    const seq = ++checklistOpSeq.current;
    setError(null);
    setChecklistItems(optimisticUpdate(previous));
    checklistOpsInFlight.current += 1;
    try {
      const updated = await request();
      if (seq === checklistOpSeq.current) setChecklistItems(updated.checklist_items || []);
      onUpdated(updated);
      return true;
    } catch (err) {
      if (seq === checklistOpSeq.current) setChecklistItems(previous);
      setError(err.message || errorMessage);
      return false;
    } finally {
      checklistOpsInFlight.current -= 1;
    }
  };

  const handleSave = async () => {
    setError(null);
    setSavedSuccess(false);
    if (!dirty) return;

    setSaving(true);
    try {
      if (fieldsDirty) {
        const updated = await planningApi.update(planning.id, {
          status,
          start_date: startDate || null,
          due_date: dueDate || null,
          details: details.trim() || null,
        });
        onUpdated(updated);
      }
      // An item typed but not added with "Add" is also saved on Save.
      if (pendingNewItem) {
        const ok = await handleAddItem();
        if (!ok) return;
      }
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      setError(err.message || t("planning.detail.updateError"));
    } finally {
      setSaving(false);
    }
  };

  const handleAddItem = async () => {
    const description = newItem.description.trim();
    if (!description) return false;
    const due_date = newItem.due_date || null;
    const tempItem = {
      id: nextTempId(),
      description,
      due_date,
      is_done: false,
      position: checklistItems.length,
    };

    setNewItem({ description: "", due_date: "" });
    const ok = await runChecklistOp(
      (items) => [...items, tempItem],
      () => checklistApi.addChecklistItem(planning.id, { description, due_date }),
      t("planning.detail.addItemError")
    );
    // On error, puts the text back in the field so the user doesn't lose what they typed.
    if (!ok) setNewItem({ description, due_date: due_date || "" });
    return ok;
  };

  const handleToggleItem = (itemId) => {
    if (isTempId(itemId)) return;
    runChecklistOp(
      (items) => items.map((item) => (item.id === itemId ? { ...item, is_done: !item.is_done } : item)),
      () => checklistApi.toggleChecklistItem(planning.id, itemId),
      t("planning.detail.updateItemError")
    );
  };

  // Deletions go through a ConfirmDialog (D03): { type: "item", item } | { type: "planning" }.
  const [pendingDelete, setPendingDelete] = useState(null);

  const handleDeleteItem = (itemId) => {
    if (isTempId(itemId)) return;
    runChecklistOp(
      (items) => items.filter((item) => item.id !== itemId),
      () => checklistApi.deleteChecklistItem(planning.id, itemId),
      t("planning.detail.removeItemError")
    );
  };

  const startEditingItem = (item) => {
    setEditingItemId(item.id);
    setEditItem({ description: item.description, due_date: item.due_date || "" });
  };

  const cancelEditingItem = () => {
    setEditingItemId(null);
    setEditItem({ description: "", due_date: "" });
  };

  const handleSaveEditItem = async (itemId) => {
    const description = editItem.description.trim();
    if (!description || isTempId(itemId)) return;
    const due_date = editItem.due_date || null;

    cancelEditingItem();
    const ok = await runChecklistOp(
      (items) => items.map((item) => (item.id === itemId ? { ...item, description, due_date } : item)),
      () => checklistApi.updateChecklistItem(planning.id, itemId, { description, due_date }),
      t("planning.detail.updateItemError")
    );
    // On error (e.g. session expired), reopens editing with the typed text,
    // as "New item" does, instead of losing it.
    if (!ok) {
      setEditingItemId(itemId);
      setEditItem({ description, due_date: due_date || "" });
    }
  };

  const handleDeletePlanning = async () => {
    setSaving(true);
    setError(null);
    try {
      await planningApi.delete(planning.id);
      // The planning no longer exists: pending changes make no sense.
      allowNextNavigation();
      setPendingDelete(null);
      onDeleted(planning.id);
    } catch (err) {
      setError(err.message || t("planning.detail.deleteError"));
      setPendingDelete(null);
      setSaving(false);
    }
  };

  const confirmPendingDelete = () => {
    if (pendingDelete?.type === "planning") {
      handleDeletePlanning();
    } else if (pendingDelete?.type === "item") {
      handleDeleteItem(pendingDelete.item.id);
      setPendingDelete(null);
    }
  };


  const { done, total } = checklistProgress(checklistItems);
  const next = nextUndoneItem(checklistItems);
  const nextLate = next ? daysLate(next.due_date) : 0;
  // The stage shown follows the already-saved status (the select only changes on Save).
  const stage = stageFromPlanningStatus(planning.status);
  const idea = planning.idea;
  const inactive = idea?.is_active === false;
  const planningCycles = cycles.filter((c) => (c.plannings || []).some((p) => p.id === planning.id));
  const linkClass = "font-medium text-ui-accent-strong underline-offset-2 hover:underline";

  return (
    <div className="animate-fade-in pb-10">
      <nav aria-label={t("planning.breadcrumb")} className="mb-3 flex min-w-0 flex-wrap items-center gap-x-2 text-sm text-ui-text-muted">
        <Button variant="muted" size="inline" onClick={onClose}>
          ← {backLabel ?? t("planning.page.title")}
        </Button>
        <span aria-hidden="true">/</span>
        <span className="min-w-0 text-ui-text-secondary [overflow-wrap:anywhere]" aria-current="page">
          {idea.name}
        </span>
      </nav>

      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-ui-text-primary [overflow-wrap:anywhere]">
            {idea.name}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ui-text-muted">
            <span>{idea.category?.name || t("planning.noCategory")}</span>
            <span aria-hidden="true">·</span>
            <span>{idea.owner?.name || t("planning.noOwner")}</span>
            {inactive && <InactiveTag />}
            <Link to={`/ideas/${idea.id}`} className={linkClass}>
              {t("planning.detail.viewIdea")}
            </Link>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StageChip stage={stage} status={planning.status} />
          <StageMeter stage={stage} />
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* ---- Checklist ---- */}
        <section className="panel" aria-labelledby={`${fieldId}-checklist-title`}>
          <h2 id={`${fieldId}-checklist-title`} className="panel-title">
            {t("planning.detail.checklistTitle")}
            <small className="num">{total > 0 ? t("planning.detail.checklistDone", { done, total }) : t("planning.detail.noItemsYet")}</small>
          </h2>
          <div className="flex flex-col gap-4 p-4">
            <div className="rounded-md border border-ui-border bg-ui-surface-2 p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-ui-text-muted">{t("planning.detail.nextStep")}</p>
              {next ? (
                <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ui-text-primary [overflow-wrap:anywhere]">
                      {next.description}
                    </p>
                    <p className={`num text-xs ${nextLate > 0 ? "font-medium text-status-red-fg" : "text-ui-text-muted"}`}>
                      {next.due_date
                        ? nextLate > 0
                          ? t("planning.detail.dueOnLate", { date: formatShortDate(next.due_date), late: lateLabel(nextLate) })
                          : t("planning.detail.dueOn", { date: formatShortDate(next.due_date) })
                        : t("common.dates.noDueDate")}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleToggleItem(next.id)}
                    disabled={isTempId(next.id)}
                    className="shrink-0"
                  >
                    {t("planning.detail.markDone")}
                  </Button>
                </div>
              ) : (
                <p className="mt-1 text-sm text-ui-text-secondary">
                  {total > 0 ? t("planning.detail.allDone") : t("planning.detail.nothingYet")}
                </p>
              )}
            </div>

            {checklistItems.length > 0 && (
              <ul className="flex flex-col divide-y divide-ui-border rounded-md border border-ui-border">
                {checklistItems.map((item) => (
                  <li key={item.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                    {editingItemId === item.id ? (
                      <div className="flex w-full flex-wrap items-center gap-2">
                        <Input
                          type="text"
                          value={editItem.description}
                          aria-label={t("planning.detail.itemDescription")}
                          onChange={(e) => setEditItem((prev) => ({ ...prev, description: e.target.value }))}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleSaveEditItem(item.id);
                            } else if (e.key === "Escape") {
                              cancelEditingItem();
                            }
                          }}
                          autoFocus
                          size="sm"
                          fullWidth={false}
                          className="min-w-[10rem] flex-1"
                        />
                        <Input
                          type="date"
                          value={editItem.due_date}
                          aria-label={t("planning.detail.itemDueDate")}
                          onChange={(e) => setEditItem((prev) => ({ ...prev, due_date: e.target.value }))}
                          size="sm"
                          fullWidth={false}
                        />
                        <Button
                          size="xs"
                          onClick={() => handleSaveEditItem(item.id)}
                          disabled={!editItem.description.trim()}
                          className="shrink-0"
                        >
                          {t("common.actions.save")}
                        </Button>
                        <Button variant="muted" size="xs" onClick={cancelEditingItem} className="shrink-0">
                          {t("common.actions.cancel")}
                        </Button>
                      </div>
                    ) : (
                      <>
                        <input
                          type="checkbox"
                          checked={item.is_done}
                          onChange={() => handleToggleItem(item.id)}
                          aria-label={t("planning.detail.markItemDone", { name: item.description })}
                          disabled={isTempId(item.id)}
                          className="accent-accent-600"
                        />
                        <span className={`min-w-0 flex-1 [overflow-wrap:anywhere] ${item.is_done ? "text-ui-text-muted line-through" : ""}`}>
                          {item.description}
                        </span>
                        {item.due_date && (
                          <span
                            className={`num shrink-0 text-xs ${
                              !item.is_done && daysLate(item.due_date) > 0
                                ? "font-medium text-status-red-fg"
                                : "text-ui-text-muted"
                            }`}
                          >
                            {formatShortDate(item.due_date)}
                          </span>
                        )}
                        <div className="flex shrink-0 gap-1">
                          <IconButton
                            label={t("planning.detail.editItem", { name: item.description })}
                            tone="accent"
                            size="sm"
                            onClick={() => startEditingItem(item)}
                          >
                            <PencilIcon />
                          </IconButton>
                          <IconButton
                            label={t("planning.removeItemLabel", { name: item.description })}
                            tone="danger"
                            size="sm"
                            onClick={() => setPendingDelete({ type: "item", item })}
                          >
                            <TrashIcon />
                          </IconButton>
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[12rem] flex-1">
                <Label size="sm" htmlFor={`${fieldId}-description`}>{t("planning.detail.newItem")}</Label>
                <Input
                  id={`${fieldId}-description`}
                  type="text"
                  value={newItem.description}
                  onChange={(e) => setNewItem((prev) => ({ ...prev, description: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddItem();
                    }
                  }}
                  placeholder={t("planning.detail.newItemPlaceholder")}
                />
              </div>
              <div>
                <Label size="sm" htmlFor={`${fieldId}-due-2`}>{t("planning.detail.dueOptional")}</Label>
                <Input
                  id={`${fieldId}-due-2`}
                  type="date"
                  value={newItem.due_date}
                  onChange={(e) => setNewItem((prev) => ({ ...prev, due_date: e.target.value }))}
                  fullWidth={false}
                />
              </div>
              <Button variant="secondary" onClick={handleAddItem} className="shrink-0">
                {t("common.actions.add")}
              </Button>
            </div>
            <p className="text-xs text-ui-text-muted">{t("planning.detail.instantSave")}</p>
          </div>
        </section>

        {/* ---- Plan ---- */}
        <section className="panel" aria-labelledby={`${fieldId}-plan-title`}>
          <h2 id={`${fieldId}-plan-title`} className="panel-title">
            {t("planning.detail.planTitle")}
            {dirty && (
              <small role="status" className="font-medium text-status-amber-fg">
                {t("planning.detail.unsaved")}
              </small>
            )}
          </h2>
          <div className="flex flex-col gap-4 p-4">
            <div>
              <Label htmlFor={`${fieldId}-status`}>{t("planning.fields.status")}</Label>
              <Select id={`${fieldId}-status`} value={status} onChange={(e) => setStatus(e.target.value)}>
                {PLANNING_STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {planningStatusLabel(s)}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor={`${fieldId}-start`}>{t("planning.fields.start")}</Label>
                <Input id={`${fieldId}-start`} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </div>
              <div>
                <Label htmlFor={`${fieldId}-due`}>{t("planning.fields.due")}</Label>
                <Input id={`${fieldId}-due`} type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </div>
            </div>

            <div>
              <Label htmlFor={`${fieldId}-details`}>{t("planning.fields.details")}</Label>
              <Textarea id={`${fieldId}-details`} value={details} onChange={(e) => setDetails(e.target.value)} rows={6} />
            </div>

            {error && (
              <p role="alert" className="text-sm text-status-red-fg">
                {error}
              </p>
            )}
            {savedSuccess && !dirty && (
              <p role="status" className="text-sm text-status-emerald-fg">
                {t("planning.detail.savedSuccess")}
              </p>
            )}

            <div className="flex items-center justify-end gap-3">
              <Button onClick={handleSave} disabled={saving || !dirty}>
                {saving ? t("common.actions.saving") : t("common.actions.save")}
              </Button>
            </div>

            <div className="border-t border-ui-border pt-4">
              <h3 className="text-sm font-semibold text-ui-text-primary">{t("planning.detail.cyclesTitle")}</h3>
              {planningCycles.length > 0 ? (
                <ul className="mt-2 flex flex-col gap-1 text-sm">
                  {planningCycles.map((c) => (
                    <li key={c.id}>
                      <Link to={`/cycle/${c.id}`} className={`${linkClass} [overflow-wrap:anywhere]`}>
                        {c.name}
                      </Link>
                      <span className="num ml-2 text-xs text-ui-text-muted">
                        {formatMediumDate(c.start_date)}
                        {c.due_date ? ` – ${formatMediumDate(c.due_date)}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-ui-text-secondary">
                  {t("planning.detail.notInCycle")}{" "}
                  <Link to="/cycle" className={linkClass}>
                    {t("planning.detail.goToCycles")}
                  </Link>
                </p>
              )}
            </div>

            <p className="text-xs text-ui-text-muted">
              {t("planning.detail.oneIdeaNote")}
            </p>

            <div className="border-t border-ui-border pt-4">
              {pendingDelete?.type === "planning" ? (
                <div role="alertdialog" aria-label={t("planning.detail.confirmDeleteLabel")} className="rounded-md border border-status-red-border bg-status-red-bg p-3">
                  <p className="text-sm text-status-red-fg">
                    {/* The idea name is a component, not a {{value}}: what people typed is never parsed as markup. */}
                    <Trans i18nKey="planning.detail.deleteConfirm" components={{ name: <strong>{idea.name}</strong> }} />
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variant="danger" size="sm" onClick={handleDeletePlanning} disabled={saving}>
                      {saving ? t("planning.detail.deleting") : t("planning.detail.deletePlanning")}
                    </Button>
                    <Button variant="muted" size="sm" onClick={() => setPendingDelete(null)} disabled={saving}>
                      {t("common.actions.cancel")}
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  variant="danger-text"
                  size="inline"
                  onClick={() => setPendingDelete({ type: "planning" })}
                  disabled={saving}
                >
                  {t("planning.detail.deletePlanning")}
                </Button>
              )}
            </div>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={pendingDelete?.type === "item"}
        title={t("planning.detail.removeItemTitle")}
        message={
          <Trans
            i18nKey="planning.detail.removeItemMessage"
            components={{ name: <strong>{pendingDelete?.item?.description}</strong> }}
          />
        }
        confirmLabel={t("planning.detail.removeItemConfirm")}
        onConfirm={confirmPendingDelete}
        onCancel={() => setPendingDelete(null)}
      />
      <ConfirmDialog
        open={leaveDialog.open}
        title={t("common.unsaved.title")}
        message={t("planning.detail.leaveMessage")}
        confirmLabel={t("common.actions.leave")}
        cancelLabel={t("common.actions.stay")}
        onConfirm={leaveDialog.onConfirm}
        onCancel={leaveDialog.onCancel}
      />
    </div>
  );
}
