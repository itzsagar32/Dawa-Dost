"use client";

import { useEffect } from "react";
import { getLang } from "@/lib/i18n";

/**
 * LangSync keeps <html lang> in sync with the i18n language.
 *
 * RootLayout is a Server Component and can't use useEffect, so this small
 * client component handles the client-side lang sync. setLang() (called from
 * LanguageToggle) already writes document.documentElement.lang; this effect
 * guards against any external changes and re-applies the stored lang on mount.
 */
export function LangSync() {
  useEffect(() => {
    document.documentElement.lang = getLang();
  }, []);

  return null;
}
