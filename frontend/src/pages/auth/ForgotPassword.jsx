import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AuthShell } from "../../components/auth/AuthShell";

// UC-07, phase 1 (no e-mail server): guidance only. In phase 1.1, with SMTP,
// it becomes the self-service form.
export default function ForgotPassword() {
  const { t } = useTranslation();
  return (
    <AuthShell title={t("auth.forgot.title")}>
      <p className="text-sm text-ui-text-secondary">
        {t("auth.forgot.text")}
      </p>
      <Link to="/login" className="mt-4 inline-block text-sm font-medium text-ui-accent hover:text-ui-accent-strong">
        {t("auth.forgot.back")}
      </Link>
    </AuthShell>
  );
}
