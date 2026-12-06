"use client";

import { useState } from "react";
import { t } from "@/lib/i18n";

export interface QuotaFallbackProps {
  lang: ReturnType<typeof import("@/lib/i18n").getLang>;
  onUseSample: () => void;
  onRetry: () => void;
  onApiKeyPaste: (key: string) => void;
}

export function QuotaFallback({
  lang,
  onUseSample,
  onRetry,
  onApiKeyPaste,
}: QuotaFallbackProps) {
  const [apiKey, setApiKey] = useState("");

  return (
    <div className="card bg-amber-50 border-amber-200">
      <div className="p-6">
        <div className="flex items-start gap-3 mb-4">
          <span className="text-2xl">⚠️</span>
          <div>
            <h3 className="font-bold text-slate-900">{t("quotaExceeded", lang)}</h3>
            <p className="text-sm text-slate-600">{t("quotaOptions", lang)}</p>
          </div>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={onUseSample}
            className="w-full btn-secondary text-left"
          >
            📦 {t("trySample", lang)}
          </button>

          <button
            type="button"
            onClick={onRetry}
            className="w-full btn-secondary text-left"
          >
            🔄 {t("errorRetry", lang)}
          </button>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              {t("pasteApiKey", lang)}
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="AIza..."
              className="w-full px-4 py-3 text-lg text-slate-900 border border-teal-300 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none"
            />
            <p className="text-xs text-teal-600 mt-1">{t("apiKeyNote", lang)}</p>
            <button
              type="button"
              onClick={() => onApiKeyPaste(apiKey.trim())}
              disabled={!apiKey.trim()}
              className="w-full mt-3 py-3 rounded-xl bg-teal-600 text-white font-semibold disabled:opacity-50"
            >
              {t("useKey", lang) || "Use this key"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
