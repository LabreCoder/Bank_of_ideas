import { useAuth } from "../../context/AuthContext";

// UC-16: só para admin, "Show: Everyone / Only mine". A escolha vale para Ideas,
// Planning, Cycles e Dashboard ao mesmo tempo (fica lembrada neste navegador);
// trocar remonta a página e as listas são buscadas de novo (MainLayout).
// Para member não aparece: ele sempre vê só o que é seu.
export default function ScopeToggle({ className = "" }) {
  const { isAdmin, scope, setScope } = useAuth();
  if (!isAdmin) return null;
  const options = [
    { id: "all", label: "Everyone" },
    { id: "mine", label: "Only mine" },
  ];
  return (
    <div className={`flex shrink-0 items-center gap-2 text-sm ${className}`}>
      <span className="text-ui-text-muted" id="scope-toggle-label">
        Show:
      </span>
      <div role="radiogroup" aria-labelledby="scope-toggle-label" className="inline-flex rounded-md border border-ui-border p-0.5">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={scope === opt.id}
            onClick={() => setScope(opt.id)}
            className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              scope === opt.id
                ? "bg-ui-surface-2 text-ui-text-primary"
                : "text-ui-text-muted hover:text-ui-text-primary"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
