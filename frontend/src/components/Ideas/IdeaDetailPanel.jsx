import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button, ButtonLink, InactiveTag, Input, Label, Select, StageChip, StageMeter, Textarea } from "../ui";
import { ideasApi } from "../../services/ideas";
import { useDialogFocus } from "../../hooks/useDialogFocus";
import { formatMediumDate, formatShortDate, toLocalDate } from "../../utils/dateFormat";
import { useAuth } from "../../context/AuthContext";
import ConfirmDialog from "../Default/ConfirmDialog";

export const IDEA_DESCRIPTION_MAX = 200; // VARCHAR(200) in the database
export const IDEA_NAME_MAX = 200; // VARCHAR(200) in the database (Alembic migration 0002)

// Compares field values regardless of type: the <select> returns "3" and the API, 3.
function sameValue(a, b) {
  return String(a ?? "") === String(b ?? "");
}

const SAVE_STATE_LABELS = {
  saving: { key: "ideas.detail.saving", className: "text-ui-text-muted" },
  saved: { key: "common.states.saved", className: "text-status-emerald-fg" },
  error: { key: "common.states.notSaved", className: "text-status-red-fg" },
};

// Idea timeline (as in the prototype): created → planning → production → deadline/delivery.
function Timeline({ idea, planning, stage }) {
  const { t } = useTranslation();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const steps = [
    { id: "created", label: t("ideas.timeline.ideaCreated"), date: idea.created_at },
    { id: "planned", label: t("ideas.timeline.planningCreated"), date: planning?.created_at },
    { id: "started", label: t("ideas.timeline.productionStarted"), date: planning?.start_date },
    {
      id: stage === "shipped" ? "shipped" : "due",
      label: stage === "shipped" ? t("ideas.timeline.shipped") : t("ideas.timeline.due"),
      date: planning?.due_date,
    },
  ];
  // UX review (UX-53): "Production started Jul 10" under "Idea created Nov 28" reads wrong without
  // the year; show it when the dates are out of order or not in this year.
  const dated = steps.filter((s) => s.date).map((s) => String(s.date).slice(0, 10));
  const showYear =
    dated.some((d, i) => i > 0 && d < dated[i - 1]) ||
    dated.some((d) => d.slice(0, 4) !== String(today.getFullYear()));
  const fmt = showYear ? formatMediumDate : formatShortDate;
  return (
    <ol className="space-y-2.5">
      {steps.map((s) => {
        const d = s.date ? toLocalDate(s.date) : null;
        const future = !d || d > today || (s.id === "due" && stage !== "shipped");
        return (
          <li key={s.id} className="flex items-center gap-3 text-sm">
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 shrink-0 rounded-full border-2 ${future ? "border-ui-text-muted" : "border-ui-accent bg-ui-accent"}`}
            />
            <span className="min-w-0 flex-1 text-ui-text-secondary">
              {s.label}
              {!d && <span className="ml-1 text-xs text-ui-text-muted">{t("ideas.timeline.notSet")}</span>}
            </span>
            <span className="num text-xs text-ui-text-muted">{d ? fmt(s.date) : "—"}</span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Idea detail as a side drawer over the list (Stage 2, as in the prototype).
 * Read mode (follow along) with "Edit" to edit; editing saves by itself, with
 * the same validation as before, and "Undo changes" reverts what changed since it opened.
 * The checklist appears summarized, with a link to edit it in Planning.
 */
export default function IdeaDetail({
  idea,
  planning,
  categories,
  owners,
  onClose,
  onUpdated,
  onToggleActive,
  onLostAccess,
  planningsLoaded = true,
  stage = "draft",
  showInactive = false,
}) {
  const { t } = useTranslation();
  const fieldId = useId();
  const { user, isAdmin } = useAuth();
  // Chosen owner that removes the idea from my view: waits for confirmation (UC-15).
  const [pendingOwnerId, setPendingOwnerId] = useState(null);
  const [changingOwner, setChangingOwner] = useState(false);
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const { trapTab } = useDialogFocus(dialogRef, { initialFocusRef: closeRef });

  const [editing, setEditing] = useState(false);
  const [snapshot, setSnapshot] = useState(null);
  const [name, setName] = useState(idea.name);
  const [description, setDescription] = useState(idea.description || "");
  const [categoryId, setCategoryId] = useState(idea.category?.id ?? "");
  const [ownerId, setOwnerId] = useState(idea.owner.id);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [saveState, setSaveState] = useState("idle");
  const savedTimer = useRef(null);
  const pendingSaves = useRef(0);

  // The idea changes when another field is saved, when the list is updated in the
  // background (cache) or when another tab/person edits it. Only the fields the person
  // is not editing (local value equal to the last one from the server) follow the
  // server; what they typed stays. Before, saving the category erased the name
  // being typed (review of 2026-12-06).
  const synced = useRef(null);
  useEffect(() => {
    const next = {
      name: idea.name,
      description: idea.description || "",
      categoryId: idea.category?.id ?? "",
      ownerId: idea.owner.id,
    };
    const prev = synced.current;
    synced.current = next;
    if (!prev) return;
    const follow = (key) => (current) => (sameValue(current, prev[key]) ? next[key] : current);
    setName(follow("name"));
    setDescription(follow("description"));
    setCategoryId(follow("categoryId"));
    setOwnerId(follow("ownerId"));
  }, [idea]);

  useEffect(() => () => clearTimeout(savedTimer.current), []);

  // Esc closes the drawer. UX review (UX-18): a field being typed in saves on blur, but the
  // drawer used to unmount first and the text was lost. Blurring it first runs that save.
  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      const active = document.activeElement;
      if (active && e.currentTarget.contains(active) && typeof active.blur === "function") active.blur();
      onClose();
      return;
    }
    trapTab(e);
  };

  // Saves a field; on error, `revert` returns the field to the saved value.
  const saveField = async (patch, revert) => {
    setError(null);
    clearTimeout(savedTimer.current);
    pendingSaves.current += 1;
    setSaveState("saving");
    try {
      const updated = await ideasApi.update(idea.id, patch);
      onUpdated(updated);
      pendingSaves.current -= 1;
      if (pendingSaves.current === 0) {
        setSaveState("saved");
        savedTimer.current = setTimeout(() => setSaveState("idle"), 2500);
      }
      return updated;
    } catch (err) {
      pendingSaves.current -= 1;
      setSaveState("error");
      // Session expired (401): the modal promises "what you typed is still here".
      // Keeps the draft; after signing in again, leaving the field saves it.
      if (err.status !== 401) revert?.();
      setError(
        err.status === 401
          ? t("ideas.detail.sessionExpired")
          : err.message || t("ideas.detail.updateError")
      );
      return null;
    }
  };

  const handleNameBlur = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setName(idea.name);
      setError(t("ideas.detail.nameEmpty"));
      return;
    }
    if (trimmed !== name) setName(trimmed);
    if (trimmed !== idea.name) saveField({ name: trimmed }, () => setName(idea.name));
  };

  const handleDescriptionBlur = () => {
    const trimmed = description.trim() || null;
    if ((trimmed || "") !== description) setDescription(trimmed || "");
    if (trimmed !== (idea.description || null)) {
      saveField({ description: trimmed }, () => setDescription(idea.description || ""));
    }
  };

  const handleCategoryChange = (value) => {
    setCategoryId(value);
    saveField({ category_id: value ? Number(value) : null }, () => setCategoryId(idea.category?.id ?? ""));
  };

  // A member who didn't create the idea only sees it by being the owner: handing it
  // to someone else removes the idea from their view, so confirm first (UC-15).
  const losesAccessWith = (value) =>
    !isAdmin &&
    idea.created_by_user_id !== user?.id &&
    Number(value) !== user?.owner_id;

  const handleOwnerChange = (value) => {
    if (losesAccessWith(value)) {
      setPendingOwnerId(value);
      return;
    }
    setOwnerId(value);
    saveField({ owner_id: Number(value) }, () => setOwnerId(idea.owner.id));
  };

  const confirmOwnerChange = async () => {
    const value = pendingOwnerId;
    setChangingOwner(true);
    setOwnerId(value);
    const updated = await saveField({ owner_id: Number(value) }, () => setOwnerId(idea.owner.id));
    setChangingOwner(false);
    setPendingOwnerId(null);
    // Saved: the idea is no longer visible to me, back to the Ideas list.
    if (updated) (onLostAccess ?? onClose)(updated);
  };

  // Owners of deactivated accounts are not offered, except the idea's current owner.
  const ownerOptions = owners.filter((o) => o.account_active !== false || o.id === idea.owner.id);

  const startEdit = () => {
    setSnapshot({
      name: idea.name,
      description: idea.description || null,
      category_id: idea.category?.id ?? null,
      owner_id: idea.owner.id,
    });
    setNotice(null);
    setEditing(true);
  };

  // Reverts everything that changed since editing began (saves the old values).
  const undoChanges = () => {
    if (!snapshot) return;
    saveField(snapshot);
  };

  // UX review (UX-28, UX-03): an error shows here, in the drawer (the page banner was hidden
  // behind it). "Deactivated" / "Activated" now come as a toast with "Undo"; the drawer only
  // explains when the idea will disappear from the list.
  const handleToggle = async () => {
    const wasActive = idea.is_active;
    setNotice(null);
    setError(null);
    let updated;
    try {
      updated = await onToggleActive(idea);
    } catch (err) {
      setError(err.message || t("ideas.page.toggleError"));
      return;
    }
    if (updated && wasActive && !showInactive) setNotice(t("ideas.detail.deactivatedHidden"));
  };

  const items = planning?.checklist_items || [];
  const done = items.filter((i) => i.is_done).length;
  const next = items.find((i) => !i.is_done);

  // Portal to <body>: the page enters with a fade-in (opacity), which creates a
  // stacking context; opened via a direct link (/ideas/123), the drawer
  // stayed under the top bar for 220 ms. In <body>, z-40 applies to the whole screen.
  return createPortal(
    <div className="fixed inset-0 z-40 flex justify-end bg-black/40" onClick={onClose}>
      <aside
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${fieldId}-title`}
        onKeyDown={onKeyDown}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-[440px] flex-col gap-5 overflow-y-auto border-l border-ui-border bg-ui-surface p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={`${fieldId}-title`} className="min-w-0 text-lg font-semibold leading-snug text-ui-text-primary [overflow-wrap:anywhere]">
            {editing ? t("ideas.detail.editTitle") : idea.name}
          </h2>
          <Button ref={closeRef} variant="secondary" size="sm" onClick={onClose} className="shrink-0">
            {t("common.actions.close")}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <StageChip stage={stage} />
          <StageMeter stage={stage} />
          {!idea.is_active && <InactiveTag />}
        </div>

        {error && (
          <p role="alert" className="text-sm text-status-red-fg">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="text-sm text-ui-text-secondary">
            {notice}
          </p>
        )}

        {editing ? (
          <div className="flex flex-col gap-3.5">
            <div>
              <Label htmlFor={`${fieldId}-name`}>{t("ideas.fields.name")}</Label>
              <Input
                id={`${fieldId}-name`}
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={handleNameBlur}
                maxLength={IDEA_NAME_MAX}
                required
                autoFocus
              />
            </div>
            <div>
              <div className="mb-1 flex items-baseline justify-between">
                <Label flush htmlFor={`${fieldId}-description`}>{t("ideas.fields.description")}</Label>
                <span className={`num text-xs ${description.length >= IDEA_DESCRIPTION_MAX ? "text-status-amber-fg" : "text-ui-text-muted"}`}>
                  {description.length}/{IDEA_DESCRIPTION_MAX}
                </span>
              </div>
              <Textarea
                id={`${fieldId}-description`}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onBlur={handleDescriptionBlur}
                maxLength={IDEA_DESCRIPTION_MAX}
                rows={4}
                className="resize-none"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor={`${fieldId}-category`}>{t("ideas.fields.category")}</Label>
                <Select
                  id={`${fieldId}-category`}
                  value={categoryId}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  aria-describedby={isAdmin ? undefined : `${fieldId}-category-hint`}
                >
                  <option value="">{t("ideas.fields.noCategory")}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </Select>
                {!isAdmin && (
                  <p id={`${fieldId}-category-hint`} className="mt-1 text-xs text-ui-text-muted">
                    {t("ideas.fields.categoryLockHint")}
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor={`${fieldId}-owner`}>{t("ideas.fields.owner")}</Label>
                <Select
                  id={`${fieldId}-owner`}
                  value={ownerId}
                  onChange={(e) => handleOwnerChange(e.target.value)}
                  aria-describedby={isAdmin ? undefined : `${fieldId}-owner-hint`}
                >
                  {ownerOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.account_active === false ? t("ideas.detail.deactivatedOwner", { name: o.name }) : o.name}
                    </option>
                  ))}
                </Select>
                {!isAdmin && (
                  <p id={`${fieldId}-owner-hint`} className="mt-1 text-xs text-ui-text-muted">
                    {t("ideas.fields.ownerLockHint")}
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={() => setEditing(false)}>{t("common.actions.done")}</Button>
              <Button variant="secondary" size="sm" onClick={undoChanges}>{t("ideas.detail.undo")}</Button>
              {/* aria-live: screen readers announce "Saving…/Saved" */}
              <span role="status" aria-live="polite" className={`text-xs ${SAVE_STATE_LABELS[saveState]?.className ?? "text-ui-text-muted"}`}>
                {SAVE_STATE_LABELS[saveState] ? t(SAVE_STATE_LABELS[saveState].key) : t("ideas.detail.autoSave")}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className={`text-sm ${idea.description ? "text-ui-text-secondary" : "italic text-ui-text-muted"} [overflow-wrap:anywhere]`}>
              {idea.description || t("ideas.detail.noDescription")}
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ui-text-muted">
              <span>{idea.category ? idea.category.name : t("ideas.fields.noCategory")}</span>
              <span>{t("ideas.fields.ownerIs", { name: idea.owner.name })}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={startEdit}>{t("common.actions.edit")}</Button>
              <Button variant="secondary" size="sm" onClick={handleToggle}>
                {idea.is_active ? t("ideas.detail.deactivate") : t("ideas.detail.activate")}
              </Button>
              {planning ? (
                <ButtonLink variant="secondary" size="sm" to={`/planning/${planning.id}`}>{t("ideas.detail.openPlanning")}</ButtonLink>
              ) : !planningsLoaded ? null : idea.is_active ? (
                <ButtonLink variant="secondary" size="sm" to={`/planning/new?ideaId=${idea.id}`}>{t("ideas.detail.createPlanning")}</ButtonLink>
              ) : null}
            </div>
            <p className="text-xs text-ui-text-muted">
              {t("ideas.detail.cantDelete")}
              {!planning && !idea.is_active && planningsLoaded && ` ${t("ideas.detail.activateToPlan")}`}
            </p>
          </div>
        )}

        {planning && (
          <section aria-labelledby={`${fieldId}-checklist`}>
            <h3 id={`${fieldId}-checklist`} className="mb-1.5 text-[15px] font-semibold text-ui-text-primary">
              {t("ideas.detail.checklist")} <span className="num text-sm font-normal text-ui-text-muted">{done}/{items.length}</span>
            </h3>
            {next && <p className="mb-1.5 text-[13px] text-ui-text-secondary">{t("ideas.detail.next", { text: next.description })}</p>}
            <Link to={`/planning/${planning.id}`} className="text-[13px] font-medium text-ui-accent hover:underline">
              {t("ideas.detail.editChecklist")}
            </Link>
          </section>
        )}

        <section aria-labelledby={`${fieldId}-timeline`}>
          <h3 id={`${fieldId}-timeline`} className="mb-2.5 text-[15px] font-semibold text-ui-text-primary">{t("ideas.detail.timeline")}</h3>
          <Timeline idea={idea} planning={planning} stage={stage} />
        </section>

        {/* Inside the drawer: clicks and Esc in the dialog don't close the drawer. */}
        <ConfirmDialog
          open={pendingOwnerId !== null}
          title={t("ideas.detail.changeOwnerTitle")}
          message={t("ideas.detail.changeOwnerMessage")}
          confirmLabel={t("ideas.detail.continue")}
          busy={changingOwner}
          onConfirm={confirmOwnerChange}
          onCancel={() => setPendingOwnerId(null)}
        />
      </aside>
    </div>,
    document.body
  );
}
