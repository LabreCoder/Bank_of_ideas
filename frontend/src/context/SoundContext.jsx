import { createContext, useContext, useEffect, useState } from "react";

export const AMBIENT_SOUNDS = [
  { id: "none", label: "None" },
  { id: "piano", label: "Piano" },
  { id: "soft", label: "Soft" },
];

const STORAGE_KEY = "content-planner-ambient-sound";
const DEFAULT_SOUND = "none";
const VOLUME_KEY = "content-planner-ambient-volume";
const DEFAULT_VOLUME = 0.4;

// Volume salvo entre 0 e 1; valor inválido ou storage indisponível cai no padrão.
function readStoredVolume() {
  try {
    const v = Number(localStorage.getItem(VOLUME_KEY));
    return localStorage.getItem(VOLUME_KEY) !== null && v >= 0 && v <= 1 ? v : DEFAULT_VOLUME;
  } catch {
    return DEFAULT_VOLUME;
  }
}

const isValidSound = (id) => AMBIENT_SOUNDS.some((s) => s.id === id);

// Valor salvo pode ser de uma versão antiga (ex.: "lofi", removido) ou o
// storage pode estar indisponível (janela privada): cai no padrão.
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
  // playing começa sempre false, mesmo que a última faixa escolhida não
  // seja "none" — autoplay ao carregar a página é bloqueado pela maioria
  // dos navegadores de qualquer forma, então nem vale tentar.
  const [playing, setPlaying] = useState(false);
  const [volume, setVolumeState] = useState(readStoredVolume);

  useEffect(() => {
    try {
      localStorage.setItem(VOLUME_KEY, String(volume));
    } catch {
      // storage indisponível: vale só para esta sessão
    }
  }, [volume]);

  const setVolume = (v) => setVolumeState(Math.min(1, Math.max(0, Number(v) || 0)));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, sound);
    } catch {
      // storage indisponível: a escolha vale só para esta sessão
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

// Hook que qualquer componente usa: const { sound, setSound, playing, togglePlaying } = useSound();
export function useSound() {
  const context = useContext(SoundContext);
  if (!context) {
    throw new Error("useSound must be used within a SoundProvider");
  }
  return context;
}