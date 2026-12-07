import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Input } from "../ui";

// Invite or reset link shown ONCE (UC-02, UC-13): the API
// doesn't store the token, so once the notice is closed the link never comes back.
// "Copy link" uses the clipboard; without it, it selects the text for the
// admin to copy by hand.
export default function OneTimeLink({ link, message, onDone }) {
  const { t } = useTranslation();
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
          {t("settings.oneTimeLink.label")}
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
            {t("settings.oneTimeLink.copy")}
          </Button>
          <Button variant="secondary" size="md" onClick={onDone}>
            {t("common.actions.done")}
          </Button>
        </div>
      </div>
      <p className="mt-2 text-xs" aria-live="polite">
        {copyState === "copied"
          ? t("settings.oneTimeLink.copied")
          : copyState === "manual"
            ? t("settings.oneTimeLink.manual")
            : t("settings.oneTimeLink.once")}
      </p>
    </div>
  );
}
