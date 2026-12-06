import { Link } from "react-router-dom";
import { formatShortDate } from "../../utils/dateFormat";
import { buttonClass } from "../ui";

// Suggestions are only shortcuts: they lead to idea creation (/ideas/new).
const SUGGESTIONS = ["A quick recap post", "A newsletter", "A behind-the-scenes photo"];

// Welcoming empty state for the first upcoming week with nothing planned.
export default function EmptyWeekCard({ week }) {
  return (
    <section className="panel" aria-labelledby="empty-week-title">
      <h3 id="empty-week-title" className="panel-title">
        Week of <span className="num">{formatShortDate(week.start)}</span> <small>nothing planned yet</small>
      </h3>
      <div className="grid gap-3 p-4">
        <p className="text-sm text-ui-text-secondary">A quiet week is a good week to start something. Begin with one of these:</p>
        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((label) => (
            <Link key={label} to="/ideas/new" className={buttonClass({ variant: "secondary", size: "sm" })}>
              + {label}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
