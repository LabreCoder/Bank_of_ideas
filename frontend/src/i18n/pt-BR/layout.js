// Shared pieces of the app frame: top bar, menus, dialogs, not-found, progress, stage chips,
// and the names of the theme colors, text sizes and ambient sounds.
export default {
  skipToContent: "Pular para o conteúdo",
  topbar: {
    mainNav: "Principal",

  },
  // Ring of the cycle in progress (components/ActiveCycleBadge.jsx).
  activeCycle: {
    noEndDate: "sem data de término",
    daysLate_one: "{{count}} dia de atraso",
    daysLate_other: "{{count}} dias de atraso",
    endsToday: "termina hoje",
    daysLeft_one: "falta {{count}} dia",
    daysLeft_other: "faltam {{count}} dias",
    open: "Abrir o ciclo ativo {{name}}: {{pct}}% concluído, {{when}}",
  },
  newMenu: {
    button: "Novo",
    label: "Criar novo",
    items: { idea: "Ideia", planning: "Planejamento", cycle: "Ciclo" },
    hint: "As teclas funcionam em qualquer tela, menos enquanto você digita.",
  },
  preferences: {
    title: "Preferências",
    open: "Preferências: idioma {{language}}, som ambiente {{sound}}",
    soundOn: "tocando",
    soundOff: "desligado",
  },
  sound: {
    title: "Som ambiente",

    play: "Tocar",
    pause: "Pausar",
    track: "Faixa",
    volume: "Volume",
    // context/SoundContext.jsx (AMBIENT_SOUNDS ids).
    tracks: {
      none: "Nenhum",
      piano: "Piano",
      soft: "Suave",
    },
  },
  themeSwitch: {
    label: "Modo escuro",
    hint: "Arraste o sol até a lua (ou pressione Espaço)",
  },
  // context/ThemeContext.jsx (AVAILABLE_THEMES and TEXT_SIZES ids).
  appearance: {
    themes: {
      cyan: "Ciano",
      indigo: "Azul",
      green: "Verde",
      magenta: "Magenta",
      pink: "Rosa",
      red: "Vermelho",
      yellow: "Amarelo",
      orange: "Laranja",
      purple: "Roxo",
      stone: "Pedra",
    },
    textSizes: {
      default: "Padrão",
      large: "Grande",
      xlarge: "Extra grande",
    },
  },
  userMenu: {
    button: "Menu da conta de {{name}}",
    buttonUpdated: "Menu da conta de {{name}} (um tour que você fez foi atualizado)",
    profile: "Perfil",
    users: "Pessoas",
    resumeTour: "Retomar tour",
    resumeTourDetail: "({{tour}} · passo {{step}} de {{total}})",
    pageTour: "Tour desta página",
    allTours: "Todos os tours",
    manageTours: "Gerenciar tours em Configurações",
    on: "ligado",
    off: "desligado",
    signOut: "Sair",
    signOutError: "Não foi possível sair. Verifique sua conexão e tente de novo.",
  },
  // Admin's "Show: Everyone / Only mine" (components/auth/ScopeToggle.jsx).
  scope: {
    label: "Mostrar:",
    all: "Todos",
    mine: "Só os meus",
  },
  notice: {
    dismiss: "Dispensar",
    dismissLabel: "Dispensar aviso",
  },
  confirm: {
    working: "Processando…",
  },
  detailModal: {
    dirtyMessage: "Você tem alterações não salvas. Fechar sem salvar?",
    discardTitle: "Descartar alterações?",
    discard: "Descartar",
    keepEditing: "Continuar editando",
  },
  notFound: {
    hint: "O item pode ter sido removido, ou o link está incorreto.",
    goTo: "Ir para {{list}}",
  },
  progress: {
    ofTotal: "/ {{total}} concluídos",
  },
  stage: {
    inactive: "Arquivada",
  },
};
