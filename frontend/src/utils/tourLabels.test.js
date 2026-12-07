// Tour texts quote screen labels in **bold** (docs/translation/01-analysis-plan-and-execution.md,
// risk R-2): in each language, every bold label must be a text the screens of that language show.
//   docker compose exec frontend npm test
//
// The rule, kept strict on purpose:
// - the "screen texts" are every value of the language's resource files EXCEPT the tours
//   namespace itself (a tour cannot vouch for its own labels);
// - a label matches a screen text that is equal to it, or equal once a trailing "…"/"..."
//   is removed from the screen text (a button like "Save..." is quoted as "Save");
// - a label in lowercase is a field quoted in the middle of a sentence ("the **status**"): it
//   matches the screen text with the same word capitalized ("Status");
// - a switch is quoted with both options, "A / B": each option must match on its own;
// - the only bold texts that are not labels are listed in NOT_LABELS below (icons drawn on
//   screen and the "Your turn:" lead-in of the "Learn by doing" texts).
import test from "node:test";
import assert from "node:assert/strict";
import en from "../i18n/en/index.js";
import ptBR from "../i18n/pt-BR/index.js";

const NOT_LABELS = {
  en: ["+", "(?)", "Your turn:"],
  "pt-BR": ["+", "(?)", "Sua vez:"],
};

function flatten(tree, prefix = "", out = {}) {
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object") flatten(value, path, out);
    else out[path] = value;
  }
  return out;
}

const boldLabels = (text) => [...String(text).matchAll(/\*\*([^*]+)\*\*/g)].map((m) => m[1]);

function screenTexts(resources) {
  const texts = new Set();
  for (const [key, value] of Object.entries(flatten(resources))) {
    if (key.startsWith("tours.") || typeof value !== "string") continue;
    texts.add(value);
    texts.add(value.replace(/(…|\.\.\.)$/, ""));
  }
  return texts;
}

function onScreen(label, texts) {
  if (label.includes(" / ")) return label.split(" / ").every((part) => onScreen(part, texts));
  if (texts.has(label)) return true;
  const first = label[0];
  return first !== first.toUpperCase() && texts.has(first.toUpperCase() + label.slice(1));
}

for (const [language, resources] of [["en", en], ["pt-BR", ptBR]]) {
  test(`${language}: every **bold** label in a tour text is a label on screen (R-2)`, () => {
    const texts = screenTexts(resources);
    const tourTexts = Object.entries(flatten({ tours: resources.tours }));
    const missing = [];
    let checked = 0;
    for (const [key, text] of tourTexts) {
      for (const label of boldLabels(text)) {
        if (NOT_LABELS[language].includes(label)) continue;
        checked++;
        if (!onScreen(label, texts)) missing.push(`${key}: **${label}**`);
      }
    }
    assert.ok(checked > 30, `only ${checked} labels checked: did the tour texts move?`);
    assert.deepEqual(missing, [], `labels not found on the ${language} screens`);
  });
}

test("the tour texts have the same bold labels count and {placeholders} in both languages", () => {
  const EN = flatten({ tours: en.tours });
  const PT = flatten({ tours: ptBR.tours });
  const singles = (text) => [...String(text).matchAll(/(?<!\{)\{(\w+)\}(?!\})/g)].map((m) => m[1]).sort().join();
  const wrong = Object.keys(EN).filter(
    (key) => boldLabels(EN[key]).length !== boldLabels(PT[key]).length || singles(EN[key]) !== singles(PT[key])
  );
  assert.deepEqual(wrong, []);
});
