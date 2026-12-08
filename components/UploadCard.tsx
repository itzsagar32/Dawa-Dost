"use client";

import { useState, useCallback, useMemo } from "react";
import { t, getLang, setLang } from "@/lib/i18n";
import { resizeAndCompress, isAcceptedFile } from "@/lib/image";
import { getPrivacyText } from "@/lib/mode";
import Image from "next/image";

export interface UploadCardProps {
  onImage: (imageBase64: string) => void;
  onSamplePrescription: () => void;
  onSampleBill: () => void;
  lang: ReturnType<typeof getLang>;
  onLangChange: (lang: ReturnType<typeof getLang>) => void;
}

type UploadState = "idle" | "preview" | "extracting";

export function UploadCard({ onImage, onSamplePrescription, onSampleBill, lang, onLangChange }: UploadCardProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [state, setState] = useState<UploadState>("idle");
  const [preview, setPreview] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ message: string; step: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const progressSteps = useMemo(() => [
    t("previewTitle", lang),
    "Resizing image...",
    "Sending to AI...",
    "Reading medicines...",
  ], [lang]);

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files?.length) return;
      const file = files[0];
      if (!isAcceptedFile(file)) {
        setError("Please upload a JPG, PNG, or WEBP image file.");
        return;
      }

      setError(null);
      setProgress({ message: progressSteps[0], step: 0 });

      const base64 = await resizeAndCompress(file);
      setPreview(`data:image/jpeg;base64,${base64}`);
      setState("preview");

      setProgress({ message: progressSteps[1], step: 1 });
      // small delay so user sees the preview
      await new Promise((r) => setTimeout(r, 600));

      setProgress(null);
      // Do NOT auto-extract. User must click "Read my medicines".
    },
    [progressSteps]
  );

  const handleRead = useCallback(() => {
    if (!preview) return;
    setProgress({ message: progressSteps[3], step: 3 });
    // preview is "data:image/jpeg;base64,..." - extract the base64 part
    const base64 = preview.split(",")[1];
    if (!base64) {
      setError("Invalid image data. Please try again.");
      setProgress(null);
      return;
    }
    onImage(base64);
  }, [preview, onImage, progressSteps]);

  const handleRetake = useCallback(() => {
    setPreview(null);
    setState("idle");
    setError(null);
    setProgress(null);
  }, []);

  return (
    <section className="px-4 py-12 max-w-3xl mx-auto space-y-8">
      {/* Hook */}
      <div className="text-center space-y-4">
        <h1 className="text-balance text-3xl md:text-4xl font-bold text-slate-900 leading-tight">
          {t("hook", lang)}
        </h1>
        <p className="text-xl text-slate-600 max-w-lg mx-auto">{t("tagline", lang)}</p>
      </div>

      {/* Language toggle */}
      {/* TEMPORARILY COMMENTED OUT FOR TESTING — English only.
      <div className="flex justify-end">
        <div className="flex gap-2 border border-teal-200 rounded-full bg-white p-1 shadow-sm">
          {(["en", "hi", "bn"] as const).map((l) => (
            <button
              key={l}
              onClick={() => {
                setLang(l);
                onLangChange(l);
              }}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                lang === l
                  ? "bg-teal-600 text-white"
                  : "text-teal-700 hover:bg-teal-50"
              }`}
            >
              {l === "en" ? t("english", lang) : l === "hi" ? t("hindi", lang) : t("bengali", lang)}
            </button>
          ))}
        </div>
      </div>
      */}

      {state === "idle" ? (
        // Upload area
        <div
          className={`card relative group overflow-hidden`}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
        >
          {isDragging && (
            <div className="absolute inset-0 bg-teal-500/10 border border-teal-400/30 flex items-center justify-center rounded-2xl">
              <p className="text-teal-700 font-medium">Drop image here</p>
            </div>
          )}
          <label className="block cursor-pointer" aria-label={t("uploadLabel", lang)}>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => handleFiles(e.target.files)}
            />
            <div className="flex flex-col items-center justify-center py-10 px-6 text-center">
              <svg
                className="w-16 h-16 text-teal-500 mb-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
              {/* Ststyled span, NOT a button — a <button> inside a <label> is
                  invalid HTML and made the file picker feel slow to open. */}
              <span className="btn-primary mb-3 flex items-center gap-2 pointer-events-none">
                <span>📷</span>
                {t("uploadLabel", lang)}
              </span>
              <p className="text-sm text-slate-500">{t("uploadHint", lang)}</p>
            </div>
          </label>
          <p className="text-center text-teal-600 text-sm mt-2">
            Or drag and drop a photo
          </p>
          <p className="text-center text-xs text-slate-500 mt-3">
            {getPrivacyText(lang)}
          </p>
        </div>
      ) : (
        // Preview + Read my medicines
        <div className="card">
          <Image
            src={preview ?? ""}
            alt={t("previewTitle", lang)}
            width={600}
            height={400}
            className="w-full h-64 object-cover rounded-xl bg-slate-100"
          />
          <div className="p-6 space-y-4">
            <div className="bg-teal-50 border border-teal-100 rounded-xl p-4">
              <div className="flex items-start gap-2 mb-2">
                <span className="text-teal-700 font-medium">💡</span>
                <span className="text-sm text-teal-800">
                  <span className="font-semibold">{t("tipTitle", lang)}</span> {t("tipText", lang)}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleRetake}
                className="btn-secondary flex-1"
              >
                Retake / change
              </button>
              <button
                type="button"
                onClick={handleRead}
                className="btn-primary flex-1"
              >
                <span>🔍</span> {t("readMyMedicines", lang)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Progress indicator */}
      {progress && (
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 text-sm text-slate-600">
          {progress.step < progressSteps.length - 1 ? progress.message : "✓ " + progress.message}
        </div>
      )}

      {error && (
        <div className="max-w-lg mx-auto">
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800">
            {error}
            <br />
            <button
              onClick={() => setError(null)}
              className="mt-3 text-sm underline text-teal-600"
            >
              {t("errorRetry", lang)}
            </button>
          </div>
        </div>
      )}

      {/* Try sample buttons */}
      <div className="grid grid-cols-2 gap-2 text-center">
        <button type="button" onClick={onSamplePrescription} className="btn-secondary">
          {t("trySampleRx", lang)}
        </button>
        <button type="button" onClick={onSampleBill} className="btn-secondary">
          {t("trySampleBill", lang)}
        </button>
      </div>
    </section>
  );
}
