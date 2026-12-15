import { useTranslation } from "react-i18next";
import { Button } from "../ui";

// Error at the top of a page (UX review UX-16, docs/ux-review/01-analysis-plan-and-execution.md).
// role="alert" so screen readers announce it; with onRetry, a "Try again" button refetches
// the lists (useListsStatus().refetch). Same look as the red banners it replaces.
export default function ErrorBanner({ message, onRetry }) {
  const { t } = useTranslation();
  if (!message) return null;
  return (
    <div
      role="alert"
      className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-status-red-border bg-status-red-bg p-3 text-sm text-status-red-fg"
    >
      <span className="min-w-0 [overflow-wrap:anywhere]">{message}</span>
      {onRetry && (
        <Button variant="secondary" size="xs" className="shrink-0 bg-ui-surface" onClick={onRetry}>
          {t("common.actions.retry")}
        </Button>
      )}
    </div>
  );
}
