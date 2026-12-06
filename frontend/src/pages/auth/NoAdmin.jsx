import { AuthShell } from "../../components/auth/AuthShell";

// UC-01: new instance. The first admin can only be created from the command line on the
// server (there is no web sign-up), so nobody can "take over" the instance.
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
