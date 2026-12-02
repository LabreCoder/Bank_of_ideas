import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../../context/AuthContext";
import { useOnboarding } from "../../context/OnboardingContext";
import { useDialogFocus } from "../../hooks/useDialogFocus";
import { Button, Card } from "../ui";

// M1 — boas-vindas no primeiro acesso (ESPECIFICACAO_TOUR.md §2.1; RT-03: componente
// próprio, com rolagem interna e botões que quebram linha, cabe em 320px).
// Foco preso só aqui (D-02). Esc = "Skip for now". Espera o modal de sessão fechar.
export default function WelcomeDialog() {
  const { user, isAdmin, sessionExpired } = useAuth();
  const onboarding = useOnboarding();
  const data = onboarding?.data;
  if (!data || sessionExpired || data.status !== "new" || data.welcome_seen) return null;
  return createPortal(<WelcomeContent user={user} isAdmin={isAdmin} data={data} onboarding={onboarding} />, document.body);
}

function WelcomeContent({ user, isAdmin, data, onboarding }) {
  const panelRef = useRef(null);
  const startRef = useRef(null);
  const titleId = useId();
  const textId = useId();
  const { trapTab } = useDialogFocus(panelRef, { initialFocusRef: startRef });
  const firstName = (user?.name || "").trim().split(/\s+/)[0];
  const already = data.done;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
      <Card
        ref={panelRef}
        padding={6}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
        className="flex max-h-[calc(100vh-2rem)] w-full max-w-md min-w-0 flex-col shadow-xl"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onboarding.skipWelcome();
            return;
          }
          trapTab(e);
        }}
      >
        <h2 id={titleId} className="text-lg font-semibold text-ui-text-primary [overflow-wrap:anywhere]">
          {firstName ? `Welcome aboard, ${firstName}` : "Welcome aboard"}
        </h2>
        <div id={textId} className="mt-3 min-h-0 space-y-2 overflow-y-auto text-sm text-ui-text-secondary">
          <p>
            Bank of Ideas takes an idea from a rough draft to something shipped. A short tour shows you how in{" "}
            {data.total} steps, using your own work. You can pause at any time.
          </p>
          {isAdmin && <p>It also covers categories, people and owners, which only admins manage.</p>}
          {already > 0 && (
            <p>
              {already} of them {already === 1 ? "is" : "are"} already done, so the tour skips{" "}
              {already === 1 ? "it" : "them"}.
            </p>
          )}
          <p className="text-ui-text-muted">You can find the tour again in your account menu.</p>
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => onboarding.skipWelcome()}>
            Skip for now
          </Button>
          <Button ref={startRef} onClick={() => onboarding.takeTour()}>
            Take the tour
          </Button>
        </div>
      </Card>
    </div>
  );
}
