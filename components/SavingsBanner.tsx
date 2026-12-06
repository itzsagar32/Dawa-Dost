"use client";

import { t } from "@/lib/i18n";

export interface SavingsBannerLine {
  originalPrice: number;
  substitutePrice: number | null;
  janAushadhi?: boolean;
}

export interface SavingsBannerProps {
  /** Per-line savings data. If omitted, falls back to single-line mode. */
  lines?: SavingsBannerLine[];
  /** Single-line mode (backward compatible). */
  originalPrice?: number;
  substitutePrice?: number;
  janAushadhi?: boolean;
  lang: ReturnType<typeof import("@/lib/i18n").getLang>;
}

export function SavingsBanner({
  lines,
  originalPrice,
  substitutePrice,
  janAushadhi,
  lang,
}: SavingsBannerProps) {
  let totalPaid = 0;
  let totalSubstitute = 0;
  let hasSaving = false;
  let anyJanAushadhi = false;

  if (lines && lines.length > 0) {
    for (const line of lines) {
      totalPaid += line.originalPrice;
      if (line.substitutePrice !== null) {
        totalSubstitute += line.substitutePrice;
        if (line.substitutePrice < line.originalPrice) hasSaving = true;
      }
      if (line.janAushadhi) anyJanAushadhi = true;
    }
  } else {
    totalPaid = originalPrice ?? 0;
    totalSubstitute = substitutePrice ?? 0;
    if (substitutePrice !== undefined && substitutePrice < (originalPrice ?? 0)) hasSaving = true;
    anyJanAushadhi = janAushadhi ?? false;
  }

  const saving = totalPaid - totalSubstitute;
  if (!hasSaving || saving <= 0) return null;

  return (
    <div className="card bg-teal-50 border-teal-200">
      <div className="p-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-teal-800 uppercase tracking-wider mb-1">
              {t("savings", lang)}
            </p>
            <p className="text-2xl font-bold text-teal-900">
              You paid ₹{totalPaid.toFixed(0)}. Similar-composition options may cost about ₹{totalSubstitute.toFixed(0)}.
            </p>
            <p className="text-xl font-bold text-teal-700 mb-1">
              Possible saving: ₹{saving.toFixed(0)}
            </p>
            {anyJanAushadhi && (
              <p className="text-sm text-teal-600">{t("janAushadhiAvailable", lang) || "Includes Jan Aushadhi generic option"}</p>
            )}
          </div>
        </div>
        <div className="mt-3 pt-3 border-t border-teal-100">
          <p className="text-xs text-teal-700 font-medium text-center">
            {t("approximateDisclaimer", lang)}
          </p>
        </div>
      </div>
    </div>
  );
}
