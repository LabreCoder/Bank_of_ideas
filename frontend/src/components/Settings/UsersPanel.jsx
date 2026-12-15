import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useReportDirty } from "../../hooks/useReportDirty";
import MoreMenu from "../ui/MoreMenu";
import ConfirmDialog from "../Default/ConfirmDialog";
import OneTimeLink from "./OneTimeLink";
import SecurityLog from "./SecurityLog";
import { useAuth } from "../../context/AuthContext";
import { usersApi } from "../../services/users";
import { useList, useListsStatus } from "../../services/queries";
import { accountStatusLabel } from "../../utils/labels";
import { Badge, Button, Input, Label, Select } from "../ui";
import { ACCOUNT_STATUS_TONES, formatDateTime, roleLabel } from "./accountFormat";
import { useToast } from "../../context/ToastContext";

// Settings → "Users", admin only (UC-02, UC-11, UC-12, UC-13, UC-14, UC-20;
// F7 in docs/accounts-and-login/04-phases-1b-1c-execution-log.md). The locks (last admin, your own
// account, account with data) belong to the server; here actions that don't apply
// don't even appear and, when the API refuses, its message goes to the row.

const EMPTY_INVITE = { email: "", role: "member", ownerMode: "new", ownerName: "", ownerId: "" };

function displayName(user, t) {
  return user?.name || user?.email || t("settings.users.thisUser");
}

function ownerOptionLabel(owner, t) {
  return `${owner.name} · ${t("settings.items.ideaCount", { count: owner.idea_count ?? 0 })}`;
}

// Message above a link shown once: kind "invite" (3 days) or "reset" (24 hours).
function linkMessage(kind, user, t) {
  const key = kind === "reset" ? "settings.users.resetLinkMessage" : "settings.users.inviteLinkMessage";
  return t(key, { name: displayName(user, t) });
}

// Confirmation texts (UC-12, UC-13, UC-20).
function confirmConfig(kind, user, t) {
  const name = displayName(user, t);
  switch (kind) {
    case "reset":
      return {
        title: t("settings.users.confirm.resetTitle"),
        message: t("settings.users.confirm.resetMessage", { name }),
        confirmLabel: t("settings.users.actions.reset"),
        tone: "primary",
      };
    case "invite-link":
      return {
        title: t("settings.users.confirm.inviteLinkTitle"),
        message: t("settings.users.confirm.inviteLinkMessage", { name }),
        confirmLabel: t("settings.users.actions.inviteLink"),
        tone: "primary",
      };
    case "deactivate":
      return {
        title: t("settings.users.confirm.deactivateTitle"),
        message: t("settings.users.confirm.deactivateMessage", { name }),
        confirmLabel: t("settings.users.actions.deactivate"),
        tone: "danger",
      };
    case "delete":
      return {
        title: t("settings.users.confirm.deleteTitle"),
        message: t("settings.users.confirm.deleteMessage", { name }),
        confirmLabel: t("settings.users.confirm.deleteConfirm"),
        tone: "danger",
      };
    case "anonymize":
      return {
        title: t("settings.users.confirm.anonymizeTitle"),
        message: t("settings.users.confirm.anonymizeMessage", { name, id: user.owner_id }),
        confirmLabel: t("settings.users.actions.anonymize"),
        tone: "danger",
      };
    default:
      return null;
  }
}

