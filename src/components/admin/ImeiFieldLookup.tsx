"use client";

import { useState } from "react";
import { fetchApi } from "@/lib/api";
import { ImeiLookupResult } from "@/types/api";
import { useActionLock } from "@/hooks/useActionLock";
import { useAdminI18n } from "@/hooks/useAdminI18n";
import { ImeiCameraScanner } from "@/components/admin/ImeiCameraScanner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Sparkles, CheckCircle2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

interface ImeiFieldLookupProps {
  value: string;
  onChange: (val: string) => void;
  imei2Value?: string;
  onImei2Change?: (val: string) => void;
  onLookupResolved?: (res: ImeiLookupResult) => void;
  placeholder?: string;
}

export const STORAGE_PRESETS = ["64GB", "128GB", "256GB", "512GB", "1TB"];
export const COLOR_PRESETS = ["Black", "White", "Natural Titanium", "Silver", "Blue", "Pink", "Gold"];
export const GRADE_PRESETS = ["Segel Baru", "Open Box", "Like New", "Grade A", "Grade B"];
export const COMPLETENESS_PRESETS = ["Fullset Box", "Unit + Kabel", "Batangan (Unit Only)"];
export const REGION_PRESETS = ["TW/A", "LL/A", "J/A", "ID/A", "ZP/A"];
export const ICLOUD_PRESETS = ["Clean", "Unknown", "Locked"];

/**
 * Reusable Dual-IMEI input (IMEI 1 & IMEI 2) with continuous Camera Scanner + Hybrid TAC/API Auto-Lookup.
 */
export function ImeiFieldLookup({
  value,
  onChange,
  imei2Value = "",
  onImei2Change,
  onLookupResolved,
  placeholder,
}: ImeiFieldLookupProps) {
  const { ta } = useAdminI18n();
  const { run, isLocked } = useActionLock();
  const loading = isLocked("lookup");
  const [useExternal, setUseExternal] = useState(false);
  const [lookupResult, setLookupResult] = useState<ImeiLookupResult | null>(null);

  const runLookup = async (imeiToCheck: string, external: boolean) => {
    const cleaned = imeiToCheck.replace(/\D+/g, "");
    if (cleaned.length < 8) {
      toast.error(ta("sharedComponents.lookupMinDigitsErr"));
      return;
    }

    await run(
      async () => {
        try {
          const res = await fetchApi("/admin/imei/lookup", {
            method: "POST",
            requireAuth: true,
            body: JSON.stringify({ imei: cleaned, use_external_api: external }),
          });
          const result: ImeiLookupResult = res.data;
          setLookupResult(result);
          onLookupResolved?.(result);

          if (result.duplicate_active) {
            toast.warning(ta("sharedComponents.lookupDuplicateWarn"), {
              description: ta("sharedComponents.lookupDuplicateWarnDesc", {
                product: result.active_unit?.product_name || "-",
                branch: result.active_unit?.branch || "-",
              }),
            });
          } else if (result.suggested.model_name) {
            toast.success(
              ta("sharedComponents.lookupDetectedSuccess", {
                model: `${result.suggested.brand_name || ""} ${result.suggested.model_name}`.trim(),
              })
            );
          } else {
            toast.info(ta("sharedComponents.lookupUnknownTac"));
          }
        } catch (err: unknown) {
          toast.error(ta("sharedComponents.lookupFailedErr"), {
            description: err instanceof Error ? err.message : ta("errorBoundary.fallbackMsg"),
          });
        }
      },
      { key: "lookup" }
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="grid sm:grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">{ta("sharedComponents.lookupImei1Label")}</Label>
          <Input
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              setLookupResult(null);
            }}
            placeholder={placeholder ?? ta("sharedComponents.lookupImei1Placeholder")}
            className="font-mono h-9 text-xs"
          />
        </div>

        {onImei2Change && (
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">{ta("sharedComponents.lookupImei2Label")}</Label>
            <Input
              value={imei2Value}
              onChange={(e) => onImei2Change(e.target.value)}
              placeholder={ta("sharedComponents.lookupImei2Placeholder")}
              className="font-mono h-9 text-xs"
            />
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onImei2Change ? (
          <ImeiCameraScanner
            dualMode
            initialImei1={value}
            initialImei2={imei2Value}
            onScanDual={(scanned1, scanned2) => {
              if (scanned1) onChange(scanned1);
              if (scanned2 !== undefined) onImei2Change(scanned2);
              if (scanned1) runLookup(scanned1, useExternal);
            }}
          />
        ) : (
          <ImeiCameraScanner
            onScan={(scanned) => {
              onChange(scanned);
              runLookup(scanned, useExternal);
            }}
          />
        )}

        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={loading || !value}
          onClick={() => runLookup(value, useExternal)}
        >
          {loading ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Sparkles className="w-4 h-4 mr-1.5" />}
          {ta("sharedComponents.lookupBtn")}
        </Button>

        <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none ml-auto">
          <input
            type="checkbox"
            checked={useExternal}
            onChange={(e) => setUseExternal(e.target.checked)}
            className="rounded border-border"
          />
          <span>{ta("sharedComponents.lookupExternalCheck")}</span>
        </label>
      </div>

      {lookupResult && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {lookupResult.is_valid_luhn ? (
            <Badge variant="outline" className="border-green-500/40 text-green-600 dark:text-green-400">
              <CheckCircle2 className="w-3 h-3 mr-1" /> {ta("sharedComponents.lookupLuhnValid")}
            </Badge>
          ) : (
            <Badge variant="destructive">
              <AlertTriangle className="w-3 h-3 mr-1" /> {ta("sharedComponents.lookupLuhnInvalid")}
            </Badge>
          )}

          {lookupResult.duplicate_active && (
            <Badge variant="destructive">{ta("sharedComponents.lookupDuplicateActive")}</Badge>
          )}

          {lookupResult.suggested.model_name && (
            <Badge variant="secondary">
              {lookupResult.suggested.brand_name} {lookupResult.suggested.model_name} ({lookupResult.source})
            </Badge>
          )}
        </div>
      )}
    </div>
  );
}
