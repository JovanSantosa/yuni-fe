"use client";

import { useRef, useState } from "react";
import useSWR from "swr";
import { API_BASE_URL, fetchApi, swrFetcher } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { useActionLock } from "@/hooks/useActionLock";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileDown,
  FileJson,
  Loader2,
  PlugZap,
  RefreshCw,
  Save,
  TableProperties,
  Upload,
} from "lucide-react";

interface GoogleSheetsStatus {
  has_credentials: boolean;
  service_account_email: string | null;
  spreadsheet_id: string;
  spreadsheet_url: string | null;
  auto_sync: boolean;
  is_configured: boolean;
  last_synced_at: string | null;
  last_error: string;
  last_summary: {
    title?: string;
    sheets_synced?: number;
    total_rows?: number;
  } | null;
}

const SYNCED_TABS_LIST = [
  "00_Ringkasan (Neraca, Laba Rugi, Piutang & Hutang)",
  "01_Produk_Etalase & 02_Unit_IMEI (Harga Modal, Repair, HPP, Jual, Link Foto)",
  "03_Penjualan & 04_Penjualan_Item (Invoice, Laba Kotor, IMEI, Garansi)",
  "05_TradeIn & 06_Retur_Garansi",
  "07_Cicilan_Kontrak & 08_Cicilan_Bayar (inkl. No. ARC & Link Foto ARC)",
  "09_Pembelian_PO, 10_Pembelian_Item & 11_Pembayaran_Hutang",
  "12_Mutasi_Cabang & 13_Servis_Unit",
  "14_Pelanggan (inkl. Link Foto + ARC) & 15_Supplier",
  "16_Saldo_Akun_COA, 17_Beban_dan_Modal, 18_Laci_Kas & 19_Jurnal_Umum",
  "20_Servis_Pelanggan & 21_Servis_Bayar (Servis HP Pelanggan, Modal & Pembayaran)",
];

/**
 * Admin settings tab for configuring Google Sheets Service Account sync,
 * testing spreadsheet permissions, and triggering full 22-tab ERP syncs.
 */
