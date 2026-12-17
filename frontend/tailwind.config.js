/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      // Stage 2: single font (Inter, served by the app itself via @fontsource).
      fontFamily: {
        sans: ['"Inter Variable"', "Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        // App name only (Topbar, AuthShell): heavy display face, always in capitals. Single
        // weight, so never combine with font-bold/semibold (the browser would fake it).
        brand: ['"Bowlby One"', "Impact", "Inter", "sans-serif"],
      },
      colors: {
        // Each step reads from a CSS variable (defined in theme-variables.css)
        // instead of a fixed hex. This is what allows switching the theme at
        // runtime, without a rebuild: Tailwind generates `rgb(var(--color-accent-600) / 1)`,
        // and the value of `--color-accent-600` changes according to the current
        // `data-theme` on <html>, controlled by ThemeContext.
        accent: {
          50: "rgb(var(--color-accent-50) / <alpha-value>)",
          100: "rgb(var(--color-accent-100) / <alpha-value>)",
          200: "rgb(var(--color-accent-200) / <alpha-value>)",
          300: "rgb(var(--color-accent-300) / <alpha-value>)",
          400: "rgb(var(--color-accent-400) / <alpha-value>)",
          500: "rgb(var(--color-accent-500) / <alpha-value>)",
          600: "rgb(var(--color-accent-600) / <alpha-value>)",
          700: "rgb(var(--color-accent-700) / <alpha-value>)",
          800: "rgb(var(--color-accent-800) / <alpha-value>)",
          900: "rgb(var(--color-accent-900) / <alpha-value>)",
        },
        ui: {
          page: "rgb(var(--color-ui-page) / <alpha-value>)",
          surface: "rgb(var(--color-ui-surface) / <alpha-value>)",
          "surface-2": "rgb(var(--color-ui-surface-2) / <alpha-value>)",
          border: "rgb(var(--color-ui-border) / <alpha-value>)",
          "text-primary": "rgb(var(--color-ui-text-primary) / <alpha-value>)",
          "text-secondary": "rgb(var(--color-ui-text-secondary) / <alpha-value>)",
          "text-muted": "rgb(var(--color-ui-text-muted) / <alpha-value>)",
          feature: "rgb(var(--color-ui-feature) / <alpha-value>)",
          "feature-text": "rgb(var(--color-ui-feature-text) / <alpha-value>)",
          "feature-muted": "rgb(var(--color-ui-feature-muted) / <alpha-value>)",
          input: "rgb(var(--color-ui-input) / <alpha-value>)",
          // Readable highlight in both modes (text-ui-accent, bg-ui-accent-soft).
          accent: "rgb(var(--color-ui-accent) / <alpha-value>)",
          "accent-strong": "rgb(var(--color-ui-accent-strong) / <alpha-value>)",
          "accent-soft": "rgb(var(--color-ui-accent-soft) / <alpha-value>)",
        },
        // Status tones (D04): bg-status-blue-bg, text-status-blue-fg,
        // border-status-blue-border... values in theme-variables.css.
        status: Object.fromEntries(
          ["neutral", "blue", "purple", "indigo", "amber", "emerald", "rose", "red"].flatMap(
            (tone) =>
              ["bg", "fg", "border"].map((part) => [
                `${tone}-${part}`,
                `rgb(var(--color-status-${tone}-${part}) / <alpha-value>)`,
              ])
          )
        ),
      },
      // Page transition: each screen enters with a short fade-in (animate-fade-in
      // on the root of each page and on the create/detail panels). The class was already
      // used in Ideas and Planning, but the animation had never been defined.
      // Opacity only, no transform: a transform would make "fixed" drawers and modals
      // inside the page position themselves wrongly during the animation.
      // The system's "Reduce motion" turns it off (index.css).
      keyframes: {
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
      },
      animation: {
        "fade-in": "fade-in 220ms ease-out",
      },
    },
  },
  plugins: [],
};