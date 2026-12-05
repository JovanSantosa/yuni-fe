/**
 * Shared local calendar date and timestamp formatters for multi-language admin & receipt UIs.
 */

const LOCALE_INTL_MAP: Record<string, string> = {
  id: "id-ID",
  "zh-TW": "zh-TW",
  en: "en-GB",
  vi: "vi-VN",
  th: "th-TH",
};

const dateFormatterCache = new Map<string, Intl.DateTimeFormat>();
const dateTimeFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getDateFormatter(intlLocale: string): Intl.DateTimeFormat {
  let fmt = dateFormatterCache.get(intlLocale);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(intlLocale, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    dateFormatterCache.set(intlLocale, fmt);
  }
  return fmt;
}

function getDateTimeFormatter(intlLocale: string): Intl.DateTimeFormat {
  let fmt = dateTimeFormatterCache.get(intlLocale);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(intlLocale, {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    dateTimeFormatterCache.set(intlLocale, fmt);
  }
  return fmt;
}

const dateFormatter = getDateFormatter("id-ID");
const dateTimeFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const dateFormatterEN = getDateFormatter("en-GB");
const dateTimeFormatterEN = getDateTimeFormatter("en-GB");

function formatCalendarDateWith(formatter: Intl.DateTimeFormat, value?: string | null): string {
  if (!value) return "-";

  const dateOnlyMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00(?:\.\d+)?Z?)?$/);
  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    return formatter.format(new Date(Number(year), Number(month) - 1, Number(day)));
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return formatter.format(parsed);
}

function formatDateTimeWith(formatter: Intl.DateTimeFormat, value?: string | null): string {
  if (!value) return "-";

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return formatter.format(parsed);
}

/**
 * Formats a calendar date string (e.g. "2026-11-30" or "2026-11-30T00:00:00.000000Z")
 * without UTC timezone shift, returning e.g. "30 Nov 2026".
 */
export function formatDateID(value?: string | null): string {
  return formatCalendarDateWith(dateFormatter, value);
}

/**
 * Formats an ISO timestamp in the user's local timezone, returning e.g. "30 Nov 2026, 15.24".
 */
export function formatDateTimeID(value?: string | null): string {
  return formatDateTimeWith(dateTimeFormatter, value);
}

/**
 * English date formatter for printed/PDF/WhatsApp customer receipts, returning e.g. "30 Nov 2026".
 */
export function formatDateEN(value?: string | null): string {
  return formatCalendarDateWith(dateFormatterEN, value);
}

/**
 * English date-time formatter for customer receipts, returning e.g. "30 Nov 2026, 15:24".
 */
export function formatDateTimeEN(value?: string | null): string {
  return formatDateTimeWith(dateTimeFormatterEN, value);
}

/**
 * Formats a calendar date string using the active UI locale ("id", "zh-TW", "en", "vi", "th").
 */
export function formatDateByLocale(value?: string | null, locale = "id"): string {
  const intl = LOCALE_INTL_MAP[locale] ?? "id-ID";
  return formatCalendarDateWith(getDateFormatter(intl), value);
}

/**
 * Formats an ISO timestamp using the active UI locale ("id", "zh-TW", "en", "vi", "th").
 */
export function formatDateTimeByLocale(value?: string | null, locale = "id"): string {
  const intl = LOCALE_INTL_MAP[locale] ?? "id-ID";
  return formatDateTimeWith(getDateTimeFormatter(intl), value);
}

/**
 * Formats a Date object as local "YYYY-MM-DD" for HTML date inputs.
 */
export function toLocalDateInput(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
