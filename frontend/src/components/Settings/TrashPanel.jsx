import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { trashApi } from "../../services/trash";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import ConfirmDialog from "../Default/ConfirmDialog";
import ErrorBanner from "../Default/ErrorBanner";
import { Button } from "../ui";
import { formatMediumDate } from "../../utils/dateFormat";

// Settings → Personal → Trash (UX review Phase 3, chosen by the user on 2026-12-14). Deleted
// plannings and cycles stay here for 30 days and can be restored; "Delete forever" removes one
// now. Everyone sees what they deleted; admins see everyone's (with who deleted it).
export default function TrashPanel() {
  const { t } = useTranslation();
  const { isAdmin } = useAuth();
  const { notify } = useToast();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [pendingForever, setPendingForever] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setItems(await trashApi.list());
    } catch (err) {
      setError(err.message || t("settings.trash.loadError"));
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  const daysLeft = (item) => Math.max(0, Math.ceil((new Date(item.expires_at) - new Date()) / 86400000));

  const restore = async (item) => {
    setBusyId(item.id);
    try {
      const result = await trashApi.restore(item.id);
      setItems((list) => list.filter((i) => i.id !== item.id));
      notify({ message: t(`settings.trash.restored.${item.kind}`, { name: item.title }) });
      if (result.skipped?.length) {
        notify({
          tone: "error",
          message: t(`settings.trash.skipped.${item.kind}`, { count: result.skipped.length, names: result.skipped.join(", ") }),
        });
      }
    } catch (err) {
      notify({ tone: "error", message: err.message || t("settings.trash.restoreError") });
    } finally {
      setBusyId(null);
    }
  };

  const deleteForever = async () => {
    const item = pendingForever;
    setPendingForever(null);
    setBusyId(item.id);
    try {
      await trashApi.deleteForever(item.id);
      setItems((list) => list.filter((i) => i.id !== item.id));
      notify({ message: t("settings.trash.deletedForever", { name: item.title }) });
    } catch (err) {
      notify({ tone: "error", message: err.message || t("settings.trash.deleteError") });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="panel" aria-labelledby="settings-trash-title">
      <h3 id="settings-trash-title" className="panel-title">
        {t("settings.tabs.trash")} {items && <small className="num">{items.length}</small>}
      </h3>
      <div className="p-4">
        <p className="mb-4 text-sm text-ui-text-muted">{isAdmin ? t("settings.trash.introAdmin") : t("settings.trash.intro")}</p>
        <ErrorBanner message={error} onRetry={load} />
        {items === null && !error && <p className="text-sm text-ui-text-muted">{t("common.states.loading")}</p>}
        {items && items.length === 0 && <p className="text-sm text-ui-text-muted">{t("settings.trash.empty")}</p>}
        {items && items.length > 0 && (
          <ul className="divide-y divide-ui-border">
            {items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="text-sm font-medium text-ui-text-primary [overflow-wrap:anywhere]">
                    <span className="mr-2 rounded border border-ui-border px-1.5 py-0.5 text-[11px] font-normal text-ui-text-muted">
                      {t(`settings.trash.kind.${item.kind}`)}
                    </span>{" "}
                    {item.title}
                  </p>
                  <p className="num mt-0.5 text-xs text-ui-text-muted">
                    {t("settings.trash.deletedOn", { date: formatMediumDate(item.deleted_at.slice(0, 10)) })}
                    {isAdmin && item.deleted_by_name ? ` · ${t("settings.trash.by", { name: item.deleted_by_name })}` : ""}
                    {" · "}
                    {t("settings.trash.daysLeft", { count: daysLeft(item) })}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    size="xs"
                    onClick={() => restore(item)}
                    disabled={busyId === item.id}
                    aria-label={t("settings.trash.restoreLabel", { name: item.title })}
                  >
                    {t("settings.trash.restore")}
                  </Button>
                  <Button
                    variant="danger-text"
                    size="inline-xs"
                    onClick={() => setPendingForever(item)}
                    disabled={busyId === item.id}
                    aria-label={t("settings.trash.foreverLabel", { name: item.title })}
                  >
                    {t("settings.trash.forever")}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ConfirmDialog
        open={Boolean(pendingForever)}
        title={t("settings.trash.foreverTitle")}
        message={t("settings.trash.foreverMessage", { name: pendingForever?.title ?? "" })}
        confirmLabel={t("settings.trash.forever")}
        onConfirm={deleteForever}
        onCancel={() => setPendingForever(null)}
      />
    </section>
  );
}
