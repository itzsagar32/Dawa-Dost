/**
 * lib/mode.ts — Demo mode detection.
 *
 * isDemoMode() returns true when no AI API key is configured
 * and DEMO_MODE is set (or defaults to true when no API key is present).
 * This is the single source of truth used by API routes and UI components.
 */

function getEnv(key: string, defaultValue: string = ""): string {
  if (typeof process !== "undefined" && process.env) {
    return process.env[key] || defaultValue;
  }
  return defaultValue;
}

export function isDemoMode(): boolean {
  // Demo mode if DEMO_MODE is explicitly true,
  // or when GEMINI_API_KEY and any fallback key are missing.
  const demoMode = getEnv("DEMO_MODE", "").toLowerCase() === "true";
  if (demoMode) return true;

  const geminiKey = getEnv("GEMINI_API_KEY");
  const fallbackKey = getEnv("FALLBACK_API_KEY");
  if (!geminiKey && !fallbackKey) return true;
  return false;
}

export function getPrivacyText(lang: string): string {
  return isDemoMode()
    ? demoPrivacyText[lang] ?? demoPrivacyText["en"]
    : livePrivacyText[lang] ?? livePrivacyText["en"];
}

const demoPrivacyText: Record<string, string> = {
  en: "Demo mode: your image is not uploaded or analysed.",
  hi: "डेमो मोड: आपकी छवि अपलोड या विश्लेषित नहीं की जाती है।",
  bn: "ডেমো মোড: আপনার ছবি আপলোড বা বিশ্লেষণ করা হয় না।",
};

const livePrivacyText: Record<string, string> = {
  en: "We don't store your images. They're sent to an AI provider to read the text.",
  hi: "हम आपकी छवियां संग्रहीत नहीं करते। उन्हें टेक्स्ट पढ़ने के लिए AI प्रदाता को भेजा जाता है।",
  bn: "আমরা আপনার ছবি সংরক্ষণ করি না। সেগুলি পাঠ্য পড়ার জন্য AI প্রদানকারীর কাছে পাঠানো হয়।",
};