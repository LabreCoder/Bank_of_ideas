// Translation bridge for code outside React components (docs/translation/01-analysis-plan-and-execution.md).
//
// Pure helpers in src/utils/ (dates, Dashboard metrics, validation messages, status labels) also
// write text. They import `tx` and `appLocale` from here instead of importing i18next:
// - in the app, src/i18n/index.js registers the real i18next translator and the current locale;
// - in `node --test` (no i18next set up), `tx` answers from the English texts below, so the
//   helpers keep their English output and their tests keep working.
import en from "./en/index.js";

// Intl locale per interface language (dates and numbers).
export const LOCALES = { en: "en-US", "pt-BR": "pt-BR" };

let translator = null;
let locale = LOCALES.en;

export function setTranslator(fn) {
  translator = fn;
}

export function setAppLocale(language) {
  locale = LOCALES[language] || LOCALES.en;
}

// Intl locale of the interface ("en-US" / "pt-BR").
export function appLocale() {
  return locale;
}

function lookup(tree, key) {
  return key.split(".").reduce((node, part) => (node == null ? undefined : node[part]), tree);
}

function englishFallback(key, options = {}) {
  let value;
  if (typeof options.count === "number") {
    if (options.count === 0) value = lookup(en, `${key}_zero`);
    if (value === undefined) {
      const form = new Intl.PluralRules("en-US").select(options.count);
      value = lookup(en, `${key}_${form}`);
    }
  }
  if (value === undefined) value = lookup(en, key);
  if (typeof value !== "string") return options.defaultValue ?? key;
  return value.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name) => (name in options ? String(options[name]) : `{{${name}}}`));
}

// Translates `key` (same keys and {{values}} as the components' t()).
export function tx(key, options) {
  return translator ? translator(key, options) : englishFallback(key, options);
}
