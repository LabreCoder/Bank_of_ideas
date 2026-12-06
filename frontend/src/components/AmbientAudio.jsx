import { useEffect, useRef } from "react";
import { useSound } from "../context/SoundContext";

// Files in public/ are served from the site ROOT by Vite —
// the path is absolute (/audio/...), never relative to the JS file
// (../../public/audio/... will never resolve correctly).
// Local tracks only: no external CDN (it can go down and doesn't work offline).
const SOUNDS = {
  piano: "/audio/piano.mp3",
  soft: "/audio/soft.mp3",
};

export default function AmbientAudio() {
  const { sound, playing, volume } = useSound();
  const audioRef = useRef(null);
  const currentSrcRef = useRef(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const src = SOUNDS[sound];

    if (!playing || sound === "none" || !src) {
      audio.pause();
      return;
    }

    // Only swaps the src if the track really changed — swapping every time
    // "playing" changes would restart the track from zero even without changing sound.
    if (currentSrcRef.current !== src) {
      audio.src = src;
      currentSrcRef.current = src;
    }

    audio.loop = true;
    audio.play().catch(() => {
      // Autoplay blocked by the browser until the user interacts with the
      // page — common on first load, ignored silently.
    });
  }, [sound, playing]);

  // Volume changes immediately, without restarting the track.
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  // No `controls`: it is headless on purpose, play/pause is done via
  // Context by another component (today the SoundPanel, later the icon).
  return <audio ref={audioRef} />;
}