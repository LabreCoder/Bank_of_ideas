import { useTranslation } from "react-i18next";
import { formatShortDate } from "../../utils/dateFormat";
import { Button, DateInput, IconButton, Input } from "../ui";
import { daysLate } from "./planningHelpers";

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

// One checklist item: text, due date on the right, edit and remove buttons, and editing
// in the row itself. The saved planning (PlanningDetailPanel) and the New planning form
// (PlanningFormPanel) use the same row, so an item looks and edits the same before and
// after the planning exists (user request of 2026-12-30). The checkbox only shows when
// `onToggle` is given: an item of a planning that doesn't exist yet can't be done.
export default function ChecklistItemRow({
  item,
  editing = false,
  editValue,
  onEditChange,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  onDelete,
  onToggle,
  toggleDisabled = false,
}) {
  const { t } = useTranslation();

  if (editing) {
    // Enter saves and Esc cancels in both fields. preventDefault keeps Enter from
    // submitting the New planning form the row sits in.
    const handleKeyDown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        onSaveEdit();
      } else if (e.key === "Escape") {
        onCancelEdit();
      }
    };
    return (
      <li className="flex items-center gap-2 px-3 py-2 text-sm">
        <div className="flex w-full flex-wrap items-center gap-2">
          <Input
            type="text"
            value={editValue.description}
            aria-label={t("planning.detail.itemDescription")}
            onChange={(e) => onEditChange({ ...editValue, description: e.target.value })}
            onKeyDown={handleKeyDown}
            autoFocus
            size="sm"
            fullWidth={false}
            className="min-w-[10rem] flex-1"
          />
          <DateInput
            value={editValue.due_date}
            aria-label={t("planning.detail.itemDueDate")}
            onChange={(e) => onEditChange({ ...editValue, due_date: e.target.value })}
            onKeyDown={handleKeyDown}
            size="sm"
            fullWidth={false}
          />
          <Button size="xs" onClick={onSaveEdit} disabled={!editValue.description.trim()} className="shrink-0">
            {t("common.actions.save")}
          </Button>
          <Button variant="muted" size="xs" onClick={onCancelEdit} className="shrink-0">
            {t("common.actions.cancel")}
          </Button>
        </div>
      </li>
    );
  }

  const done = Boolean(item.is_done);
  return (
    <li className="flex items-center gap-2 px-3 py-2 text-sm">
      {onToggle && (
        <input
          type="checkbox"
          checked={done}
          onChange={onToggle}
          aria-label={t("planning.detail.markItemDone", { name: item.description })}
          disabled={toggleDisabled}
          className="accent-accent-600"
        />
      )}
      <span className={`min-w-0 flex-1 [overflow-wrap:anywhere] ${done ? "text-ui-text-muted line-through" : ""}`}>
        {item.description}
      </span>
      {item.due_date && (
        <span
          className={`num shrink-0 text-xs ${
            !done && daysLate(item.due_date) > 0 ? "font-medium text-status-red-fg" : "text-ui-text-muted"
          }`}
        >
          {formatShortDate(item.due_date)}
        </span>
      )}
      <div className="flex shrink-0 gap-1">
        <IconButton label={t("planning.detail.editItem", { name: item.description })} tone="accent" size="sm" onClick={onStartEdit}>
          <PencilIcon />
        </IconButton>
        <IconButton label={t("planning.removeItemLabel", { name: item.description })} tone="danger" size="sm" onClick={onDelete}>
          <TrashIcon />
        </IconButton>
      </div>
    </li>
  );
}
