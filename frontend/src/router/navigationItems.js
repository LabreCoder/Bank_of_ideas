// icon: conteúdo de um <svg viewBox="0 0 16 16"> (traço), usado na barra de baixo do celular.
export const NAV_ITEMS = [
  {
    to: "/dashboard",
    label: "Dashboard",
    icon: '<rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/>',
  },
  {
    to: "/ideas",
    label: "Ideas",
    icon: '<path d="M8 1.8a4.2 4.2 0 0 0-2.4 7.6V11h4.8V9.4A4.2 4.2 0 0 0 8 1.8z"/><path d="M6 13.5h4"/>',
  },
  {
    to: "/planning",
    label: "Planning",
    icon: '<rect x="2.5" y="2" width="11" height="12" rx="1.5"/><path d="M5 6l1 1 2-2M5 10.5h6"/>',
  },
  {
    to: "/cycle",
    label: "Cycles",
    icon: '<path d="M13.5 8A5.5 5.5 0 1 1 8 2.5c1.6 0 3 .7 4 1.8"/><path d="M12.5 1.5v3h-3"/>',
  },
  {
    to: "/settings",
    label: "Settings",
    icon: '<circle cx="8" cy="8" r="2.2"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4"/>',
  },
];
