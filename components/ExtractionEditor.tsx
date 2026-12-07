"use client";

import { useState } from "react";
import { ConfidenceBadge } from "@/components/ConfidenceBadge";
import { t } from "@/lib/i18n";
import type { ExtractLine } from "@/lib/schemas";

export interface ExtractionEditorProps {
  lines: ExtractLine[];
  documentType: string;
  warnings: string[];
  lang: ReturnType<typeof import("@/lib/i18n").getLang>;
  onChange: (lines: ExtractLine[]) => void;
  onDelete: (index: number) => void;
  onContinue: (inputLines: ExtractLine[]) => void;
}

export function ExtractionEditor({
  lines,
  documentType,
  warnings,
  lang,
  onChange,
  onDelete,
  onContinue,
}: ExtractionEditorProps) {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editValue, setEditValue] = useState("");

  const isLow = (c: number) => c < 0.7;

  const handleSave = (index: number) => {
    const updated = [...lines];
    updated[index] = { ...updated[index], brand: editValue.trim() };
    onChange(updated);
    setEditingIndex(null);
    setEditValue("");
  };

  const handleDelete = (index: number) => {
    onDelete(index);
    if (editingIndex === index) {
      setEditingIndex(null);
    }
  };

  return (
    <section className="card">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{t("extractTitle", lang)}</h2>
          <p className="text-sm text-slate-500">
            {t("documentType", lang)}:{" "}
            <span className="font-semibold text-teal-700 capitalize">
              {documentType}
            </span>
          </p>
        </div>
      </div>

      {warnings.length > 0 && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm mb-4">
          {warnings.map((w, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="text-xs font-medium">⚠</span>
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {lines.length === 0 && (
        <div className="p-6 text-center text-slate-500">{t("noMedicinesFound", lang)}</div>
      )}

      <div className="space-y-3">
        {lines.map((line, i) => {
          const editing = editingIndex === i;
          return (
            <div
              key={i}
              className={`p-4 rounded-xl border ${
                isLow(line.confidence)
                  ? "border-rose-200 bg-rose-50/50"
                  : "border-teal-100 bg-white"
              }`}
            >
              <div className="flex justify-between items-start gap-3">
                <div className="flex-1 min-w-0">
                  {editing ? (
                    <input
                      autoFocus
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      className="w-full px-3 py-2 text-lg font-medium text-slate-900 border border-teal-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                    />
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-semibold text-slate-900 truncate block">
                        {line.brand}
                      </span>
                      <ConfidenceBadge confidence={line.confidence} />
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 mt-2 text-sm text-slate-500">
                    {line.rawText && (
                      <span className="bg-slate-100 px-2 py-0.5 rounded text-xs">
                        {t("rawText", lang)}: &quot;{line.rawText}&quot;
                      </span>
                    )}
                    {line.strength && (
                      <span className="bg-slate-100 px-2 py-0.5 rounded text-xs">
                        {t("strength", lang)}: {line.strength}
                      </span>
                    )}
                    {line.form && (
                      <span className="bg-slate-100 px-2 py-0.5 rounded text-xs">
                        {t("form", lang)}: {line.form}
                      </span>
                    )}
                    {line.frequency && (
                      <span className="bg-slate-100 px-2 py-0.5 rounded text-xs">
                        {t("frequency", lang)}: {line.frequency}
                      </span>
                    )}
                    {line.duration && (
                      <span className="bg-slate-100 px-2 py-0.5 rounded text-xs">
                        {t("duration", lang)}: {line.duration}
                      </span>
                    )}
                    {line.quantity && (
                      <span className="bg-slate-100 px-2 py-0.5 rounded text-xs">
                        {t("quantity", lang)}: {line.quantity}
                      </span>
                    )}
                    {line.pricePaid !== undefined && (
                      <span className="bg-slate-100 px-2 py-0.5 rounded text-xs">
                        {t("pricePaid", lang)}: ₹{line.pricePaid}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-1 flex-shrink-0">
                  {editing ? (
                    <>
                      <button
                        onClick={() => handleSave(i)}
                        className="text-teal-600 hover:text-teal-800 text-xs font-medium px-2 py-1.5 rounded hover:bg-teal-50"
                        disabled={!editValue.trim()}
                      >
                        {t("saveLine", lang)}
                      </button>
                      <button
                        onClick={() => {
                          setEditingIndex(null);
                          setEditValue("");
                        }}
                        className="text-slate-500 hover:text-slate-700 text-xs font-medium px-2 py-1.5 rounded hover:bg-slate-100"
                      >
                        {t("cancelEdit", lang)}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => {
                          setEditValue(line.brand);
                          setEditingIndex(i);
                        }}
                        className="text-teal-600 hover:text-teal-800 text-xs font-medium px-2 py-1.5 rounded hover:bg-teal-50"
                        title={t("editLine", lang)}
                      >
                        ✏️
                      </button>
                      <button
                        onClick={() => handleDelete(i)}
                        className="text-rose-600 hover:text-rose-800 text-xs font-medium px-2 py-1.5 rounded hover:bg-rose-50"
                        title={t("deleteLine", lang)}
                      >
                        🗑️
                      </button>
                    </>
                  )}
                </div>
              </div>

              {isLow(line.confidence) && (
                <div className="mt-3 flex items-center gap-2 text-xs text-rose-700 bg-rose-50 px-3 py-2 rounded-lg">
                  <span className="text-xs font-medium">⚠</span>
                  <span>{t("confidenceLow", lang)}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {lines.length > 0 && (
        <div className="mt-6 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => onContinue(lines)}
            className="w-full btn-primary py-3.5 text-lg"
          >
            {t("continueEditing", lang)} →
          </button>
        </div>
      )}
    </section>
  );
}
