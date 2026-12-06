import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { authApi } from "../../services/auth";
import { Button, Input, Label } from "../../components/ui";
import { AuthMessage, AuthShell, PasswordField, clearStoredToken, takeTokenFromHash } from "../../components/auth/AuthShell";

// Accepting an invite (UC-03) and resetting a password (UC-08) follow the same flow:
// read the token from the fragment → check it (without consuming) → choose the password → sign in.
const COPY = {
  invite: {
    title: "Welcome to Bank of Ideas",
    subtitle: "Choose a password to finish creating your account.",
    invalid: "This invitation link is no longer valid. Ask an admin for a new one.",
    submit: "Create account",
    busy: "Creating account…",
    newLabel: "Password",
  },
  reset: {
    title: "Choose a new password",
    subtitle: "You'll be signed in after saving it.",
    invalid: "This reset link is no longer valid. Ask an admin for a new one.",
    submit: "Save new password",
    busy: "Saving…",
    newLabel: "New password",
  },
};

export default function TokenPasswordPage({ purpose }) {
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Passwords don't match.");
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
      else setError(err.message || "It was not possible to save the password.");
    } finally {
      setBusy(false);
    }
  };

  if (phase === "checking") {
    return (
      <AuthShell title={copy.title}>
        <p className="text-sm text-ui-text-muted" role="status">
          Checking your link…
        </p>
      </AuthShell>
    );
  }

  if (phase === "invalid") {
    return (
      <AuthShell title={copy.title}>
        <AuthMessage>{copy.invalid}</AuthMessage>
        <Link to="/login" className="text-sm font-medium text-ui-accent hover:text-ui-accent-strong">
          Go to sign in
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={copy.title} subtitle={copy.subtitle}>
      <AuthMessage>{error}</AuthMessage>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="token-email">Email</Label>
          <Input id="token-email" type="email" value={account?.email || ""} readOnly autoComplete="username" />
        </div>
        {purpose === "invite" && (
          <div>
            <Label htmlFor="token-name">Name</Label>
            <Input id="token-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </div>
        )}
        <PasswordField
          id="token-password"
          label={copy.newLabel}
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          autoFocus
        />
        <PasswordField
          id="token-confirm"
          label="Confirm password"
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
        />
        <p className="text-xs text-ui-text-muted">Use at least 12 characters. Don't use your name or email.</p>
        <Button type="submit" className="w-full" disabled={busy || !password || !confirm}>
          {busy ? copy.busy : copy.submit}
        </Button>
      </form>
    </AuthShell>
  );
}
