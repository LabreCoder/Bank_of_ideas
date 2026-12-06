import { STATUS_FALLBACK_STYLE } from "../../utils/planningStatus";

// Status label (idea, planning, cycle). The color comes from the maps in
// utils/*Status.js (IDEA_STATUS_STYLES, PLANNING_STATUS_STYLES...), which
// remain the single source of each status's colors.
export default function Badge({ toneClass, className = "", children, ...props }) {
  return (
    <span
      className={[
        "rounded-full border px-2 py-0.5 text-xs font-medium",
        toneClass || STATUS_FALLBACK_STYLE,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {children}
    </span>
  );
}
