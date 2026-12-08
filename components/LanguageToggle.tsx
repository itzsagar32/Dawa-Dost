"use client";

import { useCallback } from "react";
import { t, setLang as setI18nLang } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n";

export interface LanguageToggleProps {
  lang: Lang;
  onChange: (lang: Lang) => void;
}

const LABELS: Record<Lang, string> = {
  en: "English",
  hi: "हिन्दी",
  bn: "বাংলা",
};

export function LanguageToggle({ lang, onChange }: LanguageToggleProps) {
  const handleChange = useCallback(
    (l: Lang) => {
      setI18nLang(l);
      onChange(l);
    },
    [onChange]
  );

  return (
    <div
      className="flex gap-1 border border-teal-200 rounded-xl bg-white p-1 shadow-sm"
      role="group"
      aria-label={t("language", lang)}
    >
      {(["en", "hi", "bn"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => handleChange(l)}
          aria-pressed={lang === l}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
            lang === l ? "bg-teal-600 text-white" : "text-teal-700 hover:bg-teal-50"
          }`}
        >
          {LABELS[l]}
        </button>
      ))}
    </div>
  );
}
