import { useTranslation } from "react-i18next";
import { Select } from "./ui";
import { LANGUAGES } from "../i18n";

// Interface language picker (docs/translation/01-analysis-plan-and-execution.md §2).
// Each language is named in itself ("English", "Português (Brasil)"), so anyone can find their own.
// Used in Settings → Profile (saved to the account) and on the screens before sign-in
// (saved in the browser); the caller decides what to do with the choice.
export default function LanguageSelect({ onChange, className = "", ...props }) {
  const { i18n } = useTranslation();
  return (
    <Select
      value={i18n.language}
      onChange={(e) => onChange(e.target.value)}
      className={className}
      {...props}
    >
      {LANGUAGES.map((language) => (
        <option key={language.id} value={language.id} lang={language.id}>
          {language.label}
        </option>
      ))}
    </Select>
  );
}
