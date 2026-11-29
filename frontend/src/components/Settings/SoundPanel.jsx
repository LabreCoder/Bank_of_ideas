import { AMBIENT_SOUNDS, useSound } from "../../context/SoundContext";
import { Button } from "../ui";

export default function SoundPanel() {
  const { sound, setSound, playing, togglePlaying } = useSound();

  return (
    <section className="panel" aria-labelledby="settings-sound-title">
      <h3 id="settings-sound-title" className="panel-title">
        Ambient sound <small>background sound while you work</small>
      </h3>

      <div className="p-4">
        <p className="mb-4 text-xs text-ui-text-muted">
          This lives here temporarily for testing — it&apos;ll move to a topbar icon later.
        </p>

        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {AMBIENT_SOUNDS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSound(s.id)}
              aria-pressed={sound === s.id}
              className={`min-w-0 rounded-md border px-3 py-2 text-sm transition-colors ${
                sound === s.id
                  ? "border-accent-600 bg-ui-accent-soft text-ui-accent-strong"
                  : "border-ui-border text-ui-text-secondary hover:bg-ui-surface-2"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <Button variant="primary" size="md" onClick={togglePlaying} disabled={sound === "none"}>
          {playing ? "Pause" : "Play"}
        </Button>
      </div>
    </section>
  );
}
