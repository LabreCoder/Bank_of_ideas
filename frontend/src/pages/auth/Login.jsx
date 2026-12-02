import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Button, Input, Label } from "../../components/ui";
import { AuthMessage, AuthShell, PasswordField } from "../../components/auth/AuthShell";
import NoAdmin from "./NoAdmin";

// `next` só pode ser um caminho interno ("/…" sem "//"), para o login não virar
// um redirecionador para outro site (UC-04).
const PUBLIC_PATHS = ["/login", "/accept-invite", "/reset-password", "/forgot-password"];

export function safeNext(next) {
  const fallback = "/dashboard";
  // Barra invertida e caracteres de controle: o navegador lê "/\evil.com" como "//evil.com".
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

// UC-04: login só por e-mail.
export default function Login() {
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
      setError(err.message || "It was not possible to sign in.");
      setPassword("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Sign in"
      subtitle="Welcome back to Bank of Ideas."
      footer="Accounts are created by an admin. Ask yours for an invitation."
    >
      {location.state?.signedOut && !error && <AuthMessage tone="info">You have signed out.</AuthMessage>}
      <AuthMessage>{error}</AuthMessage>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="login-email">Email</Label>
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
        <PasswordField id="login-password" label="Password" value={password} onChange={setPassword} />
        <label className="flex items-center gap-2 text-sm text-ui-text-secondary">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="h-4 w-4 accent-[rgb(var(--color-accent-600))]"
          />
          Keep me signed in on this device
        </label>
        <Button type="submit" className="w-full" disabled={busy || !email.trim() || !password}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <div className="mt-4 text-center">
        <Link to="/forgot-password" className="text-sm font-medium text-ui-accent hover:text-ui-accent-strong">
          Forgot password?
        </Link>
      </div>
    </AuthShell>
  );
}
