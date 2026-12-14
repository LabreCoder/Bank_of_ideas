import { IDEA_DESCRIPTION_MAX, IDEA_NAME_MAX } from "./IdeaDetailPanel";
import { useRef, useState, useId } from "react";
import { useTranslation } from "react-i18next";
import { Button, Card, Input, Label, Select, Textarea } from "../ui";
import { useAuth } from "../../context/AuthContext";
import ConfirmDialog from "../Default/ConfirmDialog";
import { useUnsavedChangesGuard } from "../../hooks/useUnsavedChangesGuard";

const EMPTY_FORM = { name: "", description: "", category_id: "", owner_id: "" };

// initialName: a suggested name (e.g. the Dashboard's "Week of" suggestions, UX-11). It counts as
// the starting value, so leaving without changing anything does not ask.
export default function IdeaForm({ categories, owners, onClose, onSubmit, backLabel, initialName = "" }) {
  const { t } = useTranslation();
  const fieldId = useId(); // D10: links <label htmlFor> to the fields
  const { user, isAdmin } = useAuth();
  // UC-15: the new idea already comes with the user themself as owner.
  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    name: initialName,
    owner_id: user?.owner_id ? String(user.owner_id) : "",
  }));
  // An owner with a deactivated account doesn't get new ideas (the API would refuse with 400).
  const selectableOwners = owners.filter((o) => o.account_active !== false);
  const [error, setError] = useState(null);
  // UX review (UX-17): "The idea must have a name." shows under the field, which gets the focus.
  const [nameError, setNameError] = useState(null);
  const nameRef = useRef(null);
  const [saving, setSaving] = useState(false);

  const update = (field, value) => setForm((f) => ({ ...f, [field]: value }));

  // Something typed and not saved: leaving (Back, top links, the tour) asks
  // first, as in the planning detail (review of 2026-12-06).
  const initialOwner = useRef(form.owner_id);
  const dirty =
    form.name.trim() !== initialName.trim() ||
    Boolean(form.description.trim() || form.category_id) ||
    form.owner_id !== initialOwner.current;
  const { allowNextNavigation, leaveDialog } = useUnsavedChangesGuard(dirty);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setNameError(t("ideas.form.nameRequired"));
      nameRef.current?.focus();
      return;
    }
    if (!form.owner_id) {
      setError(t("ideas.form.ownerRequired"));
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        category_id: form.category_id ? Number(form.category_id) : null,
        owner_id: Number(form.owner_id),
      };
      // Saved: the screen navigates back without asking.
      allowNextNavigation();
      await onSubmit(payload);
    } catch (err) {
      allowNextNavigation(false);
      setError(err.message || t("ideas.form.saveError"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-fade-in w-full pb-10">
      {/* Top Navigation */}
      <div className="flex items-center gap-2 text-sm text-ui-text-muted mb-6">
        <Button variant="muted" size="inline" onClick={onClose}>
          &larr; {backLabel ?? t("ideas.page.title")}
        </Button>
        <span>/</span>
        <span className="text-ui-text-primary">{t("ideas.form.title")}</span>
      </div>

      {/* Header. UX review (UX-09): no "✕ Cancel" here any more; the way out is the
          back link above or "Cancel" next to "Save". */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-xl font-semibold text-ui-text-primary">{t("ideas.form.title")}</h1>
          <p className="text-ui-text-muted mt-1">{t("ideas.form.subtitle")}</p>
        </div>
      </div>

      {/* Main Content Box */}
      <Card padding={8} radius="xl">
        <form id="new-idea-form" onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-12">
          
          {/* Left Column: Idea Details */}
          <div className="flex flex-col gap-6">
            <h2 className="text-[15px] font-semibold text-ui-text-primary">{t("ideas.form.ideaSection")}</h2>
            
            <div data-tour="idea-name">
              <Label required htmlFor={`${fieldId}-name`}>{t("ideas.fields.name")}</Label>
              <Input id={`${fieldId}-name`}
                ref={nameRef}
                type="text"
                value={form.name}
                onChange={(e) => {
                  update("name", e.target.value);
                  if (nameError && e.target.value.trim()) setNameError(null);
                }}
                maxLength={IDEA_NAME_MAX}
                aria-invalid={nameError ? true : undefined}
                aria-describedby={nameError ? `${fieldId}-name-error` : undefined}
                autoFocus
              />
              {nameError && (
                <p id={`${fieldId}-name-error`} className="mt-1 text-xs text-status-red-fg">
                  {nameError}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-baseline justify-between mb-1">
                <Label flush htmlFor={`${fieldId}-description`}>{t("ideas.fields.description")}</Label>
                <span
                  className={`text-xs tabular-nums ${
                    form.description.length >= IDEA_DESCRIPTION_MAX
                      ? "text-status-amber-fg"
                      : "text-ui-text-muted"
                  }`}
                >
                  {form.description.length}/{IDEA_DESCRIPTION_MAX}
                </span>
              </div>
              <Textarea id={`${fieldId}-description`}
                value={form.description}
                onChange={(e) => update("description", e.target.value)}
                maxLength={IDEA_DESCRIPTION_MAX}
                rows={8}
                className="resize-none"
              />
            </div>
          </div>

          {/* Right Column: Organization */}
          <div className="flex flex-col gap-6" data-tour="idea-organization">
            <h2 className="text-[15px] font-semibold text-ui-text-primary">{t("ideas.form.organizationSection")}</h2>
            
            <div>
              <Label htmlFor={`${fieldId}-category`}>{t("ideas.fields.category")}</Label>
              <Select id={`${fieldId}-category`}
                value={form.category_id}
                onChange={(e) => update("category_id", e.target.value)}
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
              <Label required htmlFor={`${fieldId}-owner`}>{t("ideas.fields.owner")}</Label>
              <Select id={`${fieldId}-owner`}
                value={form.owner_id}
                onChange={(e) => update("owner_id", e.target.value)}
                aria-describedby={isAdmin ? undefined : `${fieldId}-owner-hint`}
              >
                <option value="">{t("ideas.form.selectOwner")}</option>
                {selectableOwners.map((o) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
              </Select>
              {!isAdmin && (
                <p id={`${fieldId}-owner-hint`} className="mt-1 text-xs text-ui-text-muted">
                  {t("ideas.fields.ownerLockHint")}
                </p>
              )}
            </div>
          </div>
        </form>
      </Card>

      {/* Footer Actions */}
      <div className="border-t border-ui-border mt-6 pt-6 flex justify-end items-center gap-4">
        {error && <p className="text-sm text-status-red-fg mr-auto">{error}</p>}
        <Button variant="text" size="inline" onClick={onClose}>
          {t("common.actions.cancel")}
        </Button>
        <Button type="submit" form="new-idea-form" size="lg" disabled={saving} data-tour="idea-save">
          {saving ? t("common.actions.saving") : t("common.actions.save")}
        </Button>
      </div>
      <ConfirmDialog
        open={leaveDialog.open}
        title={t("common.unsaved.title")}
        message={t("ideas.form.leaveMessage")}
        confirmLabel={t("common.actions.leave")}
        cancelLabel={t("common.actions.stay")}
        onConfirm={leaveDialog.onConfirm}
        onCancel={leaveDialog.onCancel}
      />
    </div>
  );
}