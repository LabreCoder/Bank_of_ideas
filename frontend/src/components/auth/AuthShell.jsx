import { useId, useState } from "react";
import { Card, Input, Label } from "../ui";

// Moldura das telas públicas (login, convite, reset): nome do app, um cartão
// central e nada de navegação. Mesmos tokens e componentes do resto do app.
export function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen flex-col bg-ui-page text-ui-text-primary">
      <header className="topbar-dark border-b border-ui-border bg-ui-page/95">
        <div className="mx-auto flex w-full max-w-[1700px] items-center px-4 py-2.5 sm:px-6 lg:px-8">
          <span className="text-[15px] font-semibold text-ui-text-primary">Bank of Ideas</span>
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

// Aviso dentro do cartão (erro do servidor ou informação).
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

// Campo de senha com "Show password" (SEC-02: colar é permitido, nada bloqueia gerenciadores de senha).
export function PasswordField({ label, value, onChange, autoComplete = "current-password", autoFocus = false, id }) {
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
          {visible ? "Hide password" : "Show password"}
        </button>
      </div>
      <Input
        id={inputId}
        type={visible ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        required
      />
    </div>
  );
}

// Token dos links de convite/reset: vem no fragmento (#token=…), que o navegador
// não envia ao servidor; é lido uma vez e apagado da barra (UC-03, UC-08).
// Fica guardado só nesta aba (sessionStorage) para um F5 não "invalidar" o link;
// clearStoredToken apaga depois de usado.
const tokenKey = (purpose) => `boi-link-token-${purpose}`;

export function takeTokenFromHash(purpose) {
  const match = window.location.hash.match(/token=([^&]+)/);
  if (match) {
    const token = decodeURIComponent(match[1]);
    // Mantém o estado do react-router (idx/key) na entrada do histórico.
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    try {
      sessionStorage.setItem(tokenKey(purpose), token);
    } catch {
      // sem armazenamento: o token vale só enquanto a página estiver aberta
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
    // nada a apagar
  }
}
