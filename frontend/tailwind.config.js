/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      // Etapa 2: fonte única (Inter, servida pelo próprio app via @fontsource).
      fontFamily: {
        sans: ['"Inter Variable"', "Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
      colors: {
        // Cada degrau lê de uma variável CSS (definida em theme-variables.css)
        // em vez de um hex fixo. Isso é o que permite trocar o tema em
        // runtime, sem rebuild: o Tailwind gera `rgb(var(--color-accent-600) / 1)`,
        // e o valor de `--color-accent-600` muda conforme o `data-theme`
        // atual no <html>, controlado pelo ThemeContext.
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
          // Destaque legível nos dois modos (text-ui-accent, bg-ui-accent-soft).
          accent: "rgb(var(--color-ui-accent) / <alpha-value>)",
          "accent-strong": "rgb(var(--color-ui-accent-strong) / <alpha-value>)",
          "accent-soft": "rgb(var(--color-ui-accent-soft) / <alpha-value>)",
        },
        // Tons de status (D04): bg-status-blue-bg, text-status-blue-fg,
        // border-status-blue-border... valores em theme-variables.css.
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
    },
  },
  plugins: [],
};