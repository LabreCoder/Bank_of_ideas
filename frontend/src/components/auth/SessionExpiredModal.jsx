import { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../context/AuthContext";
import { useDialogFocus } from "../../hooks/useDialogFocus";
import { Button, Card, Input, Label } from "../ui";
import { AuthMessage, PasswordField } from "./AuthShell";

// UC-06: the session expired mid-use. The modal opens over the page (which
// stays mounted, with whatever was typed). Signed in again with the same account
// → closes and the person repeats the "Save". Signed in with another account → reloads on
// the Dashboard (what was on screen belonged to the previous account). "Sign out" → /login
// (Esc does nothing: UX review UX-06, docs/ux-review/01-analysis-plan-and-execution.md).
export default function SessionExpiredModal() {
  const { sessionExpired, lastEmail, user, signIn, signOut } = useAuth();
  if (!sessionExpired) return null;
  return createPortal(
    <SessionExpiredContent
      lastEmail={lastEmail}
      previousUserId={user?.id}
      signIn={signIn}
      signOut={signOut}
    />,
    document.body
  );
}

function SessionExpiredContent({ lastEmail, previousUserId, signIn, signOut }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const panelRef = useRef(null);
  const titleId = useId();
  const { trapTab } = useDialogFocus(panelRef);
  const [email, setEmail] = useState(lastEmail || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const close = async () => {
    const next = `${location.pathname}${location.search}`;
    await signOut().catch(() => {});
    navigate(`/login?next=${encodeURIComponent(next)}`, { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await signIn(email, password, false);
      if (previousUserId && result.user.id !== previousUserId) {
        window.location.assign("/dashboard");
      }
    } catch (err) {
      setError(err.message || t("auth.signInError"));
      setPassword("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">
      <Card
        ref={panelRef}
        padding={6}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-sm min-w-0 shadow-xl"
        onKeyDown={(e) => {
          // UX review (UX-06): Esc does nothing here. Leaving means signing out and
          // losing what was typed, so it only happens through the "Sign out" button.
          if (e.key === "Escape") {
            e.preventDefault();
            return;
          }
          trapTab(e);
        }}
      >
        <h2 id={titleId} className="text-lg font-semibold text-ui-text-primary">
          {t("auth.sessionExpired.title")}
        </h2>
        <p className="mt-1 text-sm text-ui-text-secondary">{t("auth.sessionExpired.text")}</p>
        <div className="mt-4">
          <AuthMessage>{error}</AuthMessage>
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <Label htmlFor="expired-email">{t("auth.fields.email")}</Label>
              <Input
                id="expired-email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <PasswordField id="expired-password" label={t("auth.fields.password")} value={password} onChange={setPassword} />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" onClick={close} disabled={busy}>
                {t("auth.sessionExpired.signOut")}
              </Button>
              <Button type="submit" disabled={busy || !email.trim() || !password}>
                {busy ? t("auth.signingIn") : t("auth.signIn")}
              </Button>
            </div>
          </form>
        </div>
      </Card>
    </div>
  );
}
