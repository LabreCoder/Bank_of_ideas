import { Trans, useTranslation } from "react-i18next";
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

// TOUR_STATUS values stay in English as data; the word on screen is onboarding.tourStatus.<key>.
const STATUS_KEYS = Object.fromEntries(Object.entries(TOUR_STATUS).map(([key, value]) => [value, key]));

// Settings → Tours (docs/tours-and-help/05-upgrade-analysis-plan-and-execution.md Part 2):
// every tour with its status (Not started, In progress, Done, Updated), Start / Resume /
// Start over, and the "Learn by doing" switch. Nothing here depends on the data.
export default function ToursPanel() {
  const { t } = useTranslation();
  const onboarding = useOnboarding();
  const data = onboarding?.data;

  const statusLabel = (status) =>
    STATUS_KEYS[status] ? t(`onboarding.tourStatus.${STATUS_KEYS[status]}`, { defaultValue: status }) : status;

  return (
    <section className="panel" aria-labelledby="settings-tours-title">
      <h3 id="settings-tours-title" className="panel-title">
        {t("settings.tabs.tours")} <small>{t("settings.tours.subtitle")}</small>
      </h3>

      <div className="p-4">
        <p className="mb-3 text-sm text-ui-text-secondary">
          <Trans t={t} i18nKey="settings.tours.intro" components={{ b: <strong /> }} />
        </p>

        {!data && onboarding?.loadError ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-ui-text-secondary">
            {t("settings.tours.loadError")}
            <Button size="sm" variant="secondary" onClick={() => onboarding.refresh()}>
              {t("common.actions.retry")}
            </Button>
          </div>
        ) : !data ? (
          <p className="text-sm text-ui-text-muted">{t("settings.tours.loading")}</p>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-ui-border pb-3">
              <p className="min-w-0 flex-1 basis-60 text-sm text-ui-text-secondary">
                <Trans
                  t={t}
                  i18nKey="settings.tours.learnByDoingHint"
                  components={{ b: <strong className="font-medium text-ui-text-primary" /> }}
                />
              </p>
              <ToggleSwitch
                checked={onboarding.mode === "practice"}
                onChange={(on) => onboarding.setMode(on ? "practice" : "read")}
                label={t("settings.tours.learnByDoing")}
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
                const stepsKey = open ? "settings.tours.stepsOpen" : paused ? "settings.tours.stepsPaused" : "settings.tours.steps";
                return (
                  <li key={tour.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <div className="min-w-0 flex-1 basis-60">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ui-text-primary [overflow-wrap:anywhere]">
                        {tour.title}
                        <Badge toneClass={TOUR_STATUS_STYLES[status]}>{statusLabel(status)}</Badge>
                        {tour.id === "platform" && (
                          <span className="text-xs font-normal text-ui-text-muted">{t("settings.tours.startHere")}</span>
                        )}
                      </p>
                      <p className="mt-0.5 text-sm text-ui-text-secondary">{tour.description}</p>
                      <p className="num mt-0.5 text-xs text-ui-text-muted">
                        {t(stepsKey, { count: steps.length, position })}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {paused && (
                        <Button size="sm" onClick={() => onboarding.resume()}>
                          {t("settings.tours.resume")}<span className="sr-only"> {tour.title}</span>
                        </Button>
                      )}
                      <Button size="sm" variant={paused || open ? "secondary" : "primary"} onClick={() => onboarding.start(tour.id)}>
                        {isCurrent || status === TOUR_STATUS.done ? t("settings.tours.startOver") : t("settings.tours.start")}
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
