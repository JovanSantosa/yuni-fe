"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import Cookies from "js-cookie";
import idMessages from "@/locales/id.json";
import zhMessages from "@/locales/zh-TW.json";
import enMessages from "@/locales/en.json";
import viMessages from "@/locales/vi.json";
import thMessages from "@/locales/th.json";
import { adminMessagesMap } from "@/locales/admin";

export type Locale = "id" | "zh-TW" | "en" | "vi" | "th";
export type TranslationParams = Record<string, string | number | undefined>;

interface LanguageContextType {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (path: string, fallbackOrParams?: string | TranslationParams, fallback?: string) => string;
}

const VALID_LOCALES: Locale[] = ["id", "zh-TW", "en", "vi", "th"];

const messagesMap: Record<Locale, Record<string, unknown>> = {
  id: { ...idMessages, admin: adminMessagesMap.id },
  "zh-TW": { ...zhMessages, admin: adminMessagesMap["zh-TW"] },
  en: { ...enMessages, admin: adminMessagesMap.en },
  vi: { ...viMessages, admin: adminMessagesMap.vi },
  th: { ...thMessages, admin: adminMessagesMap.th },
};

const LanguageContext = createContext<LanguageContextType>({
  locale: "id",
  setLocale: () => {},
  t: (path: string) => path,
});

function detectClientLocale(): Locale {
  if (typeof window === "undefined") return "id";
  const saved = Cookies.get("yuni_locale") || localStorage.getItem("yuni_locale");
  if (saved && VALID_LOCALES.includes(saved as Locale)) {
    return saved as Locale;
  }
  const browserLang = typeof navigator !== "undefined" ? navigator.language.toLowerCase() : "";
  if (browserLang.includes("zh") || browserLang.includes("tw")) return "zh-TW";
  if (browserLang.includes("vi")) return "vi";
  if (browserLang.includes("th")) return "th";
  if (browserLang.includes("en")) return "en";
  return "id";
}

let cachedLocale: Locale | null = null;
const localeListeners = new Set<() => void>();

function subscribeLocale(listener: () => void): () => void {
  localeListeners.add(listener);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === "yuni_locale") {
      cachedLocale = null;
      listener();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    localeListeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

function getClientLocaleSnapshot(): Locale {
  if (cachedLocale === null) {
    cachedLocale = detectClientLocale();
  }
  return cachedLocale;
}

function getServerLocaleSnapshot(): Locale {
  return "id";
}

function resolveKeyPath(source: Record<string, unknown>, keys: string[]): string | null {
  let current: unknown = source;
  for (const key of keys) {
    if (current && typeof current === "object" && key in current) {
      current = (current as Record<string, unknown>)[key];
    } else {
      return null;
    }
  }
  return typeof current === "string" ? current : null;
}

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key) => {
    const val = params[key];
    return val !== undefined ? String(val) : match;
  });
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const locale = useSyncExternalStore(
    subscribeLocale,
    getClientLocaleSnapshot,
    getServerLocaleSnapshot
  );

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const setLocale = useCallback((newLocale: Locale) => {
    cachedLocale = newLocale;
    Cookies.set("yuni_locale", newLocale, { expires: 365, path: "/" });
    localStorage.setItem("yuni_locale", newLocale);
    localeListeners.forEach((listener) => listener());
  }, []);

  const t = useCallback(
    (
      path: string,
      fallbackOrParams?: string | TranslationParams,
      fallback?: string
    ): string => {
      const params = typeof fallbackOrParams === "object" ? fallbackOrParams : undefined;
      const defaultText = typeof fallbackOrParams === "string" ? fallbackOrParams : fallback;

      const keys = path.split(".");
      const resolved =
        resolveKeyPath(messagesMap[locale], keys) ??
        resolveKeyPath(messagesMap.id, keys) ??
        defaultText ??
        path;

      return interpolate(resolved, params);
    },
    [locale]
  );

  const value = useMemo(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
