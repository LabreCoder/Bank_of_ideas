import { AuthShell } from "../../components/auth/AuthShell";

// UC-01: instância nova. O primeiro admin só é criado pela linha de comando no
// servidor (não existe cadastro pela web), para ninguém "tomar" a instância.
export default function NoAdmin() {
  return (
    <AuthShell title="No admin yet" subtitle="This Bank of Ideas has no accounts yet.">
      <p className="text-sm text-ui-text-secondary">
        Ask the person who runs the server to create one with:
      </p>
      <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-all rounded-md border border-ui-border bg-ui-surface-2 p-3 font-mono text-xs text-ui-text-primary">
        docker compose exec api python -m cli create-admin
      </pre>
      <p className="mt-3 text-sm text-ui-text-muted">Then reload this page and sign in.</p>
    </AuthShell>
  );
}
