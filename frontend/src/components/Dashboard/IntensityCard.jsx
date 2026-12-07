import { useTranslation } from "react-i18next";
import { weekdayInitials } from "../../utils/calendar";
import { formatFullDate, formatShortDate } from "../../utils/dateFormat";

const LEVEL_CLASS = [
  "bg-ui-surface-2 text-ui-text-muted",
  "bg-accent-200 text-accent-700",
  "bg-accent-500 text-white",
  "bg-accent-800 text-white",
];

// "Delivery intensity": heat map of the coming weeks. Each day with
// deliveries opens the same details modal as the calendar.
export default function IntensityCard({ weeks, dueMap, onDayClick }) {
  const { t } = useTranslation();
  return (
    <section className="panel" aria-labelledby="intensity-title" data-tour="intensity">
      <h3 id="intensity-title" className="panel-title">
        {t("dashboard.intensity.title")} <small>{t("dashboard.intensity.subtitle", { weeks: weeks.length })}</small>
      </h3>

      <div className="p-4">
        <div className="grid grid-cols-[3.25rem_repeat(7,minmax(0,1fr))] gap-1 text-[11px]">
          <span />
          {weekdayInitials().map((initial, i) => (
            <span key={i} className="grid place-items-center text-ui-text-muted" aria-hidden="true">
              {initial}
            </span>
          ))}
          {weeks.map((week) => (
            <WeekRow key={week.start.getTime()} week={week} dueMap={dueMap} onDayClick={onDayClick} />
          ))}
        </div>

        <p className="mt-3 flex items-center gap-1 text-[11px] text-ui-text-muted" aria-hidden="true">
          {t("dashboard.intensity.less")}
          {LEVEL_CLASS.map((cls, i) => (
            <span key={i} className={`h-3.5 w-3.5 rounded-sm ${cls.split(" ")[0]}`} />
          ))}
          {t("dashboard.intensity.more")}
        </p>
      </div>
    </section>
  );
}

function WeekRow({ week, dueMap, onDayClick }) {
  const { t } = useTranslation();
  return (
    <>
      <span className="num grid items-center text-ui-text-muted">{formatShortDate(week.start)}</span>
      {week.days.map((day) => {
        const dayPlannings = dueMap.get(day.key) ?? [];
        const clickable = dayPlannings.length > 0;
        return (
          <button
            key={day.key}
            type="button"
            disabled={!clickable}
            onClick={() => onDayClick(day.key, dayPlannings)}
            aria-label={t("dashboard.intensity.dayLabel", { date: formatFullDate(day.date), due: day.count })}
            className={`num grid aspect-square min-w-0 place-items-center rounded-sm ${LEVEL_CLASS[day.level]} ${
              day.isToday ? "ring-2 ring-accent-600" : ""
            } ${day.isPast ? "opacity-60" : ""} ${clickable ? "cursor-pointer hover:opacity-80" : "cursor-default"}`}
          >
            {day.date.getDate()}
          </button>
        );
      })}
    </>
  );
}
