import { Link } from "react-router-dom";
import { Trans, useTranslation } from "react-i18next";
import { Button } from "../ui";

// Notice shown when the API refuses a deletion (409): the item is still used
// by ideas. Instead of just an error message, it takes the user to them.
//   kind: "category" | "owner"   id/name: item that could not be removed.
export default function InUseNotice({ kind, id, name, onDismiss }) {
  const { t } = useTranslation();
  const param = kind === "category" ? "category" : "owner";
  return (
    <div
      role="alert"
      className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-status-red-border bg-status-red-bg p-3 text-sm text-status-red-fg"
    >
      <p className="min-w-0 flex-1 basis-60">
        {/* The name is user data: it goes in as the <name/> element, never parsed as markup. */}
        <Trans
          t={t}
          i18nKey={kind === "category" ? "settings.items.inUseCategory" : "settings.items.inUseOwner"}
          components={{ name: <strong className="break-words">{name}</strong> }}
        />
      </p>
      <span className="flex flex-wrap items-center gap-3">
        <Link to={`/ideas?${param}=${id}`} className="font-medium underline">
          {t("settings.items.showIdeas")}
        </Link>
        <Button variant="secondary" size="xs" onClick={onDismiss}>
          {t("settings.items.ok")}
        </Button>
      </span>
    </div>
  );
}
