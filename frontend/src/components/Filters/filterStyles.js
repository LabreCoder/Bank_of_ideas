// Classes compartilhadas por todos os controles de filtro (Ideas, Planning, Cycles).
export const FILTER_FIELD_CLASS =
  "rounded-md border border-ui-border bg-ui-input px-3 py-1.5 text-sm text-ui-text-secondary focus:outline-none focus:ring-2 focus:ring-accent-600";

export const FILTER_BUTTON_CLASS =
  "flex items-center gap-2 rounded-md border border-ui-border bg-ui-surface px-3 py-1.5 text-sm font-medium text-ui-text-secondary transition-colors hover:bg-ui-surface-2";

// Pílula de filtro (Etapa 2, como no protótipo): ativa = contorno forte + texto em negrito.
export const FILTER_PILL_CLASS =
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[13px] transition-colors";
export const FILTER_PILL_ON = "border-ui-text-primary font-medium text-ui-text-primary";
export const FILTER_PILL_OFF = "border-ui-border text-ui-text-secondary hover:text-ui-text-primary";
