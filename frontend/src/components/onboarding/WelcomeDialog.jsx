import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../../context/AuthContext";
import { useOnboarding } from "../../context/OnboardingContext";
import { useDialogFocus } from "../../hooks/useDialogFocus";
import { Button, Card } from "../ui";

// M1 — welcome on first access (docs/tours-and-help/02-specification.md §2.1; RT-03: its own
// component, with internal scrolling and wrapping buttons, fits in 320px).
// Focus is trapped only here (D-02). Esc = "Skip for now". Waits for the session modal to close.
// v2: shows once per account; the tour doesn't look at the data, so the text is the same
// with an empty or full database.
// Upgrade (docs/tours-and-help/05-upgrade-analysis-plan-and-execution.md Part 2): three ways in —
// "Show me around" (read and press Next), "Let me try" (learn by doing) and "Skip for now".
export default function WelcomeDialog() {
  const { user, isAdmin, sessionExpired } = useAuth();
  const onboarding = useOnboarding();
  const data = onboarding?.data;
  if (!data || sessionExpired || data.welcome_seen) return null;
  return createPortal(<WelcomeContent user={user} isAdmin={isAdmin} onboarding={onboarding} />, document.body);
}

function WelcomeContent({ user, isAdmin, onboarding }) {
  const panelRef = useRef(null);
  const startRef = useRef(null);
  const titleId = useId();
  const textId = useId();
  const { trapTab } = useDialogFocus(panelRef, { initialFocusRef: startRef });
  const firstName = (user?.name || "").trim().split(/\s+/)[0];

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
            Bank of Ideas takes an idea from a rough draft to something shipped. A short tour of{" "}
            {onboarding.stepsOf(onboarding.tours[0]).length} steps shows you how. Go forward, go back or jump to any
            step, and close it whenever you like.
          </p>
          <p>
            <strong className="font-medium text-ui-text-primary">Show me around</strong> walks you through it while you
            read and press Next. <strong className="font-medium text-ui-text-primary">Let me try</strong> also asks you to
            do the main steps yourself in the area tours, like saving your first idea.
          </p>
          {isAdmin && <p>As an admin, you'll also see where people, owners and categories are managed.</p>}
          <p className="text-ui-text-muted">
            Each area also has its own short tour. Find them all in your account menu, or in Settings → Tours.
          </p>
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => onboarding.skipWelcome()}>
            Skip for now
          </Button>
          <Button variant="secondary" onClick={() => onboarding.start("platform", { mode: "practice" })}>
            Let me try
          </Button>
          <Button ref={startRef} onClick={() => onboarding.start("platform", { mode: "read" })}>
            Show me around
          </Button>
        </div>
      </Card>
    </div>
  );
}
