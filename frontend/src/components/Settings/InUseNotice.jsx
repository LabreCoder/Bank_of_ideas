import { Link } from "react-router-dom";
import { Button } from "../ui";

// Aviso mostrado quando a API recusa a exclusão (409): o item ainda é usado
// por ideias. Em vez de só uma mensagem de erro, leva o usuário até elas.
//   kind: "category" | "owner"   id/name: item que não pôde ser removido.
export default function InUseNotice({ kind, id, name, onDismiss }) {
  const param = kind === "category" ? "category" : "owner";
  return (
    <div
      role="alert"
      className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-status-red-border bg-status-red-bg p-3 text-sm text-status-red-fg"
    >
      <p className="min-w-0 flex-1 basis-60">
        <strong className="break-words">{name}</strong> is used by ideas, so it can&apos;t be removed yet. Move them to
        another {kind} first.
      </p>
      <span className="flex flex-wrap items-center gap-3">
        <Link to={`/ideas?${param}=${id}`} className="font-medium underline">
          Show these ideas
        </Link>
        <Button variant="secondary" size="xs" onClick={onDismiss}>
          OK
        </Button>
      </span>
    </div>
  );
}
