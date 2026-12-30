// planning texts (en). Filled in by the translation work: see docs/translation/01-analysis-plan-and-execution.md.
// The planning status words come from status.js (src/utils/labels.js), not from here.
export default {
  // Words shared by the planning screens (list card, new planning, planning detail).
  fields: {
    idea: "Idea",
    details: "Details",
    start: "Start",
    due: "Due",
    status: "Status",
  },
  // Empty details field: the idea's description shows faded as a guide; Tab puts it in the field
  // (user decisions of 2026-12-30). New planning saves it when the field is left empty.
  detailsGuideNew: "If you leave it empty, the idea's description is saved. Press Tab to edit it.",
  detailsGuide: "The faded text is the idea's description, shown as a guide. Press Tab to edit it.",
  noCategory: "No category",
  noOwner: "No owner",
  breadcrumb: "Breadcrumb",
  removeItemLabel: "Delete {{name}}",
  // planningHelpers.js
  late_one: "{{count}} day late",
  late_other: "{{count}} days late",

  // pages/Planning.jsx
  page: {
    title: "Planning",
    loadError: "Couldn't load the data.",
    loadPlanningError: "Couldn't load the planning.",
    notFound: "Planning not found",
    loadingOne: "Loading planning…",
    loadingList: "Loading plannings…",
    total_zero: "0 plannings",
    total_one: "{{count}} planning",
    total_other: "{{count}} plannings",
    // UX review (UX-49): "next due" is only a future date; late ones are counted apart.
    nextDue: "next due: {{idea}}, {{date}}",
    late_one: "{{count}} late",
    late_other: "{{count}} late",
    newButton: "+ New planning",
    cycleFilter: "Cycle: {{name}}",
    cycleNotLoaded: "This cycle could not be loaded, so no plannings are shown. Remove the filter to see all plannings.",
    stageAll: "All",
    emptyTitle: "No plannings yet",
    emptyText: "A planning turns an idea into dated steps.",
    noMatch: "No planning found with the current filters.",
  },

  // components/Planning/PlanningCard.jsx
  card: {
    notSet: "Not set",
    late: "(late)",
    checklist: "Checklist",
    noItems: "No items",
    progress: "Checklist progress",
    next: "Next:",
  },

  // components/Planning/PlanningFormPanel.jsx
  form: {
    title: "New planning",
    intro: "Choose an idea and define the next steps.",
    sectionPlanning: "Planning",
    selectIdea: "Select…",
    noFreeIdeas: "No free ideas to plan — all already have a planning.",
    sectionSchedule: "Schedule",
    sectionChecklist: "Initial checklist",
    optional: "optional",
    itemPlaceholder: "Item description…",
    newItemLabel: "New checklist item",
    itemDueLabel: "Checklist item due date (optional)",
    emptyTitle: "No items added",
    emptyText: "Add a first step, or create the plan without a checklist.",
    footerHint: "Start with an idea. The rest can take shape later.",
    submit: "+ Create planning",
    ideaRequired: "Select an idea to create a planning.",
    createError: "Couldn't create the planning.",
    leaveMessage: "The planning you started (and its checklist) will be lost.",
  },

  // components/Planning/PlanningDetailPanel.jsx
  detail: {
    updateError: "Couldn't update the planning.",
    addItemError: "Couldn't add the item.",
    updateItemError: "Couldn't update the item.",
    removeItemError: "Couldn't delete the item.",
    deleteError: "Couldn't delete the planning.",
    viewIdea: "View idea",
    checklistTitle: "Checklist",
    checklistDone: "{{done}}/{{total}} done",
    noItemsYet: "No items yet",
    nextStep: "Next step",
    dueOn: "Due {{date}}",
    dueOnLate: "Due {{date}} · {{late}}",
    markDone: "Mark done",
    allDone: "All steps are done.",
    nothingYet: "Nothing to do yet. Add the first step below.",
    itemDescription: "Item description",
    itemDueDate: "Item due date",
    markItemDone: "Mark \"{{name}}\" as done",
    editItem: "Edit {{name}}",
    newItem: "New item",
    newItemPlaceholder: "New item…",
    dueOptional: "Due (optional)",
    instantSave: "Checklist changes save instantly.",
    planTitle: "Plan",
    cyclesTitle: "Cycles",
    notInCycle: "Not in a cycle.",
    goToCycles: "Go to Cycles",
    oneIdeaNote:
      "Each planning belongs to one idea and can't be moved to another. To plan a different idea, create a new planning from it.",
    deleteTitle: "Delete planning?",
    // <name/> is the idea name (what people typed), shown in bold.
    deleteConfirm:
      "Delete the planning for <name/>? Its checklist goes with it. It also leaves any cycle it belongs to. The idea stays and returns to Draft. The planning stays in the trash (Settings → Trash) for 30 days.",
    deletePlanning: "Delete planning",
    leaveMessage: "Your changes to status, dates or details (and any item typed but not added) will be lost.",
  },
  // Toasts (UX review Phase 1).
  toast: {
    created: "Planning created",
    deleted: "Planning deleted",
    restored: "Planning restored",
    itemDeleted: "Checklist item deleted",
  },
};
