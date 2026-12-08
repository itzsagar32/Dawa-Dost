"use client";

import { useCallback, useEffect, useState } from "react";
import { ConsentCard } from "@/components/ConsentCard";
import { DisclaimerBar } from "@/components/DisclaimerBar";
import { UploadCard } from "@/components/UploadCard";
import { ExtractionEditor } from "@/components/ExtractionEditor";
import { QuotaFallback } from "@/components/QuotaFallback";
import { LanguageToggle } from "@/components/LanguageToggle";
import { t as translate } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n";
import type { ExtractLine } from "@/lib/schemas";
import { matchAll } from "@/lib/matcher";
import { isDemoMode } from "@/lib/mode";

// Storage keys
const CONSENT_KEY = "dawa-dost-consent";
const LANG_KEY = "dawa-dost-lang";
const API_KEY_STORAGE_KEY = "dawa-dost-session-api-key";

type Mode = "upload" | "editing" | "quota" | "results";

// i18n helper
function t(key: string, lang: Lang): string {
  return translate(key, lang) ?? key;
}

export default function Home() {
  const [consentAccepted, setConsentAccepted] = useState<boolean | null>(
    null
  );
  const [lang, setLangState] = useState<Lang>(() => {
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem(LANG_KEY);
        if (stored && ["en", "hi", "bn"].includes(stored)) return stored as Lang;
      } catch {}
    }
    return "en";
  });
  const [mode, setMode] = useState<Mode>("upload");
  const [error, setError] = useState<string | null>(null);
  const [quotaError, setQuotaError] = useState(false);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [lines, setLines] = useState<ExtractLine[]>([]);
  const [documentType, setDocumentType] = useState<string>("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [sessionApiKey, setSessionApiKey] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      try {
        return sessionStorage.getItem(API_KEY_STORAGE_KEY);
      } catch {}
    }
    return null;
  });
  const [isManualMode, setIsManualMode] = useState(false);
  const [matchedData, setMatchedData] = useState<any[]>([]);
  // Demo banner is shown whenever the app is in demo mode and is not dismissible.
  const showDemoBanner = isDemoMode();

  const handleAccept = useCallback(() => {
    try {
      localStorage.setItem(CONSENT_KEY, "true");
    } catch {}
    setConsentAccepted(true);
  }, []);

  const handleLanguageChange = useCallback((newLang: Lang) => {
    setLangState(newLang);
    try {
      localStorage.setItem(LANG_KEY, newLang);
    } catch {}
  }, []);

  const handleManualMode = useCallback(() => {
    setIsManualMode(true);
    setMode("upload");
  }, []);

  // Local database fallback - fetch from /api/match (data loaded on server)
  const handleLocalMatch = useCallback(async (inputLines: ExtractLine[]) => {
    try {
      const res = await fetch("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          medicines: inputLines.map((l) => ({
            brandName: l.brand,
            strength: l.strength,
            dosageForm: l.form,
          })),
        }),
      });
      if (!res.ok) throw new Error("Matching failed");
      const data = await res.json();
      setMatchedData(data.matches ?? []);
      setMode("results");
    } catch (err) {
      setError("Matching failed. Please try again.");
    }
  }, []);

  const handleImage = useCallback(
    async (base64: string) => {
      setError(null);
      setImageBase64(base64);
      setIsExtracting(true);
      setMode("upload");

      // Check if we have an API key
      const hasApiKey = sessionApiKey || process.env.GEMINI_API_KEY;
      
      if (!hasApiKey || isDemoMode()) {
        // Demo mode - immediately use sample data fallback
        setDocumentType("Demo Sample Extraction");
        const demoLines: ExtractLine[] = [
          { rawText: "Paracetamol 500mg Tablet", brand: "Paracetamol", strength: "500mg", form: "Tablet", frequency: "twice daily", duration: "3 days", quantity: "10", pricePaid: 15, confidence: 0.85, notes: "Auto-detected in demo mode" },
          { rawText: "Cetirizine 10mg Tablet", brand: "Cetirizine", strength: "10mg", form: "Tablet", frequency: "once daily", duration: "5 days", quantity: "10", pricePaid: 20, confidence: 0.8, notes: "Auto-detected in demo mode" },
          { rawText: "Omez 20mg Capsule", brand: "Omez", strength: "20mg", form: "Capsule", frequency: "once daily", duration: "7 days", quantity: "7", pricePaid: 120, confidence: 0.75, notes: "Auto-detected in demo mode" },
        ];
        
        setLines(demoLines);
        setWarnings(["Demo mode: AI reading is switched off. These are sample results, not your medicines."]);
        handleLocalMatch(demoLines);
        return;
      }

      // If we have API key, try the real extraction
      try {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (sessionApiKey) {
          headers["X-Session-Api-Key"] = sessionApiKey;
        }

        const res = await fetch("/api/extract", {
          method: "POST",
          headers,
          body: JSON.stringify({ imageBase64: base64 }),
        });

        const data = await res.json();

        // Check if the image could not be read (OCR failed)
        if (data?.code === "unreadable") {
          setError(t("errorUnreadable", lang));
          setIsManualMode(true);
          setMode("upload");
          return;
        }

        if (!res.ok) {
          if (res.status === 429 || data?.code === "llm_unavailable") {
            setQuotaError(true);
            setMode("quota");
            return;
          }
          throw new Error(data?.error || t("errorTitle", lang));
        }

        setDocumentType(data.documentType);
        setLines(data.lines ?? []);
        setWarnings(data.warnings ?? []);
        handleLocalMatch(data.lines ?? []);
      } catch (err) {
        if (err instanceof Error && (err.message.includes("unreadable") || err.message.includes("failed to read"))) {
          setError(t("errorUnreadable", lang));
          setIsManualMode(true);
          setMode("upload");
          return;
        }
        setError(err instanceof Error ? err.message : t("errorTitle", lang));
      } finally {
        setIsExtracting(false);
      }
    },
    [sessionApiKey, lang, handleLocalMatch]
  );

  // Sample handlers - embedded data so it works without API key
  const handleUseSamplePrescription = useCallback(() => {
    const sampleLines: ExtractLine[] = [
      { rawText: "Crocin 500mg Tablet", brand: "Crocin", strength: "500mg", form: "Tablet", frequency: "twice daily", duration: "3 days", quantity: "6", pricePaid: 40, confidence: 0.9, notes: "" },
      { rawText: "Omez 20mg Capsule", brand: "Omez", strength: "20mg", form: "Capsule", frequency: "once daily", duration: "5 days", quantity: "5", pricePaid: 120, confidence: 0.8, notes: "" },
    ];
    setDocumentType("Prescription");
    setLines(sampleLines);
    setWarnings([]);
    handleLocalMatch(sampleLines);
  }, [handleLocalMatch]);

  const handleUseSampleBill = useCallback(() => {
    const sampleLines: ExtractLine[] = [
      { rawText: "Calpol 500mg Tablet", brand: "Calpol", strength: "500mg", form: "Tablet", frequency: "twice daily", duration: "3 days", quantity: "6", pricePaid: 480, confidence: 0.95, notes: "" },
      { rawText: "Pantocid 40mg Tablet", brand: "Pantocid", strength: "40mg", form: "Tablet", frequency: "once daily", duration: "5 days", quantity: "5", pricePaid: 95, confidence: 0.9, notes: "" },
    ];
    setDocumentType("Pharmacy bill");
    setLines(sampleLines);
    setWarnings([]);
    handleLocalMatch(sampleLines);
  }, [handleLocalMatch]);

  const handleApiKeyPaste = useCallback((key: string) => {
    try {
      sessionStorage.setItem(API_KEY_STORAGE_KEY, key);
    } catch {}
    setSessionApiKey(key);
    setQuotaError(false);
    setMode("upload");
  }, []);

  const handleRetry = useCallback(() => {
    setQuotaError(false);
    setMode("upload");
  }, []);

  const handleBackToUpload = useCallback(() => {
    setMode("upload");
    setLines([]);
    setMatchedData([]);
  }, []);

  if (consentAccepted === null) {
    return <ConsentCard lang={lang} onConsent={handleAccept} />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <DisclaimerBar lang={lang} />
      <div className="max-w-4xl mx-auto px-4 py-4">
        {showDemoBanner && (
          <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-xl" role="alert">
            <div className="flex items-start gap-3">
              <span className="text-amber-600 text-xl">⚠️</span>
              <div>
                <p className="font-semibold text-amber-800">{t("demoModeBanner", lang)}</p>
              </div>
            </div>
          </div>
        )}
        {mode === "quota" ? (
          <QuotaFallback
            lang={lang}
            onUseSample={handleUseSampleBill}
            onRetry={handleRetry}
            onApiKeyPaste={handleApiKeyPaste}
          />
        ) : mode === "editing" ? (
          <ExtractionEditor
            lines={lines}
            documentType={documentType}
            warnings={warnings}
            lang={lang}
            onChange={setLines}
            onDelete={(i) => setLines(lines.filter((_, idx) => idx !== i))}
            onContinue={handleLocalMatch}
          />
        ) : mode === "results" ? (
          <ResultsView
            lines={lines}
            matchedData={matchedData}
            lang={lang}
            onBack={handleBackToUpload}
          />
        ) : (
          <UploadCard
            onImage={handleImage}
            onSamplePrescription={handleUseSamplePrescription}
            onSampleBill={handleUseSampleBill}
            lang={lang}
            onLangChange={handleLanguageChange}
          />
        )}
      </div>
    </div>
  );
}

