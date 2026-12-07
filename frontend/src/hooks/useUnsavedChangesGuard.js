import { useCallback, useEffect, useRef } from "react";
import { useBlocker } from "react-router-dom";

// English reference only: nothing displays this constant. The screens show the translated
// text with t("common.unsaved.message") (and t("common.unsaved.title")) in their leave dialog.
export const UNSAVED_CHANGES_MESSAGE = "You have unsaved changes. Leave without saving?";

// Protects screens with unsaved changes (D01/D02/D03):
// - closing/reloading the tab: the browser's native warning (beforeunload — the text
//   can't be customized);
// - any route change inside the app (back, top bar links, screen
//   buttons): useBlocker holds the navigation and the screen shows a ConfirmDialog with
//   `leaveDialog` ({ open, onConfirm, onCancel }).
// `allowNextNavigation()` lets the next navigation through without asking (e.g. after
// deleting the record, when the changes no longer make sense).
export function useUnsavedChangesGuard(dirty) {
  const allowRef = useRef(false);

  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (event) => {
      event.preventDefault();
      // Required by some browsers to show the default warning.
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !allowRef.current && currentLocation.pathname !== nextLocation.pathname
  );

  // allowNextNavigation(false) turns protection back on (e.g. the submit failed and the person
  // stays on the form with what they typed).
  const allowNextNavigation = useCallback((allow = true) => {
    allowRef.current = allow;
  }, []);

  const leaveDialog = {
    open: blocker.state === "blocked",
    onConfirm: () => blocker.proceed?.(),
    onCancel: () => blocker.reset?.(),
  };

  return { allowNextNavigation, leaveDialog };
}
