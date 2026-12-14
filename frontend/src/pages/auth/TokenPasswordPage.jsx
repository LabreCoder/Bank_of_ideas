import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../context/AuthContext";
import { authApi } from "../../services/auth";
import { Button, Input, Label } from "../../components/ui";
import { AuthMessage, AuthShell, PasswordField, clearStoredToken, takeTokenFromHash } from "../../components/auth/AuthShell";

// Accepting an invite (UC-03) and resetting a password (UC-08) follow the same flow:
// read the token from the fragment → check it (without consuming) → choose the password → sign in.
// The texts of each purpose are translation keys (i18n/<lang>/auth.js, "token").
const COPY = {
  invite: {
    title: "auth.token.invite.title",
    subtitle: "auth.token.invite.subtitle",
    invalid: "auth.token.invite.invalid",
    submit: "auth.token.invite.submit",
    busy: "auth.token.invite.busy",
    newLabel: "auth.fields.password",
  },
  reset: {
    title: "auth.token.reset.title",
    subtitle: "auth.token.reset.subtitle",
    invalid: "auth.token.reset.invalid",
    submit: "auth.token.reset.submit",
    busy: "auth.token.reset.busy",
    newLabel: "auth.token.reset.newLabel",
  },
};

export default function TokenPasswordPage({ purpose }) {
  const { t } = useTranslation();
  const copy = COPY[purpose];
  const { signedInWith } = useAuth();
  const navigate = useNavigate();
  const tokenRef = useRef(null);
  const [phase, setPhase] = useState("checking"); // checking | form | invalid
  const [account, setAccount] = useState(null);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // StrictMode runs the effect twice: the token is read only on the first run.
    if (tokenRef.current === null) tokenRef.current = takeTokenFromHash(purpose) || "";
    const token = tokenRef.current;
    if (!token) {
      setPhase("invalid");
      return;
    }
    let active = true;
    authApi
      .checkToken(token, purpose)
      .then((data) => {
        if (!active) return;
        setAccount(data);
        setName(data.name || "");
        setPhase("form");
      })
      .catch(() => {
        if (!active) return;
        clearStoredToken(purpose);
        setPhase("invalid");
      });
    return () => {
      active = false;
    };
  }, [purpose]);

  // UX review (UX-38): the rule and the match are checked as the person types, not only after
  // "Create account" / "Save new password". 12 is the server's minimum (SEC-02).
  const tooShort = password.length > 0 && password.length < 12;
  const mismatch = confirm.length > 0 && password !== confirm;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError(t("auth.token.mismatch"));
      return;
    }
    setBusy(true);
    try {
      const payload = { token: tokenRef.current, password, confirm_password: confirm };
      const result =
        purpose === "invite"
          ? await authApi.acceptInvite({ ...payload, name: name.trim() || undefined })
          : await authApi.resetPassword(payload);
      clearStoredToken(purpose);
      signedInWith(result);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      if (err.status === 400) {
        clearStoredToken(purpose);
        setPhase("invalid");
      }
      else setError(err.message || t("auth.token.saveError"));
    } finally {
      setBusy(false);
    }
  };

  if (phase === "checking") {
    return (
      <AuthShell title={t(copy.title)}>
        <p className="text-sm text-ui-text-muted" role="status">
          {t("auth.token.checking")}
        </p>
      </AuthShell>
    );
  }

  if (phase === "invalid") {
    return (
      <AuthShell title={t(copy.title)}>
        <AuthMessage>{t(copy.invalid)}</AuthMessage>
        <Link to="/login" className="text-sm font-medium text-ui-accent hover:text-ui-accent-strong">
          {t("auth.token.goToSignIn")}
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t(copy.title)} subtitle={t(copy.subtitle)}>
      <AuthMessage>{error}</AuthMessage>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="token-email">{t("auth.fields.email")}</Label>
          <Input id="token-email" type="email" value={account?.email || ""} readOnly autoComplete="username" />
        </div>
        {purpose === "invite" && (
          <div>
            <Label htmlFor="token-name">{t("auth.fields.name")}</Label>
            <Input id="token-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </div>
        )}
        <PasswordField
          id="token-password"
          label={t(copy.newLabel)}
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          autoFocus
          describedBy="token-rules"
          invalid={tooShort}
        />
        <PasswordField
          id="token-confirm"
          label={t("auth.fields.confirmPassword")}
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
          describedBy={mismatch ? "token-mismatch" : undefined}
          invalid={mismatch}
        />
        {mismatch && (
          <p id="token-mismatch" className="-mt-2 text-xs text-status-red-fg">
            {t("auth.token.mismatch")}
          </p>
        )}
        <p id="token-rules" className={`text-xs ${tooShort ? "text-status-red-fg" : "text-ui-text-muted"}`}>
          {t("auth.token.rules")}
        </p>
        <Button type="submit" className="w-full" disabled={busy || !password || !confirm || tooShort || mismatch}>
          {t(busy ? copy.busy : copy.submit)}
        </Button>
      </form>
    </AuthShell>
  );
}
