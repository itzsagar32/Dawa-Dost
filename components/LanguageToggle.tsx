"use client";

import { t } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n";

export interface LanguageToggleProps {
  lang: Lang;
  onChange: (lang: Lang) => void;
}

// TEMPORARILY COMMENTED OUT FOR TESTING: Only English for now.
// To re-enable, uncomment the function body below.
export function LanguageToggle({ lang, onChange }: LanguageToggleProps) {
  return (
    <div className="flex gap-1 border border-teal-200 rounded-xl bg-white p-1 shadow-sm">
      {/* ORIGINAL MULTI-LANGUAGE CODE — COMMENTED OUT FOR TESTING
      {(["en", "hi", "bn"] as const).map((l) => (
        <button
          key={l}
          onClick={() => {
            setLang(l);
            onChange(l);
          }}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
            lang === l ? "bg-teal-600 text-white" : "text-teal-700 hover:bg-teal-50"
          }`}
        >
          {l === "en" ? "English" : l === "hi" ? "हिन्दी" : "বাংলা"}
        </button>
      ))}
      */}
      
      {/* ENGLISH-ONLY BUTTON */}
      <button
        key="en"
        onClick={() => onChange("en")}
        className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
          lang === "en" ? "bg-teal-600 text-white" : "text-teal-700 hover:bg-teal-50"
        }`}
      >
        English
      </button>
    </div>
  );
}