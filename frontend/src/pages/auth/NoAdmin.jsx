import { useTranslation } from "react-i18next";
import { AuthShell } from "../../components/auth/AuthShell";

// UC-01: new instance. The first admin can only be created from the command line on the
// server (there is no web sign-up), so nobody can "take over" the instance.
export default function NoAdmin() {
  const { t } = useTranslation();
  return (
    <AuthShell title={t("auth.noAdmin.title")} subtitle={t("auth.noAdmin.subtitle")}>
      <p className="text-sm text-ui-text-secondary">
        {t("auth.noAdmin.text")}
      </p>
      <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-all rounded-md border border-ui-border bg-ui-surface-2 p-3 font-mono text-xs text-ui-text-primary">
        docker compose exec api python -m cli create-admin
      </pre>
      <p className="mt-3 text-sm text-ui-text-muted">{t("auth.noAdmin.then")}</p>
    </AuthShell>
  );
}
