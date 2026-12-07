"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { MedicineCard } from "@/components/MedicineCard";
import { SavingsBanner } from "@/components/SavingsBanner";
import { ScheduleView } from "@/components/ScheduleView";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useRouter } from "next/navigation";
import { setLang, getLang, t, type Lang } from "@/lib/i18n";
import { matchAll } from "@/lib/matcher";
import { buildSchedule } from "@/lib/schedule";
import { findInteractions } from "@/lib/interactions";

interface ExtractedLine {
  brand: string;
  strength?: string;
  form?: string;
  frequency?: string;
  duration?: string;
  confidence: number;
  pricePaid?: number;
}

interface MatchResult {
  brandName: string;
  datasetMatch: boolean;
  composition?: string;
  priceApprox?: number;
  janAushadhi?: boolean;
  note?: string;
}

interface Explanation {
  plainName: string;
  usedFor: string[];
  bodySystem: string;
  organs: string[];
  howItWorks: string;
  pros: string[];
  cons: string[];
  commonSideEffects: string[];
  callDoctorIf: string[];
  takeWithFood: "before" | "after" | "with" | "any" | "unknown";
  cautions: string[];
}

// Lazy initializers to read from sessionStorage on client-side only
function getInitialExtract(): { lines: ExtractedLine[]; documentType?: string } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem("dawa-dost-extract");
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function getInitialMatches(): MatchResult[] {
  if (typeof window === "undefined") return [];
  try {
    const matchRaw = sessionStorage.getItem("dawa-dost-match");
    if (!matchRaw) return [];
    const parsed = JSON.parse(matchRaw) as { matches: MatchResult[] };
    return parsed.matches ?? [];
  } catch {
    return [];
  }
}

function computeInteractions(matches: MatchResult[]): Array<{ medicines: string[]; severity: "major" | "moderate"; why: string; advice: string }> {
  return findInteractions(matches.map((m) => ({ ...m, janAushadhi: m.janAushadhi ?? false })));
}

