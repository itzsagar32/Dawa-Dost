import type { Metadata } from "next";
import { t } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n";
import { getPrivacyText } from "@/lib/mode";

export const metadata: Metadata = {
  title: "About Dawa Dost",
  description: "About Dawa Dost — how it works, data sources, limitations, and privacy.",
};

export default function AboutPage({ lang = "en" }: { lang?: Lang }) {
  return (
    <main className="min-h-screen px-4 py-8 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">About Dawa Dost</h1>

      <section className="mb-6">
        <h2 className="text-lg font-bold text-slate-800 mb-2">Problem</h2>
        <p className="text-slate-700 leading-relaxed">
          Many Indian families pay much more than needed for the same medicine,
          and do not understand what their medicines do.
        </p>
      </section>

      <section className="mb-6">
        <h2 className="text-lg font-bold text-slate-800 mb-2">How it works</h2>
        <p className="text-slate-700 leading-relaxed">
          Upload a photo of your prescription or bill. We read the medicine
          names, match them to our dataset, explain them in plain language, find
          cheaper same-composition options, and build a daily schedule.
        </p>
      </section>

      <section className="mb-6">
        <h2 className="text-lg font-bold text-slate-800 mb-2">Data sources</h2>
        <p className="text-slate-700 leading-relaxed">
          Composition and prices come from our curated dataset only — never
          scraped from pharmacy sites and never invented by AI. Buy links are
          plain search deep links.
        </p>
      </section>

      <section className="mb-6">
        <h2 className="text-lg font-bold text-slate-800 mb-2">Limitations</h2>
        <p className="text-slate-700 leading-relaxed">
          Our dataset is not exhaustive. Handwriting may be misread. Prices are
          approximate. Always confirm with your doctor or pharmacist before
          switching medicines.
        </p>
      </section>

      <section className="mb-6">
        <h2 className="text-lg font-bold text-slate-800 mb-2">{t("aboutPrivacy", lang)}</h2>
        <p className="text-slate-700 leading-relaxed">
          {getPrivacyText(lang)}
        </p>
      </section>
    </main>
  );
}
