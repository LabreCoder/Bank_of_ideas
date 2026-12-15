import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useReportDirty } from "../../hooks/useReportDirty";
import ConfirmDialog from "../Default/ConfirmDialog";
import InUseNotice from "./InUseNotice";
import { ownersApi } from "../../services/owners";
import { useList, useListsStatus } from "../../services/queries";
import { Button, IconButton, Input, Label } from "../ui";
import { useToast } from "../../context/ToastContext";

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

// The server refuses with 409 for two reasons; only "still linked to one or more ideas" gets the
// notice with the shortcut. Its message comes in the language of the screen (decision L-3).
const IN_USE_BY_IDEAS = /one or more ideas|uma ou mais ideias/i;

// Admin-only tab (UC-21). Each owner shows whether it is linked to an account and
// how many ideas it has (UC-18). An owner linked to an account can't be deleted here:
// the lock is explained on screen and, if the API refuses, its message appears.
// onInvite(owner): "Invite as user" for owners without an account (opens Users).
export default function OwnersPanel({ onInvite, onDirtyChange }) {
  const { t } = useTranslation();
  const { notify } = useToast();
  // Cached list (services/queries.js), the same one used by Ideas and Planning.
  const [owners, setOwners, ownersQuery] = useList("owner");
  const { loading, loadError } = useListsStatus([ownersQuery], t("settings.owners.loadError"));
  const [actionError, setError] = useState(null);
  const error = actionError || loadError;
  // Owner the API refused to remove (409): shows the notice with the shortcut.
  const [blocked, setBlocked] = useState(null);

  const [newDraft, setNewDraft] = useState(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(EMPTY_DRAFT);

  // UX review (UX-18): a new owner being typed, or a renamed one not saved yet, is unsaved.
  const editingOriginal = owners.find((o) => o.id === editingId);
  useReportDirty(
    onDirtyChange,
    Boolean(newDraft.name.trim()) || Boolean(editingOriginal && editDraft.name !== (editingOriginal.name || ""))
  );

  const handleAdd = async () => {
    if (!newDraft.name.trim()) return;
    setError(null);
    setSaving(true);
    try {
      const created = await ownersApi.create({
        name: newDraft.name.trim(),
      });
      // Same order as the server (by name): doesn't "jump" on the next refresh.
      setOwners((prev) =>
        [...prev, { has_account: false, account_email: null, idea_count: 0, ...created }].sort((a, b) =>
          a.name.localeCompare(b.name)
        )
      );
      setNewDraft(EMPTY_DRAFT);
      notify({ message: t("settings.toast.ownerAdded") });
    } catch (err) {
      setError(err.message || t("settings.owners.addError"));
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
      notify({ message: t("settings.toast.ownerSaved") });
    } catch (err) {
      setError(err.message || t("settings.owners.updateError"));
    }
  };

  // D03: deletion only after confirming in the ConfirmDialog.
  const [pendingDelete, setPendingDelete] = useState(null);

  const handleDelete = async (owner) => {
    setError(null);
    setBlocked(null);
    try {
      await ownersApi.delete(owner.id);
      setOwners((prev) => prev.filter((o) => o.id !== owner.id));
      notify({ message: t("settings.toast.ownerDeleted") });
    } catch (err) {
      // 409 "…still linked to one or more ideas": notice with a shortcut to the ideas.
      // Another 409 (owner linked to an account, UC-21): the API message explains.
      if (err.status === 409 && IN_USE_BY_IDEAS.test(err.message || "")) setBlocked({ id: owner.id, name: owner.name });
      else if (err.status === 409) setError(err.message);
      else setError(err.message || t("settings.owners.removeError"));
    }
  };

  // "Linked to ana@example.com (deactivated)" / "No account".
  const accountText = (o) => {
    if (!o.has_account) return t("settings.owners.noAccount");
    const account = o.account_email || t("settings.owners.anAccount");
    return o.account_active === false
      ? t("settings.owners.linkedToDeactivated", { account })
      : t("settings.owners.linkedTo", { account });
  };

  return (
    <section className="panel" aria-labelledby="settings-owners-title" data-tour="owners-panel">
      <h3 id="settings-owners-title" className="panel-title">
        {t("settings.tabs.owners")} <small className="num">{owners.length}</small>
      </h3>

      <div className="p-4">
        {/* Creation form */}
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
            placeholder={t("settings.owners.namePlaceholder")}
            aria-label={t("settings.owners.nameLabel")}
          />
          <Button variant="primary" size="md" onClick={handleAdd} disabled={saving || !newDraft.name.trim()}>
            {saving ? t("settings.items.adding") : t("settings.owners.add")}
          </Button>
        </div>
        <p className="mt-2 text-xs text-ui-text-muted">{t("settings.owners.linkedNote")}</p>

        {error && (
          <p role="alert" className="mt-3 text-sm text-status-red-fg">
            {error}
          </p>
        )}

        <div className="mt-3">
          {blocked && <InUseNotice kind="owner" id={blocked.id} name={blocked.name} onDismiss={() => setBlocked(null)} />}
        </div>

        {loading ? (
          <p className="text-sm text-ui-text-muted">{t("settings.owners.loading")}</p>
        ) : owners.length === 0 ? (
          <p className="text-sm text-ui-text-muted">{t("settings.owners.empty")}</p>
        ) : (
          <ul className="divide-y divide-ui-border" data-tour="owners">
            {owners.map((o) => (
              <li key={o.id} className="py-2.5">
                {editingId === o.id ? (
                  <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                    <div>
                      <Label htmlFor={`owner-name-${o.id}`} size="sm">
                        {t("settings.fields.name")}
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
                        {t("common.actions.cancel")}
                      </Button>
                      <Button
                        variant="primary"
                        size="xs"
                        onClick={() => handleSaveEdit(o.id)}
                        disabled={!editDraft.name.trim()}
                      >
                        {t("common.actions.save")}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="break-words text-sm font-medium text-ui-text-primary">{o.name}</p>
                      <p className="text-xs text-ui-text-muted [overflow-wrap:anywhere]">
                        {accountText(o)}
                        {" · "}
                        {t("settings.items.ideaCount", { count: o.idea_count ?? 0 })}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-1">
                      {!o.has_account && onInvite && (
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={() => onInvite(o)}
                          aria-label={t("settings.owners.inviteLabel", { name: o.name })}
                        >
                          {t("settings.owners.invite")}
                        </Button>
                      )}
                      <IconButton label={t("settings.items.edit", { name: o.name })} tone="accent" size="md" onClick={() => startEditing(o)}>
                        <PencilIcon />
                      </IconButton>
                      {!o.has_account && (
                        <IconButton
                          label={
                            o.idea_count > 0
                              ? t("settings.items.inUseDelete", { name: o.name, count: o.idea_count })
                              : t("settings.items.remove", { name: o.name })
                          }
                          tone="danger"
                          size="md"
                          disabled={o.idea_count > 0}
                          onClick={() => setPendingDelete(o)}
                        >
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
        title={t("settings.owners.deleteTitle")}
        message={
          <Trans
            t={t}
            i18nKey="settings.owners.deleteMessage"
            components={{ name: <strong>{pendingDelete?.name}</strong> }}
          />
        }
        confirmLabel={t("settings.owners.deleteConfirm")}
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
