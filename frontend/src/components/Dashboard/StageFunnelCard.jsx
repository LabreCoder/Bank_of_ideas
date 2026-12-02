import { Link } from "react-router-dom";
import { StageChip } from "../ui";
import HelpTip from "../onboarding/HelpTip";

export default function StageFunnelCard({ funnel }) {
  return (
    <section className="panel" aria-labelledby="funnel-title" data-tour="stage-funnel">
      <h3 id="funnel-title" className="panel-title">
        From draft to shipped
        <HelpTip label="About the stages">
          Draft: no plan yet. Shaping: planned, not started. In progress: being produced. Shipped: done. The stage
          follows the planning&apos;s status — you never set it by hand.
        </HelpTip>
        <small>where each idea stands</small>
        <Link to="/ideas" className="ml-auto text-xs font-normal text-ui-accent hover:underline">
          Explore ideas &rarr;
        </Link>
      </h3>

      <ol className="grid grid-cols-2 gap-2.5 p-4 md:grid-cols-4">
        {funnel.stages.map((stage) => (
          <li key={stage.key} className="stage-card grid min-w-0 content-start gap-1.5 p-3" data-stage={stage.key}>
            <StageChip stage={stage.key} />
            <span className="num text-3xl font-medium leading-none text-ui-text-primary">{stage.count}</span>
            <small className="text-xs text-ui-text-muted">
              {stage.hint}
              {funnel.total > 0 && <span className="num"> &middot; {Math.round(stage.pct)}%</span>}
            </small>
          </li>
        ))}
      </ol>
      <p className="border-t border-ui-border px-4 py-2 text-xs text-ui-text-muted">
        Current stage of each active idea &middot; <span className="num">{funnel.total}</span> total
      </p>
    </section>
  );
}
