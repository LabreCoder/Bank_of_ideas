import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePageTitle } from "../../hooks/usePageTitle";
import { Card, Input, Label } from "../ui";
import LanguageSelect from "../LanguageSelect";
import { changeLanguage } from "../../i18n";

// Frame for the public screens (login, invite, reset): app name, a centered
// card and no navigation. Same tokens and components as the rest of the app.
export function AuthShell({ title, subtitle, children, footer }) {
  const { t } = useTranslation();
  usePageTitle(title);
  return (
    <div className="flex min-h-screen flex-col bg-ui-page text-ui-text-primary">
      {/* Same theme-colored line as the app's top bar (Topbar). */}
      <header className="topbar-dark border-b-2 border-accent-600 bg-ui-page/95">
        <div className="mx-auto flex w-full max-w-[1700px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <span className="font-brand text-sm uppercase tracking-wide text-ui-text-primary">Bank of Ideas</span>
          {/* Before sign-in the language is saved in this browser only; after sign-in, the
              account's choice applies (docs/translation/01-analysis-plan-and-execution.md §2). */}
          <LanguageSelect
            size="sm"
            fullWidth={false}
            aria-label={t("common.language.label")}
            onChange={changeLanguage}
            className="max-w-[11rem] min-w-0"
          />
        </div>
      </header>
      <main id="main" className="flex flex-1 items-start justify-center px-4 py-10 sm:py-16">
        <div className="w-full max-w-sm min-w-0">
          <Card padding={6} className="w-full">
            <h1 className="text-lg font-semibold text-ui-text-primary">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-ui-text-secondary">{subtitle}</p>}
            <div className="mt-5">{children}</div>
          </Card>
          {footer && <div className="mt-4 text-center text-sm text-ui-text-muted">{footer}</div>}
        </div>
      </main>
    </div>
  );
}

// Notice inside the card (server error or information).
export function AuthMessage({ tone = "error", children }) {
  if (!children) return null;
  const tones = {
    error: "border-status-red-border bg-status-red-bg text-status-red-fg",
    info: "border-ui-border bg-ui-surface-2 text-ui-text-secondary",
    success: "border-status-emerald-border bg-status-emerald-bg text-status-emerald-fg",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`mb-4 rounded-md border p-3 text-sm ${tones[tone]}`}>
      {children}
    </div>
  );
}

// Password field with "Show password" (SEC-02: pasting is allowed, nothing blocks password managers).
// describedBy / invalid (UX review UX-38): link the field to its rule or error text, and mark it
// invalid while what was typed breaks the rule.
export function PasswordField({ label, value, onChange, autoComplete = "current-password", autoFocus = false, id, describedBy, invalid = false }) {
  const { t } = useTranslation();
  const fallbackId = useId();
  const inputId = id || fallbackId;
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={inputId}>{label}</Label>
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="mb-1 text-xs font-medium text-ui-text-muted hover:text-ui-text-primary"
          aria-controls={inputId}
          aria-pressed={visible}
        >
          {t(visible ? "auth.password.hide" : "auth.password.show")}
        </button>
      </div>
      <Input
        id={inputId}
        type={visible ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        required
      />
    </div>
  );
}

// Token from invite/reset links: it comes in the fragment (#token=…), which the browser
// does not send to the server; it is read once and removed from the address bar (UC-03, UC-08).
// It is kept only in this tab (sessionStorage) so an F5 doesn't "invalidate" the link;
// clearStoredToken deletes it after use.
const tokenKey = (purpose) => `boi-link-token-${purpose}`;

export function takeTokenFromHash(purpose) {
  const match = window.location.hash.match(/token=([^&]+)/);
  if (match) {
    const token = decodeURIComponent(match[1]);
    // Keeps the react-router state (idx/key) in the history entry.
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    try {
      sessionStorage.setItem(tokenKey(purpose), token);
    } catch {
      // no storage: the token is valid only while the page stays open
    }
    return token;
  }
  try {
    return sessionStorage.getItem(tokenKey(purpose));
  } catch {
    return null;
  }
}

export function clearStoredToken(purpose) {
  try {
    sessionStorage.removeItem(tokenKey(purpose));
  } catch {
    // nothing to clear
  }
}