export default function UsersPanel({ inviteOwnerId = null, onInviteOpened, onDirtyChange }) {
  const { t } = useTranslation();
  const { notify } = useToast();
  const { user: me, refresh } = useAuth();

  // Cached lists (services/queries.js). Every action here already marks the lists
  // as stale (queryClient.js); the refetches below only wait for the new list
  // to arrive before releasing the row.
  const [users, setUsers, usersQuery] = useList("users");
  const [owners, , ownersQuery] = useList("owner");
  const { loading, loadError: error, refetch: refetchLists } = useListsStatus(
    [usersQuery, ownersQuery],
    t("settings.users.loadError")
  );

  // Convite
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteDraft, setInviteDraft] = useState(EMPTY_INVITE);
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState(null);

  // Link shown once: { where: "invite" | userId, link, kind: "invite" | "reset", user }
  // (the message is written when shown, so it follows the language).
  const [revealed, setRevealed] = useState(null);

  // Editing and per-row actions
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [rowError, setRowError] = useState(null); // { id, message }
  // UX review (UX-18): an invite being filled in, or a user edit with changes, is unsaved.
  const editingUser = users.find((u) => u.id === editingId);
  useReportDirty(
    onDirtyChange,
    (inviteOpen && Boolean(inviteDraft.email.trim() || inviteDraft.ownerName.trim())) ||
      Boolean(
        editingUser &&
          editDraft &&
          (editDraft.name !== (editingUser.name || "") ||
            editDraft.email !== editingUser.email ||
            editDraft.role !== editingUser.role ||
            editDraft.ownerId !== String(editingUser.owner_id))
      )
  );
  const [busyId, setBusyId] = useState(null);
  const [pending, setPending] = useState(null); // { kind, user }
  const [pendingBusy, setPendingBusy] = useState(false);

  const freeOwners = owners.filter((o) => !o.has_account);

  // Fetches both lists again without hiding the table (before: loadAll quiet).
  const loadAll = () => refetchLists();

  // The owners list only feeds the owner fields: if it fails, the previous one stays.
  const reloadOwners = () => ownersQuery.refetch({ cancelRefetch: false });

  // Owners → "Invite as user": opens the invite with the chosen owner already set.
  useEffect(() => {
    if (!inviteOwnerId) return;
    setInviteDraft({ ...EMPTY_INVITE, ownerMode: "existing", ownerId: String(inviteOwnerId) });
    setInviteError(null);
    setInviteOpen(true);
    onInviteOpened?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inviteOwnerId]);

  const replaceUser = (updated) => setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));

  // ------------------------------------------------------------ convite (UC-02)

  const inviteOwnerReady =
    inviteDraft.ownerMode === "new" ? Boolean(inviteDraft.ownerName.trim()) : Boolean(inviteDraft.ownerId);
  const canInvite = !inviting && inviteDraft.email.trim() && inviteOwnerReady;

  const handleInvite = async (event) => {
    event.preventDefault();
    if (!canInvite) return;
    setInviting(true);
    setInviteError(null);
    const payload = { email: inviteDraft.email.trim(), role: inviteDraft.role };
    if (inviteDraft.ownerMode === "new") payload.owner_name = inviteDraft.ownerName.trim();
    else payload.owner_id = Number(inviteDraft.ownerId);
    try {
      const { user, link } = await usersApi.invite(payload);
      // Same order as the server (by e-mail): doesn't "jump" on the next refresh.
      setUsers((prev) =>
        [...prev.filter((u) => u.id !== user.id), user].sort((a, b) =>
          a.email.toLowerCase().localeCompare(b.email.toLowerCase())
        )
      );
      setRevealed({ where: "invite", link, kind: "invite", user });
      setInviteDraft(EMPTY_INVITE);
      setInviteOpen(false);
      reloadOwners();
    } catch (err) {
      setInviteError(err.message || t("settings.users.inviteError"));
    } finally {
      setInviting(false);
    }
  };

  // ------------------------------------------------------------- editing (UC-11)

  const startEditing = (user) => {
    setRowError(null);
    setEditingId(user.id);
    setEditDraft({ name: user.name || "", email: user.email, role: user.role, ownerId: String(user.owner_id) });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditDraft(null);
  };

  const handleSaveEdit = async (user) => {
    const isSelf = user.id === me?.id;
    const ownerId = Number(editDraft.ownerId);
    const ownerChanged = ownerId !== user.owner_id;
    // When the owner changes, the displayed name becomes the new owner's; only send
    // "name" if the admin changed it after that (otherwise it would rename the new owner).
    const baseName = ownerChanged ? owners.find((o) => o.id === ownerId)?.name ?? "" : user.name || "";
    const payload = {};
    if (ownerChanged) payload.owner_id = ownerId;
    if (editDraft.name.trim() !== baseName) payload.name = editDraft.name.trim();
    if (!isSelf && editDraft.email.trim().toLowerCase() !== user.email.toLowerCase()) payload.email = editDraft.email.trim();
    if (!isSelf && editDraft.role !== user.role) payload.role = editDraft.role;
    if (Object.keys(payload).length === 0) {
      cancelEditing();
      return;
    }
    setSavingEdit(true);
    setRowError(null);
    try {
      const updated = await usersApi.update(user.id, payload);
      replaceUser(updated);
      cancelEditing();
      notify({ message: t("settings.toast.userSaved") });
      reloadOwners();
      if (isSelf) refresh().catch(() => {});
    } catch (err) {
      setRowError({ id: user.id, message: err.message || t("settings.users.saveError") });
    } finally {
      setSavingEdit(false);
    }
  };

  // ------------------------------------------------------ actions (UC-12/13/14/20)

  const runAction = async (kind, user) => {
    setRowError(null);
    setBusyId(user.id);
    try {
      switch (kind) {
        case "reset": {
          const { link } = await usersApi.resetLink(user.id);
          setRevealed({ where: user.id, link, kind: "reset", user });
          break;
        }
        case "invite-link": {
          const { link } = await usersApi.inviteLink(user.id);
          setRevealed({ where: user.id, link, kind: "invite", user });
          await loadAll();
          break;
        }
        case "unlock":
          replaceUser(await usersApi.unlock(user.id));
          break;
        case "deactivate":
          replaceUser(await usersApi.deactivate(user.id));
          reloadOwners();
          break;
        case "reactivate":
          replaceUser(await usersApi.reactivate(user.id));
          reloadOwners();
          break;
        case "delete":
          await usersApi.remove(user.id);
          await loadAll();
          break;
        case "anonymize":
          await usersApi.anonymize(user.id);
          await loadAll();
          break;
        default:
          break;
      }
    } catch (err) {
      setRowError({ id: user.id, message: err.message || t("settings.users.actionError") });
    } finally {
      setBusyId(null);
    }
  };

  const confirmPending = async () => {
    if (!pending) return;
    setPendingBusy(true);
    await runAction(pending.kind, pending.user);
    setPendingBusy(false);
    setPending(null);
  };

  const pendingConfig = pending ? confirmConfig(pending.kind, pending.user, t) : null;

  // ------------------------------------------------------------------- render

  const renderActions = (user) => {
    const isSelf = user.id === me?.id;
    const status = user.status;
    const invited = status === "Invited" || status === "Invitation expired";
    const deactivated = status === "Deactivated";
    const busy = busyId === user.id;
    const ask = (kind) => {
      setRowError(null);
      setPending({ kind, user });
    };
    // [id, label, onClick, shown]. UX review (UX-19): "Delete" is disabled for an account with
    // data (ideas or cycles), which the server would refuse after the confirmation.
    // UX review (UX-20): "Edit" and the action the account's state calls for (unlock, reactivate,
    // a new invitation link) stay visible; the rest goes into "More", with the destructive ones
    // in red. A row used to show up to six identical buttons, Edit right next to Delete.
    const visible = [
      ["edit", t("common.actions.edit"), () => startEditing(user), true],
      ["invite-link", t("settings.users.actions.inviteLink"), () => ask("invite-link"), invited],
      ["unlock", t("settings.users.actions.unlock"), () => runAction("unlock", user), status === "Locked"],
      ["reactivate", t("settings.users.actions.reactivate"), () => runAction("reactivate", user), deactivated],
    ].filter(([, , , shown]) => shown);
    const more = [
      { id: "reset", label: t("settings.users.actions.reset"), onClick: () => ask("reset"), shown: !isSelf && !invited && !deactivated },
      { id: "deactivate", label: t("settings.users.actions.deactivate"), onClick: () => ask("deactivate"), shown: !isSelf && !deactivated, danger: true },
      {
        id: "delete",
        label: t("common.actions.delete"),
        onClick: () => ask("delete"),
        shown: !isSelf,
        danger: true,
        disabled: Boolean(user.has_data),
        hint: user.has_data ? t("settings.users.hasDataDelete") : undefined,
      },
      { id: "anonymize", label: t("settings.users.actions.anonymize"), onClick: () => ask("anonymize"), shown: !isSelf, danger: true },
    ].filter((item) => item.shown);
    return (
      <div className="mt-2 flex flex-wrap gap-1.5">
        {visible.map(([id, label, onClick]) => (
          <Button
            key={id}
            variant="secondary"
            size="xs"
            onClick={onClick}
            disabled={busy}
            aria-label={t("settings.users.actionFor", { action: label, name: displayName(user, t) })}
          >
            {label}
          </Button>
        ))}
        <MoreMenu
          items={more}
          disabled={busy}
          ariaLabel={t("settings.users.moreFor", { name: displayName(user, t) })}
        />
      </div>
    );
  };

  const renderEditForm = (user) => {
    const isSelf = user.id === me?.id;
    const ownerChoices = owners.filter((o) => !o.has_account || o.id === user.owner_id);
    const currentOwnerMissing = !ownerChoices.some((o) => o.id === user.owner_id);
    const canSave = !savingEdit && editDraft.name.trim() && editDraft.email.trim();
    return (
      <form
        className="mt-3 grid gap-3 rounded-md border border-ui-border bg-ui-surface-2 p-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSave) handleSaveEdit(user);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") cancelEditing();
        }}
        noValidate
      >
        <div className="min-w-0">
          <Label htmlFor={`user-name-${user.id}`} size="sm">
            {t("settings.fields.name")}
          </Label>
          <Input
            id={`user-name-${user.id}`}
            size="sm"
            type="text"
            maxLength={200}
            value={editDraft.name}
            onChange={(e) => setEditDraft((d) => ({ ...d, name: e.target.value }))}
            autoFocus
          />
        </div>
        <div className="min-w-0">
          <Label htmlFor={`user-email-${user.id}`} size="sm">
            {t("settings.fields.email")}
          </Label>
          <Input
            id={`user-email-${user.id}`}
            size="sm"
            type="email"
            maxLength={320}
            value={editDraft.email}
            readOnly={isSelf}
            aria-describedby={isSelf ? `user-self-note-${user.id}` : undefined}
            onChange={(e) => setEditDraft((d) => ({ ...d, email: e.target.value }))}
          />
        </div>
        <div className="min-w-0">
          <Label htmlFor={`user-role-${user.id}`} size="sm">
            {t("settings.fields.role")}
          </Label>
          <Select
            id={`user-role-${user.id}`}
            size="sm"
            value={editDraft.role}
            disabled={isSelf}
            aria-describedby={isSelf ? `user-self-note-${user.id}` : undefined}
            onChange={(e) => setEditDraft((d) => ({ ...d, role: e.target.value }))}
          >
            <option value="member">{roleLabel("member")}</option>
            <option value="admin">{roleLabel("admin")}</option>
          </Select>
        </div>
        <div className="min-w-0">
          <Label htmlFor={`user-owner-${user.id}`} size="sm">
            {t("settings.users.linkedOwner")}
          </Label>
          <Select
            id={`user-owner-${user.id}`}
            size="sm"
            value={editDraft.ownerId}
            onChange={(e) => {
              const owner = owners.find((o) => String(o.id) === e.target.value);
              setEditDraft((d) => ({ ...d, ownerId: e.target.value, name: owner ? owner.name : d.name }));
            }}
          >
            {currentOwnerMissing && (
              <option value={String(user.owner_id)}>
                {t("settings.users.currentOption", { name: user.name || t("settings.users.currentOwner") })}
              </option>
            )}
            {ownerChoices.map((o) => (
              <option key={o.id} value={String(o.id)}>
                {o.id === user.owner_id ? t("settings.users.currentOption", { name: o.name }) : ownerOptionLabel(o, t)}
              </option>
            ))}
          </Select>
        </div>
        <p className="text-xs text-ui-text-muted sm:col-span-2">{t("settings.users.editHint")}</p>
        {isSelf && (
          <p id={`user-self-note-${user.id}`} className="text-xs text-ui-text-muted sm:col-span-2">
            {t("settings.users.editSelfNote")}
          </p>
        )}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          {/* UX review (UX-08): Cancel first, the action last, as in every other form. */}
          <Button variant="muted" size="xs" onClick={cancelEditing} disabled={savingEdit}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" variant="primary" size="xs" disabled={!canSave}>
            {savingEdit ? t("common.actions.saving") : t("common.actions.save")}
          </Button>
        </div>
      </form>
    );
  };

  const COLS = "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_5rem_9rem_10rem] lg:items-start lg:gap-3";

  const renderLink = () => (
    <OneTimeLink
      link={revealed.link}
      message={linkMessage(revealed.kind, revealed.user, t)}
      onDone={() => setRevealed(null)}
    />
  );

  return (
    <>
      <section className="panel" aria-labelledby="settings-users-title" data-tour="users">
        <h3 id="settings-users-title" className="panel-title">
          {t("settings.tabs.users")} <small className="num">{users.length}</small>
        </h3>

        <div className="p-4">
          {!inviteOpen && (
            <Button
              variant="primary"
              size="md"
              data-tour="invite-user"
              onClick={() => {
                setInviteError(null);
                setInviteOpen(true);
              }}
            >
              {t("settings.users.inviteButton")}
            </Button>
          )}

          {inviteOpen && (
            <form
              onSubmit={handleInvite}
              className="grid max-w-2xl gap-3 rounded-md border border-ui-border p-3 sm:grid-cols-2"
              aria-labelledby="invite-user-title"
              noValidate
            >
              <h4 id="invite-user-title" className="text-sm font-semibold text-ui-text-primary sm:col-span-2">
                {t("settings.users.inviteTitle")}
              </h4>
              <div className="min-w-0">
                <Label htmlFor="invite-email">{t("settings.fields.email")}</Label>
                <Input
                  id="invite-email"
                  type="email"
                  maxLength={320}
                  autoComplete="off"
                  value={inviteDraft.email}
                  onChange={(e) => setInviteDraft((d) => ({ ...d, email: e.target.value }))}
                  autoFocus
                />
              </div>
              <div className="min-w-0">
                <Label htmlFor="invite-role">{t("settings.fields.role")}</Label>
                <Select
                  id="invite-role"
                  value={inviteDraft.role}
                  onChange={(e) => setInviteDraft((d) => ({ ...d, role: e.target.value }))}
                >
                  <option value="member">{roleLabel("member")}</option>
                  <option value="admin">{roleLabel("admin")}</option>
                </Select>
              </div>
              <fieldset className="min-w-0 sm:col-span-2">
                <legend className="mb-1 block text-sm font-medium text-ui-text-secondary">{t("settings.fields.owner")}</legend>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ui-text-primary">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="radio"
                      name="invite-owner-mode"
                      value="new"
                      checked={inviteDraft.ownerMode === "new"}
                      onChange={() => setInviteDraft((d) => ({ ...d, ownerMode: "new" }))}
                    />
                    {t("settings.users.newOwner")}
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="radio"
                      name="invite-owner-mode"
                      value="existing"
                      checked={inviteDraft.ownerMode === "existing"}
                      disabled={freeOwners.length === 0}
                      onChange={() => setInviteDraft((d) => ({ ...d, ownerMode: "existing" }))}
                    />
                    {t("settings.users.existingOwner")}
                  </label>
                </div>
                <div className="mt-2">
                  {inviteDraft.ownerMode === "new" ? (
                    <>
                      <Label htmlFor="invite-owner-name" size="sm">
                        {t("settings.fields.name")}
                      </Label>
                      <Input
                        id="invite-owner-name"
                        type="text"
                        maxLength={200}
                        value={inviteDraft.ownerName}
                        onChange={(e) => setInviteDraft((d) => ({ ...d, ownerName: e.target.value }))}
                      />
                    </>
                  ) : (
                    <>
                      <Label htmlFor="invite-owner-id" size="sm">
                        {t("settings.users.ownerWithoutAccount")}
                      </Label>
                      <Select
                        id="invite-owner-id"
                        value={inviteDraft.ownerId}
                        onChange={(e) => setInviteDraft((d) => ({ ...d, ownerId: e.target.value }))}
                      >
                        <option value="">{t("settings.users.chooseOwner")}</option>
                        {freeOwners.map((o) => (
                          <option key={o.id} value={String(o.id)}>
                            {ownerOptionLabel(o, t)}
                          </option>
                        ))}
                      </Select>
                    </>
                  )}
                </div>
                <p className="mt-1 text-xs text-ui-text-muted">
                  {freeOwners.length === 0 ? t("settings.users.allOwnersHaveAccount") : t("settings.users.linkHint")}
                </p>
              </fieldset>
              {inviteError && (
                <p role="alert" className="text-sm text-status-red-fg [overflow-wrap:anywhere] sm:col-span-2">
                  {inviteError}
                </p>
              )}
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <Button type="submit" variant="primary" size="md" disabled={!canInvite}>
                  {inviting ? t("settings.users.inviting") : t("settings.users.inviteTitle")}
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    setInviteOpen(false);
                    setInviteDraft(EMPTY_INVITE);
                    setInviteError(null);
                  }}
                  disabled={inviting}
                >
                  {t("common.actions.cancel")}
                </Button>
              </div>
            </form>
          )}

          {revealed?.where === "invite" && <div className="mt-3 max-w-2xl">{renderLink()}</div>}

          {error && (
            <p role="alert" className="mt-3 text-sm text-status-red-fg">
              {error}
            </p>
          )}

          {loading ? (
            <p className="mt-4 text-sm text-ui-text-muted">{t("settings.users.loading")}</p>
          ) : users.length === 0 ? (
            <p className="mt-4 text-sm text-ui-text-muted">{t("settings.users.empty")}</p>
          ) : (
            <div className="mt-4">
              <div
                aria-hidden="true"
                className={`hidden border-b border-ui-border pb-2 text-xs font-medium uppercase tracking-wide text-ui-text-muted ${COLS}`}
              >
                <span>{t("settings.fields.name")}</span>
                <span>{t("settings.fields.email")}</span>
                <span>{t("settings.fields.role")}</span>
                <span>{t("settings.users.status")}</span>
                <span>{t("settings.users.lastSignIn")}</span>
              </div>
              <ul className="divide-y divide-ui-border">
                {users.map((u) => {
                  const isSelf = u.id === me?.id;
                  return (
                    <li key={u.id} className="min-w-0 py-3">
                      <div className={`min-w-0 ${COLS}`}>
                        <p className="min-w-0 text-sm font-medium text-ui-text-primary [overflow-wrap:anywhere]">
                          {u.name || "—"}
                          {isSelf && <span className="ml-1.5 text-xs font-normal text-ui-text-muted">{t("settings.users.you")}</span>}
                        </p>
                        <p className="min-w-0 text-sm text-ui-text-secondary [overflow-wrap:anywhere]">
                          <span className="sr-only">{t("settings.users.cell.email")} </span>
                          {u.email}
                        </p>
                        <p className="mt-1 text-sm text-ui-text-secondary lg:mt-0">
                          <span className="text-ui-text-muted lg:sr-only">{t("settings.users.cell.role")} </span>
                          {roleLabel(u.role)}
                        </p>
                        <p className="mt-1 text-sm lg:mt-0">
                          <span className="text-ui-text-muted lg:sr-only">{t("settings.users.cell.status")} </span>
                          <Badge toneClass={ACCOUNT_STATUS_TONES[u.status]} className="whitespace-nowrap">
                            {accountStatusLabel(u.status)}
                          </Badge>
                        </p>
                        <p className="mt-1 text-sm text-ui-text-secondary lg:mt-0">
                          <span className="text-ui-text-muted lg:sr-only">{t("settings.users.cell.lastSignIn")} </span>
                          {formatDateTime(u.last_login_at)}
                        </p>
                      </div>

                      {editingId === u.id ? renderEditForm(u) : renderActions(u)}

                      {isSelf && editingId !== u.id && (
                        <p className="mt-2 text-xs text-ui-text-muted">{t("settings.users.selfNote")}</p>
                      )}

                      {rowError?.id === u.id && (
                        <p role="alert" className="mt-2 text-sm text-status-red-fg [overflow-wrap:anywhere]">
                          {rowError.message}
                        </p>
                      )}

                      {revealed?.where === u.id && <div className="mt-3 max-w-2xl">{renderLink()}</div>}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </section>

      <SecurityLog />

      <ConfirmDialog
        open={Boolean(pendingConfig)}
        title={pendingConfig?.title}
        message={pendingConfig?.message}
        confirmLabel={pendingConfig?.confirmLabel}
        tone={pendingConfig?.tone}
        busy={pendingBusy}
        onConfirm={confirmPending}
        onCancel={() => setPending(null)}
      />
    </>
  );
}
