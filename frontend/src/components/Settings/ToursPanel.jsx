import { useOnboarding } from "../../context/OnboardingContext";
import { Button } from "../ui";
import { TOURS } from "../onboarding/tours";

// Settings → Tours (docs/tours-and-help/04-plan-and-execution.md §9): all tours in one place.
// Each one starts from the first step; a tour closed midway shows "Resume".
// Nothing here depends on the data: the tours are the same with an empty or full database.
export default function ToursPanel() {
  const onboarding = useOnboarding();
  const data = onboarding?.data;

  return (
    <section className="panel" aria-labelledby="settings-tours-title">
      <h3 id="settings-tours-title" className="panel-title">
        Tours <small>short guided walks through the app</small>
      </h3>

      <div className="p-4">
        <p className="mb-3 text-sm text-ui-text-secondary">
          Start with the platform tour, then take the tour of any area when you need it. Go forward, go back or jump to
          any step, and close a tour whenever you like.
        </p>

        {!data ? (
          <p className="text-sm text-ui-text-muted">Loading tours...</p>
        ) : (
          <ul className="divide-y divide-ui-border" data-tour="tours-list">
            {TOURS.map((tour) => {
              const steps = data.tours?.[tour.id] || [];
              if (!steps.length) return null;
              const isCurrent = data.current_tour === tour.id;
              const paused = isCurrent && !data.active;
              const position = isCurrent ? Math.max(steps.indexOf(data.current_step), 0) + 1 : 0;
              return (
                <li key={tour.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="text-sm font-medium text-ui-text-primary [overflow-wrap:anywhere]">
                      {tour.title}
                      {tour.id === "platform" && (
                        <span className="ml-2 text-xs font-normal text-ui-text-muted">start here</span>
                      )}
                    </p>
                    <p className="mt-0.5 text-sm text-ui-text-secondary">{tour.description}</p>
                    <p className="num mt-0.5 text-xs text-ui-text-muted">
                      {steps.length} steps
                      {isCurrent && data.active && " · open now"}
                      {paused && ` · stopped at step ${position}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {paused && (
                      <Button size="sm" onClick={() => onboarding.resume()}>
                        Resume<span className="sr-only"> {tour.title}</span>
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant={paused || (isCurrent && data.active) ? "secondary" : "primary"}
                      onClick={() => onboarding.start(tour.id)}
                    >
                      {isCurrent ? "Start over" : "Start"}
                      <span className="sr-only"> {tour.title}</span>
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
