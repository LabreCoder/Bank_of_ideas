import { FILTER_FIELD_CLASS } from "./filterStyles";

// Chevron drawn as a background to keep the native <select> (accessible)
// with the look of the mockup.
export const CHEVRON_STYLE = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%239ca3af' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E\")",
  backgroundRepeat: "no-repeat",
  backgroundPosition: "right 0.6rem center",
};

/**
 * Standard filter select. `options` is a list of { value, label };
 * `label` becomes the aria-label (there is no visible <label> in the bar).
 */
export default function FilterSelect({ label, value, onChange, options }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={CHEVRON_STYLE}
      className={`w-full appearance-none pr-9 md:w-44 ${FILTER_FIELD_CLASS}`}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
