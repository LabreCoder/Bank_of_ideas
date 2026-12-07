// D06: Pydantic validation messages (422) as user-readable text.
// E.g.: { loc: ["body", "description"], msg: "String should have at most 200 characters" }
//   -> "Description must be at most 200 characters."
// Pure function (no import.meta), so it can be tested with `node --test`.
// The sentences and the field names follow the interface language (i18n/<lang>/validation.js,
// through `tx`); without i18next set up (node --test) they come out in English.
import { tx } from "../i18n/runtime.js";

// English name of a field the translation files don't list: "owner_name" -> "Owner name".
function humanize(field) {
  const text = field.replace(/_id$/, "").replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function fieldLabel(loc) {
  const parts = Array.isArray(loc) ? loc.filter((p) => p !== "body" && typeof p === "string") : [];
  const field = parts[parts.length - 1];
  if (!field) return tx("validation.thisField");
  // Only plain names are looked up (a "." or ":" would be read as a key path).
  if (!/^\w+$/.test(field)) return humanize(field);
  return tx(`validation.fields.${field}`, { defaultValue: humanize(field) });
}

export function friendlyValidationMessage({ loc, msg = "", type = "" } = {}) {
  const field = fieldLabel(loc);
  let match;
  if ((match = msg.match(/at most (\d+) character/))) return tx("validation.atMost", { field, max: match[1] });
  // "cannot be null" is the server's own validator; in Portuguese it says "não pode ficar vazio".
  if (/at least 1 character/.test(msg) || /cannot be null|não pode ficar vazio/.test(msg)) return tx("validation.empty", { field });
  if ((match = msg.match(/at least (\d+) character/))) return tx("validation.atLeast", { field, min: match[1] });
  if (type === "missing" || msg === "Field required") return tx("validation.required", { field });
  if (/valid date/.test(msg)) return tx("validation.date", { field });
  if (/valid integer/.test(msg)) return tx("validation.invalid", { field });
  if (/Input should be/.test(msg) && type === "enum") return tx("validation.enum", { field });
  // Any other message is the server's own text (already in the interface language, decision L-3).
  const cleaned = msg
    .replace(/^Value error, /, "")
    .replace(/\b(start|due)_date\b/g, "$1 date");
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1) + (/[.!?]$/.test(cleaned) ? "" : ".");
}
