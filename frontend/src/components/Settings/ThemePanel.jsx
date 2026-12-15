import { useTranslation } from "react-i18next";
import { useTheme } from "../../context/ThemeContext";
import { STAGE_ORDER } from "../../utils/stage";
import { StageChip } from "../ui";

// Clickable swatch (as in the prototype): a hidden native radio (keyboard and
// screen reader keep working) + a pill that shows the selection.
function Swatch({ name, checked, onChange, label, dotTheme }) {
  return (
    <label className="cursor-pointer">
      <input type="radio" name={name} checked={checked} onChange={onChange} className="peer sr-only" />
      <span className="inline-flex items-center gap-2 rounded-md border border-ui-border bg-ui-surface px-2.5 py-1.5 text-[13px] text-ui-text-secondary transition-colors hover:text-ui-text-primary peer-checked:border-ui-text-primary peer-checked:font-medium peer-checked:text-ui-text-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-500">
        {dotTheme && (
          // data-theme here makes the dot read that theme's scale, without changing the app theme.
          <i
            data-theme={dotTheme}
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 rounded-full"
            style={{ background: "rgb(var(--color-accent-600))" }}
          />
        )}
        {label}
      </span>
    </label>
  );
}

// Scale without "archived": it is the one shown in the Dashboard funnel.
const PREVIEW_STAGES = STAGE_ORDER.filter((s) => s !== "archived");

export default function ThemePanel() {
  const { t } = useTranslation();
  const { theme, setTheme, availableThemes, textSize, setTextSize, textSizes, modePreference, setModePreference, modePreferences } =
    useTheme();

  return (
    <section className="panel" aria-labelledby="settings-appearance-title">
      <h3 id="settings-appearance-title" className="panel-title">
        {t("settings.tabs.appearance")} <small>{t("settings.appearance.subtitle")}</small>
      </h3>

      <div className="grid gap-6">
        {/* UX review (UX-14): light / dark / system can be chosen here too, where people look for it
            (it used to say only "use the sun/moon switch in the top bar"). Same state as that switch. */}
        <div role="radiogroup" aria-labelledby="settings-mode-heading">
          <h4 id="settings-mode-heading" className="text-[13px] font-medium text-ui-text-primary">
            {t("settings.appearance.modeTitle")}
          </h4>
          <p className="mb-2.5 text-xs text-ui-text-muted">{t("settings.appearance.modeHint")}</p>
          <div className="flex flex-wrap gap-2">
            {modePreferences.map((id) => (
              <Swatch
                key={id}
                name="mode"
                checked={modePreference === id}
                onChange={() => setModePreference(id)}
                label={t(`settings.appearance.modes.${id}`)}
              />
            ))}
          </div>
        </div>

        <div role="radiogroup" aria-labelledby="settings-theme-heading" data-tour="appearance">
          <h4 id="settings-theme-heading" className="text-[13px] font-medium text-ui-text-primary">
            {t("settings.appearance.accentTitle")}
          </h4>
          <p className="mb-2.5 text-xs text-ui-text-muted">{t("settings.appearance.accentHint")}</p>
          <div className="flex flex-wrap gap-2">
            {/* Color and size names are shared with the rest of the app (layout.appearance). */}
            {availableThemes.map((item) => (
              <Swatch
                key={item.id}
                name="theme"
                checked={theme === item.id}
                onChange={() => setTheme(item.id)}
                label={t(`layout.appearance.themes.${item.id}`, { defaultValue: item.label })}
                dotTheme={item.id}
              />
            ))}
          </div>
        </div>

        {/* Accessibility: enlarges text, spacing and controls across the whole interface. */}
        <div role="radiogroup" aria-labelledby="settings-text-size-heading" className="section-rule">
          <h4 id="settings-text-size-heading" className="text-[13px] font-medium text-ui-text-primary">
            {t("settings.appearance.textSizeTitle")}
          </h4>
          <p className="mb-2.5 text-xs text-ui-text-muted">{t("settings.appearance.textSizeHint")}</p>
          <div className="flex flex-wrap gap-2">
            {textSizes.map((s) => (
              <Swatch
                key={s.id}
                name="text-size"
                checked={textSize === s.id}
                onChange={() => setTextSize(s.id)}
                label={t(`layout.appearance.textSizes.${s.id}`, { defaultValue: s.label })}
              />
            ))}
          </div>
        </div>

        <div className="section-rule">
          <h4 className="text-[13px] font-medium text-ui-text-primary">{t("settings.appearance.previewTitle")}</h4>
          <p className="mb-2.5 text-xs text-ui-text-muted">{t("settings.appearance.previewHint")}</p>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {PREVIEW_STAGES.map((stage) => (
              <li key={stage}>
                <StageChip stage={stage} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