export function GoogleSheetsSettingsTab() {
  const { data: res, mutate, isLoading } = useSWR<{ data: GoogleSheetsStatus }>(
    "/admin/google-sheets/status",
    swrFetcher
  );
  const status = res?.data;

  const [spreadsheetDraft, setSpreadsheetDraft] = useState<string | null>(null);
  const [autoSyncDraft, setAutoSyncDraft] = useState<boolean | null>(null);
  const [jsonFile, setJsonFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { run, isLocked } = useActionLock();
  const isSaving = isLocked("gs-save");
  const isTesting = isLocked("gs-test");
  const isSyncing = isLocked("gs-sync");
  const isExportingExcel = isLocked("gs-excel");

  const spreadsheetValue = spreadsheetDraft ?? status?.spreadsheet_id ?? "";
  const autoSyncValue = autoSyncDraft ?? status?.auto_sync ?? false;
  const currentApiUrl = process.env.NEXT_PUBLIC_API_URL || API_BASE_URL;
  const isLocalApi =
    currentApiUrl.includes("localhost") || currentApiUrl.includes("127.0.0.1");

  const saveConfig = async () => {
    await run(
      async () => {
        try {
          const formData = new FormData();
          formData.append("spreadsheet_id", spreadsheetValue.trim());
          formData.append("auto_sync", autoSyncValue ? "1" : "0");
          if (jsonFile) {
            formData.append("credentials_file", jsonFile);
          }

          await fetchApi("/admin/google-sheets/config", {
            method: "POST",
            requireAuth: true,
            body: formData,
          });

          toast.success("Konfigurasi Google Sheets disimpan!");
          setJsonFile(null);
          if (fileInputRef.current) fileInputRef.current.value = "";
          setSpreadsheetDraft(null);
          setAutoSyncDraft(null);
          await mutate();
        } catch (err: unknown) {
          toast.error("Gagal menyimpan konfigurasi", {
            description: err instanceof Error ? err.message : "Terjadi kesalahan",
          });
        }
      },
      { key: "gs-save" }
    );
  };

  const testConnection = async () => {
    await run(
      async () => {
        try {
          const response = await fetchApi("/admin/google-sheets/test", {
            method: "POST",
            requireAuth: true,
            body: JSON.stringify({
              spreadsheet_id: spreadsheetValue.trim() || undefined,
            }),
          });
          toast.success(response.message || "Koneksi berhasil!");
        } catch (err: unknown) {
          toast.error("Tes koneksi gagal", {
            description: err instanceof Error ? err.message : "Periksa akses Editor Service Account",
          });
        }
      },
      { key: "gs-test" }
    );
  };

  const syncNow = async () => {
    await run(
      async () => {
        try {
          const response = await fetchApi("/admin/google-sheets/sync", {
            method: "POST",
            requireAuth: true,
          });
          toast.success(response.message || "Sinkronisasi selesai!");
          await mutate();
        } catch (err: unknown) {
          toast.error("Sinkronisasi gagal", {
            description: err instanceof Error ? err.message : "Terjadi kesalahan",
          });
          await mutate();
        }
      },
      { key: "gs-sync" }
    );
  };

  const copyServiceEmail = () => {
    if (!status?.service_account_email) return;
    navigator.clipboard.writeText(status.service_account_email);
    toast.success("Email Service Account disalin.");
  };

  const downloadExcelWithPhotos = async () => {
    await run(
      async () => {
        try {
          const baseUrl = (process.env.NEXT_PUBLIC_API_URL || API_BASE_URL).replace(/\/+$/, "");
          const token = getToken();
          const res = await fetch(`${baseUrl}/admin/google-sheets/export-excel`, {
            method: "GET",
            headers: {
              Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              "ngrok-skip-browser-warning": "true",
              ...(token ? { Authorization: `Bearer ${decodeURIComponent(token)}` } : {}),
            },
          });

          if (!res.ok) {
            throw new Error(`Gagal download Excel (HTTP ${res.status})`);
          }

          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `YuniCounter-ERP-${new Date().toISOString().slice(0, 10)}.xlsx`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          toast.success("File Excel (.xlsx + Foto tertanam) berhasil diunduh!");
        } catch (err: unknown) {
          toast.error("Gagal export Excel", {
            description: err instanceof Error ? err.message : "Terjadi kesalahan",
          });
        }
      },
      { key: "gs-excel" }
    );
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <TableProperties className="w-5 h-5 text-[var(--red)]" />
                Integrasi Google Spreadsheet (Service Account)
              </CardTitle>
              <CardDescription className="mt-1">
                Sinkronkan seluruh data ERP (22 tab detail: Stok IMEI, Penjualan, Servis HP Pelanggan, Laba Rugi, Neraca, Cicilan, Foto ARC, Pembelian PO, dan Jurnal) langsung ke Google Spreadsheet Anda.
              </CardDescription>
            </div>
            {!isLoading && (
              <Badge variant={status?.is_configured ? "secondary" : "outline"} className="shrink-0">
                {status?.is_configured ? (
                  <span className="inline-flex items-center gap-1.5 text-green-600 dark:text-green-400">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Siap Digunakan
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="w-3.5 h-3.5" /> Belum Lengkap
                  </span>
                )}
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {isLocalApi && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="font-semibold">Anda sedang mengakses dari mode Lokal (`localhost`)</p>
                <p className="mt-0.5 opacity-90">
                  Server Google Sheets tidak bisa mengunduh gambar `=IMAGE(...)` dari alamat `localhost` di laptop. Jalankan tombol <strong>Sync Google Sheets</strong> dari domain HTTPS live Anda agar gambar langsung tampil di sel, atau gunakan tombol <strong>Download Excel (.xlsx + Foto)</strong> yang menyematkan gambar fisik secara offline.
                </p>
              </div>
            </div>
          )}

          {/* 1. Service Account JSON */}
          <div className="space-y-2 rounded-xl border p-4 bg-muted/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="text-sm font-semibold flex items-center gap-2">
                <FileJson className="w-4 h-4 text-[var(--red)]" />
                1. File Kredensial Service Account (.json)
              </Label>
              {status?.has_credentials ? (
                <Badge variant="outline" className="border-green-500/40 text-green-600 dark:text-green-400 text-[11px]">
                  File JSON Tersimpan Aman
                </Badge>
              ) : (
                <Badge variant="destructive" className="text-[11px]">
                  Belum Diupload
                </Badge>
              )}
            </div>

            {status?.service_account_email && (
              <div className="flex flex-wrap items-center gap-2 text-xs bg-card border rounded-lg px-3 py-2">
                <span className="text-muted-foreground">Email Bot:</span>
                <code className="font-mono font-medium break-all">{status.service_account_email}</code>
                <Button type="button" variant="ghost" size="sm" className="h-6 px-2 ml-auto" onClick={copyServiceEmail}>
                  <Copy className="w-3 h-3 mr-1" /> Salin
                </Button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => setJsonFile(e.target.files?.[0] || null)}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="w-4 h-4 mr-1.5" />
                {status?.has_credentials ? "Ganti File JSON" : "Pilih File Service Account (.json)"}
              </Button>
              {jsonFile && (
                <span className="text-xs text-foreground font-medium">
                  Terpilih: {jsonFile.name} (klik Simpan Konfigurasi)
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              File disimpan di storage privat server (`storage/app/private`) dan tidak dapat diakses dari URL publik.
            </p>
          </div>

          {/* 2. Spreadsheet URL / ID */}
          <div className="space-y-2">
            <Label htmlFor="gs-spreadsheet-id" className="text-sm font-semibold">
              2. Link atau ID Google Spreadsheet
            </Label>
            <div className="flex flex-wrap gap-2">
              <Input
                id="gs-spreadsheet-id"
                value={spreadsheetValue}
                onChange={(e) => setSpreadsheetDraft(e.target.value)}
                placeholder="Paste link https://docs.google.com/spreadsheets/d/.../edit atau ID spreadsheet"
                className="flex-1 min-w-[240px] font-mono text-xs"
              />
              {status?.spreadsheet_url && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => window.open(status.spreadsheet_url!, "_blank", "noopener,noreferrer")}
                >
                  <ExternalLink className="w-4 h-4 mr-1.5" /> Buka Spreadsheet
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Pastikan Anda sudah menekan tombol <strong>Share / Bagikan</strong> di Spreadsheet dan menambahkan email Service Account di atas sebagai <strong>Editor</strong>.
            </p>
          </div>

          {/* 3. Auto Sync Toggle */}
          <div className="flex items-center justify-between gap-4 rounded-xl border p-4 bg-card">
            <div className="space-y-0.5">
              <Label className="text-sm font-semibold">3. Auto-Sync Otomatis Setelah Transaksi</Label>
              <p className="text-xs text-muted-foreground">
                Jika aktif, setiap kali ada Checkout Kasir, Pembelian Stok, Bayar Cicilan, Mutasi, Pengeluaran, atau Update Kontak, data langsung dikirim ke Spreadsheet di latar belakang.
              </p>
            </div>
            <Switch
              checked={autoSyncValue}
              onCheckedChange={(checked) => setAutoSyncDraft(checked)}
            />
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t">
            <Button type="button" onClick={saveConfig} disabled={isSaving}>
              {isSaving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}
              Simpan Konfigurasi
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={testConnection}
              disabled={isTesting || !status?.has_credentials || !spreadsheetValue.trim()}
            >
              {isTesting ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <PlugZap className="w-4 h-4 mr-1.5" />}
              Test Koneksi
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={downloadExcelWithPhotos}
              disabled={isExportingExcel}
              className="sm:ml-auto"
            >
              {isExportingExcel ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <FileDown className="w-4 h-4 mr-1.5" />}
              Download Excel (.xlsx + Foto)
            </Button>

            <Button
              type="button"
              variant="secondary"
              onClick={syncNow}
              disabled={isSyncing || !status?.is_configured}
            >
              {isSyncing ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-1.5" />}
              Sync Google Sheets (20 Tab)
            </Button>
          </div>

          {/* Last Sync & Error Log */}
          <div className="grid sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-xl border p-3.5 bg-muted/20 space-y-1">
              <div className="font-semibold text-foreground">Status Sinkronisasi Terakhir</div>
              {status?.last_synced_at ? (
                <>
                  <p className="text-muted-foreground">
                    Waktu: <span className="font-medium text-foreground">{status.last_synced_at}</span> (Taiwan)
                  </p>
                  {status.last_summary && (
                    <p className="text-muted-foreground">
                      Hasil: <span className="font-medium text-foreground">{status.last_summary.sheets_synced} tab</span> ({status.last_summary.total_rows} baris) ke{" "}
                      <span className="font-medium text-foreground">{status.last_summary.title}</span>
                    </p>
                  )}
                </>
              ) : (
                <p className="text-muted-foreground">Belum pernah dilakukan sinkronisasi.</p>
              )}
              {status?.last_error && (
                <p className="text-destructive font-medium pt-1">
                  Error terakhir: {status.last_error}
                </p>
              )}
            </div>

            <div className="rounded-xl border p-3.5 bg-muted/20 space-y-1">
              <div className="font-semibold text-foreground">Cakupan Data yang Disinkronkan (20 Tab)</div>
              <ul className="list-disc pl-4 space-y-0.5 text-muted-foreground">
                {SYNCED_TABS_LIST.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
