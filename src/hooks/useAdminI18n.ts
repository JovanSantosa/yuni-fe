"use client";

import { useCallback } from "react";
import { useLanguage, type TranslationParams } from "@/context/LanguageContext";
import { formatDateByLocale, formatDateTimeByLocale } from "@/lib/date";

/**
 * Admin-scoped i18n helper providing `ta` ("admin.*" shorthand), locale-aware date
 * formatters, and non-destructive system account name translation by account code.
 */
export function useAdminI18n() {
  const { locale, setLocale, t } = useLanguage();

  const ta = useCallback(
    (key: string, fallbackOrParams?: string | TranslationParams, fallback?: string): string =>
      t(`admin.${key}`, fallbackOrParams, fallback),
    [t]
  );

  const fmtDate = useCallback(
    (value?: string | null) => formatDateByLocale(value, locale),
    [locale]
  );

  const fmtDateTime = useCallback(
    (value?: string | null) => formatDateTimeByLocale(value, locale),
    [locale]
  );

  const accountName = useCallback(
    (account?: { code?: string | null; name?: string | null } | null): string => {
      if (!account) return "-";
      if (account.code) {
        const key = `admin.accounts.${account.code}`;
        const translated = t(key, "");
        if (translated) return translated;
      }
      return account.name || "-";
    },
    [t]
  );

  const branchLabel = useCallback(
    (branch?: string | null): string => {
      if (branch === "room281") return ta("common.room281", "Room 281");
      if (branch === "room330") return ta("common.room330", "Room 330");
      if (branch === "general") return ta("common.general", "Umum");
      return branch || "-";
    },
    [ta]
  );

  return {
    locale,
    setLocale,
    t,
    ta,
    fmtDate,
    fmtDateTime,
    accountName,
    branchLabel,
  };
}
