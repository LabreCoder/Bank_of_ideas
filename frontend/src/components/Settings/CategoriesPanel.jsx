import { useMemo, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useReportDirty } from "../../hooks/useReportDirty";
import ConfirmDialog from "../Default/ConfirmDialog";
import InUseNotice from "./InUseNotice";
import CategoryColorPicker from "./CategoryColorPicker";
import { categoriesApi } from "../../services/categories";
import { useList, useListsStatus } from "../../services/queries";
import { useAuth } from "../../context/AuthContext";
import { buildCategoryColorMap, getCategoryColor } from "../../utils/categoryColors";
import { Button, IconButton, Input, Label } from "../ui";
import { useToast } from "../../context/ToastContext";

const EMPTY_DRAFT = { name: "", description: "", color: null };
const DESCRIPTION_MAX = 200;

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

// UC-21: categories are shared; only admin creates, edits and removes. For a
// member the panel is read-only, with the lock explained on screen.
export default function CategoriesPanel({ onDirtyChange }) {
  const { t } = useTranslation();
  const { notify } = useToast();
  const { isAdmin } = useAuth();
  // Cached list (services/queries.js), the same one used by Ideas and Planning.
  const [categories, setCategories, categoriesQuery] = useList("category");
  const { loading, loadError } = useListsStatus([categoriesQuery], t("settings.categories.loadError"));
  const [actionError, setError] = useState(null);
  const error = actionError || loadError;
  // Category the API refused to remove (409): shows the notice with the shortcut.
  const [blocked, setBlocked] = useState(null);

  const [newDraft, setNewDraft] = useState(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(EMPTY_DRAFT);

  // UX review (UX-18): a new category being typed, or an edit with changes, is unsaved.
  const editingOriginal = categories.find((c) => c.id === editingId);
  useReportDirty(
    onDirtyChange,
    Boolean(newDraft.name.trim() || newDraft.description.trim()) ||
      Boolean(
        editingOriginal &&
          (editDraft.name !== editingOriginal.name ||
            editDraft.description !== (editingOriginal.description || "") ||
            (editDraft.color || null) !== (editingOriginal.color || null))
      )
  );

  // Color chosen by the user, or the automatic one (position in the full list), same as the Dashboard.
  const colorMap = useMemo(() => buildCategoryColorMap(categories), [categories]);

  const handleAdd = async () => {
    if (!newDraft.name.trim()) return;
    setError(null);
    setSaving(true);
    try {
      const created = await categoriesApi.create({
        name: newDraft.name.trim(),
        description: newDraft.description.trim() || null,
        color: newDraft.color,
      });
      // Same order as the server (by id): the new one goes to the end and doesn't "jump"
      // when the list is refreshed right after.
      setCategories((prev) => [...prev, created]);
      setNewDraft(EMPTY_DRAFT);
      notify({ message: t("settings.toast.categoryAdded") });
    } catch (err) {
      setError(err.message || t("settings.categories.addError"));
    } finally {
      setSaving(false);
    }
  };

  const startEditing = (category) => {
    setEditingId(category.id);
    setEditDraft({ name: category.name, description: category.description || "", color: category.color || null });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditDraft(EMPTY_DRAFT);
  };

  const handleSaveEdit = async (id) => {
    if (!editDraft.name.trim()) return;
    setError(null);
    try {
      const updated = await categoriesApi.update(id, {
        name: editDraft.name.trim(),
        description: editDraft.description.trim() || null,
        color: editDraft.color,
      });
      setCategories((prev) => prev.map((c) => (c.id === id ? updated : c)));
      cancelEditing();
      notify({ message: t("settings.toast.categorySaved") });
    } catch (err) {
      setError(err.message || t("settings.categories.updateError"));
    }
  };

  // D03: deletion only after confirming in the ConfirmDialog.
  const [pendingDelete, setPendingDelete] = useState(null);

  const handleDelete = async (category) => {
    setError(null);
    setBlocked(null);
    try {
      await categoriesApi.delete(category.id);
      setCategories((prev) => prev.filter((c) => c.id !== category.id));
      notify({ message: t("settings.toast.categoryDeleted") });
    } catch (err) {
      // 409: some idea still uses this category.
      if (err.status === 409) setBlocked({ id: category.id, name: category.name });
      else setError(err.message || t("settings.categories.removeError"));
    }
  };

  return (
    <section className="panel" aria-labelledby="settings-categories-title" data-tour="categories">
      <h3 id="settings-categories-title" className="panel-title">
        {t("settings.tabs.categories")} <small className="num">{categories.length}</small>
      </h3>

      <div className="p-4">
        {!isAdmin && (
          <p className="mb-3 rounded-md border border-ui-border bg-ui-surface-2 p-3 text-sm text-ui-text-secondary">
            {t("settings.categories.readOnlyNote")}
          </p>
        )}

        {/* Creation form (admin only) */}
        {isAdmin && (
        <div data-tour="category-add">
        <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] md:items-center">
          <Input
            type="text"
            value={newDraft.name}
            onChange={(e) => setNewDraft((d) => ({ ...d, name: e.target.value }))}
            placeholder={t("settings.categories.namePlaceholder")}
            aria-label={t("settings.categories.nameLabel")}
          />
          <Input
            type="text"
            value={newDraft.description}
            maxLength={DESCRIPTION_MAX}
            onChange={(e) => setNewDraft((d) => ({ ...d, description: e.target.value }))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder={t("settings.categories.descriptionPlaceholder")}
            aria-label={t("settings.categories.descriptionLabel")}
          />
          <Button variant="primary" size="md" onClick={handleAdd} disabled={saving || !newDraft.name.trim()}>
            {saving ? t("settings.items.adding") : t("settings.categories.add")}
          </Button>
        </div>
        <div className="mt-3">
          <CategoryColorPicker label={t("settings.categories.newColor")} value={newDraft.color} onChange={(color) => setNewDraft((d) => ({ ...d, color }))} />
        </div>
        <p className="mt-2 text-xs text-ui-text-muted">{t("settings.categories.hint", { max: DESCRIPTION_MAX })}</p>
        </div>
        )}

        {error && (
          <p role="alert" className="mt-3 text-sm text-status-red-fg">
            {error}
          </p>
        )}

        <div className="mt-3">
          {blocked && <InUseNotice kind="category" id={blocked.id} name={blocked.name} onDismiss={() => setBlocked(null)} />}
        </div>

        {loading ? (
          <p className="text-sm text-ui-text-muted">{t("settings.categories.loading")}</p>
        ) : categories.length === 0 ? (
          <p className="text-sm text-ui-text-muted">{t("settings.categories.empty")}</p>
        ) : (
          <ul className="divide-y divide-ui-border">
            {categories.map((c) => (
              <li key={c.id} className="py-2.5">
                {isAdmin && editingId === c.id ? (
                  <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] md:items-start">
                    <div>
                      <Label htmlFor={`cat-name-${c.id}`} size="sm">
                        {t("settings.fields.name")}
                      </Label>
                      <Input
                        id={`cat-name-${c.id}`}
                        type="text"
                        value={editDraft.name}
                        onChange={(e) => setEditDraft((d) => ({ ...d, name: e.target.value }))}
                        autoFocus
                        size="sm"
                        className="font-medium"
                      />
                    </div>
                    <div>
                      <Label htmlFor={`cat-desc-${c.id}`} size="sm">
                        {t("settings.fields.description")}
                      </Label>
                      <Input
                        id={`cat-desc-${c.id}`}
                        type="text"
                        value={editDraft.description}
                        maxLength={DESCRIPTION_MAX}
                        onChange={(e) => setEditDraft((d) => ({ ...d, description: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") cancelEditing();
                        }}
                        placeholder={t("settings.categories.editDescriptionPlaceholder")}
                        size="sm"
                      />
                    </div>
                    <div className="flex gap-2 md:mt-5">
                      <Button variant="muted" size="xs" onClick={cancelEditing}>
                        {t("common.actions.cancel")}
                      </Button>
                      <Button
                        variant="primary"
                        size="xs"
                        onClick={() => handleSaveEdit(c.id)}
                        disabled={!editDraft.name.trim()}
                      >
                        {t("common.actions.save")}
                      </Button>
                    </div>
                    <div className="md:col-span-3">
                      <CategoryColorPicker
                        label={t("settings.fields.color")}
                        value={editDraft.color}
                        autoColor={getCategoryColor(colorMap, c.id)}
                        onChange={(color) => setEditDraft((d) => ({ ...d, color }))}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: getCategoryColor(colorMap, c.id) }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-medium text-ui-text-primary">{c.name}</p>
                      <p
                        className={`break-words text-xs ${
                          c.description ? "text-ui-text-muted" : "italic text-ui-text-muted/70"
                        }`}
                      >
                        {c.description || t("settings.categories.noDescription")}
                      </p>
                      {/* UX review (UX-19): admins see how many ideas use it (the reason the trash is off). */}
                      {isAdmin && c.idea_count != null && (
                        <p className="num text-xs text-ui-text-muted">{t("settings.items.ideaCount", { count: c.idea_count })}</p>
                      )}
                    </div>
                    {isAdmin && (
                      <div className="flex shrink-0 gap-1">
                        <IconButton label={t("settings.items.edit", { name: c.name })} tone="accent" size="md" onClick={() => startEditing(c)}>
                          <PencilIcon />
                        </IconButton>
                        <IconButton
                          label={
                            c.idea_count > 0
                              ? t("settings.items.inUseDelete", { name: c.name, count: c.idea_count })
                              : t("settings.items.remove", { name: c.name })
                          }
                          tone="danger"
                          size="md"
                          disabled={c.idea_count > 0}
                          onClick={() => setPendingDelete(c)}
                        >
                          <TrashIcon />
                        </IconButton>
                      </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={t("settings.categories.deleteTitle")}
        message={
          <Trans
            t={t}
            i18nKey="settings.categories.deleteMessage"
            components={{ name: <strong>{pendingDelete?.name}</strong> }}
          />
        }
        confirmLabel={t("settings.categories.deleteConfirm")}
        onConfirm={() => {
          const category = pendingDelete;
          setPendingDelete(null);
          handleDelete(category);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </section>
  );
}
