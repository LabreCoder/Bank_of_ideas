import { createContext, useContext, useEffect, useState } from "react";
import { tx } from "../i18n/runtime";

// `label` is read when rendered, so it follows the interface language
// (i18n/<lang>/layout.js, "appearance"). The id is the value stored and compared.
const option = (group, id) => ({
  id,
  get label() {
    return tx(`layout.appearance.${group}.${id}`);
  },
});

// Must match exactly the [data-theme="..."] blocks defined in theme-variables.css.
export const AVAILABLE_THEMES = ["cyan", "indigo", "green", "magenta", "pink", "red", "yellow", "orange", "purple", "stone"].map(
  (id) => option("themes", id)
);

// Interface text size (accessibility). Must match the
// html[data-text-size="..."] selectors in index.css.
export const TEXT_SIZES = ["default", "large", "xlarge"].map((id) => option("textSizes", id));

const STORAGE_KEY = "content-planner-theme";
const MODE_STORAGE_KEY = "content-planner-mode";
const TEXT_SIZE_STORAGE_KEY = "content-planner-text-size";
const DEFAULT_THEME = "cyan";
const DEFAULT_MODE = "dark";
const MODE_PREFERENCES = ["light", "dark", "system"];
const DEFAULT_TEXT_SIZE = "default";

// localStorage may throw (private mode, blocked storage).
// In those cases the preference just doesn't persist — the interface doesn't break.
function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore: the preference stays only in the current session
  }
}

const isTheme = (id) => AVAILABLE_THEMES.some((t) => t.id === id);
const isTextSize = (id) => TEXT_SIZES.some((s) => s.id === id);

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  // Saved values are validated: a removed theme or a corrupted value in
  // storage falls back to the default instead of leaving the page without an accent color.
  const [theme, setThemeState] = useState(() => {
    const stored = readStorage(STORAGE_KEY);
    return isTheme(stored) ? stored : DEFAULT_THEME;
  });
  // UX review (UX-14): the preference can also be "system" (follow the operating system).
  // `mode` stays the mode in use ("light" | "dark"); `modePreference` is what the person chose.
  const [modePreference, setModePreferenceState] = useState(() => {
    const stored = readStorage(MODE_STORAGE_KEY);
    return MODE_PREFERENCES.includes(stored) ? stored : DEFAULT_MODE;
  });
  const [systemDark, setSystemDark] = useState(
    () => (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) ?? true
  );
  useEffect(() => {
    const query = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!query) return undefined;
    const onChange = (e) => setSystemDark(e.matches);
    query.addEventListener?.("change", onChange);
    return () => query.removeEventListener?.("change", onChange);
  }, []);
  const mode = modePreference === "system" ? (systemDark ? "dark" : "light") : modePreference;
  const [textSize, setTextSizeState] = useState(() => {
    const stored = readStorage(TEXT_SIZE_STORAGE_KEY);
    return isTextSize(stored) ? stored : DEFAULT_TEXT_SIZE;
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    writeStorage(STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute("data-mode", mode);
  }, [mode]);

  useEffect(() => {
    writeStorage(MODE_STORAGE_KEY, modePreference);
  }, [modePreference]);

  useEffect(() => {
    document.documentElement.setAttribute("data-text-size", textSize);
    writeStorage(TEXT_SIZE_STORAGE_KEY, textSize);
  }, [textSize]);

  const setTheme = (newTheme) => {
    setThemeState(isTheme(newTheme) ? newTheme : DEFAULT_THEME);
  };

  const setMode = (newMode) => {
    setModePreferenceState(newMode === "light" ? "light" : "dark");
  };

  const setModePreference = (preference) => {
    setModePreferenceState(MODE_PREFERENCES.includes(preference) ? preference : DEFAULT_MODE);
  };

  // The top-bar switch picks an explicit mode (the opposite of the one on screen).
  const toggleMode = () => {
    setModePreferenceState(mode === "dark" ? "light" : "dark");
  };

  const setTextSize = (size) => {
    setTextSizeState(isTextSize(size) ? size : DEFAULT_TEXT_SIZE);
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        availableThemes: AVAILABLE_THEMES,
        mode,
        setMode,
        toggleMode,
        modePreference,
        setModePreference,
        modePreferences: MODE_PREFERENCES,
        textSize,
        setTextSize,
        textSizes: TEXT_SIZES,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme needs to be used within a <ThemeProvider>");
  }
  return context;
}
