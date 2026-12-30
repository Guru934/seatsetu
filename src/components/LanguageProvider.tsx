"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { getDictionary, TranslationDict } from "@/lib/i18n";
import { Language } from "@/lib/types";

const STORAGE_KEY = "seatsetu_lang";

interface LanguageContextValue {
  lang: Language;
  setLang: (next: Language) => void;
  t: TranslationDict;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "hinglish") {
        setLangState(saved);
        document.documentElement.lang = saved === "hinglish" ? "en-IN" : "en";
      }
    } catch {
      // Ignore storage access errors in restricted browsers
    }
  }, []);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.lang = next === "hinglish" ? "en-IN" : "en";
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const t = getDictionary(lang);

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return ctx;
}
