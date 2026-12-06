import { useMemo, useState } from "react";
import ConfirmDialog from "../Default/ConfirmDialog";
import InUseNotice from "./InUseNotice";
import CategoryColorPicker from "./CategoryColorPicker";
import { categoriesApi } from "../../services/categories";
import { useList, useListsStatus } from "../../services/queries";
import { useAuth } from "../../context/AuthContext";
import { buildCategoryColorMap, getCategoryColor } from "../../utils/categoryColors";
import { Button, IconButton, Input, Label } from "../ui";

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
const CATEGORIES_READ_ONLY_NOTE = "Categories are shared by everyone. Only admins can add or change them.";

export default function CategoriesPanel() {
  const { isAdmin } = useAuth();
  // Cached list (services/queries.js), the same one used by Ideas and Planning.
  const [categories, setCategories, categoriesQuery] = useList("category");
  const { loading, loadError } = useListsStatus([categoriesQuery], "It was not possible to load the categories.");
  const [actionError, setError] = useState(null);
  const error = actionError || loadError;
  // Category the API refused to remove (409): shows the notice with the shortcut.
  const [blocked, setBlocked] = useState(null);

  const [newDraft, setNewDraft] = useState(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(EMPTY_DRAFT);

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
    } catch (err) {
      setError(err.message || "It was not possible to add the category.");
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
    } catch (err) {
      setError(err.message || "It was not possible to update the category.");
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
    } catch (err) {
      // 409: some idea still uses this category.
      if (err.status === 409) setBlocked({ id: category.id, name: category.name });
      else setError(err.message || "It was not possible to remove the category.");
    }
  };

  return (
    <section className="panel" aria-labelledby="settings-categories-title" data-tour="categories">
      <h3 id="settings-categories-title" className="panel-title">
        Categories <small className="num">{categories.length}</small>
      </h3>

      <div className="p-4">
        {!isAdmin && (
          <p className="mb-3 rounded-md border border-ui-border bg-ui-surface-2 p-3 text-sm text-ui-text-secondary">
            {CATEGORIES_READ_ONLY_NOTE}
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
            placeholder="Category name..."
            aria-label="Category name"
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
            placeholder="Description (optional)..."
            aria-label="Category description"
          />
          <Button variant="primary" size="md" onClick={handleAdd} disabled={saving || !newDraft.name.trim()}>
            {saving ? "Adding..." : "+ Add category"}
          </Button>
        </div>
        <div className="mt-3">
          <CategoryColorPicker label="Color for the new category" value={newDraft.color} onChange={(color) => setNewDraft((d) => ({ ...d, color }))} />
        </div>
        <p className="mt-2 text-xs text-ui-text-muted">Description: up to {DESCRIPTION_MAX} characters. "Automatic" picks a color for you.</p>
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
          <p className="text-sm text-ui-text-muted">Loading categories...</p>
        ) : categories.length === 0 ? (
          <p className="text-sm text-ui-text-muted">No categories yet.</p>
        ) : (
          <ul className="divide-y divide-ui-border">
            {categories.map((c) => (
              <li key={c.id} className="py-2.5">
                {isAdmin && editingId === c.id ? (
                  <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] md:items-start">
                    <div>
                      <Label htmlFor={`cat-name-${c.id}`} size="sm">
                        Name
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
                        Description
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
                        placeholder="Description..."
                        size="sm"
                      />
                    </div>
                    <div className="flex gap-2 md:mt-5">
                      <Button variant="muted" size="xs" onClick={cancelEditing}>
                        Cancel
                      </Button>
                      <Button
                        variant="primary"
                        size="xs"
                        onClick={() => handleSaveEdit(c.id)}
                        disabled={!editDraft.name.trim()}
                      >
                        Save
                      </Button>
                    </div>
                    <div className="md:col-span-3">
                      <CategoryColorPicker
                        label="Color"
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
                        {c.description || "No description"}
                      </p>
                    </div>
                    {isAdmin && (
                      <div className="flex shrink-0 gap-1">
                        <IconButton label={`Edit ${c.name}`} tone="accent" size="md" onClick={() => startEditing(c)}>
                          <PencilIcon />
                        </IconButton>
                        <IconButton label={`Remove ${c.name}`} tone="danger" size="md" onClick={() => setPendingDelete(c)}>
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
        title="Delete this category?"
        message={
          <>
            <strong>{pendingDelete?.name}</strong> will be deleted. Categories still used by an idea cannot be deleted — change those ideas first. This cannot be
            undone.
          </>
        }
        confirmLabel="Delete category"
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
