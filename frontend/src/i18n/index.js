// Interface language: English (default) or Brazilian Portuguese.
// docs/translation/01-analysis-plan-and-execution.md, Part 2 (decisions L-1 to L-6, §2 and §3).
//
// How the language is chosen (§2):
// 1. signed in: the account's language, when chosen (AuthContext calls applyAccountLanguage);
// 2. otherwise: the last language used in this browser, then the browser's own language
//    (Portuguese if it is any Portuguese, English otherwise).
//
// Writing texts:
// - components: `const { t } = useTranslation();` then `t("ideas.list.emptyTitle")`;
//   text with bold or a link: <Trans i18nKey="…" components={{ b: <b />, link: <Link to="…" /> }} />
//   with the resource written as "Turn on <b>Show inactive</b> to see them.";
// - plain JS (src/utils/): `tx(key, options)` and `appLocale()` from ./runtime.js;
// - plurals: keys "…_one" / "…_other" (and "…_zero" where it reads better), called with { count };
// - values inside a text: "{{name}}";
// - fixed values (statuses, stages, roles): the helpers in src/utils/labels.js;
// - what people type (names, descriptions…) is never translated.
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./en/index.js";
import ptBR from "./pt-BR/index.js";
import { setAppLocale, setTranslator } from "./runtime.js";
import { setApiLanguage } from "../services/api.js";

export const LANGUAGES = [
  // Each language is named in itself, so anyone can find their own.
  { id: "en", label: "English", description: "Interface in English" },
  { id: "pt-BR", label: "Português (Brasil)", description: "Interface em português" },
];
export const DEFAULT_LANGUAGE = "en";
const STORAGE_KEY = "content-planner-language";

export function isLanguage(value) {
  return LANGUAGES.some((l) => l.id === value);
}

// "pt", "pt-BR", "pt-PT"… -> "pt-BR"; anything else -> null.
function fromBrowserTag(tag) {
  if (!tag) return null;
  const lower = String(tag).toLowerCase();
  if (lower === "en" || lower.startsWith("en-")) return "en";
  if (lower === "pt" || lower.startsWith("pt-")) return "pt-BR";
  return null;
}

function readStored() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return isLanguage(value) ? value : null;
  } catch {
    return null;
  }
}

function store(language) {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // storage blocked: the choice lasts only for this page
  }
}

function initialLanguage() {
  const stored = readStored();
  if (stored) return stored;
  const tags = typeof navigator !== "undefined" ? navigator.languages || [navigator.language] : [];
  for (const tag of tags) {
    const match = fromBrowserTag(tag);
    if (match) return match;
  }
  return DEFAULT_LANGUAGE;
}

// Everything that follows the language outside React: <html lang> (screen readers),
// the date locale of src/utils, and the Accept-Language the API answers in (decision L-3).
function applySideEffects(language) {
  setAppLocale(language);
  setApiLanguage(language);
  if (typeof document !== "undefined") document.documentElement.lang = language;
}

const start = initialLanguage();
applySideEffects(start);

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, "pt-BR": { translation: ptBR } },
  lng: start,
  fallbackLng: DEFAULT_LANGUAGE,
  supportedLngs: LANGUAGES.map((l) => l.id),
  // React already escapes what it renders.
  interpolation: { escapeValue: false },
  returnNull: false,
  react: { useSuspense: false },
});

setTranslator((key, options) => i18n.t(key, options));
i18n.on("languageChanged", (language) => {
  applySideEffects(language);
  store(language);
});

// Changes the interface language now (no reload). The caller saves it to the account if needed.
export function changeLanguage(language) {
  if (!isLanguage(language) || language === i18n.language) return;
  i18n.changeLanguage(language);
}

// Language of the signed-in account (null = not chosen yet). Returns the language the account
// should be saved with, when it has none yet (first sign-in keeps the language already in use).
export function applyAccountLanguage(accountLanguage) {
  if (isLanguage(accountLanguage)) {
    changeLanguage(accountLanguage);
    return null;
  }
  return i18n.language;
}

export function currentLanguage() {
  return i18n.language || DEFAULT_LANGUAGE;
}

export default i18n;
