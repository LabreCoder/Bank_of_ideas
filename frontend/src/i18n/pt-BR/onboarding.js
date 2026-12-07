// Frame of the guided tours: welcome dialog, tour balloon, end card and tour statuses.
// The tour titles and step texts live in tours.js.
export default {
  welcome: {
    titleNamed: "Boas-vindas, {{name}}",
    title: "Boas-vindas",
    intro:
      "O Bank of Ideas leva uma ideia de um rascunho até algo entregue. Um tour curto de {{steps}} passos mostra como. Avance, volte ou pule para qualquer passo, e feche quando quiser.",
    modes:
      "<b>Me mostre</b> guia você enquanto você lê e pressiona Próximo. <b>Quero tentar</b> também pede que você mesmo faça os passos principais nos tours de cada área, como salvar sua primeira ideia.",
    admin: "Como administrador, você também verá onde pessoas, responsáveis e categorias são gerenciados.",
    areaTours: "Cada área também tem seu próprio tour curto. Encontre todos no menu da sua conta ou em Configurações → Tours.",
    skip: "Agora não",
    practice: "Quero tentar",
    read: "Me mostre",
  },
  balloon: {
    // Read by screen readers when the balloon doesn't take focus.
    announce: "Tour {{tour}}, passo {{step}} de {{total}}: {{title}}",
    header: "Tour guiado · {{tour}} · {{step}} de {{total}}",
    close: "Fechar o tour",
    closeHint: "Fechar o tour (retome pelo menu da sua conta)",
    progress: "Progresso do tour",
    bridge: "Este passo fica em <page>{{page}}</page>.",
    goThere: "Ir para lá",
    skipStep: "Pular este passo",
    finish: "Finalizar",
    goToStep: "Ir para o passo",
    goToStepHint: "Escolha um passo e pressione Enter.",
  },
  end: {
    header: "Tour guiado · Concluído",
    title: "Você concluiu o tour {{name}}",
    next: "Próximo no fluxo: {{title}}. {{description}}",
    allSeen: "Você já viu todas as áreas. Todos os tours ficam no menu da sua conta e em Configurações → Tours.",
    startNext: "Começar o tour {{name}}",
  },
  // Words for the values of TOUR_STATUS (utils/tours.js), which stay in English as data.
  tourStatus: {
    notStarted: "Não iniciado",
    inProgress: "Em andamento",
    done: "Concluído",
    updated: "Atualizado",
  },
};
