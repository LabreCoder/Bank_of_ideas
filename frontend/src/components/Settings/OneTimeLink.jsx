import { useId, useRef, useState } from "react";
import { Button, Input } from "../ui";

// Link de convite ou de redefinição mostrado UMA vez (UC-02, UC-13): a API
// não guarda o token, então ao fechar o aviso o link não volta mais.
// "Copy link" usa a área de transferência; sem ela, seleciona o texto para o
// admin copiar à mão.
export default function OneTimeLink({ link, message, onDone }) {
  const inputRef = useRef(null);
  const inputId = useId();
  const [copyState, setCopyState] = useState(null); // "copied" | "manual"

  const selectLink = () => {
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.select();
  };

  const handleCopy = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(link);
      setCopyState("copied");
    } catch {
      selectLink();
      setCopyState("manual");
    }
  };

  return (
    <div
      role="status"
      className="rounded-md border border-status-emerald-border bg-status-emerald-bg p-3 text-sm text-status-emerald-fg"
    >
      <p className="[overflow-wrap:anywhere]">{message}</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <label htmlFor={inputId} className="sr-only">
          Link
        </label>
        <Input
          id={inputId}
          ref={inputRef}
          type="text"
          readOnly
          value={link}
          onFocus={(e) => e.target.select()}
          className="min-w-0 font-mono text-xs"
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" size="md" onClick={handleCopy}>
            Copy link
          </Button>
          <Button variant="secondary" size="md" onClick={onDone}>
            Done
          </Button>
        </div>
      </div>
      <p className="mt-2 text-xs" aria-live="polite">
        {copyState === "copied"
          ? "Link copied."
          : copyState === "manual"
            ? "Couldn't copy automatically. The link is selected: press Ctrl+C (or ⌘C) to copy it."
            : "This link is shown only once. Copy it before you close this message."}
      </p>
    </div>
  );
}
