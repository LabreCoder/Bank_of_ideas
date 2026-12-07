import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AMBIENT_SOUNDS, useSound } from "../context/SoundContext";

function VolumeOnIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" strokeLinecap="round" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" strokeLinecap="round" />
    </svg>
  );
}

function VolumeOffIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <line x1="23" y1="9" x2="17" y2="15" strokeLinecap="round" />
      <line x1="17" y1="9" x2="23" y2="15" strokeLinecap="round" />
    </svg>
  );
}

// Ambient sound in the top bar: the button opens a small panel with play/pause,
// track choice and volume — it can be changed from any page, without going to Settings.
export default function SoundToggle() {
  const { t } = useTranslation();
  const { sound, setSound, playing, setPlaying, volume, setVolume } = useSound();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);
  const panelId = useId();
  const volumeId = useId();

  const isPlaying = playing && sound !== "none";
  const tracks = AMBIENT_SOUNDS.filter((s) => s.id !== "none");

  // Closes with Esc or an outside click; focus returns to the button.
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

  const pick = (id) => {
    setSound(id);
    setPlaying(true);
  };

  const togglePlay = () => {
    if (sound === "none") pick(tracks[0].id);
    else setPlaying(!playing);
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t(isPlaying ? "layout.sound.openPlaying" : "layout.sound.openOff")}
        title={t("layout.sound.title")}
        className={`inline-flex items-center justify-center rounded-md border p-2 transition-colors ${
          isPlaying
            ? "border-ui-accent text-ui-accent"
            : "border-ui-border bg-ui-surface-2 text-ui-text-secondary hover:text-ui-text-primary"
        }`}
      >
        {isPlaying ? <VolumeOnIcon /> : <VolumeOffIcon />}
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label={t("layout.sound.title")}
          className="absolute right-0 z-50 mt-2 w-60 space-y-3 rounded-lg border border-ui-border bg-ui-surface p-3 shadow-lg max-sm:fixed max-sm:inset-x-4 max-sm:top-14 max-sm:w-auto"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-ui-text-primary">{t("layout.sound.title")}</span>
            <button
              type="button"
              onClick={togglePlay}
              className="rounded-md bg-accent-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-accent-700"
            >
              {t(isPlaying ? "layout.sound.pause" : "layout.sound.play")}
            </button>
          </div>

          <div role="radiogroup" aria-label={t("layout.sound.track")} className="flex flex-wrap gap-1.5">
            {tracks.map((track) => {
              const on = sound === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => pick(track.id)}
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
        </div>
      )}
    </div>
  );
}
