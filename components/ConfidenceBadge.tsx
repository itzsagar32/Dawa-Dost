"use client";

export interface ConfidenceBadgeProps {
  confidence: number;
}

export function ConfidenceBadge({ confidence }: ConfidenceBadgeProps) {
  const pct = (confidence * 100).toFixed(0);
  const isLow = confidence < 0.7;
  const isMedium = confidence >= 0.7 && confidence < 0.85;
  const isHigh = confidence >= 0.85;

  const variant = isLow
    ? "bg-rose-100 text-rose-800 border border-rose-200"
    : isMedium
    ? "bg-amber-100 text-amber-800 border border-amber-200"
    : "bg-teal-100 text-teal-800 border border-teal-200";

  const label = isLow
    ? "Low confidence"
    : isMedium
    ? "Medium confidence"
    : "High confidence";

  return (
    <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border ${variant}`}>
      <span className="w-2 h-2 rounded-full bg-current opacity-60"></span>
      {label} {pct}%
    </span>
  );
}
