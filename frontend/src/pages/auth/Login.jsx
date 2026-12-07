import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../context/AuthContext";
import { Button, Input, Label } from "../../components/ui";
import { AuthMessage, AuthShell, PasswordField } from "../../components/auth/AuthShell";
import NoAdmin from "./NoAdmin";

// `next` can only be an internal path ("/…" without "//"), so the login doesn't become
// a redirector to another site (UC-04).
const PUBLIC_PATHS = ["/login", "/accept-invite", "/reset-password", "/forgot-password"];

export function safeNext(next) {
  const fallback = "/dashboard";
  // Backslash and control characters: the browser reads "/\evil.com" as "//evil.com".
  if (typeof next !== "string" || !next.startsWith("/") || /[\\\u0000-\u001f]/.test(next)) return fallback;
  try {
    const url = new URL(next, window.location.origin);
    if (url.origin !== window.location.origin) return fallback;
    if (PUBLIC_PATHS.some((p) => url.pathname === p || url.pathname.startsWith(`${p}/`))) return fallback;
    return `${url.pathname}${url.search}`;
  } catch {
    return fallback;
  }
}

// UC-04: login by e-mail only.
export default function Login() {
  const { t } = useTranslation();
  const { status, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (status === "no-admin") return <NoAdmin />;
  if (status === "signed-in") return <Navigate to={next} replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signIn(email, password, remember);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err.message || t("auth.signInError"));
      setPassword("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title={t("auth.signIn")}
      subtitle={t("auth.login.subtitle")}
      footer={t("auth.login.footer")}
    >
      {location.state?.signedOut && !error && <AuthMessage tone="info">{t("auth.login.signedOut")}</AuthMessage>}
      <AuthMessage>{error}</AuthMessage>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="login-email">{t("auth.fields.email")}</Label>
          <Input
            id="login-email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoFocus
            required
          />
        </div>
        <PasswordField id="login-password" label={t("auth.fields.password")} value={password} onChange={setPassword} />
        <label className="flex items-center gap-2 text-sm text-ui-text-secondary">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="h-4 w-4 accent-[rgb(var(--color-accent-600))]"
          />
          {t("auth.login.remember")}
        </label>
        <Button type="submit" className="w-full" disabled={busy || !email.trim() || !password}>
          {busy ? t("auth.signingIn") : t("auth.signIn")}
        </Button>
      </form>
      <div className="mt-4 text-center">
        <Link to="/forgot-password" className="text-sm font-medium text-ui-accent hover:text-ui-accent-strong">
          {t("auth.forgot.title")}
        </Link>
      </div>
    </AuthShell>
  );
}
