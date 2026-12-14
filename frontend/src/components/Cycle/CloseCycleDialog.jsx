import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import DetailModal from "../Default/DetailModal";
import { Button, Label, Select } from "../ui";
import { cycleApi } from "../../services/cycle";
import { planningApi } from "../../services/planning";

// "Close cycle" (UX review Phase 3, chosen by the user on 2026-12-14): a cycle whose end date has
// passed still holds unfinished plannings. This asks what to do with them, all at once:
// - move them to another cycle (unbind here, bind there, accepting the date that cycle proposes);
// - take them out of this cycle (they stay plannings, without this cycle);
// - mark them completed.
// It uses the existing API, one call per planning, and reports what worked and what didn't
// (e.g. the other cycle's dates don't fit a planning).
//
// unfinished: the cycle's plannings not completed or cancelled. targets: cycles they can move to.
export default function CloseCycleDialog({ cycle, unfinished, targets, planningName, onClose, onDone }) {
  const { t } = useTranslation();
  const titleId = useId();
  const fieldId = useId();
  const [choice, setChoice] = useState(targets.length > 0 ? "move" : "remove");
  const [targetId, setTargetId] = useState(targets[0] ? String(targets[0].id) : "");
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    const failed = [];
    let lastCycle = null;
    for (const p of unfinished) {
      try {
        if (choice === "complete") {
          await planningApi.update(p.id, { status: "Completed" });
        } else {
          lastCycle = await cycleApi.unbindPlanning(cycle.id, p.id);
          if (choice === "move") await cycleApi.bindPlanning(Number(targetId), p.id, true);
        }
      } catch (err) {
        failed.push({ name: planningName(p), message: err.message });
      }
    }
    // The cycle as the server now has it (completed plannings change its status and progress).
    const updated = await cycleApi.getById(cycle.id).catch(() => lastCycle);
    setBusy(false);
    onDone({ updated, failed, choice, target: targets.find((c) => String(c.id) === targetId) });
  };

  const option = (value, label, disabled = false) => (
    <label className={`flex items-start gap-2 text-sm ${disabled ? "opacity-50" : "cursor-pointer"}`}>
      <input
        type="radio"
        name={`${fieldId}-choice`}
        value={value}
        checked={choice === value}
        disabled={disabled || busy}
        onChange={() => setChoice(value)}
        className="mt-1"
      />
      <span className="text-ui-text-primary">{label}</span>
    </label>
  );

  return (
    <DetailModal onClose={busy ? () => {} : onClose} size="md" labelledBy={titleId}>
      <h2 id={titleId} className="text-lg font-semibold text-ui-text-primary">
        {t("cycles.close.title")}
      </h2>
      <p className="mt-1 text-sm text-ui-text-secondary">{t("cycles.close.intro", { count: unfinished.length })}</p>
      <ul className="mt-3 max-h-40 list-disc space-y-0.5 overflow-y-auto pl-5 text-sm text-ui-text-secondary">
        {unfinished.map((p) => (
          <li key={p.id} className="[overflow-wrap:anywhere]">{planningName(p)}</li>
        ))}
      </ul>

      <fieldset className="mt-4 space-y-3">
        <legend className="mb-1 text-sm font-medium text-ui-text-primary">{t("cycles.close.question")}</legend>
        {option("move", t("cycles.close.move"), targets.length === 0)}
        {choice === "move" && targets.length > 0 && (
          <div className="pl-6">
            <Label htmlFor={`${fieldId}-target`} size="sm">{t("cycles.close.target")}</Label>
            <Select id={`${fieldId}-target`} value={targetId} onChange={(e) => setTargetId(e.target.value)} disabled={busy}>
              {targets.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </div>
        )}
        {targets.length === 0 && <p className="pl-6 text-xs text-ui-text-muted">{t("cycles.close.noTargets")}</p>}
        {option("remove", t("cycles.close.remove"))}
        {option("complete", t("cycles.close.complete"))}
      </fieldset>

      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          {t("common.actions.cancel")}
        </Button>
        <Button onClick={run} disabled={busy || (choice === "move" && !targetId)}>
          {busy ? t("layout.confirm.working") : t("cycles.close.confirm")}
        </Button>
      </div>
    </DetailModal>
  );
}
