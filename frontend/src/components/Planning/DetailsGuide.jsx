// An empty planning "Details" field whose idea has a description shows that description as
// its placeholder: faded in both themes, through the global ::placeholder color. User
// decisions of 2026-12-30:
// - Tab in the empty field puts the text in the field, with the cursor at the end, to edit it
//   (the usual "ghost text" accept). Only the first Tab, and only while the field is empty:
//   after that, Tab moves on as usual. Shift+Tab is never taken.
// - New planning saves the idea's description when Details is left empty (PlanningFormPanel).
//   A planning that already exists keeps the guide only: nothing is saved without typing.

// onKeyDown for the Details field. `setValue` receives the guide text.
export function acceptGuideOnTab({ value, guide, setValue }) {
  return (e) => {
    if (e.key !== "Tab" || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    if (value || !guide) return;
    e.preventDefault();
    setValue(guide);
    const field = e.currentTarget;
    // After React writes the new value, the cursor goes to the end of it.
    requestAnimationFrame(() => field.setSelectionRange(guide.length, guide.length));
  };
}

// Line under the field that says what the faded text is and what Tab does.
export default function DetailsGuide({ id, text }) {
  return (
    <p id={id} className="mt-1 text-xs text-ui-text-muted">
      {text}
    </p>
  );
}
