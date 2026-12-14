import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { cycleApi } from "../../services/cycle";
import DetailModal from "../Default/DetailModal";
import { Button, DateInput, Input, Label, Textarea } from "../ui";

export default function CycleFormModal({ onClose, onCreated }) {
  const { t } = useTranslation();
  const fieldId = useId(); // D10: links <label htmlFor> to the fields
  const [form, setForm] = useState({
    name: "",
    description: "",
    start_date: "",
    due_date: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const titleId = useId();
  // D03: closing with something filled in asks for confirmation.
  const dirty = Object.values(form).some((value) => String(value).trim() !== "");

  // UX review (UX-17): an end before the start is caught next to the field, before "Create cycle".
  const dateError =
    form.start_date && form.due_date && form.due_date < form.start_date ? t("validation.endBeforeStart") : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.start_date) {
      setError(t("cycles.form.required"));
      return;
    }
    if (dateError) return;

    setSaving(true);
    setError(null);

    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        start_date: form.start_date,
        due_date: form.due_date || null,
      };
      const created = await cycleApi.create(payload);
      onCreated(created);
    } catch (err) {
      setError(err.message || t("cycles.form.createError"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <DetailModal onClose={onClose} labelledBy={titleId} dirty={dirty}>
        <h3 id={titleId} className="text-lg font-semibold mb-4">{t("cycles.form.title")}</h3>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <Label required htmlFor={`${fieldId}-name`}>{t("cycles.form.name")}</Label>
            <Input id={`${fieldId}-name`}
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder={t("cycles.form.namePlaceholder")}
            />
          </div>

          <div>
            <Label htmlFor={`${fieldId}-description`}>{t("cycles.form.description")}</Label>
            <Textarea id={`${fieldId}-description`}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={3}
              placeholder={t("cycles.form.descriptionPlaceholder")}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label required htmlFor={`${fieldId}-start-date`}>{t("cycles.form.startDate")}</Label>
              <DateInput id={`${fieldId}-start-date`}
                value={form.start_date}
                onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
              />
            </div>

            <div>
              <Label htmlFor={`${fieldId}-due-date`}>{t("cycles.form.dueDate")}</Label>
              <DateInput id={`${fieldId}-due-date`}
                value={form.due_date}
                min={form.start_date || undefined}
                error={dateError}
                onChange={(e) => setForm((f) => ({ ...f, due_date: e.target.value }))}
              />
            </div>
          </div>

          {error && <p className="text-sm text-status-red-fg">{error}</p>}

          <div className="flex justify-end gap-2 mt-2">
            <Button variant="ghost" onClick={onClose}>
              {t("common.actions.cancel")}
            </Button>
            <Button type="submit" disabled={saving || Boolean(dateError)}>
              {saving ? t("common.actions.saving") : t("cycles.form.submit")}
            </Button>
          </div>
        </form>
    </DetailModal>
  );
}