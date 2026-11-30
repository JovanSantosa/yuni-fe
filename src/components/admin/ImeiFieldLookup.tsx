"use client";

import { useState } from "react";
import { fetchApi } from "@/lib/api";
import { ImeiLookupResult } from "@/types/api";
import { useActionLock } from "@/hooks/useActionLock";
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
  placeholder = "Scan atau ketik 15 digit IMEI 1...",
}: ImeiFieldLookupProps) {
  const { run, isLocked } = useActionLock();
  const loading = isLocked("lookup");
  const [useExternal, setUseExternal] = useState(false);
  const [lookupResult, setLookupResult] = useState<ImeiLookupResult | null>(null);

  const runLookup = async (imeiToCheck: string, external: boolean) => {
    const cleaned = imeiToCheck.replace(/\D+/g, "");
    if (cleaned.length < 8) {
      toast.error("Masukkan minimal 8 digit (TAC) atau 15 digit IMEI untuk lookup.");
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
            toast.warning("IMEI sudah ada di gudang!", {
              description: `Terdaftar pada ${result.active_unit?.product_name} (${result.active_unit?.branch}).`,
            });
          } else if (result.suggested.model_name) {
            toast.success(`Terdeteksi: ${result.suggested.brand_name || ""} ${result.suggested.model_name}`);
          } else {
            toast.info("TAC belum ada di database lokal — silakan isi detail manual.");
          }
        } catch (err: unknown) {
          toast.error("Gagal cek IMEI", {
            description: err instanceof Error ? err.message : "Terjadi kesalahan",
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
          <Label className="text-[11px] text-muted-foreground">IMEI 1 (Utama)</Label>
          <Input
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              setLookupResult(null);
            }}
            placeholder={placeholder}
            className="font-mono h-9 text-xs"
          />
        </div>

        {onImei2Change && (
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">IMEI 2 (Dual SIM / eSIM, Opsional)</Label>
            <Input
              value={imei2Value}
              onChange={(e) => onImei2Change(e.target.value)}
              placeholder="Scan atau ketik IMEI 2..."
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
          Lookup IMEI 1
        </Button>

        <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none ml-auto">
          <input
            type="checkbox"
            checked={useExternal}
            onChange={(e) => setUseExternal(e.target.checked)}
            className="rounded border-border"
          />
          <span>Cek External API</span>
        </label>
      </div>

      {lookupResult && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {lookupResult.is_valid_luhn ? (
            <Badge variant="outline" className="border-green-500/40 text-green-600 dark:text-green-400">
              <CheckCircle2 className="w-3 h-3 mr-1" /> Luhn Valid
            </Badge>
          ) : (
            <Badge variant="destructive">
              <AlertTriangle className="w-3 h-3 mr-1" /> Luhn Invalid
            </Badge>
          )}

          {lookupResult.duplicate_active && (
            <Badge variant="destructive">Duplikat Aktif!</Badge>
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
