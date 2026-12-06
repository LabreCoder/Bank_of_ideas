import { useOnboarding } from "../../context/OnboardingContext";
import { Badge, Button } from "../ui";
import ToggleSwitch from "../Filters/ToggleSwitch";
import { TOUR_STATUS } from "../../utils/tours";

// Tour status colors (Settings → Tours and the account menu).
export const TOUR_STATUS_STYLES = {
  [TOUR_STATUS.notStarted]: "bg-ui-surface-2 text-ui-text-secondary border-ui-border",
  [TOUR_STATUS.inProgress]: "bg-status-amber-bg text-status-amber-fg border-status-amber-border",
  [TOUR_STATUS.done]: "bg-status-emerald-bg text-status-emerald-fg border-status-emerald-border",
  [TOUR_STATUS.updated]: "bg-status-blue-bg text-status-blue-fg border-status-blue-border",
};

// Settings → Tours (docs/tours-and-help/05-upgrade-analysis-plan-and-execution.md Part 2):
// every tour with its status (Not started, In progress, Done, Updated), Start / Resume /
// Start over, and the "Learn by doing" switch. Nothing here depends on the data.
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
          any step, and close a tour whenever you like. A tour marked <strong>Updated</strong> has new content since you
          took it.
        </p>

        {!data && onboarding?.loadError ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-ui-text-secondary">
            Couldn't load the tours.
            <Button size="sm" variant="secondary" onClick={() => onboarding.refresh()}>
              Retry
            </Button>
          </div>
        ) : !data ? (
          <p className="text-sm text-ui-text-muted">Loading tours...</p>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-ui-border pb-3">
              <p className="min-w-0 flex-1 basis-60 text-sm text-ui-text-secondary">
                <strong className="font-medium text-ui-text-primary">Learn by doing.</strong> The tour asks you to do
                each main step yourself (open the form, save) and moves on when you do. Off: you read and press Next.
              </p>
              <ToggleSwitch
                checked={onboarding.mode === "practice"}
                onChange={(on) => onboarding.setMode(on ? "practice" : "read")}
                label="Learn by doing"
              />
            </div>

            <ul className="divide-y divide-ui-border" data-tour="tours-list">
              {onboarding.tours.map((tour) => {
                const steps = onboarding.stepsOf(tour);
                if (!steps.length) return null;
                const status = onboarding.statusOf(tour);
                const isCurrent = data.current_tour === tour.id;
                const open = isCurrent && data.active;
                const paused = isCurrent && !data.active;
                const position = isCurrent ? Math.max(steps.findIndex((s) => s.id === data.current_step), 0) + 1 : 0;
                return (
                  <li key={tour.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <div className="min-w-0 flex-1 basis-60">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ui-text-primary [overflow-wrap:anywhere]">
                        {tour.title}
                        <Badge toneClass={TOUR_STATUS_STYLES[status]}>{status}</Badge>
                        {tour.id === "platform" && <span className="text-xs font-normal text-ui-text-muted">start here</span>}
                      </p>
                      <p className="mt-0.5 text-sm text-ui-text-secondary">{tour.description}</p>
                      <p className="num mt-0.5 text-xs text-ui-text-muted">
                        {steps.length} steps
                        {open && " · open now"}
                        {paused && ` · stopped at step ${position} of ${steps.length}`}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {paused && (
                        <Button size="sm" onClick={() => onboarding.resume()}>
                          Resume<span className="sr-only"> {tour.title}</span>
                        </Button>
                      )}
                      <Button size="sm" variant={paused || open ? "secondary" : "primary"} onClick={() => onboarding.start(tour.id)}>
                        {isCurrent || status === TOUR_STATUS.done ? "Start over" : "Start"}
                        <span className="sr-only"> {tour.title}</span>
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
