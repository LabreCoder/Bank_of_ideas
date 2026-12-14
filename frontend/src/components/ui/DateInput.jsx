import { forwardRef, useId } from "react";
import { Input } from "./Field.jsx";
import { formatMediumDate } from "../../utils/dateFormat";

// Native date field + the chosen date in the app's format (UX review UX-48, decision D-8 (b),
// approved by the user on 2026-12-14). The browser draws the field in its own language
// ("dd/mm/aaaa" in a Portuguese Chrome, even with the interface in English); the line below
// says the same date the way the rest of the app does ("Jul 10, 2026" / "10 de jul. de 2026").
//
// error: message shown under the field (UX-17), linked with aria-describedby and aria-invalid.
// `min` / `max` work as on <input type="date"> (e.g. an end date never before the start).
const DateInput = forwardRef(function DateInput({ value, error, className = "", ...props }, ref) {
  const hintId = useId();
  const errorId = useId();
  const formatted = value ? formatMediumDate(value, "") : "";
  const describedBy = [formatted ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="min-w-0">
      <Input
        ref={ref}
        type="date"
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`${error ? "border-status-red-border" : ""} ${className}`}
        {...props}
      />
      {formatted && (
        <span id={hintId} className="num mt-1 block text-xs text-ui-text-muted">
          {formatted}
        </span>
      )}
      {error && (
        <span id={errorId} className="mt-1 block text-xs text-status-red-fg">
          {error}
        </span>
      )}
    </div>
  );
});

export default DateInput;
