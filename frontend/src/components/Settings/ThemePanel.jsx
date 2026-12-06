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
  const { theme, setTheme, availableThemes, textSize, setTextSize, textSizes } = useTheme();

  return (
    <section className="panel" aria-labelledby="settings-appearance-title">
      <h3 id="settings-appearance-title" className="panel-title">
        Appearance <small>accent color and text size</small>
      </h3>

      <div className="grid gap-6">
        <p className="text-sm text-ui-text-muted">Light and dark mode: use the sun/moon switch in the top bar.</p>

        <div role="radiogroup" aria-labelledby="settings-theme-heading" data-tour="appearance">
          <h4 id="settings-theme-heading" className="text-[13px] font-medium text-ui-text-primary">
            Accent color
          </h4>
          <p className="mb-2.5 text-xs text-ui-text-muted">Used across the app.</p>
          <div className="flex flex-wrap gap-2">
            {availableThemes.map((t) => (
              <Swatch key={t.id} name="theme" checked={theme === t.id} onChange={() => setTheme(t.id)} label={t.label} dotTheme={t.id} />
            ))}
          </div>
        </div>

        {/* Accessibility: enlarges text, spacing and controls across the whole interface. */}
        <div role="radiogroup" aria-labelledby="settings-text-size-heading" className="section-rule">
          <h4 id="settings-text-size-heading" className="text-[13px] font-medium text-ui-text-primary">
            Text size
          </h4>
          <p className="mb-2.5 text-xs text-ui-text-muted">Make text and controls larger across the app.</p>
          <div className="flex flex-wrap gap-2">
            {textSizes.map((s) => (
              <Swatch key={s.id} name="text-size" checked={textSize === s.id} onChange={() => setTextSize(s.id)} label={s.label} />
            ))}
          </div>
        </div>

        <div className="section-rule">
          <h4 className="text-[13px] font-medium text-ui-text-primary">Stage scale preview</h4>
          <p className="mb-2.5 text-xs text-ui-text-muted">How the accent color looks on the idea stages.</p>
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
