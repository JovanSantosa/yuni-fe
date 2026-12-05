"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Database,
  HelpCircle,
  Info,
  Target,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAdminI18n } from "@/hooks/useAdminI18n";
import { cn } from "@/lib/utils";
import type { PageTourConfig, TourPlacement, TourStep } from "@/types/tour";

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface ViewportSize {
  width: number;
  height: number;
}

interface PageTourOverlayProps {
  tour: PageTourConfig;
  stepIndex: number;
  onStepChange: (nextIndex: number) => void;
  onClose: () => void;
}

const SPOTLIGHT_PADDING = 8;
const VIEWPORT_MARGIN = 16;
const TOPBAR_CLEARANCE = 76;
const POPOVER_GAP = 14;
const DEFAULT_POPOVER_WIDTH = 400;
const DEFAULT_POPOVER_HEIGHT = 320;

const emptySubscribe = () => () => {};

function computePopoverStyle(
  targetRect: RectBox | null,
  viewport: ViewportSize,
  popoverSize: { width: number; height: number },
  preferredPlacement: TourPlacement = "auto"
): React.CSSProperties {
  if (viewport.width === 0 || viewport.height === 0) {
    return { opacity: 0 };
  }

  // Mobile layout: dock cleanly to bottom or top so the spotlighted element stays visible
  if (viewport.width < 640) {
    const targetInBottomHalf =
      targetRect !== null &&
      targetRect.top + targetRect.height / 2 > viewport.height * 0.55;

    return targetInBottomHalf
      ? {
          top: TOPBAR_CLEARANCE,
          left: 12,
          right: 12,
          maxHeight: `calc(100vh - ${TOPBAR_CLEARANCE + 24}px)`,
        }
      : {
          bottom: 12,
          left: 12,
          right: 12,
          maxHeight: `calc(100vh - ${TOPBAR_CLEARANCE + 24}px)`,
        };
  }

  const width = Math.min(DEFAULT_POPOVER_WIDTH, viewport.width - VIEWPORT_MARGIN * 2);
  const height = popoverSize.height || DEFAULT_POPOVER_HEIGHT;

  if (!targetRect) {
    return {
      width,
      top: Math.max(TOPBAR_CLEARANCE, (viewport.height - height) / 2),
      left: (viewport.width - width) / 2,
    };
  }

  const paddedTop = targetRect.top - SPOTLIGHT_PADDING;
  const paddedBottom = targetRect.top + targetRect.height + SPOTLIGHT_PADDING;
  const paddedLeft = targetRect.left - SPOTLIGHT_PADDING;
  const paddedRight = targetRect.left + targetRect.width + SPOTLIGHT_PADDING;

  const spaceBelow = viewport.height - paddedBottom - VIEWPORT_MARGIN;
  const spaceAbove = paddedTop - TOPBAR_CLEARANCE;
  const spaceRight = viewport.width - paddedRight - VIEWPORT_MARGIN;
  const spaceLeft = paddedLeft - VIEWPORT_MARGIN;

  const fits: Record<"bottom" | "top" | "right" | "left", boolean> = {
    bottom: spaceBelow >= height + POPOVER_GAP,
    top: spaceAbove >= height + POPOVER_GAP,
    right: spaceRight >= width + POPOVER_GAP,
    left: spaceLeft >= width + POPOVER_GAP,
  };

  let chosen: "bottom" | "top" | "right" | "left";
  if (preferredPlacement !== "auto" && fits[preferredPlacement]) {
    chosen = preferredPlacement;
  } else if (fits.bottom) {
    chosen = "bottom";
  } else if (fits.top) {
    chosen = "top";
  } else if (fits.right) {
    chosen = "right";
  } else if (fits.left) {
    chosen = "left";
  } else {
    // Fallback to side with largest vertical room
    chosen = spaceBelow >= spaceAbove ? "bottom" : "top";
  }

  let top = TOPBAR_CLEARANCE;
  let left = VIEWPORT_MARGIN;

  if (chosen === "bottom") {
    top = paddedBottom + POPOVER_GAP;
    left = targetRect.left + targetRect.width / 2 - width / 2;
  } else if (chosen === "top") {
    top = paddedTop - height - POPOVER_GAP;
    left = targetRect.left + targetRect.width / 2 - width / 2;
  } else if (chosen === "right") {
    top = targetRect.top + targetRect.height / 2 - height / 2;
    left = paddedRight + POPOVER_GAP;
  } else {
    top = targetRect.top + targetRect.height / 2 - height / 2;
    left = paddedLeft - width - POPOVER_GAP;
  }

  const clampedLeft = Math.max(
    VIEWPORT_MARGIN,
    Math.min(left, viewport.width - width - VIEWPORT_MARGIN)
  );
  const clampedTop = Math.max(
    TOPBAR_CLEARANCE,
    Math.min(top, viewport.height - height - VIEWPORT_MARGIN)
  );

  return {
    width,
    top: clampedTop,
    left: clampedLeft,
  };
}

