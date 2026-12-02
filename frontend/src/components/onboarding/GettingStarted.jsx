import { useOnboarding } from "../../context/OnboardingContext";
import { Button } from "../ui";
import { STEP_META } from "./steps";

const STATE_LABEL = { done: "Done", skipped: "Skipped" };

function StateIcon({ state }) {
  if (state === "done") {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="shrink-0 text-ui-accent">
        <circle cx="8" cy="8" r="6.5" />
        <path d="M5 8.2l2 2 4-4.2" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="shrink-0 text-ui-text-muted" strokeDasharray={state === "skipped" ? "2 2" : undefined}>
      <circle cx="8" cy="8" r="6.5" />
    </svg>
  );
}

// M3 — lista "Getting started" no topo do Dashboard (ESPECIFICACAO_TOUR.md §2.3).
// Cada item é marcado pelos dados (o backend vê o que a pessoa já fez) ou pelo botão do passo.
export default function GettingStarted() {
  const onboarding = useOnboarding();
  const data = onboarding?.data;
  if (!data || data.status === "completed" || data.checklist_hidden) return null;

  const items = data.steps.filter((s) => s.state !== "not_applicable");
  const notApplicable = data.steps.filter((s) => s.state === "not_applicable");

  if (data.all_resolved) {
    return (
      <section className="panel" aria-labelledby="getting-started-title">
        <h3 id="getting-started-title" className="panel-title">
          You're all set
        </h3>
        <p className="text-sm text-ui-text-secondary">
          Tips stay one click away: look for the ? icons, or open your account menu.
        </p>
        <div className="mt-3">
          <Button size="sm" variant="secondary" onClick={() => onboarding.finish()}>
            Dismiss
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="panel" aria-labelledby="getting-started-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="getting-started-title" className="panel-title">
          Getting started{" "}
          <small className="num">
            {data.resolved} of {data.total}
          </small>
        </h3>
        {data.status === "running" ? (
          <Button size="xs" variant="ghost" onClick={() => onboarding.pause()}>
            Pause tour
          </Button>
        ) : (
          <Button size="xs" variant="ghost" onClick={() => onboarding.resume()}>
            Resume tour
          </Button>
        )}
      </div>
      {data.role === "admin" && (
        // RT-11: com "Everyone", o admin vê o trabalho de todos, mas o tour conta só o dele.
        <p className="mt-1 text-xs text-ui-text-muted">The tour counts your own work, even when you show everyone's.</p>
      )}
      <ul className="mt-2 divide-y divide-ui-border">
        {items.map((step) => {
          const meta = STEP_META[step.id];
          return (
            <li key={step.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
              <StateIcon state={step.state} />
              <span className="min-w-0 flex-1 text-sm text-ui-text-primary [overflow-wrap:anywhere]">{meta.title}</span>
              {STATE_LABEL[step.state] && <span className="text-xs text-ui-text-muted">{STATE_LABEL[step.state]}</span>}
              {step.state === "blocked" && (
                <span className="w-full pl-7 text-xs text-ui-text-muted">Not available yet: {step.reason}</span>
              )}
              {step.state !== "done" && (
                <Button size="xs" variant="accent-text" onClick={() => onboarding.showStep(step.id)}>
                  Show me<span className="sr-only">: {meta.title}</span>
                </Button>
              )}
              {/* Passo bloqueado também pode ser pulado: senão o tour nunca termina
                  quando o passo anterior foi pulado (revisão do tour, achado 1 / RT-02). */}
              {step.state === "blocked" && (
                <Button size="xs" variant="muted" onClick={() => onboarding.skipStep(step.id)}>
                  Skip<span className="sr-only">: {meta.title}</span>
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {notApplicable.map((step) => (
        <p key={step.id} className="mt-1 text-xs text-ui-text-muted">
          {STEP_META[step.id].title}: {step.reason}
        </p>
      ))}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button size="xs" variant="muted" onClick={() => onboarding.hideList()}>
          Hide this list
        </Button>
        <span className="text-xs text-ui-text-muted">Bring it back from your account menu.</span>
      </div>
    </section>
  );
}
