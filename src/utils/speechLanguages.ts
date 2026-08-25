/**
 * Multilingual Speech Recognition Locales & Language Engine
 * Nexus Plex Workspace
 * Supports 50+ Web Speech locales with regional variants, flags, and native labels.
 */

export interface SpeechLanguage {
  code: string;
  name: string;
  nativeName: string;
  flag: string;
  region: string;
  popular?: boolean;
}

export const SUPPORTED_SPEECH_LANGUAGES: SpeechLanguage[] = [
  // Popular Languages First
  { code: "en-US", name: "English (US)", nativeName: "English (United States)", flag: "🇺🇸", region: "Americas", popular: true },
  { code: "en-GB", name: "English (UK)", nativeName: "English (United Kingdom)", flag: "🇬🇧", region: "Europe", popular: true },
  { code: "en-IN", name: "English (India)", nativeName: "English (India)", flag: "🇮🇳", region: "Asia", popular: true },
  { code: "hi-IN", name: "Hindi", nativeName: "हिन्दी", flag: "🇮🇳", region: "Asia", popular: true },
  { code: "es-ES", name: "Spanish (Spain)", nativeName: "Español (España)", flag: "🇪🇸", region: "Europe", popular: true },
  { code: "es-MX", name: "Spanish (Mexico)", nativeName: "Español (México)", flag: "🇲🇽", region: "Americas", popular: true },
  { code: "fr-FR", name: "French", nativeName: "Français", flag: "🇫🇷", region: "Europe", popular: true },
  { code: "de-DE", name: "German", nativeName: "Deutsch", flag: "🇩🇪", region: "Europe", popular: true },
  { code: "ja-JP", name: "Japanese", nativeName: "日本語", flag: "🇯🇵", region: "Asia", popular: true },
  { code: "zh-CN", name: "Chinese (Mandarin)", nativeName: "简体中文", flag: "🇨🇳", region: "Asia", popular: true },
  { code: "zh-TW", name: "Chinese (Traditional)", nativeName: "繁體中文", flag: "🇹🇼", region: "Asia", popular: true },
  { code: "ar-SA", name: "Arabic (Saudi Arabia)", nativeName: "العربية", flag: "🇸🇦", region: "Middle East", popular: true },
  { code: "pt-BR", name: "Portuguese (Brazil)", nativeName: "Português (Brasil)", flag: "🇧🇷", region: "Americas", popular: true },
  { code: "it-IT", name: "Italian", nativeName: "Italiano", flag: "🇮🇹", region: "Europe", popular: true },
  { code: "ru-RU", name: "Russian", nativeName: "Русский", flag: "🇷🇺", region: "Europe / Asia", popular: true },

  // Extended Regional Languages
  { code: "en-AU", name: "English (Australia)", nativeName: "English (Australia)", flag: "🇦🇺", region: "Oceania" },
  { code: "en-CA", name: "English (Canada)", nativeName: "English (Canada)", flag: "🇨🇦", region: "Americas" },
  { code: "ko-KR", name: "Korean", nativeName: "한국어", flag: "🇰🇷", region: "Asia", popular: true },
  { code: "bn-IN", name: "Bengali (India)", nativeName: "বাংলা", flag: "🇮🇳", region: "Asia" },
  { code: "ta-IN", name: "Tamil (India)", nativeName: "தமிழ்", flag: "🇮🇳", region: "Asia" },
  { code: "te-IN", name: "Telugu (India)", nativeName: "తెలుగు", flag: "🇮🇳", region: "Asia" },
  { code: "mr-IN", name: "Marathi (India)", nativeName: "मराठी", flag: "🇮🇳", region: "Asia" },
  { code: "gu-IN", name: "Gujarati (India)", nativeName: "ગુજરાતી", flag: "🇮🇳", region: "Asia" },
  { code: "pa-IN", name: "Punjabi (India)", nativeName: "ਪੰਜਾਬੀ", flag: "🇮🇳", region: "Asia" },
  { code: "ur-PK", name: "Urdu (Pakistan)", nativeName: "اردو", flag: "🇵🇰", region: "Asia" },
  { code: "id-ID", name: "Indonesian", nativeName: "Bahasa Indonesia", flag: "🇮🇩", region: "Asia" },
  { code: "ms-MY", name: "Malay", nativeName: "Bahasa Melayu", flag: "🇲🇾", region: "Asia" },
  { code: "vi-VN", name: "Vietnamese", nativeName: "Tiếng Việt", flag: "🇻🇳", region: "Asia" },
  { code: "th-TH", name: "Thai", nativeName: "ไทย", flag: "🇹🇭", region: "Asia" },
  { code: "tr-TR", name: "Turkish", nativeName: "Türkçe", flag: "🇹🇷", region: "Middle East / Europe" },
  { code: "ar-AE", name: "Arabic (UAE)", nativeName: "العربية (الإمارات)", flag: "🇦🇪", region: "Middle East" },
  { code: "ar-EG", name: "Arabic (Egypt)", nativeName: "العربية (مصر)", flag: "🇪🇬", region: "Middle East" },
  { code: "he-IL", name: "Hebrew", nativeName: "עברית", flag: "🇮🇱", region: "Middle East" },
  { code: "fa-IR", name: "Persian", nativeName: "فارسی", flag: "🇮🇷", region: "Middle East" },
  { code: "nl-NL", name: "Dutch", nativeName: "Nederlands", flag: "🇳🇱", region: "Europe" },
  { code: "pl-PL", name: "Polish", nativeName: "Polski", flag: "🇵🇱", region: "Europe" },
  { code: "sv-SE", name: "Swedish", nativeName: "Svenska", flag: "🇸🇪", region: "Europe" },
  { code: "da-DK", name: "Danish", nativeName: "Dansk", flag: "🇩🇰", region: "Europe" },
  { code: "fi-FI", name: "Finnish", nativeName: "Suomi", flag: "🇫🇮", region: "Europe" },
  { code: "no-NO", name: "Norwegian", nativeName: "Norsk", flag: "🇳🇴", region: "Europe" },
  { code: "el-GR", name: "Greek", nativeName: "Ελληνικά", flag: "🇬🇷", region: "Europe" },
  { code: "cs-CZ", name: "Czech", nativeName: "Čeština", flag: "🇨🇿", region: "Europe" },
  { code: "hu-HU", name: "Hungarian", nativeName: "Magyar", flag: "🇭🇺", region: "Europe" },
  { code: "ro-RO", name: "Romanian", nativeName: "Română", flag: "🇷🇴", region: "Europe" },
  { code: "uk-UA", name: "Ukrainian", nativeName: "Українська", flag: "🇺🇦", region: "Europe" },
  { code: "pt-PT", name: "Portuguese (Portugal)", nativeName: "Português (Portugal)", flag: "🇵🇹", region: "Europe" },
  { code: "zh-HK", name: "Cantonese (Hong Kong)", nativeName: "粵語 (香港)", flag: "🇭🇰", region: "Asia" },
  { code: "fil-PH", name: "Filipino (Tagalog)", nativeName: "Filipino", flag: "🇵🇭", region: "Asia" },
  { code: "sw-KE", name: "Swahili", nativeName: "Kiswahili", flag: "🇰🇪", region: "Africa" },
  { code: "af-ZA", name: "Afrikaans", nativeName: "Afrikaans", flag: "🇿🇦", region: "Africa" },
];

