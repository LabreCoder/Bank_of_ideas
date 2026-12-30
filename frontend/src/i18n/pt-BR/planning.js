// planning texts (pt-BR). Filled in by the translation work: see docs/translation/01-analysis-plan-and-execution.md.
// The planning status words come from status.js (src/utils/labels.js), not from here.
export default {
  // Words shared by the planning screens (list card, new planning, planning detail).
  fields: {
    idea: "Ideia",
    details: "Detalhes",
    start: "Início",
    due: "Prazo",
    status: "Status",
  },
  // Empty details field: the idea's description shows faded as a guide; Tab puts it in the field
  // (user decisions of 2026-12-30). New planning saves it when the field is left empty.
  detailsGuideNew: "Se você deixar vazio, a descrição da ideia será gravada. Aperte Tab para editá-la.",
  detailsGuide: "O texto apagado é a descrição da ideia, mostrada como guia. Aperte Tab para editá-la.",
  noCategory: "Sem categoria",
  noOwner: "Sem responsável",
  breadcrumb: "Trilha de navegação",
  removeItemLabel: "Excluir {{name}}",
  // planningHelpers.js
  late_one: "{{count}} dia de atraso",
  late_other: "{{count}} dias de atraso",

  // pages/Planning.jsx
  page: {
    title: "Planejamento",
    loadError: "Não foi possível carregar os dados.",
    loadPlanningError: "Não foi possível carregar o planejamento.",
    notFound: "Planejamento não encontrado",
    loadingOne: "Carregando planejamento…",
    loadingList: "Carregando planejamentos…",
    total_zero: "Nenhum planejamento",
    total_one: "{{count}} planejamento",
    total_other: "{{count}} planejamentos",
    nextDue: "próximo prazo: {{idea}}, {{date}}",
    late_one: "{{count}} atrasado",
    late_other: "{{count}} atrasados",
    newButton: "+ Novo planejamento",
    cycleFilter: "Ciclo: {{name}}",
    cycleNotLoaded:
      "Não foi possível carregar este ciclo, então nenhum planejamento é mostrado. Remova o filtro para ver todos os planejamentos.",
    stageAll: "Todos",
    emptyTitle: "Nenhum planejamento ainda",
    emptyText: "Um planejamento transforma uma ideia em passos com datas.",
    noMatch: "Nenhum planejamento encontrado com os filtros atuais.",
  },

  // components/Planning/PlanningCard.jsx
  card: {
    notSet: "Não definido",
    late: "(atrasado)",
    checklist: "Checklist",
    noItems: "Sem itens",
    progress: "Progresso do checklist",
    next: "A seguir:",
  },

  // components/Planning/PlanningFormPanel.jsx
  form: {
    title: "Novo planejamento",
    intro: "Escolha uma ideia e defina os próximos passos.",
    sectionPlanning: "Planejamento",
    selectIdea: "Selecione…",
    noFreeIdeas: "Nenhuma ideia livre para planejar — todas já têm um planejamento.",
    sectionSchedule: "Cronograma",
    sectionChecklist: "Checklist inicial",
    optional: "opcional",
    itemPlaceholder: "Descrição do item…",
    newItemLabel: "Novo item do checklist",
    itemDueLabel: "Prazo do item do checklist (opcional)",
    emptyTitle: "Nenhum item adicionado",
    emptyText: "Adicione um primeiro passo ou crie o plano sem checklist.",
    footerHint: "Comece com uma ideia. O resto pode tomar forma depois.",
    submit: "+ Criar planejamento",
    ideaRequired: "Selecione uma ideia para criar um planejamento.",
    createError: "Não foi possível criar o planejamento.",
    leaveMessage: "O planejamento que você começou (e o checklist dele) será perdido.",
  },

  // components/Planning/PlanningDetailPanel.jsx
  detail: {
    updateError: "Não foi possível atualizar o plano.",
    addItemError: "Não foi possível adicionar o item.",
    updateItemError: "Não foi possível atualizar o item.",
    removeItemError: "Não foi possível excluir o item.",
    deleteError: "Não foi possível excluir o planejamento.",
    viewIdea: "Ver ideia",
    checklistTitle: "Checklist",
    checklistDone: "{{done}}/{{total}} feitos",
    noItemsYet: "Nenhum item ainda",
    nextStep: "Próximo passo",
    dueOn: "Prazo: {{date}}",
    dueOnLate: "Prazo: {{date}} · {{late}}",
    markDone: "Marcar como feito",
    allDone: "Todos os passos estão feitos.",
    nothingYet: "Nada a fazer ainda. Adicione o primeiro passo abaixo.",
    itemDescription: "Descrição do item",
    itemDueDate: "Prazo do item",
    markItemDone: "Marcar \"{{name}}\" como feito",
    editItem: "Editar {{name}}",
    newItem: "Novo item",
    newItemPlaceholder: "Novo item…",
    dueOptional: "Prazo (opcional)",
    instantSave: "As mudanças no checklist são salvas na hora.",
    planTitle: "Plano",
    cyclesTitle: "Ciclos",
    notInCycle: "Não está em nenhum ciclo.",
    goToCycles: "Ir para Ciclos",
    oneIdeaNote:
      "Cada planejamento pertence a uma ideia e não pode ser movido para outra. Para planejar outra ideia, crie um novo planejamento a partir dela.",
    deleteTitle: "Excluir planejamento?",
    // <name/> is the idea name (what people typed), shown in bold.
    deleteConfirm:
      "Excluir o planejamento de <name/>? O checklist vai junto. Ele também sai dos ciclos a que pertence. A ideia continua e volta para Rascunho. O planejamento fica na lixeira (Configurações → Lixeira) por 30 dias.",
    deletePlanning: "Excluir planejamento",
    leaveMessage: "Suas alterações de status, datas ou detalhes (e qualquer item digitado e não adicionado) serão perdidas.",
  },
  toast: {
    created: "Planejamento criado",
    deleted: "Planejamento excluído",
    restored: "Planejamento restaurado",
    itemDeleted: "Item do checklist excluído",
  },
};
