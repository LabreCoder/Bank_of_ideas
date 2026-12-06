import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";

// "Back" that respects history (D02): if the screen was opened from
// another screen in the app, it goes back to it; if it was accessed directly (link, F5 in a new
// tab), it goes to `fallback` (usually the list).
export function useGoBack(fallback) {
  const navigate = useNavigate();
  const location = useLocation();
  // React Router uses the key "default" for the session's first entry.
  const hasInternalHistory = location.key !== "default";

  const goBack = useCallback(() => {
    if (hasInternalHistory) navigate(-1);
    else navigate(fallback, { replace: true });
  }, [hasInternalHistory, navigate, fallback]);

  return { goBack, hasInternalHistory };
}