const STORAGE_KEY_SPEECH_LANG = "nexus_speech_language";
const STORAGE_KEY_AUTO_SUBMIT = "nexus_speech_auto_submit";

/**
 * Detect user's best matching browser language or fallback
 */
export function getInitialSpeechLanguage(): string {
  if (typeof window === "undefined") return "en-US";

  try {
    const saved = localStorage.getItem(STORAGE_KEY_SPEECH_LANG);
    if (saved) {
      const match = SUPPORTED_SPEECH_LANGUAGES.find((l) => l.code === saved);
      if (match) return match.code;
    }

    const browserLang = navigator.language || (navigator as any).userLanguage || "en-US";
    // 1. Exact match
    const exact = SUPPORTED_SPEECH_LANGUAGES.find(
      (l) => l.code.toLowerCase() === browserLang.toLowerCase()
    );
    if (exact) return exact.code;

    // 2. Prefix match (e.g. 'en' -> 'en-US', 'hi' -> 'hi-IN', 'es' -> 'es-ES')
    const langPrefix = browserLang.split("-")[0].toLowerCase();
    const prefixMatch = SUPPORTED_SPEECH_LANGUAGES.find((l) =>
      l.code.toLowerCase().startsWith(langPrefix)
    );
    if (prefixMatch) return prefixMatch.code;

    return "en-US";
  } catch {
    return "en-US";
  }
}

export function saveSpeechLanguage(langCode: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY_SPEECH_LANG, langCode);
    window.dispatchEvent(
      new CustomEvent("nexus-speech-language-change", { detail: { language: langCode } })
    );
  } catch (e) {
    console.warn("Failed to persist speech language preference:", e);
  }
}

export function getStoredAutoSubmit(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(STORAGE_KEY_AUTO_SUBMIT) === "true";
  } catch {
    return false;
  }
}

export function saveAutoSubmit(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY_AUTO_SUBMIT, enabled ? "true" : "false");
    window.dispatchEvent(
      new CustomEvent("nexus-speech-auto-submit-change", { detail: { autoSubmit: enabled } })
    );
  } catch (e) {
    console.warn("Failed to persist speech auto-submit setting:", e);
  }
}

export function getLanguageInfo(code: string): SpeechLanguage {
  const found = SUPPORTED_SPEECH_LANGUAGES.find(
    (l) => l.code.toLowerCase() === (code || "").toLowerCase()
  );
  if (found) return found;

  const prefix = (code || "").split("-")[0].toLowerCase();
  const fallbackPrefix = SUPPORTED_SPEECH_LANGUAGES.find((l) =>
    l.code.toLowerCase().startsWith(prefix)
  );

  return (
    fallbackPrefix || {
      code: code || "en-US",
      name: "English (US)",
      nativeName: "English (United States)",
      flag: "🌐",
      region: "Global",
    }
  );
}
