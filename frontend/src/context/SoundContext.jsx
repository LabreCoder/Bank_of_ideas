import { createContext, useContext, useEffect, useState } from "react";
import { tx } from "../i18n/runtime";

// `label` is read when rendered, so it follows the interface language (i18n/<lang>/layout.js).
const track = (id) => ({
  id,
  get label() {
    return tx(`layout.sound.tracks.${id}`);
  },
});

export const AMBIENT_SOUNDS = [track("none"), track("piano"), track("soft")];

const STORAGE_KEY = "content-planner-ambient-sound";
const DEFAULT_SOUND = "none";
const VOLUME_KEY = "content-planner-ambient-volume";
const DEFAULT_VOLUME = 0.4;

// Saved volume between 0 and 1; an invalid value or unavailable storage falls back to the default.
function readStoredVolume() {
  try {
    const v = Number(localStorage.getItem(VOLUME_KEY));
    return localStorage.getItem(VOLUME_KEY) !== null && v >= 0 && v <= 1 ? v : DEFAULT_VOLUME;
  } catch {
    return DEFAULT_VOLUME;
  }
}

const isValidSound = (id) => AMBIENT_SOUNDS.some((s) => s.id === id);

// The saved value may come from an old version (e.g. "lofi", removed) or
// storage may be unavailable (private window): falls back to the default.
function readStoredSound() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isValidSound(stored) ? stored : DEFAULT_SOUND;
  } catch {
    return DEFAULT_SOUND;
  }
}

const SoundContext = createContext(null);

export function SoundProvider({ children }) {
  const [sound, setSoundState] = useState(readStoredSound);
  // playing always starts false, even if the last chosen track isn't
  // "none" — autoplay on page load is blocked by most
  // browsers anyway, so it isn't worth trying.
  const [playing, setPlaying] = useState(false);
  const [volume, setVolumeState] = useState(readStoredVolume);

  useEffect(() => {
    try {
      localStorage.setItem(VOLUME_KEY, String(volume));
    } catch {
      // storage unavailable: applies only to this session
    }
  }, [volume]);

  const setVolume = (v) => setVolumeState(Math.min(1, Math.max(0, Number(v) || 0)));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, sound);
    } catch {
      // storage unavailable: the choice applies only to this session
    }
  }, [sound]);

  const setSound = (id) => {
    setSoundState(isValidSound(id) ? id : DEFAULT_SOUND);
  };

  const togglePlaying = () => setPlaying((p) => !p);

  return (
    <SoundContext.Provider value={{ sound, setSound, playing, setPlaying, togglePlaying, volume, setVolume }}>
      {children}
    </SoundContext.Provider>
  );
}

// Hook any component uses: const { sound, setSound, playing, togglePlaying } = useSound();
export function useSound() {
  const context = useContext(SoundContext);
  if (!context) {
    throw new Error("useSound must be used within a SoundProvider");
  }
  return context;
}