import { useEffect, useRef } from "react";

// A Settings panel tells the page whether it holds something typed and not saved
// (UX review UX-18, docs/ux-review/01-analysis-plan-and-execution.md). Settings then asks
// before switching tabs or leaving, as the other screens do. Leaving the panel reports "clean".
export function useReportDirty(onDirtyChange, dirty) {
  const callback = useRef(onDirtyChange);
  callback.current = onDirtyChange;
  useEffect(() => {
    callback.current?.(dirty);
  }, [dirty]);
  useEffect(() => () => callback.current?.(false), []);
}
