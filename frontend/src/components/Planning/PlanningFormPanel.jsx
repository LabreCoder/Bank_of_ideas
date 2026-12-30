import { useState, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import ConfirmDialog from "../Default/ConfirmDialog";
import ChecklistItemRow from "./ChecklistItemRow";
import DetailsGuide, { acceptGuideOnTab } from "./DetailsGuide";
import { useUnsavedChangesGuard } from "../../hooks/useUnsavedChangesGuard";
import { OPENING_PLANNING_STATUS_OPTIONS } from "../../utils/planningStatus";
import { planningStatusLabel } from "../../utils/labels";
import { Badge, Button, DateInput, Input, Label, Select, Textarea } from "../ui";

function ChecklistEmptyIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M9 11l3 3L22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  );
}

export default function PlanningFormPanel({
  availableIdeas,
  initialIdeaId = "",
  backLabel,
  onClose,
  onSubmit,
}) {
  const { t } = useTranslation();
  const fieldId = useId(); // D10: links <label htmlFor> to the fields
  const [form, setForm] = useState({
    idea_id: initialIdeaId, // /planning/new?ideaId=<id> comes with the idea already selected
    details: "",
    start_date: "",
    due_date: "",
    status: "Not Started",
  });

  // Items typed before the planning exists. Each one gets a local id so it can be edited
  // or removed without depending on its position in the list.
  const [checklistDraft, setChecklistDraft] = useState([]);
  const [checklistItem, setChecklistItem] = useState({ description: "", due_date: "" });
  const draftSeq = useRef(0);
  const [editingDraftId, setEditingDraftId] = useState(null);
  const [draftEdit, setDraftEdit] = useState({ description: "", due_date: "" });

  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const updateForm = (field, value) => setForm((f) => ({ ...f, [field]: value }));

  // The chosen idea's description is the faded guide of an empty "Details" field, and what is
  // saved when the field is left empty.
  const selectedIdea = availableIdeas.find((idea) => String(idea.id) === String(form.idea_id));
  const ideaGuide = selectedIdea?.description?.trim() || "";
  const showGuide = Boolean(ideaGuide) && !form.details;

  // Something filled in and not saved: leaving (Back, top links, the tour) asks
  // first. The idea already chosen via the URL (?ideaId=) doesn't count (review of 2026-12-06).
  const dirty =
    String(form.idea_id) !== String(initialIdeaId) ||
    Boolean(form.details.trim() || form.start_date || form.due_date) ||
    form.status !== "Not Started" ||
    checklistDraft.length > 0 ||
    Boolean(checklistItem.description.trim());
  const { allowNextNavigation, leaveDialog } = useUnsavedChangesGuard(dirty);

  const handleAddChecklistItem = () => {
    if (!checklistItem.description.trim()) return;
    draftSeq.current += 1;
    setChecklistDraft((prev) => [...prev, { ...checklistItem, id: `draft-${draftSeq.current}` }]);
    setChecklistItem({ description: "", due_date: "" });
  };

  const removeChecklistDraftItem = (id) => {
    setChecklistDraft((items) => items.filter((item) => item.id !== id));
    if (editingDraftId === id) setEditingDraftId(null);
  };

  const startEditingDraft = (item) => {
    setEditingDraftId(item.id);
    setDraftEdit({ description: item.description, due_date: item.due_date || "" });
  };

  const saveDraftEdit = () => {
    if (!draftEdit.description.trim()) return;
    setChecklistDraft((items) =>
      items.map((item) => (item.id === editingDraftId ? { ...item, ...draftEdit } : item))
    );
    setEditingDraftId(null);
  };

  // UX review (UX-17): checked on screen before saving (the API refused it only after "Create").
  const dateError =
    form.start_date && form.due_date && form.due_date < form.start_date ? t("validation.endBeforeStart") : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.idea_id) {
      setError(t("planning.form.ideaRequired"));
      return;
    }
    if (dateError) return;

    setSaving(true);
    setError(null);
    try {
      // An item typed but not yet added with "Add" is also included, and so is an item
      // still open for editing (with its new text, when it has any).
      const pendingItem = checklistItem.description.trim() ? [checklistItem] : [];
      const drafts = checklistDraft.map((item) =>
        item.id === editingDraftId && draftEdit.description.trim() ? { ...item, ...draftEdit } : item
      );
      const items = [...drafts, ...pendingItem];

      // Saved: the screen navigates back without asking.
      allowNextNavigation();
      await onSubmit({
        idea_id: Number(form.idea_id),
        // Left empty: the idea's description is saved as the details (user decision of 2026-12-30).
        details: form.details.trim() || ideaGuide || null,
        start_date: form.start_date || null,
        due_date: form.due_date || null,
        status: form.status,
        checklist_items: items.map((item, index) => ({
          description: item.description.trim(),
          due_date: item.due_date || null,
          position: index,
        })),
      });
    } catch (err) {
      allowNextNavigation(false);
      setError(err.message || t("planning.form.createError"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-fade-in pb-10">
      <nav aria-label={t("planning.breadcrumb")} className="mb-3 flex flex-wrap items-center gap-x-2 text-sm text-ui-text-muted">
        <Button variant="muted" size="inline" onClick={onClose}>
          ← {backLabel ?? t("planning.page.title")}
        </Button>
        <span aria-hidden="true">/</span>
        <span className="text-ui-text-secondary" aria-current="page">{t("planning.form.title")}</span>
      </nav>

      <h1 className="text-xl font-semibold text-ui-text-primary">{t("planning.form.title")}</h1>
      <p className="mb-6 mt-1 text-ui-text-muted">{t("planning.form.intro")}</p>

      <form onSubmit={handleSubmit}>
        <div className="panel">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 md:p-6">
            {/* ---- Planning ---- */}
            <div data-tour="planning-main">
              <h2 className="text-sm font-semibold text-ui-text-primary mb-4">{t("planning.form.sectionPlanning")}</h2>

              <div className="flex flex-col gap-4">
                <div>
                  <Label required htmlFor={`${fieldId}-idea`}>{t("planning.fields.idea")}</Label>
                  <Select id={`${fieldId}-idea`}
                    value={form.idea_id}
                    onChange={(e) => updateForm("idea_id", e.target.value)}
                  >
                    <option value="">{t("planning.form.selectIdea")}</option>
                    {availableIdeas.map((idea) => (
                      <option key={idea.id} value={idea.id}>
                        {idea.name}
                      </option>
                    ))}
                  </Select>
                  {availableIdeas.length === 0 && (
                    <p className="text-xs text-ui-text-muted mt-1">
                      {t("planning.form.noFreeIdeas")}
                    </p>
                  )}
                </div>

                <div>
                  <Label htmlFor={`${fieldId}-details`}>{t("planning.fields.details")}</Label>
                  <Textarea id={`${fieldId}-details`}
                    value={form.details}
                    onChange={(e) => updateForm("details", e.target.value)}
                    onKeyDown={acceptGuideOnTab({
                      value: form.details,
                      guide: ideaGuide,
                      setValue: (text) => updateForm("details", text),
                    })}
                    placeholder={ideaGuide || undefined}
                    aria-describedby={showGuide ? `${fieldId}-details-guide` : undefined}
                    rows={8}
                  />
                  {showGuide && (
                    <DetailsGuide id={`${fieldId}-details-guide`} text={t("planning.detailsGuideNew")} />
                  )}
                </div>
              </div>
            </div>

            {/* ---- Schedule ---- */}
            <div className="border-t border-ui-border/60 pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-6" data-tour="planning-schedule">
              <h2 className="text-sm font-semibold text-ui-text-primary mb-4">{t("planning.form.sectionSchedule")}</h2>

              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor={`${fieldId}-start`}>{t("planning.fields.start")}</Label>
                    <DateInput id={`${fieldId}-start`}
                      value={form.start_date}
                      onChange={(e) => updateForm("start_date", e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor={`${fieldId}-due`}>{t("planning.fields.due")}</Label>
                    <DateInput id={`${fieldId}-due`}
                      value={form.due_date}
                      min={form.start_date || undefined}
                      error={dateError}
                      onChange={(e) => updateForm("due_date", e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor={`${fieldId}-status`}>{t("planning.fields.status")}</Label>
                  <Select id={`${fieldId}-status`}
                    value={form.status}
                    onChange={(e) => updateForm("status", e.target.value)}
                  >
                    {OPENING_PLANNING_STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {planningStatusLabel(s)}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </div>
          </div>

          {/* ---- Initial checklist (full width) ---- */}
          <div className="border-t border-ui-border p-4 md:p-6" data-tour="planning-checklist">
            <div className="flex items-center gap-2 mb-3">
              <h2 className="text-sm font-semibold text-ui-text-primary">{t("planning.form.sectionChecklist")}</h2>
              <Badge toneClass="border-ui-border text-ui-text-muted">
                {t("planning.form.optional")}
              </Badge>
            </div>

            <div className="flex flex-wrap gap-2 mb-2 items-end">
              <div className="flex-1 min-w-[12rem]">
                <Input
                  type="text"
                  value={checklistItem.description}
                  onChange={(e) =>
                    setChecklistItem((prev) => ({ ...prev, description: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddChecklistItem();
                    }
                  }}
                  placeholder={t("planning.form.itemPlaceholder")}
                  aria-label={t("planning.form.newItemLabel")}
                />
              </div>
              <div>
                <DateInput
                  value={checklistItem.due_date}
                  aria-label={t("planning.form.itemDueLabel")}
                  onChange={(e) =>
                    setChecklistItem((prev) => ({ ...prev, due_date: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    // Enter here adds the item, as in the text field; before, it submitted
                    // the whole form and created the planning (found on 2026-12-30).
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddChecklistItem();
                    }
                  }}
                />
              </div>
              <Button variant="secondary" onClick={handleAddChecklistItem} className="shrink-0">
                {t("common.actions.add")}
              </Button>
            </div>

            {checklistDraft.length === 0 ? (
              <div className="flex items-center gap-3 bg-ui-surface-2 border border-dashed border-ui-border rounded-md p-4">
                <span className="text-ui-text-muted/70">
                  <ChecklistEmptyIcon />
                </span>
                <div>
                  <p className="text-sm font-medium text-ui-text-secondary">{t("planning.form.emptyTitle")}</p>
                  <p className="text-xs text-ui-text-muted">
                    {t("planning.form.emptyText")}
                  </p>
                </div>
              </div>
            ) : (
              <ul className="flex flex-col divide-y divide-ui-border rounded-md border border-ui-border">
                {checklistDraft.map((item) => (
                  <ChecklistItemRow
                    key={item.id}
                    item={item}
                    editing={editingDraftId === item.id}
                    editValue={draftEdit}
                    onEditChange={setDraftEdit}
                    onStartEdit={() => startEditingDraft(item)}
                    onSaveEdit={saveDraftEdit}
                    onCancelEdit={() => setEditingDraftId(null)}
                    onDelete={() => removeChecklistDraftItem(item.id)}
                  />
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-ui-border p-4 md:p-6">
            {error && <p role="alert" className="text-sm text-status-red-fg mb-4">{error}</p>}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-ui-text-muted">{t("planning.form.footerHint")}</p>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={onClose}>
                  {t("common.actions.cancel")}
                </Button>
                <Button type="submit" disabled={saving || Boolean(dateError)} data-tour="planning-save">
                  {saving ? t("common.actions.saving") : t("planning.form.submit")}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </form>
      <ConfirmDialog
        open={leaveDialog.open}
        title={t("common.unsaved.title")}
        message={t("planning.form.leaveMessage")}
        confirmLabel={t("common.actions.leave")}
        cancelLabel={t("common.actions.stay")}
        onConfirm={leaveDialog.onConfirm}
        onCancel={leaveDialog.onCancel}
      />
    </div>
  );
}
