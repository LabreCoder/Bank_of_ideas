import { getCategoryColor } from "../../utils/categoryColors";
import { STAGES } from "../../utils/stage";

// Limite por categoria pra a linha não crescer sem fim; o resto vira "+N".
const MAX_TILES = 40;

// Um quadradinho por ideia. O estágio aparece pela forma do preenchimento
// (tracejado, contorno, meio preenchido, cheio com ✓), não só pela cor.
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
      title={`${item.name} — ${STAGES[item.stage].label}`}
      style={{ ...base, ...(styleByStage[item.stage] ?? styleByStage.shaping) }}
      aria-hidden="true"
    >
      {item.stage === "shipped" ? "✓" : ""}
    </span>
  );
}

export default function CategoryBalanceCard({ rows, colorMap }) {
  return (
    <section className="panel" aria-labelledby="energy-title">
      <h3 id="energy-title" className="panel-title">
        Where your energy goes <small>one square per idea</small>
      </h3>

      {rows.length === 0 ? (
        <p className="p-4 text-sm text-ui-text-muted">No ideas to show yet.</p>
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
                    <span className="truncate">{row.name}</span>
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
            <span>Dashed: draft</span>
            <span>Outline: shaping</span>
            <span>Half-filled: in progress</span>
            <span>Solid &#10003;: shipped</span>
          </p>

          {/* Mesma informação em tabela, para leitores de tela. */}
          {/* Tabela não respeita width:1px; o wrapper sr-only é que a tira do layout. */}
          <div className="sr-only">
          <table>
            <caption>Ideas by category and stage</caption>
            <thead>
              <tr>
                <th scope="col">Category</th>
                <th scope="col">Ideas (stage)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id ?? "none"}>
                  <th scope="row">{row.name}</th>
                  <td>{row.items.map((item) => `${item.name} (${STAGES[item.stage].label})`).join("; ")}</td>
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
