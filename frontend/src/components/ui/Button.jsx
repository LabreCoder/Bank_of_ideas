import { forwardRef } from "react";
import { Link } from "react-router-dom";

// Single source of the button look. Before, each screen wrote the classes by
// hand (bg-accent-600 appeared in 23 files, with small variations in
// padding, radius and hover). Changing the button look now means changing only this file.
//
// Classes are kept as complete strings (no `bg-${cor}`) so that
// Tailwind can find them when generating the CSS.

const BASE =
  "inline-flex items-center justify-center gap-2 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50";

export const BUTTON_VARIANTS = {
  // Main action of the screen/form.
  primary: "bg-accent-600 text-white hover:bg-accent-700",
  // Outlined secondary action (Cancel in dialogs, Edit, filters...).
  secondary: "border border-ui-border text-ui-text-primary hover:bg-ui-surface-2",
  // Secondary action filled with the neutral surface.
  soft: "bg-ui-surface-2 text-ui-text-secondary hover:bg-ui-border",
  // No background or border; the background appears on hover.
  ghost: "text-ui-text-secondary hover:bg-ui-surface-2",
  // Destructive confirmation (Delete, Discard).
  danger: "bg-red-600 text-white hover:bg-red-700",
  // Button that looks like text/a link (Cancel, "← Back", Clear...).
  text: "text-ui-text-secondary hover:text-ui-text-primary",
  muted: "text-ui-text-muted hover:text-ui-text-primary",
  // Subtle at rest, reveals its intent on hover (remove / edit).
  "muted-danger": "text-ui-text-muted hover:text-status-red-fg",
  "muted-accent": "text-ui-text-muted hover:text-ui-accent",
  "danger-text": "text-status-red-fg hover:underline",
  "accent-text": "text-ui-accent hover:text-ui-accent-strong",
};

export const BUTTON_SIZES = {
  xs: "rounded-md px-2 py-1 text-xs",
  sm: "rounded-md px-3 py-1 text-sm",
  md: "rounded-md px-4 py-2 text-sm",
  lg: "rounded-md px-6 py-2.5 text-sm",
  // For the text variants: no padding or radius.
  inline: "text-sm",
  "inline-xs": "text-xs",
};

export function buttonClass({ variant = "primary", size = "md", className = "" } = {}) {
  return [BASE, BUTTON_VARIANTS[variant] ?? BUTTON_VARIANTS.primary, BUTTON_SIZES[size] ?? BUTTON_SIZES.md, className]
    .filter(Boolean)
    .join(" ");
}

// type="button" by default: a <button> without a type inside a <form> becomes
// a submit by accident. Submit buttons pass type="submit" explicitly.
const Button = forwardRef(function Button(
  { variant = "primary", size = "md", type = "button", className = "", ...props },
  ref
) {
  return <button ref={ref} type={type} className={buttonClass({ variant, size, className })} {...props} />;
});

export default Button;

// React Router link that looks like a button (e.g. "Go to Ideas").
export const ButtonLink = forwardRef(function ButtonLink(
  { variant = "primary", size = "md", className = "", ...props },
  ref
) {
  return <Link ref={ref} className={buttonClass({ variant, size, className })} {...props} />;
});

const ICON_TONES = {
  neutral: "text-ui-text-muted hover:bg-ui-surface-2 hover:text-ui-text-primary",
  accent: "text-ui-text-muted hover:bg-ui-accent-soft hover:text-ui-accent",
  danger: "text-ui-text-muted hover:bg-status-red-bg hover:text-status-red-fg",
};

const ICON_SIZES = {
  sm: "rounded p-1",
  md: "rounded-md p-1.5",
};

// Icon-only button. `label` is required: it becomes the aria-label and title, which is
// what screen readers announce (the icon itself has no name).
export const IconButton = forwardRef(function IconButton(
  { label, tone = "neutral", size = "md", type = "button", className = "", children, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={[
        "inline-flex items-center justify-center transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        ICON_TONES[tone] ?? ICON_TONES.neutral,
        ICON_SIZES[size] ?? ICON_SIZES.md,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {children}
    </button>
  );
});
