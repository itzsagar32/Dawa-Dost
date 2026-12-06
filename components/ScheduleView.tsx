"use client";

import { t } from "@/lib/i18n";
import type { ScheduleDay } from "@/lib/schedule";
import { flattenSchedule } from "@/lib/schedule";

export interface ScheduleViewProps {
  days: ScheduleDay[];
  lang: ReturnType<typeof import("@/lib/i18n").getLang>;
}

export function ScheduleView({ days, lang }: ScheduleViewProps) {
  const flat = flattenSchedule(days);

  if (!flat.length) {
    return (
      <section className="card p-6">
        <h2 className="text-lg font-bold text-slate-900 mb-3">
          {t("scheduleTitle", lang)}
        </h2>
        <p className="text-sm text-slate-600">{t("noSchedule", lang)}</p>
      </section>
    );
  }

  const handleDownload = () => {
    const lines: string[] = [];
    lines.push(`${t("scheduleTitle", lang)} — Dawa Dost`);
    lines.push("");
    for (const { slotKey, slot } of flat) {
      lines.push(`${ICONS[slot.icon]} ${slot.label} (${slot.time}):`);
      for (const m of slot.medicines) {
        lines.push(`  • ${m.brandName} — ${m.composition}`);
        lines.push(`    ${m.instructions}`);
      }
      lines.push("");
    }
    lines.push(
      "Do not start, stop or change the dose without asking your doctor or pharmacist."
    );
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "dawa-dost-schedule.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyWhatsApp = () => {
    const lines: string[] = [];
    lines.push(`*${t("scheduleTitle", lang)}* — Dawa Dost`);
    lines.push("");
    for (const { slotKey, slot } of flat) {
      lines.push(`*${ICONS[slot.icon]} ${slot.label}* (${slot.time}):`);
      for (const m of slot.medicines) {
        lines.push(`• ${m.brandName} — ${m.composition}`);
        lines.push(`  ${m.instructions}`);
      }
      lines.push("");
    }
    lines.push(
      "_Do not start, stop or change the dose without asking your doctor or pharmacist._"
    );
    const text = encodeURIComponent(lines.join("\n"));
    const url = `https://wa.me/?text=${text}`;
    window.open(url, "_blank", "noopener");
  };

  return (
    <section className="card p-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <h2 className="text-lg font-bold text-slate-900">
          {t("scheduleTitle", lang)}
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="text-sm font-medium text-teal-600 hover:text-teal-800 underline underline-offset-4"
          >
            📄 {t("downloadSchedule", lang)}
          </button>
          <button
            type="button"
            onClick={handleCopyWhatsApp}
            className="text-sm font-medium text-teal-600 hover:text-teal-800 underline underline-offset-4"
          >
            💬 {t("copyToWhatsApp", lang)}
          </button>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {flat.map(({ slotKey, slot }, i) => (
          <div
            key={`${slotKey}-${i}`}
            className="p-4 rounded-xl border flex flex-col gap-3"
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xl">{ICONS[slot.icon]}</span>
              <h3 className="font-bold text-slate-900 text-sm">
                {slot.label}
              </h3>
              <span className="ml-auto text-xs font-medium text-teal-700 bg-teal-50 px-2 py-0.5 rounded">
                {slot.time}
              </span>
            </div>
            <ul className="space-y-2">
              {slot.medicines.map((m, j) => (
                <li key={j} className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="font-medium text-slate-900 text-sm">
                    {m.brandName}
                  </div>
                  <div className="text-xs text-teal-800 mb-1">
                    {m.composition}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {m.instructions}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <p className="mt-4 text-[11px] text-teal-700 font-medium text-center">
        Do not start, stop or change the dose without asking your doctor or pharmacist.
      </p>
    </section>
  );
}

const ICONS: Record<string, string> = {
  sun: "☀️",
  moon: "🌙",
};
