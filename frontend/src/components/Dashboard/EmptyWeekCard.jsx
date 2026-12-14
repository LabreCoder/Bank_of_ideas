import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { formatShortDate } from "../../utils/dateFormat";
import { buttonClass } from "../ui";

// Suggestions are shortcuts to idea creation, with the suggestion as the starting name
// (UX review UX-11: before, all three opened the same blank form).
const SUGGESTIONS = ["recap", "newsletter", "behindScenes"];

// Welcoming empty state for the first upcoming week with nothing planned.
export default function EmptyWeekCard({ week }) {
  const { t } = useTranslation();
  return (
    <section className="panel" aria-labelledby="empty-week-title">
      <h3 id="empty-week-title" className="panel-title">
        {t("dashboard.emptyWeek.title")} <span className="num">{formatShortDate(week.start)}</span>{" "}
        <small>{t("dashboard.emptyWeek.subtitle")}</small>
      </h3>
      <div className="grid gap-3 p-4">
        <p className="text-sm text-ui-text-secondary">{t("dashboard.emptyWeek.intro")}</p>
        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((id) => (
            <Link
              key={id}
              to={`/ideas/new?name=${encodeURIComponent(t(`dashboard.emptyWeek.suggestions.${id}`))}`}
              className={buttonClass({ variant: "secondary", size: "sm" })}>
              + {t(`dashboard.emptyWeek.suggestions.${id}`)}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
