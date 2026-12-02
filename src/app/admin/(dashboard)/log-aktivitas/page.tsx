"use client";

import { useState } from "react";
import useSWR from "swr";
import { swrFetcher } from "@/lib/api";
import { ActivityLogItem, ActivityLogSummary, PaginatedResponse } from "@/types/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { TablePagination, extractPaginationMeta } from "@/components/admin/TablePagination";
import { formatDateTimeID } from "@/lib/date";
import { Eye, History, Loader2, RefreshCw, ShieldCheck, X } from "lucide-react";

type ActivityLogResponse = PaginatedResponse<ActivityLogItem> & {
  summary?: ActivityLogSummary;
};

const MODULE_LABELS: Record<string, string> = {
  auth: "Autentikasi",
  sales: "Kasir & Penjualan",
  installments: "Cicilan Toko",
  services: "Servis HP",
  inventory: "Inventaris & Stok",
  contacts: "Kontak",
  finance: "Keuangan & Kas",
  system: "Sistem & Konten",
};

const ACTION_LABELS: Record<string, string> = {
  created: "Tambah",
  updated: "Ubah",
  deleted: "Hapus",
  login: "Login",
  login_failed: "Login Gagal",
  logout: "Logout",
  password_changed: "Ganti Password",
  status_changed: "Ubah Status",
  payment_recorded: "Pembayaran",
  drawer_opened: "Buka Laci Kas",
  drawer_closed: "Tutup Laci Kas",
  transferred: "Transfer Cabang",
  stock_synced: "Sync Stok",
  sheets_synced: "Sync Sheets",
  excel_exported: "Export Excel",
};

function moduleBadgeClass(mod: string): string {
  switch (mod) {
    case "auth":
      return "border-sky-500/40 bg-sky-500/10 text-sky-500";
    case "sales":
    case "installments":
      return "border-emerald-500/40 bg-emerald-500/10 text-emerald-500";
    case "services":
      return "border-violet-500/40 bg-violet-500/10 text-violet-500";
    case "inventory":
      return "border-amber-500/40 bg-amber-500/10 text-amber-500";
    case "finance":
      return "border-cyan-500/40 bg-cyan-500/10 text-cyan-500";
    default:
      return "border-zinc-500/40 bg-zinc-500/10 text-zinc-400";
  }
}

function actionBadgeVariant(action: string): "default" | "secondary" | "outline" | "destructive" {
  if (action === "deleted" || action === "login_failed") return "destructive";
  if (action === "created" || action === "login" || action === "payment_recorded") return "default";
  if (action === "updated" || action === "status_changed") return "secondary";
  return "outline";
}

function formatPropValue(val: unknown): string {
  if (val === null || val === undefined || val === "") return "-";
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}

