// Translation files (docs/translation/01-analysis-plan-and-execution.md, risk R-8):
// English and Portuguese must have exactly the same keys, every text must be a non-empty string,
// and the {{values}} inside a text must be the same in both languages.
import test from "node:test";
import assert from "node:assert/strict";
import en from "../i18n/en/index.js";
import ptBR from "../i18n/pt-BR/index.js";
import { planningStatusLabel, stageLabel, cycleStatusLabel, roleLabel } from "./labels.js";

function flatten(tree, prefix = "", out = {}) {
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object") flatten(value, path, out);
    else out[path] = value;
  }
  return out;
}

const EN = flatten(en);
const PT = flatten(ptBR);
const placeholders = (text) => [...String(text).matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort();
const tags = (text) => [...String(text).matchAll(/<\/?(\w+)\s*\/?>/g)].map((m) => m[0]).sort();

test("Portuguese has every English key, and no extra key", () => {
  const missing = Object.keys(EN).filter((k) => !(k in PT));
  const extra = Object.keys(PT).filter((k) => !(k in EN));
  assert.deepEqual(missing, [], `missing in pt-BR: ${missing.join(", ")}`);
  assert.deepEqual(extra, [], `only in pt-BR: ${extra.join(", ")}`);
});

test("every text is a non-empty string", () => {
  for (const [lang, all] of [["en", EN], ["pt-BR", PT]]) {
    const bad = Object.entries(all).filter(([, v]) => typeof v !== "string" || !v.trim());
    assert.deepEqual(bad.map(([k]) => k), [], `${lang}: empty or not text`);
  }
});

test("values and markup inside a text match between languages", () => {
  const wrong = [];
  for (const [key, text] of Object.entries(EN)) {
    if (!(key in PT)) continue;
    if (placeholders(text).join() !== placeholders(PT[key]).join()) wrong.push(`${key} (values)`);
    if (tags(text).join() !== tags(PT[key]).join()) wrong.push(`${key} (markup)`);
  }
  assert.deepEqual(wrong, []);
});

test("fixed values keep their English word by default and never show blank", () => {
  assert.equal(planningStatusLabel("Not Started"), "Not Started");
  assert.equal(planningStatusLabel("In Development"), "In Development");
  assert.equal(cycleStatusLabel("Waiting Start"), "Waiting Start");
  assert.equal(stageLabel("progress"), "In progress");
  assert.equal(roleLabel("admin"), "Admin");
  // A value the app does not know yet is shown as it came.
  assert.equal(planningStatusLabel("Blocked"), "Blocked");
  assert.equal(planningStatusLabel(null), "");
});
