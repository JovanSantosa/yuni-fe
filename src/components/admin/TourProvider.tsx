"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { getTourByPath } from "@/data/tours";
import { PageTourOverlay } from "@/components/admin/PageTourOverlay";
import { useLanguage } from "@/context/LanguageContext";
import type { PageTourConfig } from "@/types/tour";

interface TourContextValue {
  activeTour: PageTourConfig | null;
  isOpen: boolean;
  openTour: () => void;
  closeTour: () => void;
}

const TourContext = createContext<TourContextValue>({
  activeTour: null,
  isOpen: false,
  openTour: () => {},
  closeTour: () => {},
});

/**
 * Provides route-aware interactive page tour state for the admin shell.
 */
export function TourProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { locale } = useLanguage();
  const [openedForPath, setOpenedForPath] = useState<string | null>(null);
  const [stepIndex, setStepIndex] = useState(0);

  const activeTour = useMemo(() => getTourByPath(pathname, locale), [pathname, locale]);
  const isOpen = activeTour !== null && openedForPath === pathname;

  const openTour = useCallback(() => {
    if (!activeTour) return;
    setStepIndex(0);
    setOpenedForPath(pathname);
  }, [activeTour, pathname]);

  const closeTour = useCallback(() => {
    setOpenedForPath(null);
  }, []);

  const value = useMemo(
    () => ({
      activeTour,
      isOpen,
      openTour,
      closeTour,
    }),
    [activeTour, isOpen, openTour, closeTour]
  );

  return (
    <TourContext.Provider value={value}>
      {children}
      {isOpen && activeTour && (
        <PageTourOverlay
          tour={activeTour}
          stepIndex={stepIndex}
          onStepChange={setStepIndex}
          onClose={closeTour}
        />
      )}
    </TourContext.Provider>
  );
}

export function usePageTour(): TourContextValue {
  return useContext(TourContext);
}