export default function ResultsPage() {
  const router = useRouter();
  const [lang, setLangState] = useState<Lang>("en");

  const [extract, setExtract] = useState<{ lines: ExtractedLine[]; documentType?: string } | null>(getInitialExtract);
  const [matches, setMatches] = useState<MatchResult[]>(getInitialMatches);
  const [explanations, setExplanations] = useState<Record<string, Explanation>>({});
  const [interactions] = useState<Array<{ medicines: string[]; severity: "major" | "moderate"; why: string; advice: string }>>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("dawa-dost-lang") as Lang | null;
      if (stored && ["en", "hi", "bn"].includes(stored)) {
        setLang(stored);
      }
      setLang(lang);
      localStorage.setItem("dawa-dost-lang", lang);
    }
  }, [lang]);

  // Fetch explanations when matches are available (async, setState after await)
  useEffect(() => {
    if (matches.length === 0) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/explain", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            medicines: matches.filter((m) => m.datasetMatch).map((m) => ({
              brandName: m.brandName,
              composition: m.composition ?? "",
              compositionKey: m.composition ? m.composition.toLowerCase().replace(/[^a-z0-9+]/g, "") : "",
            })),
            lang,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        const map: Record<string, Explanation> = {};
        for (const exp of data.explanations ?? []) {
          map[exp.compositionKey ?? exp.brandName] = exp;
        }
        if (!cancelled) setExplanations(map);
      } catch {
        // Explanations are optional — don't block the page
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [matches, lang]);

  // Compute interactions derived from matches
  const computedInteractions = useMemo(() => computeInteractions(matches), [matches]);

  const handleBack = useCallback(() => {
    router.push("/");
  }, [router]);

  const scheduleDays = useMemo(() => {
    if (!extract) return [];
    return buildSchedule(
      extract.lines.map((m) => {
        const match = matches.find((x) => x.brandName === m.brand);
        const exp = explanations[match?.composition ?? ""];
        return {
          brandName: m.brand,
          composition: match?.composition ?? "",
          frequency: m.frequency,
          withFood: exp?.takeWithFood === "after" || exp?.takeWithFood === "with",
        };
      })
    );
  }, [extract, matches, explanations]);

  const savingsLines = useMemo(() => {
    if (!extract || matches.length === 0) return [];
    return extract.lines.map((med, i) => {
      const match = matches[i];
      return {
        originalPrice: med.pricePaid ?? match?.priceApprox ?? 0,
        substitutePrice: match?.priceApprox ?? null,
        janAushadhi: match?.janAushadhi ?? false,
      };
    });
  }, [extract, matches]);

  const interactionClass = (severity: "major" | "moderate") => {
    return severity === "major" ? "text-rose-700" : "text-amber-700";
  };

  return (
    <main className="min-h-screen px-4 py-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <button
              onClick={handleBack}
              className="inline-flex items-center gap-2 text-teal-600 font-medium text-lg hover:underline mb-3"
            >
              ← {t("english", lang) === "English" ? "Back" : "वापस"}
            </button>
            <h1 className="text-2xl font-bold text-slate-900">{t("resultsTitle", lang)}</h1>
          </div>
          <LanguageToggle lang={lang} onChange={setLangState} />
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 mb-6">
            <h3 className="font-bold mb-1">{t("errorReadTitle", lang)}</h3>
            <p>{t("errorReadSubtitle", lang)}</p>
            <button
              onClick={handleBack}
              className="mt-3 text-sm underline text-teal-600"
            >
              Upload again
            </button>
          </div>
        )}

        {!error && extract && (
          <div className="space-y-6">
            {savingsLines.length > 0 && savingsLines.some((l) => l.originalPrice > 0) && (
              <SavingsBanner lines={savingsLines} lang={lang} />
            )}

            {computedInteractions.length > 0 && (
              <section className="p-4 rounded-xl border border-amber-200 bg-amber-50">
                <h3 className="font-bold text-amber-900 mb-2 flex items-center gap-2">
                  <span className="text-xl">⚠</span>
                  {t("interactionsTitle", lang)}
                </h3>
                <p className="text-sm text-amber-800 mb-3">{t("interactionsIntro", lang)}</p>
                <ul className="space-y-2">
                  {computedInteractions.map((w, i) => (
                    <li key={i} className="flex items-start gap-2 p-2 rounded bg-white border border-amber-100">
                      <span className={`text-xs font-bold ${interactionClass(w.severity)}`}>
                        {w.severity === "major" ? "Major" : "Moderate"}
                      </span>
                      <div className="text-sm text-amber-800">
                        <span className="font-medium">{w.medicines.join(" + ")}</span>{" "}
                        {w.why}
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-amber-700 font-medium italic">
                  {t("interactionsAskDoctor", lang)}
                </p>
              </section>
            )}

            {extract.lines.map((med, i) => {
              const match = matches[i];
              const lowConfidence = med.confidence !== undefined && med.confidence < 0.7;
              const expKey = match?.composition ? match.composition.toLowerCase().replace(/[^a-z0-9+]/g, "") : "";
              const explanation = explanations[expKey];
              return (
                <MedicineCard
                  key={i}
                  brandName={med.brand}
                  confidence={med.confidence}
                  match={
                    match && match.datasetMatch
                      ? {
                          datasetMatch: true,
                          composition: match.composition,
                          priceApprox: match.priceApprox,
                          janAushadhi: match.janAushadhi,
                          note: match.note,
                        }
                      : { datasetMatch: false, note: match?.note }
                  }
                  explanation={
                    explanation
                      ? {
                          ...explanation,
                          brandName: med.brand,
                          composition: match?.composition ?? "",
                        }
                      : undefined
                  }
                  lowConfidence={lowConfidence}
                  lang={lang}
                  pricePaid={med.pricePaid}
                />
              );
            })}

            {scheduleDays.length > 0 && <ScheduleView days={scheduleDays} lang={lang} />}
          </div>
        )}
      </div>
    </main>
  );
}