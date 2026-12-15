import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import { AMBIENT_SOUNDS, useSound } from "../context/SoundContext";
import { authApi } from "../services/auth";
import { LANGUAGES, changeLanguage } from "../i18n";
import LanguageFlag from "./LanguageFlag";

// "Preferences" in the top bar (UX review D-6, approved by the user on 2026-12-14;
// docs/ux-review/01-analysis-plan-and-execution.md). Language and ambient sound, which are rarely
// changed, share one button instead of taking two places in the top bar. It replaces the old
// language menu and sound button, and the Settings "Sound" tab (UX-12: two sound controls that
// didn't match). The light/dark switch and the cycle ring stay in the top bar.

function SlidersIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="10" cy="12" r="2" />
      <circle cx="18" cy="18" r="2" />
    </svg>
  );
}

const SECTION_TITLE = "mb-1.5 text-xs font-semibold uppercase tracking-wide text-ui-text-muted";

export default function PreferencesMenu() {
  const { t, i18n } = useTranslation();
  const { user, setUser, addNotice } = useAuth();
  const { sound, setSound, playing, setPlaying, volume, setVolume } = useSound();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);
  const panelId = useId();
  const volumeId = useId();

  const current = LANGUAGES.find((l) => l.id === i18n.language) || LANGUAGES[0];
  const isPlaying = playing && sound !== "none";
  const firstTrack = AMBIENT_SOUNDS.find((s) => s.id !== "none");

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  // Language: applies at once; saving to the account is best effort and a failure is said (UX-13).
  const chooseLanguage = (language) => {
    if (language === i18n.language) return;
    changeLanguage(language);
    if (user) {
      authApi
        .setLanguage(language)
        .then(setUser)
        .catch(() => addNotice?.(i18n.t("common.language.saveError", { lng: language })));
    }
  };

  // Sound: picking a track plays it; "None" stops it (as the old Settings tab offered).
  const pickSound = (id) => {
    setSound(id);
    setPlaying(id !== "none");
  };
  const togglePlay = () => {
    if (sound === "none") pickSound(firstTrack.id);
    else setPlaying(!playing);
  };

  const buttonLabel = t("layout.preferences.open", {
    language: current.label,
    sound: t(isPlaying ? "layout.preferences.soundOn" : "layout.preferences.soundOff"),
  });

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={buttonLabel}
        title={t("layout.preferences.title")}
        className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500 ${
          isPlaying
            ? "border-ui-accent text-ui-accent"
            : "border-ui-border text-ui-text-secondary hover:border-ui-text-muted hover:text-ui-text-primary"
        }`}
      >
        <SlidersIcon />
        <LanguageFlag id={current.id} className="hidden h-3.5 w-5 shrink-0 sm:block" />
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label={t("layout.preferences.title")}
          className="absolute right-0 z-50 mt-2 w-64 space-y-4 rounded-lg border border-ui-border bg-ui-surface p-3 shadow-lg max-sm:fixed max-sm:inset-x-4 max-sm:top-14 max-sm:w-auto"
        >
          <p className="text-[13px] font-semibold text-ui-text-primary">{t("layout.preferences.title")}</p>

          <section aria-label={t("common.language.label")}>
            <p className={SECTION_TITLE} aria-hidden="true">{t("common.language.label")}</p>
            <ul className="space-y-0.5">
              {LANGUAGES.map((language) => {
                const selected = language.id === current.id;
                return (
                  <li key={language.id}>
                    <button
                      type="button"
                      lang={language.id}
                      aria-pressed={selected}
                      onClick={() => chooseLanguage(language.id)}
                      className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm transition-colors hover:bg-ui-surface-2 ${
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
          </section>

          <section aria-label={t("layout.sound.title")} className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className={`${SECTION_TITLE} mb-0`} aria-hidden="true">{t("layout.sound.title")}</p>
              <button
                type="button"
                onClick={togglePlay}
                className="rounded-md bg-accent-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-accent-700"
              >
                {t(isPlaying ? "layout.sound.pause" : "layout.sound.play")}
              </button>
            </div>
            <div role="radiogroup" aria-label={t("layout.sound.track")} className="flex flex-wrap gap-1.5">
              {AMBIENT_SOUNDS.map((track) => {
                const on = sound === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => pickSound(track.id)}
                    className={`rounded-full border px-2.5 py-1 text-[13px] transition-colors ${
                      on
                        ? "border-ui-text-primary font-medium text-ui-text-primary"
                        : "border-ui-border text-ui-text-secondary hover:text-ui-text-primary"
                    }`}
                  >
                    {track.label}
                  </button>
                );
              })}
            </div>
            <div>
              <label htmlFor={volumeId} className="mb-1 flex justify-between text-xs text-ui-text-muted">
                <span>{t("layout.sound.volume")}</span>
                <span className="num">{Math.round(volume * 100)}%</span>
              </label>
              <input
                id={volumeId}
                type="range"
                min="0"
                max="100"
                step="5"
                value={Math.round(volume * 100)}
                onChange={(e) => setVolume(Number(e.target.value) / 100)}
                className="w-full accent-[rgb(var(--color-accent-600))]"
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
