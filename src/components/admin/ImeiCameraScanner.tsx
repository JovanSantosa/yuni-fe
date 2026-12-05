"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { ArrowLeftRight, Camera, CheckCircle2, Loader2, X, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAdminI18n } from "@/hooks/useAdminI18n";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ImeiCameraScannerProps {
  onScan?: (imei: string) => void;
  dualMode?: boolean;
  onScanDual?: (imei1: string, imei2?: string) => void;
  initialImei1?: string;
  initialImei2?: string;
  buttonLabel?: string;
  buttonVariant?: "default" | "outline" | "secondary" | "ghost";
  buttonSize?: "default" | "sm" | "icon";
  className?: string;
}

/**
 * Browser camera-based barcode scanner supporting single IMEI or continuous Dual-IMEI (IMEI 1 + IMEI 2) capture.
 */
export function ImeiCameraScanner({
  onScan,
  dualMode = false,
  onScanDual,
  initialImei1 = "",
  initialImei2 = "",
  buttonLabel,
  buttonVariant = "outline",
  buttonSize = "sm",
  className,
}: ImeiCameraScannerProps) {
  const { ta } = useAdminI18n();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const [slot1, setSlot1] = useState("");
  const [slot2, setSlot2] = useState("");

  const slot1Ref = useRef("");
  const slot2Ref = useRef("");
  const lastCaptureAtRef = useRef(0);
  const onScanRef = useRef(onScan);
  const onScanDualRef = useRef(onScanDual);
  const taRef = useRef(ta);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const regionId = useId().replace(/:/g, "");

  useEffect(() => {
    onScanRef.current = onScan;
    onScanDualRef.current = onScanDual;
    taRef.current = ta;
  }, [onScan, onScanDual, ta]);

  const setSlot1Sync = (val: string) => {
    slot1Ref.current = val;
    setSlot1(val);
  };

  const setSlot2Sync = (val: string) => {
    slot2Ref.current = val;
    setSlot2(val);
  };

  const handleOpen = () => {
    setSlot1Sync(dualMode ? initialImei1 : "");
    setSlot2Sync(dualMode ? initialImei2 : "");
    lastCaptureAtRef.current = 0;
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;

    let active = true;
    const startScanner = async () => {
      setStarting(true);
      setError(null);
      await new Promise((r) => setTimeout(r, 150));
      if (!active) return;

      try {
        const html5QrCode = new Html5Qrcode(regionId, {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.ITF,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
          verbose: false,
        });
        scannerRef.current = html5QrCode;

        await html5QrCode.start(
          { facingMode: "environment" },
          {
            fps: 12,
            qrbox: { width: 280, height: 120 },
          },
          (decodedText) => {
            const digitsOnly = decodedText.replace(/\D+/g, "");
            const value = digitsOnly.length >= 14 ? digitsOnly.slice(0, 15) : decodedText.trim();
            if (!value) return;

            if (!dualMode) {
              onScanRef.current?.(value);
              setOpen(false);
              return;
            }

            const now = Date.now();
            if (now - lastCaptureAtRef.current < 800) {
              return;
            }

            if (!slot1Ref.current) {
              setSlot1Sync(value);
              lastCaptureAtRef.current = now;
              return;
            }

            // Skip re-reading the same barcode while waiting for IMEI 2
            if (value === slot1Ref.current || value === slot2Ref.current) {
              return;
            }

            if (!slot2Ref.current) {
              setSlot2Sync(value);
              lastCaptureAtRef.current = now;
              const captured1 = slot1Ref.current;
              setTimeout(() => {
                if (active) {
                  onScanDualRef.current?.(captured1, value);
                  setOpen(false);
                }
              }, 350);
            }
          },
          () => {
            // Ignore per-frame decode misses
          }
        );
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : taRef.current("errorBoundary.fallbackMsg");
        setError(taRef.current("sharedComponents.scannerErrorPrefix", { msg: message }));
      } finally {
        if (active) setStarting(false);
      }
    };

    startScanner();

    return () => {
      active = false;
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance) {
        try {
          if (instance.isScanning) {
            instance.stop().then(() => instance.clear()).catch(() => {});
          } else {
            instance.clear();
          }
        } catch {
          // Safe cleanup fallback
        }
      }
    };
  }, [open, regionId, dualMode]);

  const swapSlots = () => {
    const prev1 = slot1Ref.current;
    const prev2 = slot2Ref.current;
    setSlot1Sync(prev2);
    setSlot2Sync(prev1);
  };

  const confirmDual = () => {
    onScanDualRef.current?.(slot1Ref.current, slot2Ref.current || undefined);
    setOpen(false);
  };

  return (
    <>
      <Button
        type="button"
        variant={buttonVariant}
        size={buttonSize}
        onClick={handleOpen}
        className={className}
      >
        <Camera className="w-4 h-4 mr-1.5" />
        {buttonLabel || (dualMode ? ta("sharedComponents.scannerBtnDual") : ta("sharedComponents.scannerBtnSingle"))}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Camera className="w-5 h-5 text-[var(--red)]" />
              {dualMode ? ta("sharedComponents.scannerTitleDual") : ta("sharedComponents.scannerTitleSingle")}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              {dualMode
                ? ta("sharedComponents.scannerDescDual")
                : ta("sharedComponents.scannerDescSingle")}
            </p>

            <div className="relative rounded-xl overflow-hidden border bg-black min-h-[250px] flex items-center justify-center">
              <div id={regionId} className="w-full" />
              {starting && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 text-white gap-2">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span className="text-xs">{ta("sharedComponents.scannerStarting")}</span>
                </div>
              )}
              {error && (
                <div className="p-5 text-center text-xs text-red-400 space-y-2">
                  <XCircle className="w-8 h-8 mx-auto text-red-500" />
                  <p>{error}</p>
                </div>
              )}
            </div>

            {dualMode && (
              <div className="space-y-2 p-3 rounded-lg border bg-muted/30 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Badge variant={slot1 ? "default" : "outline"} className="shrink-0">IMEI 1</Badge>
                    {slot1 ? (
                      <span className="font-mono font-semibold text-green-600 dark:text-green-400 flex items-center gap-1 truncate">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> {slot1}
                      </span>
                    ) : (
                      <span className="text-muted-foreground italic">{ta("sharedComponents.scannerWaitImei1")}</span>
                    )}
                  </div>
                  {slot1 && (
                    <button type="button" onClick={() => setSlot1Sync("")} className="text-muted-foreground hover:text-destructive cursor-pointer">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Badge variant={slot2 ? "default" : "outline"} className="shrink-0">IMEI 2</Badge>
                    {slot2 ? (
                      <span className="font-mono font-semibold text-green-600 dark:text-green-400 flex items-center gap-1 truncate">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> {slot2}
                      </span>
                    ) : (
                      <span className="text-muted-foreground italic">
                        {slot1 ? ta("sharedComponents.scannerMoveImei2") : ta("sharedComponents.scannerOptionalImei2")}
                      </span>
                    )}
                  </div>
                  {slot2 && (
                    <button type="button" onClick={() => setSlot2Sync("")} className="text-muted-foreground hover:text-destructive cursor-pointer">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-between gap-2">
              {dualMode ? (
                <>
                  <Button type="button" variant="ghost" size="sm" onClick={swapSlots} disabled={!slot1 && !slot2}>
                    <ArrowLeftRight className="w-3.5 h-3.5 mr-1" /> {ta("sharedComponents.scannerSwap")}
                  </Button>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
                      {ta("common.cancel")}
                    </Button>
                    <Button type="button" size="sm" onClick={confirmDual} disabled={!slot1}>
                      {slot2 ? ta("sharedComponents.scannerUseBoth") : ta("sharedComponents.scannerSingleDone")}
                    </Button>
                  </div>
                </>
              ) : (
                <div className="flex justify-end w-full">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    {ta("common.close")}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
