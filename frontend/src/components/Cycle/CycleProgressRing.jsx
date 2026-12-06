// Cycle progress ring. `size` in px; the % sits in the center.
export default function CycleProgressRing({ percentage = 0, size = 52, strokeWidth = 5, className = "" }) {
  const pct = Math.max(0, Math.min(100, Math.round(percentage || 0)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const isComplete = pct >= 100;

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      {/* -rotate-90: the stroke starts at 12 o'clock. */}
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={strokeWidth} className="stroke-ui-border" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeDasharray={`${(circumference * pct) / 100} ${circumference}`}
          strokeLinecap="round"
          className={isComplete ? "stroke-emerald-500" : "stroke-accent-600"}
        />
      </svg>
      <span
        className="num absolute font-semibold text-ui-text-primary"
        style={{ fontSize: size >= 60 ? "1rem" : "0.6875rem" }}
      >
        {pct}%
      </span>
    </span>
  );
}