/**
 * Full-screen dimmed spotlight overlay with step-by-step feature explanations.
 */
export function PageTourOverlay({
  tour,
  stepIndex,
  onStepChange,
  onClose,
}: PageTourOverlayProps) {
  const { ta } = useAdminI18n();
  const maskId = useId().replace(/:/g, "");
  const popoverRef = useRef<HTMLDivElement>(null);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const steps = tour.steps;
  const currentStep: TourStep | undefined = steps[stepIndex];
  const totalSteps = steps.length;

  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [viewport, setViewport] = useState<ViewportSize>({ width: 0, height: 0 });
  const [popoverSize, setPopoverSize] = useState({
    width: DEFAULT_POPOVER_WIDTH,
    height: DEFAULT_POPOVER_HEIGHT,
  });

  const measureTarget = useCallback(
    (shouldScrollIntoView: boolean) => {
      if (!currentStep) return;

      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });

      const el = document.querySelector<HTMLElement>(
        `[data-tour="${currentStep.target}"]`
      );
      if (!el) {
        setTargetRect(null);
        return;
      }

      const rect = el.getBoundingClientRect();
      if (shouldScrollIntoView) {
        const outOfView =
          rect.top < TOPBAR_CLEARANCE ||
          rect.bottom > window.innerHeight - VIEWPORT_MARGIN;
        if (outOfView) {
          el.scrollIntoView({
            behavior: "smooth",
            block: "center",
            inline: "nearest",
          });
        }
      }

      const updatedRect = el.getBoundingClientRect();
      setTargetRect({
        top: updatedRect.top,
        left: updatedRect.left,
        width: updatedRect.width,
        height: updatedRect.height,
      });
    },
    [currentStep]
  );

  useEffect(() => {
    if (!mounted || !currentStep) return;

    const rafId = window.requestAnimationFrame(() => {
      measureTarget(true);
    });

    const handleReposition = () => measureTarget(false);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);

    const el = document.querySelector<HTMLElement>(
      `[data-tour="${currentStep.target}"]`
    );

    const resizeObserver =
      el && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(handleReposition)
        : null;
    if (el && resizeObserver) {
      resizeObserver.observe(el);
    }

    // Wait for async data-loaded targets (e.g., while SWR skeleton finishes)
    const mutationObserver = new MutationObserver(() => {
      const targetEl = document.querySelector<HTMLElement>(
        `[data-tour="${currentStep.target}"]`
      );
      if (targetEl) {
        measureTarget(false);
      }
    });
    mutationObserver.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
      resizeObserver?.disconnect();
      mutationObserver.disconnect();
    };
  }, [mounted, currentStep, measureTarget]);

  useEffect(() => {
    const node = popoverRef.current;
    if (!mounted || !node) return;

    const updateSize = () => {
      const rect = node.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setPopoverSize((prev) =>
          Math.abs(prev.width - rect.width) > 2 ||
          Math.abs(prev.height - rect.height) > 2
            ? { width: rect.width, height: rect.height }
            : prev
        );
      }
    };

    const rafId = window.requestAnimationFrame(updateSize);
    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateSize)
        : null;
    resizeObserver?.observe(node);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
    };
  }, [mounted, stepIndex]);

  const handlePrev = useCallback(() => {
    if (stepIndex > 0) {
      onStepChange(stepIndex - 1);
    }
  }, [stepIndex, onStepChange]);

  const handleNext = useCallback(() => {
    if (stepIndex < totalSteps - 1) {
      onStepChange(stepIndex + 1);
    } else {
      onClose();
    }
  }, [stepIndex, totalSteps, onStepChange, onClose]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handlePrev();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, handleNext, handlePrev]);

  const popoverStyle = useMemo(
    () =>
      computePopoverStyle(
        targetRect,
        viewport,
        popoverSize,
        currentStep?.placement ?? "auto"
      ),
    [targetRect, viewport, popoverSize, currentStep]
  );

  if (!mounted || !currentStep) {
    return null;
  }

  const spotlightBox = targetRect
    ? {
        x: Math.max(4, targetRect.left - SPOTLIGHT_PADDING),
        y: Math.max(4, targetRect.top - SPOTLIGHT_PADDING),
        width: targetRect.width + SPOTLIGHT_PADDING * 2,
        height: targetRect.height + SPOTLIGHT_PADDING * 2,
      }
    : null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === totalSteps - 1;

  return createPortal(
    <div
      className="fixed inset-0 z-50 select-none"
      role="dialog"
      aria-modal="true"
      aria-label={ta("tour.dialogAria", { page: tour.pageTitle, title: currentStep.title })}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Dimmed backdrop with smooth rounded spotlight cutout */}
      <svg
        className="pointer-events-none fixed inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {spotlightBox && (
              <rect
                x={spotlightBox.x}
                y={spotlightBox.y}
                width={spotlightBox.width}
                height={spotlightBox.height}
                rx="14"
                ry="14"
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(0, 0, 0, 0.68)"
          mask={`url(#${maskId})`}
        />
      </svg>

      {/* Highlight border around the active target */}
      {spotlightBox && (
        <div
          className="pointer-events-none fixed rounded-[14px] border-2 border-primary shadow-[0_0_0_4px_rgba(227,48,56,0.22)] transition-all duration-200"
          style={{
            top: spotlightBox.y,
            left: spotlightBox.x,
            width: spotlightBox.width,
            height: spotlightBox.height,
          }}
        />
      )}

      {/* Explanation Popover */}
      <div
        ref={popoverRef}
        style={popoverStyle}
        className="fixed z-[60] flex flex-col overflow-hidden rounded-xl border bg-card text-card-foreground shadow-2xl transition-all duration-200 select-text"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b bg-muted/40 px-4 py-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                <HelpCircle className="h-3 w-3" />
                {currentStep.category ?? tour.pageTitle}
              </span>
              <span className="text-xs font-medium text-muted-foreground">
                {ta("tour.stepOf", { current: stepIndex + 1, total: totalSteps })}
              </span>
            </div>
            <h3 className="text-base font-bold leading-snug">
              {currentStep.title}
            </h3>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
            onClick={onClose}
            aria-label={ta("tour.close", "Tutup")}
            title={ta("tour.closeTooltip", "Tutup (Esc)")}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Body: Apa ini / Datanya dari mana / Fungsinya apa */}
        <div className="space-y-3 overflow-y-auto px-4 py-3.5 text-sm">
          {!targetRect && (
            <div className="rounded-lg border border-dashed bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              {ta("tour.missingNotice")}
            </div>
          )}
          <div className="flex gap-2.5">
            <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <Info className="h-3.5 w-3.5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {ta("tour.whatTitle")}
              </p>
              <p className="mt-0.5 leading-relaxed text-foreground">
                {currentStep.what}
              </p>
            </div>
          </div>

          <div className="flex gap-2.5">
            <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Database className="h-3.5 w-3.5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {ta("tour.sourceTitle")}
              </p>
              <p className="mt-0.5 leading-relaxed text-foreground">
                {currentStep.source}
              </p>
            </div>
          </div>

          <div className="flex gap-2.5">
            <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Target className="h-3.5 w-3.5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {ta("tour.purposeTitle")}
              </p>
              <p className="mt-0.5 leading-relaxed text-foreground">
                {currentStep.purpose}
              </p>
            </div>
          </div>
        </div>

        {/* Step dots + Footer controls */}
        <div className="border-t bg-muted/20 px-4 py-3 space-y-2.5">
          <div
            className="flex flex-wrap items-center justify-center gap-1.5"
            aria-label={ta("tour.navAria")}
          >
            {steps.map((step, idx) => (
              <button
                key={step.id}
                type="button"
                onClick={() => onStepChange(idx)}
                title={`${idx + 1}. ${step.title}`}
                aria-label={ta("tour.dotAria", { step: idx + 1, title: step.title })}
                className={cn(
                  "h-2 rounded-full transition-all cursor-pointer",
                  idx === stepIndex
                    ? "w-6 bg-primary"
                    : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/60"
                )}
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrev}
              disabled={isFirst}
            >
              <ChevronLeft className="mr-1 h-4 w-4" />
              {ta("tour.back")}
            </Button>

            <span className="hidden sm:inline text-[11px] text-muted-foreground">
              {ta("tour.shortcutsHint")}
            </span>

            <Button type="button" size="sm" onClick={handleNext}>
              {isLast ? (
                <>
                  {ta("tour.finish")}
                  <Check className="ml-1 h-4 w-4" />
                </>
              ) : (
                <>
                  {ta("tour.next")}
                  <ChevronRight className="ml-1 h-4 w-4" />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
