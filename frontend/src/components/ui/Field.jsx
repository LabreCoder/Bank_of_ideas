import { forwardRef } from "react";
import { useTranslation } from "react-i18next";

// Form fields (input/select/textarea) and label, with a single look.
// The background and text colors come from the base layer in index.css (bg-ui-input),
// so they follow light/dark mode without an extra class.

const FIELD_BASE = "border border-ui-border focus:outline-none focus:ring-2 focus:ring-accent-600";

const FIELD_SIZES = {
  md: "rounded-md px-3 py-2 text-sm",
  // Inline editing (e.g. a checklist item).
  sm: "rounded px-2 py-1 text-sm",
};

// `fullWidth` (default) takes the container's width; turn it off in flex
// rows where the field shares space with buttons (use flex-1/min-w in className).
export function fieldClass({ size = "md", fullWidth = true, className = "" } = {}) {
  return [fullWidth ? "w-full" : "", FIELD_BASE, FIELD_SIZES[size] ?? FIELD_SIZES.md, className]
    .filter(Boolean)
    .join(" ");
}

export const Input = forwardRef(function Input({ size = "md", fullWidth = true, className = "", ...props }, ref) {
  return <input ref={ref} className={fieldClass({ size, fullWidth, className })} {...props} />;
});

export const Select = forwardRef(function Select({ size = "md", fullWidth = true, className = "", ...props }, ref) {
  return <select ref={ref} className={fieldClass({ size, fullWidth, className })} {...props} />;
});

export const Textarea = forwardRef(function Textarea({ size = "md", fullWidth = true, className = "", ...props }, ref) {
  return <textarea ref={ref} className={fieldClass({ size, fullWidth, className })} {...props} />;
});

const LABEL_SIZES = {
  md: "block text-sm font-medium text-ui-text-secondary",
  sm: "block text-xs font-medium text-ui-text-muted",
};

// `flush`: no bottom margin (when the label shares the row with a
// character counter, for example).
// `required` (UX review UX-17): a red "*" after the text, and "(Required)" for screen readers.
export function Label({ size = "md", flush = false, required = false, className = "", children, ...props }) {
  const { t } = useTranslation();
  return (
    <label
      className={[LABEL_SIZES[size] ?? LABEL_SIZES.md, flush ? "" : "mb-1", className].filter(Boolean).join(" ")}
      {...props}
    >
      {children}
      {required && (
        <>
          <span aria-hidden="true" className="text-status-red-fg"> *</span>
          <span className="sr-only"> ({t("validation.requiredMark")})</span>
        </>
      )}
    </label>
  );
}
