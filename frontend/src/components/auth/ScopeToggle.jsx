import { useTranslation } from "react-i18next";
import { useAuth } from "../../context/AuthContext";

// UC-16: admin only, "Show: Everyone / Only mine". The choice applies to Ideas,
// Planning, Cycles and Dashboard at once (it is remembered in this browser);
// switching remounts the page and the lists are fetched again (MainLayout).
// It does not appear for members: they always see only their own.
export default function ScopeToggle({ className = "" }) {
  const { t } = useTranslation();
  const { isAdmin, scope, setScope } = useAuth();
  if (!isAdmin) return null;
  const options = [
    { id: "all", label: t("layout.scope.all") },
    { id: "mine", label: t("layout.scope.mine") },
  ];
  return (
    <div className={`flex shrink-0 items-center gap-2 text-sm ${className}`} data-tour="scope-toggle">
      <span className="text-ui-text-muted" id="scope-toggle-label">
        {t("layout.scope.label")}
      </span>
      <div role="radiogroup" aria-labelledby="scope-toggle-label" className="inline-flex rounded-md border border-ui-border p-0.5">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={scope === opt.id}
            onClick={() => setScope(opt.id)}
            className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              scope === opt.id
                ? "bg-ui-surface-2 text-ui-text-primary"
                : "text-ui-text-muted hover:text-ui-text-primary"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
