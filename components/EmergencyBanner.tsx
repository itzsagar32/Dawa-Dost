"use client";

import { t } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n";

export interface EmergencyBannerProps {
  lang: Lang;
}

export function EmergencyBanner({ lang }: EmergencyBannerProps) {
  return (
    <div className="bg-rose-600 text-white px-4 py-3 text-center font-semibold text-sm">
      🚨 {t("emergencyTitle", lang)}: {t("emergencyBody", lang)}
    </div>
  );
}
