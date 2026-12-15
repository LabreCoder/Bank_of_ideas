// Words shared by many screens. Area-specific texts live in their own file (ideas.js, planning.js…).
export default {
  actions: {
    save: "Save",
    saving: "Saving…",
    cancel: "Cancel",
    delete: "Delete",
    remove: "Remove",
    edit: "Edit",
    close: "Close",
    back: "Back",
    next: "Next",
    done: "Done",
    retry: "Try again",
    add: "Add",
    create: "Create",
    confirm: "Confirm",
    leave: "Leave",
    stay: "Stay",
    more: "More",
  },
  states: {
    loading: "Loading…",
    saved: "Saved",
    notSaved: "Not saved",
    never: "Never",
  },
  // Subtitle of a filtered list (UX review UX-44).
  showingOf: "showing {{shown}} of {{total}}",
  dates: {
    noDueDate: "No due date",
  },
  language: {
    label: "Language",
    hint: "The language of the interface. What you type is not translated.",
    saved: "Saved to your account.",
    saveError: "Couldn't save it to your account. It applies on this browser only.",
  },
  unsaved: {
    title: "Leave without saving?",
    message: "You have unsaved changes. Leave without saving?",
  },
  // Toasts (context/ToastContext.jsx, UX review Phase 1).
  toast: {
    region: "Notifications",
    dismiss: "Dismiss notification",
    undo: "Undo",
    open: "Open",
    tryAgain: "Try again",
  },
};
