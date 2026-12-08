"use client";

import { useState } from "react";
import { ConfidenceBadge } from "@/components/ConfidenceBadge";
import { t } from "@/lib/i18n";
import { buyLinksFor, janAushadhiLocatorLink } from "@/lib/buyLinks";
import type { Explanation } from "@/lib/schemas";
import type { MatchItem } from "@/lib/schemas";
import type { Alternative } from "@/lib/alternatives";
import { findAlternatives } from "@/lib/alternatives";

export interface MedicineCardProps {
  brandName: string;
  confidence?: number;
  match?: {
    datasetMatch: boolean;
    composition?: string;
    priceApprox?: number;
    janAushadhi?: boolean;
    note?: string;
  };
  explanation?: Explanation;
  lowConfidence?: boolean;
  lang: ReturnType<typeof import("@/lib/i18n").getLang>;
  // Paid price from the bill (for savings calc)
  pricePaid?: number;
}

export function MedicineCard({
  brandName,
  confidence,
  match,
  explanation,
  lowConfidence,
  lang,
  pricePaid,

}: MedicineCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [alternatives, setAlternatives] = useState<Alternative[] | null>(null);
  const [alternativesLoaded, setAlternativesLoaded] = useState(false);

  const loadAlternatives = () => {
    if (alternativesLoaded || !match?.datasetMatch) return;
    setAlternativesLoaded(true);
    try {
      const result = findAlternatives(
        {
          brandName,
          datasetMatch: true,
          composition: match.composition ?? "",
          priceApprox: match.priceApprox,
          janAushadhi: match.janAushadhi ?? false,
        },
        pricePaid
      );
      setAlternatives(result.alternatives);
    } catch {
      setAlternatives([]);
    }
  };

  const handleToggle = () => {
    setExpanded(!expanded);
    if (!expanded && match?.datasetMatch) loadAlternatives();
  };

  const handleToggleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleToggle();
    }
  };

  const chips = [
    match?.composition && (
      <span key="comp" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-teal-50 border border-teal-100 text-teal-800 text-xs font-medium">
        💊 {match.composition}
      </span>
    ),
    match?.janAushadhi && (
      <span key="ja" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-green-50 border border-green-100 text-green-800 text-xs font-medium">
        🪔 {t("alternativeJanAushadhi", lang)}
      </span>
    ),
    lowConfidence && (
      <span key="conf" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-100 text-amber-800 text-xs font-medium">
        ⚠ {t("confidenceLow", lang)}
      </span>
    ),
  ].filter(Boolean);

  return (
    <section className="card overflow-hidden transition-all duration-300">
      {/* Header - always visible */}
      <div className="p-6 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h2 className="text-xl font-bold text-slate-900 leading-tight">
              {brandName}
            </h2>
            {confidence !== undefined && (
              <ConfidenceBadge confidence={confidence} />
            )}
          </div>
          <div className="flex flex-wrap gap-2 mb-3">{chips}</div>
          {lowConfidence && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm mb-3">
              {t("confidenceLow", lang)}
            </div>
          )}
          {!match?.datasetMatch && (
            <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 text-sm mb-3">
              {t("errorMatchTitle", lang)}
            </div>
          )}
          <button
            type="button"
            className={`w-full text-left py-2.5 rounded-xl font-medium transition-colors ${
              expanded
                ? "bg-teal-50 text-teal-700"
                : "text-slate-600 hover:bg-teal-50"
            }`}
            onClick={handleToggle}
            onKeyDown={handleToggleKeyDown}
            aria-expanded={expanded}
            aria-controls="medicine-details"
          >
            {expanded ? "▲ Show less" : "▼ Show details"}
          </button>
        </div>
        <div className="text-right hidden lg:block">
          {match?.priceApprox !== undefined && (
            <div className="text-lg font-bold text-teal-700">
              ₹{match.priceApprox.toFixed(0)}
            </div>
          )}
          <p className="text-xs text-teal-600 font-medium">
            {t("approximate", lang)}
          </p>
        </div>
      </div>

      {/* Expandable details */}
      <div
        id="medicine-details"
        className={`border-t border-teal-100 ${
          expanded ? "block" : "hidden"
        }`}
      >
        <div className="p-6">
          {/* Explanation section */}
          {explanation && (
            <section className="mb-6 space-y-4">
              <h3 className="text-lg font-bold text-slate-900 mb-3 flex items-center gap-2">
                <span className="text-teal-600">ℹ️</span>
                {t("usedFor", lang)}
              </h3>

              {/* Used for + Works on side by side */}
              <div className="grid md:grid-cols-2 gap-6 mb-4">
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    {t("usedFor", lang)}
                  </h4>
                  <p className="text-slate-800 text-sm leading-relaxed">
                    {explanation.usedFor?.[0] ?? "—"}
                  </p>
                  {explanation.usedFor.slice(1).map((u, i) => (
                    <p key={i} className="text-slate-800 text-sm leading-relaxed mt-2">
                      • {u}
                    </p>
                  ))}
                </div>
                <div className="bg-teal-50 rounded-xl p-4 border border-teal-100">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-teal-700 mb-2 flex items-center gap-1.5">
                    <span>🏥</span>
                    {t("worksOn", lang)}
                  </h4>
                  <p className="text-teal-800 text-sm font-medium leading-relaxed">
                    {explanation.bodySystem ?? "—"}
                  </p>
                  <p className="text-xs text-teal-600 mt-3">
                    {t("organs", lang) ?? ""}:{" "}
                    {explanation.organs?.join(", ") ?? "—"}
                  </p>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4 mb-4">
                <div className="bg-green-50 rounded-xl p-4 border border-green-100">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-green-800 mb-2">
                    {t("pros", lang)}
                  </h4>
                  <ul className="text-sm text-slate-800 space-y-2 list-disc list-inside">
                    {explanation.pros?.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
                <div className="bg-amber-50 rounded-xl p-4 border border-amber-100">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-800 mb-2">
                    {t("cons", lang)}
                  </h4>
                  <ul className="text-sm text-slate-800 space-y-2 list-disc list-inside">
                    {explanation.cons?.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="bg-rose-50 rounded-xl p-4 border border-rose-100 mb-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-rose-800 mb-2 flex items-center gap-1.5">
                  <span>⚠</span>
                  {t("commonSideEffects", lang)}
                </h4>
                <ul className="text-sm text-slate-800 space-y-1 list-disc list-inside">
                  {explanation.commonSideEffects?.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>

              <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 mb-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700 mb-2 flex items-center gap-1.5">
                  <span>🩺</span>
                  {t("callDoctorIf", lang)}
                </h4>
                <ul className="text-sm text-slate-800 space-y-1 list-disc list-inside">
                  {explanation.callDoctorIf?.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-500 mt-2">
                <span className="font-semibold">{t("takeWithFoodLabel", lang)}:</span>
                <span>{explanation.takeWithFood ?? "unknown"}</span>
              </div>
              {explanation.cautions?.length && (
                <div className="mt-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    {t("cautions", lang)}
                  </h4>
                  <ul className="text-sm text-slate-800 space-y-1 list-disc list-inside">
                    {explanation.cautions.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* Alternatives section */}
          {match?.datasetMatch && (
            <section className="mb-6 space-y-3">
              <h3 className="text-lg font-bold text-slate-900 mb-2 flex items-center gap-2">
                <span className="text-teal-600">💰</span>
                {t("alternativesTitle", lang)}
              </h3>
              {!alternativesLoaded && match.datasetMatch && (
                <div className="h-24 flex items-center justify-center rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-sm text-slate-500">Loading alternatives…</span>
                </div>
              )}
              {alternativesLoaded && alternatives && alternatives.length > 0 && (
                <div className="grid sm:grid-cols-2 gap-3">
                  {alternatives.map((alt, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl border bg-white border-slate-200"
                    >
                      <div className="flex justify-between items-start mb-1">
                        <h4 className="text-sm font-semibold text-slate-900">
                          {alt.brand}
                        </h4>
                        {alt.janAushadhi && (
                          <span className="text-[10px] font-bold uppercase tracking-wider bg-green-100 text-green-700 px-1.5 py-0.5 rounded">
                            Jan Aushadhi
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-teal-700 font-medium mb-1">
                        {t("alternativeSaltMatch", lang)} {match.composition}
                      </p>
                      <div className="flex items-baseline gap-1 mb-1">
                        <span className="text-sm font-bold text-slate-900">
                          ₹{alt.priceApprox.toFixed(0)}
                        </span>
                        <span className="text-xs text-slate-500">
                          /{alt.packSize ?? "pack"}
                        </span>
                      </div>
                      {alt.savingsPercent !== null && alt.savingsPercent > 0 && (
                        <p className="text-xs text-green-700 font-medium mb-2">
                          Save up to {alt.savingsPercent.toFixed(0)}%
                        </p>
                      )}
                      <a
                        href={alt.buyLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-teal-600 underline underline-offset-4 hover:text-teal-800"
                      >
                        {t("alternativeBuyLink", lang)} →
                      </a>
                      <p className="text-[11px] text-teal-600 font-medium mt-1">
                        {t("alternativeSafety", lang)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              {alternativesLoaded && alternatives && alternatives.length === 0 && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-600">
                  {t("alternativeNoMatch", lang)}
                </div>
              )}
            </section>
          )}

          {/* Buy links for the main brand */}
          {match?.datasetMatch && (
            <section className="mb-6">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                {t("buyLinksTitle", lang)}
              </h4>
              <div className="flex flex-wrap gap-2">
                {buyLinksFor(brandName).map((link) => (
                  <a
                    key={link.site}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-teal-600 hover:text-teal-800 underline underline-offset-4 hover:underline"
                  >
                    {link.label}
                  </a>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-teal-600 font-medium">
                {t("alternativeSafety", lang)}
              </p>
            </section>
          )}

          {/* Jan Aushadhi locator */}
          <section className="pt-4 border-t border-teal-100">
            <a
              href={janAushadhiLocatorLink()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-xs text-teal-600 hover:text-teal-800 underline underline-offset-4 hover:underline"
            >
              🏥 {t("janAushadhiLocator", lang)}
            </a>
          </section>
        </div>
      </div>

      {/* Safety disclaimer per medicine */}
      <div className="mt-4 pt-4 border-t border-teal-100 text-[11px] text-teal-700 font-medium text-center">
        {t("sameComposition", lang)}
      </div>
    </section>
  );
}
