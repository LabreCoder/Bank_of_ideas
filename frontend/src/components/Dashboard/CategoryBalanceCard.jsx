import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getCategoryColor } from "../../utils/categoryColors";
import { stageLabel } from "../../utils/labels";

// Limit per category so the row doesn't grow endlessly; the rest becomes "+N".
const MAX_TILES = 40;

// One little square per idea. The stage shows through the fill shape
// (dashed, outline, half filled, full with ✓), not only through color.
function Tile({ item, color }) {
  const base = {
    width: 22,
    height: 22,
    borderRadius: 4,
    display: "grid",
    placeItems: "center",
    fontSize: 12,
    lineHeight: 1,
    color: "#1f2937",
  };
  const styleByStage = {
    draft: { border: `1.5px dashed ${color}` },
    shaping: { border: `1.5px solid ${color}` },
    progress: { border: `1.5px solid ${color}`, backgroundColor: `color-mix(in srgb, ${color} 35%, transparent)` },
    shipped: { backgroundColor: color },
  };
  return (
    <span
      title={`${item.name} — ${stageLabel(item.stage)}`}
      style={{ ...base, ...(styleByStage[item.stage] ?? styleByStage.shaping) }}
      aria-hidden="true"
    >
      {item.stage === "shipped" ? "✓" : ""}
    </span>
  );
}

export default function CategoryBalanceCard({ rows, colorMap }) {
  const { t } = useTranslation();
  return (
    <section className="panel" aria-labelledby="energy-title" data-tour="energy">
      <h3 id="energy-title" className="panel-title">
        {t("dashboard.energy.title")} <small>{t("dashboard.energy.subtitle")}</small>
      </h3>

      {rows.length === 0 ? (
        <p className="p-4 text-sm text-ui-text-muted">{t("dashboard.energy.empty")}</p>
      ) : (
        <>
          <ul className="grid gap-3 p-4">
            {rows.map((row) => {
              const color = getCategoryColor(colorMap, row.id);
              const shown = row.items.slice(0, MAX_TILES);
              const hidden = row.items.length - shown.length;
              return (
                <li key={row.id ?? "none"} className="grid gap-1.5">
                  <span className="flex min-w-0 items-center gap-2 text-sm text-ui-text-primary">
                    <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                    {/* UX review (UX-35): the category opens Ideas filtered by it. */}
                    {row.id != null ? (
                      <Link to={`/ideas?category=${row.id}`} className="truncate hover:underline">
                        {row.name}
                      </Link>
                    ) : (
                      <span className="truncate">{row.name}</span>
                    )}
                    <span className="num shrink-0 text-xs text-ui-text-muted">
                      {row.count} &middot; {Math.round(row.pct)}%
                    </span>
                  </span>
                  <span className="flex flex-wrap gap-[5px]">
                    {shown.map((item) => (
                      <Tile key={item.id} item={item} color={color} />
                    ))}
                    {hidden > 0 && <span className="num self-center text-xs text-ui-text-muted">+{hidden}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
          <p
            className="flex flex-wrap gap-x-3 gap-y-1 border-t border-ui-border px-4 py-2 text-xs text-ui-text-muted"
            aria-hidden="true"
          >
            <span>{t("dashboard.energy.legendDraft")}</span>
            <span>{t("dashboard.energy.legendShaping")}</span>
            <span>{t("dashboard.energy.legendProgress")}</span>
            <span>{t("dashboard.energy.legendShipped")}</span>
          </p>

          {/* Same information as a table, for screen readers. */}
          {/* Tables ignore width:1px; the sr-only wrapper is what removes it from the layout. */}
          <div className="sr-only">
          <table>
            <caption>{t("dashboard.energy.tableCaption")}</caption>
            <thead>
              <tr>
                <th scope="col">{t("dashboard.energy.tableCategory")}</th>
                <th scope="col">{t("dashboard.energy.tableIdeas")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id ?? "none"}>
                  <th scope="row">{row.name}</th>
                  <td>{row.items.map((item) => `${item.name} (${stageLabel(item.stage)})`).join("; ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}
    </section>
  );
}
