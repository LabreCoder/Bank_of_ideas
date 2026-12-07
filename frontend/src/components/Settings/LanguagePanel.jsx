import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../context/AuthContext";
import { authApi } from "../../services/auth";
import { LANGUAGES, changeLanguage } from "../../i18n";
import LanguageFlag from "../LanguageFlag";

// Settings → Profile → "Language" (docs/translation/01-analysis-plan-and-execution.md, decision L-1).
// Like the theme, it applies at once (no Save button); it is also saved to the account, so it
// follows the person to any computer. If saving fails, the language still applies here.
// One card per language (flag + name in itself), a native radio group underneath.
export default function LanguagePanel() {
  const { t, i18n } = useTranslation();
  const { setUser } = useAuth();
  const [status, setStatus] = useState(null); // null | "saved" | "error"

  const handleChange = async (language) => {
    if (language === i18n.language) return;
    changeLanguage(language);
    setStatus(null);
    try {
      setUser(await authApi.setLanguage(language));
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  };

  return (
    <section className="panel mt-6" aria-labelledby="settings-language-title">
      <h3 id="settings-language-title" className="panel-title">
        {t("common.language.label")}
      </h3>
      <div className="p-4">
        <div className="max-w-xl" role="radiogroup" aria-labelledby="settings-language-title" aria-describedby="profile-language-hint">
          <p id="profile-language-hint" className="mb-2.5 text-xs text-ui-text-muted">
            {t("common.language.hint")}
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {LANGUAGES.map((language) => {
              const selected = language.id === i18n.language;
              return (
                <label
                  key={language.id}
                  lang={language.id}
                  className={`flex min-h-[4rem] cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-3 transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent-500 ${
                    selected
                      ? "border-ui-accent bg-ui-accent-soft/40 ring-1 ring-ui-accent"
                      : "border-ui-border hover:border-ui-text-muted"
                  }`}
                >
                  <input
                    type="radio"
                    name="profile-language"
                    value={language.id}
                    checked={selected}
                    onChange={() => handleChange(language.id)}
                    className="sr-only"
                  />
                  <LanguageFlag id={language.id} className="h-5 w-7 shrink-0 rounded-sm" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm font-semibold text-ui-text-primary">{language.label}</span>
                    <span className="text-xs text-ui-text-muted">{language.description}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                      selected ? "border-[5px] border-ui-accent" : "border-ui-text-muted"
                    }`}
                  />
                </label>
              );
            })}
          </div>
          {status && (
            <p
              role={status === "error" ? "alert" : "status"}
              className={`mt-3 text-sm ${status === "error" ? "text-status-red-fg" : "text-status-emerald-fg"}`}
            >
              {t(status === "error" ? "common.language.saveError" : "common.language.saved")}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
