import { Navigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../context/AuthContext";
import NoAdmin from "../../pages/auth/NoAdmin";

// Guard for the app screens (UC-04): no session → /login?next=<where it was>.
export default function RequireAuth({ children }) {
  const { t } = useTranslation();
  const { status, refresh } = useAuth();
  const location = useLocation();

  if (status === "error") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-ui-page px-4 text-center" role="alert">
        <p className="text-sm text-ui-text-secondary">{t("auth.guard.unreachable")}</p>
        <button
          type="button"
          onClick={() => refresh()}
          className="rounded-md border border-ui-border px-4 py-2 text-sm font-medium text-ui-text-primary hover:bg-ui-surface-2"
        >
          {t("auth.guard.retry")}
        </button>
      </div>
    );
  }

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ui-page text-sm text-ui-text-muted" role="status">
        {t("auth.guard.loading")}
      </div>
    );
  }
  if (status === "no-admin") return <NoAdmin />;
  if (status === "signed-out") {
    const next = `${location.pathname}${location.search}`;
    const target = next && next !== "/" ? `/login?next=${encodeURIComponent(next)}` : "/login";
    return <Navigate to={target} replace state={location.state} />;
  }
  return children;
}
