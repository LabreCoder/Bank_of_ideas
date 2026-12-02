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

function ideaCountLabel(count = 0) {
  return count === 1 ? "1 idea" : `${count} ideas`;
}

// Aba só de admin (UC-21). Cada owner mostra se está ligado a uma conta e
// quantas ideias tem (UC-18). Owner ligado a conta não se exclui por aqui:
// a trava é explicada na tela e, se a API recusar, a mensagem dela aparece.
// onInvite(owner): "Invite as user" para owners sem conta (abre Users).
export default function OwnersPanel({ onInvite }) {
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
      setOwners((prev) => [{ has_account: false, account_email: null, idea_count: 0, ...created }, ...prev]);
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
      setOwners((prev) => prev.map((o) => (o.id === id ? { ...o, ...updated } : o)));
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
      // 409 "…still linked to one or more ideas": aviso com atalho para as ideias.
      // Outro 409 (owner ligado a uma conta, UC-21): a mensagem da API explica.
      if (err.status === 409 && /one or more ideas/i.test(err.message || "")) setBlocked({ id: owner.id, name: owner.name });
      else if (err.status === 409) setError(err.message);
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
        <p className="mt-2 text-xs text-ui-text-muted">
          Owners linked to an account can&apos;t be deleted here. Delete that account first in Users, or rename the owner
          instead.
        </p>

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
          <ul className="divide-y divide-ui-border" data-tour="owners">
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
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="break-words text-sm font-medium text-ui-text-primary">{o.name}</p>
                      <p className="text-xs text-ui-text-muted [overflow-wrap:anywhere]">
                        {o.has_account
                          ? `Linked to ${o.account_email || "an account"}${o.account_active === false ? " (deactivated)" : ""}`
                          : "No account"}
                        {" · "}
                        {ideaCountLabel(o.idea_count)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-1">
                      {!o.has_account && onInvite && (
                        <Button variant="secondary" size="xs" onClick={() => onInvite(o)} aria-label={`Invite ${o.name} as user`}>
                          Invite as user
                        </Button>
                      )}
                      <IconButton label={`Edit ${o.name}`} tone="accent" size="md" onClick={() => startEditing(o)}>
                        <PencilIcon />
                      </IconButton>
                      {!o.has_account && (
                        <IconButton label={`Remove ${o.name}`} tone="danger" size="md" onClick={() => setPendingDelete(o)}>
                          <TrashIcon />
                        </IconButton>
                      )}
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
