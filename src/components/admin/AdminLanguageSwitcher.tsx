"use client";

import { useSWRConfig } from "swr";
import { Check, Globe } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAdminI18n } from "@/hooks/useAdminI18n";
import { type Locale } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

const ADMIN_LANGUAGES: Array<{
  code: Locale;
  shortLabel: string;
  label: string;
  flag: string;
}> = [
  { code: "id", shortLabel: "ID", label: "Indonesia", flag: "🇮🇩" },
  { code: "zh-TW", shortLabel: "繁體", label: "繁體中文", flag: "🇹🇼" },
  { code: "vi", shortLabel: "VI", label: "Tiếng Việt", flag: "🇻🇳" },
  { code: "th", shortLabel: "TH", label: "ภาษาไทย", flag: "🇹🇭" },
  { code: "en", shortLabel: "EN", label: "English", flag: "🇬🇧" },
];

export function AdminLanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, ta } = useAdminI18n();
  const { mutate } = useSWRConfig();

  const current =
    ADMIN_LANGUAGES.find((item) => item.code === locale) ?? ADMIN_LANGUAGES[0];

  const handleSelect = (nextLocale: Locale) => {
    if (nextLocale === locale) return;
    setLocale(nextLocale);
    void mutate(() => true, undefined, { revalidate: true });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className={cn(
              "h-9 px-2.5 rounded-full flex items-center gap-1.5 bg-[var(--theme-toggle-bg)] border border-[var(--theme-toggle-border)] text-[var(--text-heading)] hover:border-[var(--red)] hover:text-[var(--red)] transition-all duration-200 cursor-pointer text-xs font-semibold",
              className
            )}
            aria-label={ta("shell.languageLabel", "Bahasa")}
            title={ta("shell.languageLabel", "Bahasa")}
          >
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span className="leading-none">{current.flag}</span>
            <span className="hidden sm:inline tracking-wide">
              {current.shortLabel}
            </span>
          </button>
        }
      />
      <DropdownMenuContent align="end" className="w-44">
        {ADMIN_LANGUAGES.map((lang) => {
          const active = lang.code === locale;
          return (
            <DropdownMenuItem
              key={lang.code}
              onClick={() => handleSelect(lang.code)}
              className={cn(
                "cursor-pointer flex items-center justify-between gap-2",
                active && "font-semibold text-primary bg-primary/5"
              )}
            >
              <span className="flex items-center gap-2">
                <span>{lang.flag}</span>
                <span>{lang.label}</span>
              </span>
              {active && <Check className="w-3.5 h-3.5 shrink-0" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
