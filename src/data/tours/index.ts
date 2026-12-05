import type { Locale } from "@/context/LanguageContext";
import type { PageTourConfig } from "@/types/tour";
import { getDashboardTour } from "./dashboardTourLocales";
import { getKasirTour } from "./kasirTourLocales";
import { getPenjualanTour } from "./penjualanTourLocales";

/**
 * Look up the interactive tour configuration for an admin route in the active language.
 */
export function getTourByPath(pathname: string, locale: Locale = "id"): PageTourConfig | null {
  const normalized =
    pathname.endsWith("/") && pathname.length > 1
      ? pathname.slice(0, -1)
      : pathname;

  if (normalized === "/admin/dashboard") return getDashboardTour(locale);
  if (normalized === "/admin/kasir") return getKasirTour(locale);
  if (normalized === "/admin/penjualan") return getPenjualanTour(locale);
  return null;
}
