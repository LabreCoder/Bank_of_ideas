import { useEffect, useState } from "react";
import ConfirmDialog from "../Default/ConfirmDialog";
import InUseNotice from "./InUseNotice";
import { ownersApi } from "../../services/owners";
import { Button, IconButton, Input, Label } from "../ui";

const EMPTY_DRAFT = { name: "" };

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

export default function OwnersPanel() {
  const [owners, setOwners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Owner que a API recusou remover (409): mostra o aviso com o atalho.
  const [blocked, setBlocked] = useState(null);

  const [newDraft, setNewDraft] = useState(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(EMPTY_DRAFT);

  const loadOwners = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await ownersApi.list();
      setOwners(data);
    } catch (err) {
      setError(err.message || "It was not possible to load the owners.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOwners();
  }, []);

  const handleAdd = async () => {
    if (!newDraft.name.trim()) return;
    setError(null);
    setSaving(true);
    try {
      const created = await ownersApi.create({
        name: newDraft.name.trim(),
      });
      setOwners((prev) => [created, ...prev]);
      setNewDraft(EMPTY_DRAFT);
    } catch (err) {
      setError(err.message || "It was not possible to add the owner.");
    } finally {
      setSaving(false);
    }
  };

  const startEditing = (owner) => {
    setEditingId(owner.id);
    setEditDraft({ name: owner.name || "" });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditDraft(EMPTY_DRAFT);
  };

  const handleSaveEdit = async (id) => {
    if (!editDraft.name.trim()) return;
    setError(null);
    try {
      const updated = await ownersApi.update(id, {
        name: editDraft.name.trim(),
      });
      setOwners((prev) => prev.map((o) => (o.id === id ? updated : o)));
      cancelEditing();
    } catch (err) {
      setError(err.message || "It was not possible to update the owner.");
    }
  };

  // D03: exclusão só depois de confirmar no ConfirmDialog.
  const [pendingDelete, setPendingDelete] = useState(null);

  const handleDelete = async (owner) => {
    setError(null);
    setBlocked(null);
    try {
      await ownersApi.delete(owner.id);
      setOwners((prev) => prev.filter((o) => o.id !== owner.id));
    } catch (err) {
      // 409: alguma ideia ainda tem esse owner.
      if (err.status === 409) setBlocked({ id: owner.id, name: owner.name });
      else setError(err.message || "It was not possible to remove the owner.");
    }
  };

  return (
    <section className="panel" aria-labelledby="settings-owners-title">
      <h3 id="settings-owners-title" className="panel-title">
        Owners <small className="num">{owners.length}</small>
      </h3>

      <div className="p-4">
        {/* Formulário de criação */}
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <Input
            type="text"
            value={newDraft.name}
            onChange={(e) => setNewDraft((d) => ({ ...d, name: e.target.value }))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder="Owner name..."
            aria-label="Owner name"
          />
          <Button variant="primary" size="md" onClick={handleAdd} disabled={saving || !newDraft.name.trim()}>
            {saving ? "Adding..." : "+ Add owner"}
          </Button>
        </div>

        {error && (
          <p role="alert" className="mt-3 text-sm text-status-red-fg">
            {error}
          </p>
        )}

        <div className="mt-3">
          {blocked && <InUseNotice kind="owner" id={blocked.id} name={blocked.name} onDismiss={() => setBlocked(null)} />}
        </div>

        {loading ? (
          <p className="text-sm text-ui-text-muted">Loading owners...</p>
        ) : owners.length === 0 ? (
          <p className="text-sm text-ui-text-muted">No owners yet.</p>
        ) : (
          <ul className="divide-y divide-ui-border">
            {owners.map((o) => (
              <li key={o.id} className="py-2.5">
                {editingId === o.id ? (
                  <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                    <div>
                      <Label htmlFor={`owner-name-${o.id}`} size="sm">
                        Name
                      </Label>
                      <Input
                        id={`owner-name-${o.id}`}
                        type="text"
                        value={editDraft.name}
                        onChange={(e) => setEditDraft((d) => ({ ...d, name: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") cancelEditing();
                        }}
                        autoFocus
                        size="sm"
                        className="font-medium"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button variant="muted" size="xs" onClick={cancelEditing}>
                        Cancel
                      </Button>
                      <Button
                        variant="primary"
                        size="xs"
                        onClick={() => handleSaveEdit(o.id)}
                        disabled={!editDraft.name.trim()}
                      >
                        Save
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <p className="min-w-0 flex-1 break-words text-sm font-medium text-ui-text-primary">{o.name}</p>
                    <div className="flex shrink-0 gap-1">
                      <IconButton label={`Edit ${o.name}`} tone="accent" size="md" onClick={() => startEditing(o)}>
                        <PencilIcon />
                      </IconButton>
                      <IconButton label={`Remove ${o.name}`} tone="danger" size="md" onClick={() => setPendingDelete(o)}>
                        <TrashIcon />
                      </IconButton>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this owner?"
        message={
          <>
            <strong>{pendingDelete?.name}</strong> will be deleted. Owners still assigned to an idea cannot be deleted — reassign those ideas first. This cannot be
            undone.
          </>
        }
        confirmLabel="Delete owner"
        onConfirm={() => {
          const owner = pendingDelete;
          setPendingDelete(null);
          handleDelete(owner);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </section>
  );
}
