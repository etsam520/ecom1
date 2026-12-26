function StarShape({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path d="M10 1.6l2.55 5.17 5.7.83-4.12 4.02.97 5.68L10 14.62 4.9 17.3l.97-5.68L1.75 7.6l5.7-.83z" />
    </svg>
  );
}

export default function Stars({
  rating,
  size = 14,
  showValue = false,
  count,
  className = "",
}: {
  rating: number;
  size?: number;
  showValue?: boolean;
  count?: number;
  className?: string;
}) {
  const safe = Math.max(0, Math.min(5, rating || 0));
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span className="inline-flex items-center gap-[1px]" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((index) => {
          const fill = Math.max(0, Math.min(1, safe - index)) * 100;
          return (
            <span key={index} className="relative inline-flex text-rule-strong">
              <StarShape size={size} />
              <span
                className="absolute inset-y-0 left-0 overflow-hidden text-brand"
                style={{ width: `${fill}%` }}
              >
                <StarShape size={size} />
              </span>
            </span>
          );
        })}
      </span>
      {showValue && (
        <span className="text-xs font-semibold text-ink">
          {safe > 0 ? safe.toFixed(1) : "New"}
          {typeof count === "number" && (
            <span className="font-normal text-ink-soft"> ({count})</span>
          )}
        </span>
      )}
      <span className="sr-only">{safe.toFixed(1)} out of 5 stars</span>
    </span>
  );
}
