import { useEffect } from "react";

const APP_NAME = "Bank of Ideas";

// Browser tab title per screen: "Ideas · Bank of Ideas" (UX review UX-21,
// docs/ux-review/01-analysis-plan-and-execution.md). Before, every tab read "Bank of Ideas",
// so several open tabs could not be told apart and screen readers announced no page change.
// `title` is already translated; an empty title leaves just the app name.
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
  }, [title]);
}
