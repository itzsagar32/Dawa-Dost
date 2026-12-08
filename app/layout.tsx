import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./global.css";
import { DisclaimerBar } from "@/components/DisclaimerBar";
import { EmergencyBanner } from "@/components/EmergencyBanner";
import { getLang, setLang } from "@/lib/i18n";
import { useEffect } from "react";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Dawa Dost — Understand your medicines",
  description:
    "Upload a prescription or pharmacy bill photo to understand your medicines, find cheaper substitutes, and build a daily schedule.",
  metadataBase: new URL("http://localhost:3000"),
  openGraph: {
    title: "Dawa Dost — Understand your medicines",
    description:
      "Upload a prescription or pharmacy bill photo to understand your medicines, find cheaper substitutes, and build a daily schedule.",
    images: [
      {
        url: "/og-image.svg",
        width: 1200,
        height: 630,
        alt: "Dawa Dost logo with medicine bottles",
      },
    ],
    type: "website",
  },
  icons: "/favicon.ico",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Keep <html lang> in sync with the selected language (setLang also sets it).
  const currentLang = getLang();
  useEffect(() => {
    document.documentElement.lang = currentLang;
  }, [currentLang]);

  return (
    <html lang={getLang()} className={inter.variable}>
      <body className={["min-h-screen bg-teal-50 text-slate-900", inter.className].join(" ")}>
        <DisclaimerBar lang={getLang()} />
        <EmergencyBanner lang={getLang()} />
        {children}
      </body>
    </html>
  );
}
