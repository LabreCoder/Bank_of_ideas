import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { Trans, useTranslation } from "react-i18next";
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
  const { t } = useTranslation();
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
          {firstName ? t("onboarding.welcome.titleNamed", { name: firstName }) : t("onboarding.welcome.title")}
        </h2>
        <div id={textId} className="mt-3 min-h-0 space-y-2 overflow-y-auto text-sm text-ui-text-secondary">
          <p>{t("onboarding.welcome.intro", { steps: onboarding.stepsOf(onboarding.tours[0]).length })}</p>
          <p>
            <Trans i18nKey="onboarding.welcome.modes" components={{ b: <strong className="font-medium text-ui-text-primary" /> }} />
          </p>
          {isAdmin && <p>{t("onboarding.welcome.admin")}</p>}
          <p className="text-ui-text-muted">{t("onboarding.welcome.areaTours")}</p>
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => onboarding.skipWelcome()}>
            {t("onboarding.welcome.skip")}
          </Button>
          <Button variant="secondary" onClick={() => onboarding.start("platform", { mode: "practice" })}>
            {t("onboarding.welcome.practice")}
          </Button>
          <Button ref={startRef} onClick={() => onboarding.start("platform", { mode: "read" })}>
            {t("onboarding.welcome.read")}
          </Button>
        </div>
      </Card>
    </div>
  );
}
