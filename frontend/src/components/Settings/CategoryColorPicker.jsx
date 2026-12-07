import { useId } from "react";
import { useTranslation } from "react-i18next";
import { CATEGORY_PALETTE } from "../../utils/categoryColors";

// Category color choice: "Automatic" (app default), one of the palette
// colors or any color via the browser picker. value = "#RRGGBB" or null.
export default function CategoryColorPicker({ value, onChange, autoColor, label }) {
  const { t } = useTranslation();
  const name = useId();
  const isCustom = value && !CATEGORY_PALETTE.some((c) => c.toLowerCase() === value.toLowerCase());

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-xs text-ui-text-muted">{label ?? t("settings.fields.color")}</legend>
      <div className="flex flex-wrap items-center gap-1.5">
        <label className="cursor-pointer">
          <input type="radio" name={name} checked={!value} onChange={() => onChange(null)} className="peer sr-only" />
          <span className="inline-flex items-center gap-1.5 rounded-md border border-ui-border px-2 py-1 text-xs text-ui-text-secondary peer-checked:border-ui-text-primary peer-checked:font-medium peer-checked:text-ui-text-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent-500">
            <i aria-hidden="true" className="h-3 w-3 rounded-full border border-dashed border-ui-text-muted" style={autoColor ? { background: autoColor } : undefined} />
            {t("settings.colors.automatic")}
          </span>
        </label>

        {CATEGORY_PALETTE.map((c) => (
          <label key={c} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              aria-label={c}
              checked={Boolean(value) && value.toLowerCase() === c.toLowerCase()}
              onChange={() => onChange(c)}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className="block h-6 w-6 rounded-full border-2 border-transparent peer-checked:border-ui-text-primary peer-checked:ring-2 peer-checked:ring-ui-surface peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-500"
              style={{ background: c }}
            />
          </label>
        ))}

        <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-xs text-ui-text-secondary hover:text-ui-text-primary ${isCustom ? "border-ui-text-primary font-medium text-ui-text-primary" : "border-ui-border"}`}>
          <input
            type="color"
            aria-label={t("settings.colors.customLabel")}
            value={value || "#888888"}
            onChange={(e) => onChange(e.target.value)}
            className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
          />
          {t("settings.colors.custom")}
        </label>
      </div>
    </fieldset>
  );
}
