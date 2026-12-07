// Frame of the guided tours: welcome dialog, tour balloon, end card and tour statuses.
// The tour titles and step texts live in tours.js.
export default {
  welcome: {
    titleNamed: "Welcome aboard, {{name}}",
    title: "Welcome aboard",
    intro:
      "Bank of Ideas takes an idea from a rough draft to something shipped. A short tour of {{steps}} steps shows you how. Go forward, go back or jump to any step, and close it whenever you like.",
    modes:
      "<b>Show me around</b> walks you through it while you read and press Next. <b>Let me try</b> also asks you to do the main steps yourself in the area tours, like saving your first idea.",
    admin: "As an admin, you'll also see where people, owners and categories are managed.",
    areaTours: "Each area also has its own short tour. Find them all in your account menu, or in Settings → Tours.",
    skip: "Skip for now",
    practice: "Let me try",
    read: "Show me around",
  },
  balloon: {
    // Read by screen readers when the balloon doesn't take focus.
    announce: "{{tour}} tour, step {{step}} of {{total}}: {{title}}",
    header: "Guided tour · {{tour}} · {{step}} of {{total}}",
    close: "Close the tour",
    closeHint: "Close the tour (resume it from your account menu)",
    progress: "Tour progress",
    bridge: "This step is on <page>{{page}}</page>.",
    goThere: "Go there",
    skipStep: "Skip this step",
    finish: "Finish",
    goToStep: "Go to step",
    goToStepHint: "Choose a step and press Enter.",
  },
  end: {
    header: "Guided tour · Complete",
    title: "You finished the {{name}} tour",
    next: "Next in the flow: {{title}}. {{description}}",
    allSeen: "You have seen every area. All the tours stay in your account menu and in Settings → Tours.",
    startNext: "Start the {{name}} tour",
  },
  // Words for the values of TOUR_STATUS (utils/tours.js), which stay in English as data.
  tourStatus: {
    notStarted: "Not started",
    inProgress: "In progress",
    done: "Done",
    updated: "Updated",
  },
};