// New component for showing results with Jan Aushadhi alternatives
function ResultsView({
  lines,
  matchedData,
  lang,
  onBack,
}: {
  lines: ExtractLine[];
  matchedData: any[];
  lang: Lang;
  onBack: () => void;
}) {
  function tr(key: string): string {
    return translate(key, lang) ?? key;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          className="text-teal-600 font-medium hover:underline"
        >
          ← Back
        </button>
        <h1 className="text-2xl font-bold text-slate-900">{tr("resultsTitle")}</h1>
      </div>

      {matchedData.map((match, i) => {
        const line = lines[i];
        const pricePaid = line?.pricePaid ?? 0;
        const datasetPrice = match.priceApprox ?? 0;
        const janAushadhiPrice = match.janAushadhi ? match.priceApprox : null;
        const savings = pricePaid > 0 && janAushadhiPrice ? pricePaid - janAushadhiPrice : 0;

        return (
          <div key={i} className="card p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{line?.brand}</h3>
                <p className="text-sm text-slate-500">
                  {line?.strength} • {line?.form} • {line?.frequency}
                </p>
              </div>
              {match.datasetMatch && (
                <span className="px-2 py-1 text-xs font-medium bg-teal-100 text-teal-800 rounded-full">
                  Found in dataset
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
              <div className="p-3 bg-slate-50 rounded-xl">
                <p className="text-slate-500">{tr("approximate")}</p>
                <p className="font-semibold text-slate-900">₹{datasetPrice}</p>
              </div>
              {janAushadhiPrice && (
                <div className="p-3 bg-teal-50 rounded-xl border border-teal-200">
                  <p className="text-teal-700 font-medium">{tr("janAushadhi")}</p>
                  <p className="font-bold text-teal-900">₹{janAushadhiPrice}</p>
                </div>
              )}
              {pricePaid > 0 && (
                <div className="p-3 bg-slate-50 rounded-xl">
                  <p className="text-slate-500">{tr("pricePaid")}</p>
                  <p className="font-semibold text-slate-900">₹{pricePaid}</p>
                </div>
              )}
              {savings > 0 && (
                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                  <p className="text-emerald-700 font-medium">{tr("savings")}</p>
                  <p className="font-bold text-emerald-900">₹{savings}</p>
                </div>
              )}
            </div>

            {match.note && (
              <p className="text-sm text-teal-700 bg-teal-50 p-3 rounded-xl">
                {match.note}
              </p>
            )}

            {/* Jan Aushadhi link */}
            {(match.janAushadhi || match.datasetMatch) && match.janAushadhiUrl && (
              <div className="bg-teal-50 p-3 rounded-xl border border-teal-100">
                <div className="flex items-start gap-2 mb-1">
                  <span className="text-sm font-semibold text-teal-800">🔗</span>
                  <div>
                    <p className="text-sm font-medium text-teal-800">
                      Available at Jan Aushadhi Kendra
                    </p>
                    <a
                      href={match.janAushadhiUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-teal-600 hover:text-teal-800 underline break-all"
                    >
                      View on Jan Aushadhi website
                    </a>
                    <p className="text-xs text-teal-600 mt-1">
                      Opens in new tab — prices may vary by location
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}

      <div className="flex gap-3 pt-4">
        <button
          onClick={onBack}
          className="btn-secondary flex-1"
        >
          {tr("trySampleRx")}
        </button>
        <button
          onClick={onBack}
          className="btn-secondary flex-1"
        >
          {tr("trySampleBill")}
        </button>
      </div>
    </div>
  );
}