export default function LogAktivitasPage() {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [detailItem, setDetailItem] = useState<ActivityLogItem | null>(null);

  const queryParams = new URLSearchParams({
    page: String(page),
    per_page: String(perPage),
    module: moduleFilter,
    action: actionFilter,
    branch: branchFilter,
  });
  if (search.trim()) queryParams.set("search", search.trim());
  if (startDate) queryParams.set("start_date", startDate);
  if (endDate) queryParams.set("end_date", endDate);

  const { data: res, isLoading, mutate } = useSWR<ActivityLogResponse>(
    `/admin/activity-logs?${queryParams.toString()}`,
    swrFetcher
  );

  const logs = res?.data || [];
  const meta = extractPaginationMeta(res, perPage);
  const summary = res?.summary || {
    today_count: 0,
    today_logins: 0,
    total_count: 0,
    retention_months: 6,
  };

  const hasActiveFilter =
    search !== "" ||
    moduleFilter !== "all" ||
    actionFilter !== "all" ||
    branchFilter !== "all" ||
    startDate !== "" ||
    endDate !== "";

  const resetFilters = () => {
    setSearch("");
    setModuleFilter("all");
    setActionFilter("all");
    setBranchFilter("all");
    setStartDate("");
    setEndDate("");
    setPage(1);
  };

  const diffKeys = detailItem?.properties
    ? Array.from(
        new Set([
          ...Object.keys(detailItem.properties.old || {}),
          ...Object.keys(detailItem.properties.new || {}),
        ])
      )
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <History className="h-7 w-7 text-[var(--red)]" />
            <span>Log Aktivitas</span>
          </h1>
          <p className="text-muted-foreground mt-1">
            Jejak audit seluruh tindakan admin &amp; transaksi sistem (otomatis dibersihkan setiap {summary.retention_months} bulan).
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => mutate()} disabled={isLoading} className="shrink-0">
          <RefreshCw className={`h-4 w-4 mr-1.5 ${isLoading ? "animate-spin" : ""}`} />
          Muat Ulang
        </Button>
      </div>

      {/* KPI Ringkas */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Aktivitas Hari Ini</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.today_count}</div>
            <p className="text-xs text-muted-foreground mt-1">Tindakan tercatat hari ini</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Login Hari Ini</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-sky-500">{summary.today_logins}</div>
            <p className="text-xs text-muted-foreground mt-1">Sesi masuk berhasil</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Total Log Tersimpan</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold flex items-center gap-2">
              <span>{summary.total_count}</span>
              <ShieldCheck className="h-5 w-5 text-emerald-500" />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Retensi otomatis: {summary.retention_months} bulan terakhir
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <Input
          placeholder="Cari keterangan / pelaku / ref / IP..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="max-w-xs bg-card"
        />
        <div className="w-44">
          <SearchableSelect
            value={moduleFilter}
            searchable={false}
            onValueChange={(v) => {
              setModuleFilter(v);
              setPage(1);
            }}
            options={[
              { value: "all", label: "Semua Modul" },
              ...Object.entries(MODULE_LABELS).map(([value, label]) => ({ value, label })),
            ]}
          />
        </div>
        <div className="w-44">
          <SearchableSelect
            value={actionFilter}
            searchable={false}
            onValueChange={(v) => {
              setActionFilter(v);
              setPage(1);
            }}
            options={[
              { value: "all", label: "Semua Aksi" },
              ...Object.entries(ACTION_LABELS).map(([value, label]) => ({ value, label })),
            ]}
          />
        </div>
        <div className="w-36">
          <SearchableSelect
            value={branchFilter}
            searchable={false}
            onValueChange={(v) => {
              setBranchFilter(v);
              setPage(1);
            }}
            options={[
              { value: "all", label: "Semua Cabang" },
              { value: "room330", label: "Room 330" },
              { value: "room281", label: "Room 281" },
              { value: "general", label: "Umum" },
            ]}
          />
        </div>
        <Input
          type="date"
          value={startDate}
          onChange={(e) => {
            setStartDate(e.target.value);
            setPage(1);
          }}
          className="w-40 bg-card"
          title="Dari tanggal"
        />
        <Input
          type="date"
          value={endDate}
          onChange={(e) => {
            setEndDate(e.target.value);
            setPage(1);
          }}
          className="w-40 bg-card"
          title="Sampai tanggal"
        />
        {hasActiveFilter && (
          <Button variant="ghost" size="sm" onClick={resetFilters} className="text-xs">
            <X className="h-3.5 w-3.5 mr-1" /> Reset
          </Button>
        )}
      </div>

      {/* Tabel Log */}
      <div className="rounded-xl border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-40">Waktu</TableHead>
              <TableHead>Pelaku</TableHead>
              <TableHead>Modul &amp; Aksi</TableHead>
              <TableHead>Referensi</TableHead>
              <TableHead>Keterangan</TableHead>
              <TableHead className="text-right w-20">Detail</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center">
                  <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
                </TableCell>
              </TableRow>
            ) : logs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                  Belum ada log aktivitas yang cocok.
                </TableCell>
              </TableRow>
            ) : (
              logs.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="align-top text-xs text-muted-foreground whitespace-nowrap">
                    {formatDateTimeID(item.created_at)}
                  </TableCell>
                  <TableCell className="align-top">
                    <p className="font-medium text-xs">{item.actor_name}</p>
                    {item.ip_address && (
                      <p className="text-[11px] font-mono text-muted-foreground">{item.ip_address}</p>
                    )}
                  </TableCell>
                  <TableCell className="align-top space-y-1">
                    <div>
                      <Badge variant="outline" className={`text-[10px] ${moduleBadgeClass(item.module)}`}>
                        {MODULE_LABELS[item.module] || item.module}
                      </Badge>
                    </div>
                    <div>
                      <Badge variant={actionBadgeVariant(item.action)} className="text-[10px]">
                        {ACTION_LABELS[item.action] || item.action}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell className="align-top text-xs">
                    {item.subject_label ? (
                      <p className="font-mono font-medium max-w-[160px] truncate" title={item.subject_label}>
                        {item.subject_label}
                      </p>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                    {item.branch && (
                      <p className="text-[10px] uppercase text-muted-foreground">{item.branch}</p>
                    )}
                  </TableCell>
                  <TableCell className="align-top text-xs max-w-md">
                    <p className="leading-relaxed">{item.description}</p>
                  </TableCell>
                  <TableCell className="align-top text-right">
                    <Button
                      size="icon"
                      variant="ghost"
                      title="Lihat detail perubahan"
                      onClick={() => setDetailItem(item)}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <TablePagination
        meta={meta}
        perPage={perPage}
        itemLabel="log"
        isLoading={isLoading}
        onPageChange={setPage}
        onPerPageChange={(next) => {
          setPerPage(next);
          setPage(1);
        }}
      />

      {/* Modal Detail Log */}
      <Dialog open={detailItem !== null} onOpenChange={(open) => !open && setDetailItem(null)}>
        <DialogContent className="sm:max-w-[640px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Detail Log Aktivitas #{detailItem?.id}</DialogTitle>
          </DialogHeader>
          {detailItem && (
            <div className="space-y-4 pt-2 text-xs">
              <div className="rounded-lg border bg-muted/30 p-3 space-y-1.5">
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Waktu:</span>
                  <span className="font-medium">{formatDateTimeID(detailItem.created_at)}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Pelaku:</span>
                  <span className="font-medium">{detailItem.actor_name}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Modul / Aksi:</span>
                  <span>
                    {MODULE_LABELS[detailItem.module] || detailItem.module} •{" "}
                    {ACTION_LABELS[detailItem.action] || detailItem.action}
                  </span>
                </div>
                {detailItem.subject_label && (
                  <div className="flex justify-between gap-4">
                    <span className="text-muted-foreground">Subjek:</span>
                    <span className="font-mono font-medium">{detailItem.subject_label}</span>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">IP Address:</span>
                  <span className="font-mono">{detailItem.ip_address || "-"}</span>
                </div>
                {detailItem.user_agent && (
                  <div className="pt-1 border-t">
                    <p className="text-muted-foreground mb-0.5">Perangkat / Browser:</p>
                    <p className="font-mono text-[11px] break-all">{detailItem.user_agent}</p>
                  </div>
                )}
              </div>

              <div>
                <p className="font-semibold mb-1">Keterangan:</p>
                <p className="rounded-lg border p-2.5 bg-card">{detailItem.description}</p>
              </div>

              {diffKeys.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-semibold">Perubahan Data:</p>
                  <div className="rounded-lg border overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-xs">Field</TableHead>
                          <TableHead className="text-xs">Sebelum</TableHead>
                          <TableHead className="text-xs">Sesudah</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {diffKeys.map((key) => (
                          <TableRow key={key}>
                            <TableCell className="font-mono text-[11px] font-medium">{key}</TableCell>
                            <TableCell className="font-mono text-[11px] text-rose-500 break-all">
                              {formatPropValue(detailItem.properties?.old?.[key])}
                            </TableCell>
                            <TableCell className="font-mono text-[11px] text-emerald-500 break-all">
                              {formatPropValue(detailItem.properties?.new?.[key])}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              {detailItem.properties && diffKeys.length === 0 && (
                <div className="space-y-1.5">
                  <p className="font-semibold">Metadata:</p>
                  <pre className="rounded-lg border bg-muted/30 p-3 text-[11px] font-mono overflow-x-auto">
                    {JSON.stringify(detailItem.properties, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
