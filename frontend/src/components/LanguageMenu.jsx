import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import { authApi } from "../services/auth";
import { LANGUAGES, changeLanguage } from "../i18n";
import LanguageFlag from "./LanguageFlag";

// Top bar language button (option A of the top bar study, 2026-12-07): flag + short code
// ("PT" / "EN") in a button the size of the others; it opens a list with flag + full name.
// Like Settings → Profile → Language: applies at once and, when signed in, is saved to the
// account (docs/translation/01-analysis-plan-and-execution.md, decision L-1).
const CODES = { en: "EN", "pt-BR": "PT" };

export default function LanguageMenu() {
  const { t, i18n } = useTranslation();
  const { user, setUser, addNotice } = useAuth();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const listId = useId();
  const current = LANGUAGES.find((l) => l.id === i18n.language) || LANGUAGES[0];

  // Disclosure: closes on a click outside or Esc (focus goes back to the button).
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const choose = (language) => {
    setOpen(false);
    buttonRef.current?.focus();
    if (language === i18n.language) return;
    changeLanguage(language);
    // Saving is best effort: if it fails, the language still applies in this browser, and
    // (UX review UX-13) the person is told, as in Settings → Profile. The message is read
    // in the new language.
    if (user) {
      authApi
        .setLanguage(language)
        .then(setUser)
        .catch(() => addNotice?.(i18n.t("common.language.saveError", { lng: language })));
    }
  };

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={t("layout.topbar.languageButton", { language: current.label })}
        title={t("layout.topbar.languageButton", { language: current.label })}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 items-center gap-1.5 rounded-md border border-ui-border px-1.5 text-xs sm:px-2 font-semibold text-ui-text-secondary transition-colors hover:border-ui-text-muted hover:text-ui-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500"
      >
        <LanguageFlag id={current.id} className="h-3.5 w-5 shrink-0" />
        {/* Phones: flag only (at 320px with Extra large text the code pushed the avatar off screen). */}
        <span aria-hidden="true" className="hidden sm:inline">{CODES[current.id]}</span>
      </button>
      {open && (
        <ul
          id={listId}
          className="absolute right-0 top-full z-40 mt-2 min-w-[13rem] rounded-md border border-ui-border bg-ui-surface p-1 shadow-lg"
        >
          {LANGUAGES.map((language) => {
            const selected = language.id === current.id;
            return (
              <li key={language.id}>
                <button
                  type="button"
                  lang={language.id}
                  aria-pressed={selected}
                  onClick={() => choose(language.id)}
                  className={`flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm transition-colors hover:bg-ui-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-500 ${
                    selected ? "font-semibold text-ui-text-primary" : "text-ui-text-secondary"
                  }`}
                >
                  <LanguageFlag id={language.id} className="h-3.5 w-5 shrink-0" />
                  <span className="flex-1">{language.label}</span>
                  {selected && <span aria-hidden="true">✓</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
