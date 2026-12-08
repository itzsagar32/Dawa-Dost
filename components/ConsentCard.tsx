"use client";

import { useCallback } from "react";
import { t } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n";

const CONSENT_STORAGE_KEY = "dawa-dost-consent";

export interface ConsentCardProps {
  lang: Lang;
  onConsent: () => void;
}

export function ConsentCard({ lang, onConsent }: ConsentCardProps) {
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    // Trap focus inside the consent card: Tab cycles between focusable
    // elements within the card only.
    if (e.key === "Tab") {
      const focusables = e.currentTarget.querySelectorAll<HTMLElement>(
        "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])"
      );
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
    // Consent is mandatory: Escape does NOT dismiss the card.
    if (e.key === "Escape") {
      e.preventDefault();
    }
  }, []);

  const handleAccept = () => {
    if (typeof window !== "undefined") {
      localStorage.setItem(CONSENT_STORAGE_KEY, "true");
    }
    onConsent();
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-900/90 backdrop-blur-sm flex items-center justify-center p-4"
      onKeyDown={handleKeyDown}
    >
      <div className="bg-white rounded-2xl shadow-2xl p-6 md:p-8 max-w-lg w-full text-slate-900">
        <div className="flex items-start gap-3 mb-4">
          <span className="text-2xl"></span>
          <div>
            <h2 className="text-xl font-bold text-slate-900 mb-1">
              {t("consentTitle", lang)}
            </h2>
            <p className="text-slate-600 text-sm leading-relaxed">
              {t("consentBody", lang)}
            </p>
          </div>
        </div>
        <div className="pt-4">
          <button
            type="button"
            onClick={handleAccept}
            autoFocus
            className="w-full py-3.5 rounded-xl bg-teal-600 text-white font-semibold text-lg hover:bg-teal-700 transition-colors"
          >
            {t("consentIUnderstand", lang)}
          </button>
        </div>
      </div>
    </div>
  );
}
