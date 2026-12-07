import { useTranslation } from "react-i18next";
import { useAuth } from "../../context/AuthContext";

// Notices shown once after signing in (UC-04: "Your password was reset by an
// admin on …", "Your email was changed by an admin on …"; UC-08: "Your password was changed.").
// The notice texts come from the server, already in the interface language.
export default function NoticeBanner() {
  const { t } = useTranslation();
  const { notices, dismissNotice } = useAuth();
  if (!notices.length) return null;
  return (
    <div className="mb-4 space-y-2" role="status">
      {notices.map((text, index) => (
        <div
          key={`${index}-${text}`}
          className="flex items-start justify-between gap-3 rounded-md border border-ui-border bg-ui-surface-2 px-3 py-2 text-sm text-ui-text-secondary"
        >
          <span className="min-w-0">{text}</span>
          <button
            type="button"
            onClick={() => dismissNotice(index)}
            className="shrink-0 text-xs font-medium text-ui-text-muted hover:text-ui-text-primary"
            aria-label={t("layout.notice.dismissLabel")}
          >
            {t("layout.notice.dismiss")}
          </button>
        </div>
      ))}
    </div>
  );
}
