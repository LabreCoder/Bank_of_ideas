import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button, ButtonLink, InactiveTag, Input, Label, Select, StageChip, StageMeter, Textarea } from "../ui";
import { ideasApi } from "../../services/ideas";
import { useDialogFocus } from "../../hooks/useDialogFocus";
import { formatShortDate, toLocalDate } from "../../utils/dateFormat";
import { useAuth } from "../../context/AuthContext";
import ConfirmDialog from "../Default/ConfirmDialog";

export const IDEA_DESCRIPTION_MAX = 200; // VARCHAR(200) no banco
export const IDEA_NAME_MAX = 200; // VARCHAR(200) no banco (migração Alembic 0002)

// Travas explicadas na tela (UC-15, UC-21): member não mantém owners nem categorias.
export const OWNER_LOCK_HINT = "Don't see the person? Owners are managed by admins. Ask an admin to add or rename a person.";
export const CATEGORY_LOCK_HINT = "Categories are shared by everyone. Only admins can add or change them.";

const SAVE_STATE_LABELS = {
  saving: { text: "Saving…", className: "text-ui-text-muted" },
  saved: { text: "Saved", className: "text-status-emerald-fg" },
  error: { text: "Not saved", className: "text-status-red-fg" },
};

// Linha do tempo da ideia (como no protótipo): criada → planning → produção → prazo/entrega.
function Timeline({ idea, planning, stage }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const steps = [
    { label: "Idea created", date: idea.created_at },
    { label: "Planning created", date: planning?.created_at },
    { label: "Production started", date: planning?.start_date },
    { label: stage === "shipped" ? "Shipped" : "Due", date: planning?.due_date },
  ];
  return (
    <ol className="space-y-2.5">
      {steps.map((s) => {
        const d = s.date ? toLocalDate(s.date) : null;
        const future = !d || d > today || (s.label === "Due" && stage !== "shipped");
        return (
          <li key={s.label} className="flex items-center gap-3 text-sm">
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 shrink-0 rounded-full border-2 ${future ? "border-ui-text-muted" : "border-ui-accent bg-ui-accent"}`}
            />
            <span className="min-w-0 flex-1 text-ui-text-secondary">
              {s.label}
              {!d && <span className="ml-1 text-xs text-ui-text-muted">· not set yet</span>}
            </span>
            <span className="num text-xs text-ui-text-muted">{d ? formatShortDate(s.date) : "—"}</span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Detalhe da ideia como gaveta lateral sobre a lista (Etapa 2, como no protótipo).
 * Modo leitura (acompanhar) com "Edit" para editar; a edição salva sozinha, com
 * a mesma validação de antes, e "Undo changes" desfaz o que mudou desde que abriu.
 * O checklist aparece resumido, com link para editar no Planning.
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
  const fieldId = useId();
  const { user, isAdmin } = useAuth();
  // Owner escolhido que tira a ideia da minha vista: espera a confirmação (UC-15).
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

  useEffect(() => {
    setName(idea.name);
    setDescription(idea.description || "");
    setCategoryId(idea.category?.id ?? "");
    setOwnerId(idea.owner.id);
  }, [idea]);

  useEffect(() => () => clearTimeout(savedTimer.current), []);

  // Esc fecha a gaveta.
  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    trapTab(e);
  };

  // Salva um campo; em erro, `revert` devolve o campo ao valor gravado.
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
      revert?.();
      setError(err.message || "It was not possible to update the idea.");
      return null;
    }
  };

  const handleNameBlur = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setName(idea.name);
      setError("The name can't be empty — the previous name was restored.");
      return;
    }
    if (trimmed !== idea.name) saveField({ name: trimmed }, () => setName(idea.name));
    else if (trimmed !== name) setName(trimmed);
  };

  const handleDescriptionBlur = () => {
    const trimmed = description.trim() || null;
    if (trimmed !== (idea.description || null)) {
      saveField({ description: trimmed }, () => setDescription(idea.description || ""));
    }
  };

  const handleCategoryChange = (value) => {
    setCategoryId(value);
    saveField({ category_id: value ? Number(value) : null }, () => setCategoryId(idea.category?.id ?? ""));
  };

  // Member que não criou a ideia só a vê por ser o owner: passar para outra
  // pessoa tira a ideia da vista dele, então confirma antes (UC-15).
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
    // Salvo: a ideia já não é visível para mim, volta para a lista de Ideas.
    if (updated) (onLostAccess ?? onClose)(updated);
  };

  // Owners de conta desativada não são oferecidos, exceto o owner atual da ideia.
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

  // Desfaz tudo o que mudou desde que a edição começou (grava os valores antigos).
  const undoChanges = () => {
    if (!snapshot) return;
    saveField(snapshot);
  };

  const handleToggle = async () => {
    const wasActive = idea.is_active;
    setNotice(null);
    const updated = await onToggleActive(idea);
    if (!updated) return;
    if (wasActive && !showInactive) {
      setNotice('Deactivated. It is now hidden from Ideas and the Dashboard — turn on "Show inactive" to find it again.');
    } else {
      setNotice(wasActive ? "Deactivated." : "Activated.");
    }
  };

  const items = planning?.checklist_items || [];
  const done = items.filter((i) => i.is_done).length;
  const next = items.find((i) => !i.is_done);

  return (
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
            {editing ? "Edit idea" : idea.name}
          </h2>
          <Button ref={closeRef} variant="secondary" size="sm" onClick={onClose} className="shrink-0">
            Close
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <StageChip stage={stage} status={planning?.status} />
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
              <Label htmlFor={`${fieldId}-name`}>Name</Label>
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
                <Label flush htmlFor={`${fieldId}-description`}>Description</Label>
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
                <Label htmlFor={`${fieldId}-category`}>Category</Label>
                <Select
                  id={`${fieldId}-category`}
                  value={categoryId}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  aria-describedby={isAdmin ? undefined : `${fieldId}-category-hint`}
                >
                  <option value="">No category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </Select>
                {!isAdmin && (
                  <p id={`${fieldId}-category-hint`} className="mt-1 text-xs text-ui-text-muted">
                    {CATEGORY_LOCK_HINT}
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor={`${fieldId}-owner`}>Owner</Label>
                <Select
                  id={`${fieldId}-owner`}
                  value={ownerId}
                  onChange={(e) => handleOwnerChange(e.target.value)}
                  aria-describedby={isAdmin ? undefined : `${fieldId}-owner-hint`}
                >
                  {ownerOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.account_active === false ? `${o.name} (deactivated)` : o.name}
                    </option>
                  ))}
                </Select>
                {!isAdmin && (
                  <p id={`${fieldId}-owner-hint`} className="mt-1 text-xs text-ui-text-muted">
                    {OWNER_LOCK_HINT}
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={() => setEditing(false)}>Done</Button>
              <Button variant="secondary" size="sm" onClick={undoChanges}>Undo changes</Button>
              {/* aria-live: leitores de tela anunciam "Saving…/Saved" */}
              <span role="status" aria-live="polite" className={`text-xs ${SAVE_STATE_LABELS[saveState]?.className ?? "text-ui-text-muted"}`}>
                {SAVE_STATE_LABELS[saveState]?.text ?? "Changes save automatically"}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className={`text-sm ${idea.description ? "text-ui-text-secondary" : "italic text-ui-text-muted"} [overflow-wrap:anywhere]`}>
              {idea.description || "No description yet."}
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ui-text-muted">
              <span>{idea.category ? idea.category.name : "No category"}</span>
              <span>Owner: {idea.owner.name}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={startEdit}>Edit</Button>
              <Button variant="secondary" size="sm" onClick={handleToggle}>
                {idea.is_active ? "Deactivate" : "Activate"}
              </Button>
              {planning ? (
                <ButtonLink variant="secondary" size="sm" to={`/planning/${planning.id}`}>Open planning →</ButtonLink>
              ) : !planningsLoaded ? null : idea.is_active ? (
                <ButtonLink variant="secondary" size="sm" to={`/planning/new?ideaId=${idea.id}`}>+ Create planning</ButtonLink>
              ) : null}
            </div>
            <p className="text-xs text-ui-text-muted">
              Ideas can't be deleted. Deactivate hides them from lists and the Dashboard.
              {!planning && !idea.is_active && planningsLoaded && " Activate the idea to create a planning for it."}
            </p>
          </div>
        )}

        {planning && (
          <section aria-labelledby={`${fieldId}-checklist`}>
            <h3 id={`${fieldId}-checklist`} className="mb-1.5 text-[15px] font-semibold text-ui-text-primary">
              Checklist <span className="num text-sm font-normal text-ui-text-muted">{done}/{items.length}</span>
            </h3>
            {next && <p className="mb-1.5 text-[13px] text-ui-text-secondary">Next: {next.description}</p>}
            <Link to={`/planning/${planning.id}`} className="text-[13px] font-medium text-ui-accent hover:underline">
              Edit checklist in Planning →
            </Link>
          </section>
        )}

        <section aria-labelledby={`${fieldId}-timeline`}>
          <h3 id={`${fieldId}-timeline`} className="mb-2.5 text-[15px] font-semibold text-ui-text-primary">Timeline</h3>
          <Timeline idea={idea} planning={planning} stage={stage} />
        </section>

        {/* Dentro da gaveta: cliques e Esc do diálogo não fecham a gaveta. */}
        <ConfirmDialog
          open={pendingOwnerId !== null}
          title="Change owner?"
          message="You won't be able to see this idea after this change. Continue?"
          confirmLabel="Continue"
          busy={changingOwner}
          onConfirm={confirmOwnerChange}
          onCancel={() => setPendingOwnerId(null)}
        />
      </aside>
    </div>
  );
}
