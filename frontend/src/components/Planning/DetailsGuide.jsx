import { useTranslation } from "react-i18next";
import { Button } from "../ui";

// Line under an empty planning "Details" field whose idea has a description (user request
// of 2026-12-30). The field shows that description as its placeholder (faded, in both
// themes, through the global ::placeholder color): it is a guide, not saved text. This line
// says so and offers to copy it into the field, for whoever wants to edit it instead of
// writing from scratch.
export default function DetailsGuide({ id, onUse }) {
  const { t } = useTranslation();
  return (
    <p id={id} className="mt-1 flex flex-wrap items-baseline gap-x-2 text-xs text-ui-text-muted">
      <span>{t("planning.detailsGuide")}</span>
      <Button variant="accent-text" size="inline-xs" onClick={onUse}>
        {t("planning.detailsUseGuide")}
      </Button>
    </p>
  );
}
