import { Link } from "react-router-dom";
import { Trans, useTranslation } from "react-i18next";
import { StageChip } from "../ui";
import HelpTip from "../onboarding/HelpTip";
import { stageLabel } from "../../utils/labels";

export default function StageFunnelCard({ funnel }) {
  const { t } = useTranslation();
  return (
    <section className="panel" aria-labelledby="funnel-title" data-tour="stage-funnel">
      <h3 id="funnel-title" className="panel-title">
        {t("dashboard.funnel.title")}
        <HelpTip label={t("dashboard.funnel.helpLabel")}>{t("dashboard.funnel.help")}</HelpTip>
        <small>{t("dashboard.funnel.subtitle")}</small>
        <Link to="/ideas" className="ml-auto text-xs font-normal text-ui-accent hover:underline">
          {t("dashboard.funnel.explore")}
        </Link>
      </h3>

      <ol className="grid grid-cols-2 gap-2.5 p-4 md:grid-cols-4">
        {/* UX review (UX-35): each stage opens Ideas filtered by it (it used to be a dead end). */}
        {funnel.stages.map((stage) => (
          <li key={stage.key} className="min-w-0">
            <Link
              to={`/ideas?stage=${stage.key}`}
              aria-label={t("dashboard.funnel.openStage", { stage: stageLabel(stage.key), count: stage.count })}
              className="stage-card stage-card-interactive grid h-full min-w-0 content-start gap-1.5 p-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-600"
              data-stage={stage.key}
            >
              <StageChip stage={stage.key} />
              <span className="num text-3xl font-medium leading-none text-ui-text-primary">{stage.count}</span>
              <small className="text-xs text-ui-text-muted">
                {stage.hint}
                {funnel.total > 0 && <span className="num"> &middot; {Math.round(stage.pct)}%</span>}
              </small>
            </Link>
          </li>
        ))}
      </ol>
      <p className="border-t border-ui-border px-4 py-2 text-xs text-ui-text-muted">
        <Trans
          i18nKey="dashboard.funnel.footer"
          values={{ total: funnel.total }}
          components={{ num: <span className="num" /> }}
        />
      </p>
    </section>
  );
}
