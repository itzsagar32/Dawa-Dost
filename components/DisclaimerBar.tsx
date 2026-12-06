"use client";

import { t } from "@/lib/i18n";

export interface DisclaimerBarProps {
  lang: ReturnType<typeof import("@/lib/i18n").getLang>;
}

export function DisclaimerBar({ lang }: DisclaimerBarProps) {
  return (
    <div className="disclaimer-bar">
      {t("disclaimer", lang)}
    </div>
  );
}
