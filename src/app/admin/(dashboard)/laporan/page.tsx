"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchApi } from "@/lib/api";
import { formatTWD } from "@/components/shared/ProductCard";
import { formatDateID, formatDateTimeID, toLocalDateInput } from "@/lib/date";
import { useAdminI18n } from "@/hooks/useAdminI18n";
import {
  type BalanceSheetData,
  type DocumentExportPayload,
  type JournalEntryItem,
  type ProfitLossData,
  type ReportTab,
  REPORT_DOC_INFO,
  buildDocumentNumber,
  downloadFinancialReportDocx,
  downloadFinancialReportPdf,
  formatAccountingTWD,
  formatPercent,
  groupAssetAccounts,
} from "@/lib/report-documents";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileDown,
  FileText,
  Printer,
  RefreshCw,
  Scale,
  Search,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";

interface JournalPaginationMeta {
  current_page: number;
  last_page: number;
  total: number;
  per_page: number;
}

function getErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export default function LaporanPage() {
  const { ta } = useAdminI18n();
  const taRef = useRef(ta);
  useEffect(() => {
    taRef.current = ta;
  }, [ta]);
  const now = useMemo(() => new Date(), []);
  const defaultAsOf = useMemo(() => toLocalDateInput(now), [now]);
  const defaultMonthStart = useMemo(
    () => toLocalDateInput(new Date(now.getFullYear(), now.getMonth(), 1)),
    [now]
  );

  const [activeTab, setActiveTab] = useState<ReportTab>("balance_sheet");
  const [asOfDate, setAsOfDate] = useState<string>(defaultAsOf);
  const [startDate, setStartDate] = useState<string>(defaultMonthStart);
  const [endDate, setEndDate] = useState<string>(defaultAsOf);

  const [journalSearch, setJournalSearch] = useState<string>("");
  const [journalStartDate, setJournalStartDate] = useState<string>("");
  const [journalEndDate, setJournalEndDate] = useState<string>("");
  const [journalPage, setJournalPage] = useState<number>(1);

  const [balanceSheet, setBalanceSheet] = useState<BalanceSheetData | null>(null);
  const [profitLoss, setProfitLoss] = useState<ProfitLossData | null>(null);
  const [journals, setJournals] = useState<JournalEntryItem[]>([]);
  const [journalsMeta, setJournalsMeta] = useState<JournalPaginationMeta>({
    current_page: 1,
    last_page: 1,
    total: 0,
    per_page: 30,
  });

  const [loadingTab, setLoadingTab] = useState<Record<ReportTab, boolean>>({
    balance_sheet: true,
    profit_loss: true,
    journals: true,
  });
  const [isExporting, setIsExporting] = useState<"pdf" | "docx" | null>(null);
  const [generatedAt, setGeneratedAt] = useState<string>("");

  const fetchBalanceSheet = useCallback(
    async (targetDate: string, showSpinner = true) => {
      if (showSpinner) {
        setLoadingTab((prev) => ({ ...prev, balance_sheet: true }));
      }
      try {
        const res = await fetchApi(
          `/admin/reports/balance-sheet?as_of_date=${encodeURIComponent(targetDate)}`,
          { requireAuth: true }
        );
        setBalanceSheet(res?.data || null);
        setGeneratedAt(new Date().toISOString());
      } catch (err: unknown) {
        toast.error(getErrorMessage(err, taRef.current("laporan.toastLoadBalanceErr")));
      } finally {
        setLoadingTab((prev) => ({ ...prev, balance_sheet: false }));
      }
    },
    []
  );

  const fetchProfitLoss = useCallback(
    async (from: string, to: string, showSpinner = true) => {
      if (showSpinner) {
        setLoadingTab((prev) => ({ ...prev, profit_loss: true }));
      }
      try {
        const res = await fetchApi(
          `/admin/reports/profit-loss?start_date=${encodeURIComponent(from)}&end_date=${encodeURIComponent(to)}`,
          { requireAuth: true }
        );
        setProfitLoss(res?.data || null);
        setGeneratedAt(new Date().toISOString());
      } catch (err: unknown) {
        toast.error(getErrorMessage(err, taRef.current("laporan.toastLoadPnlErr")));
      } finally {
        setLoadingTab((prev) => ({ ...prev, profit_loss: false }));
      }
    },
    []
  );

  const fetchJournals = useCallback(
    async (
      opts: {
        page: number;
        search?: string;
        from?: string;
        to?: string;
      },
      showSpinner = true
    ) => {
      if (showSpinner) {
        setLoadingTab((prev) => ({ ...prev, journals: true }));
      }
      try {
        const params = new URLSearchParams();
        params.set("page", String(opts.page));
        if (opts.search?.trim()) params.set("search", opts.search.trim());
        if (opts.from) params.set("start_date", opts.from);
        if (opts.to) params.set("end_date", opts.to);

        const res = await fetchApi(`/admin/journals?${params.toString()}`, {
          requireAuth: true,
        });
        setJournals(Array.isArray(res?.data) ? res.data : []);
        setJournalsMeta({
          current_page: Number(res?.current_page ?? res?.meta?.current_page ?? 1),
          last_page: Number(res?.last_page ?? res?.meta?.last_page ?? 1),
          total: Number(res?.total ?? res?.meta?.total ?? 0),
          per_page: Number(res?.per_page ?? res?.meta?.per_page ?? 30),
        });
        setGeneratedAt(new Date().toISOString());
      } catch (err: unknown) {
        toast.error(getErrorMessage(err, taRef.current("laporan.toastLoadJournalsErr")));
      } finally {
        setLoadingTab((prev) => ({ ...prev, journals: false }));
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    void (async () => {
      if (!active) return;
      await Promise.all([
        fetchBalanceSheet(asOfDate, false),
        fetchProfitLoss(startDate, endDate, false),
        fetchJournals({ page: 1 }, false),
      ]);
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRefreshActive = () => {
    if (activeTab === "balance_sheet") {
      fetchBalanceSheet(asOfDate);
    } else if (activeTab === "profit_loss") {
      fetchProfitLoss(startDate, endDate);
    } else {
      fetchJournals({
        page: journalPage,
        search: journalSearch,
        from: journalStartDate,
        to: journalEndDate,
      });
    }
  };

  const applyNeracaPreset = (preset: "today" | "prev_month_end") => {
    const base = new Date();
    const nextDate =
      preset === "today"
        ? toLocalDateInput(base)
        : toLocalDateInput(new Date(base.getFullYear(), base.getMonth(), 0));
    setAsOfDate(nextDate);
    fetchBalanceSheet(nextDate);
  };

  const applyProfitLossPreset = (
    preset: "this_month" | "prev_month" | "this_year"
  ) => {
    const base = new Date();
    let from = defaultMonthStart;
    let to = toLocalDateInput(base);
    if (preset === "prev_month") {
      from = toLocalDateInput(new Date(base.getFullYear(), base.getMonth() - 1, 1));
      to = toLocalDateInput(new Date(base.getFullYear(), base.getMonth(), 0));
    } else if (preset === "this_year") {
      from = toLocalDateInput(new Date(base.getFullYear(), 0, 1));
      to = toLocalDateInput(base);
    }
    setStartDate(from);
    setEndDate(to);
    fetchProfitLoss(from, to);
  };

  const handleApplyJournalFilter = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setJournalPage(1);
    fetchJournals({
      page: 1,
      search: journalSearch,
      from: journalStartDate,
      to: journalEndDate,
    });
  };

  const handleResetJournalFilter = () => {
    setJournalSearch("");
    setJournalStartDate("");
    setJournalEndDate("");
    setJournalPage(1);
    fetchJournals({ page: 1 });
  };

  const handlePageChange = (nextPage: number) => {
    if (nextPage < 1 || nextPage > journalsMeta.last_page) return;
    setJournalPage(nextPage);
    fetchJournals({
      page: nextPage,
      search: journalSearch,
      from: journalStartDate,
      to: journalEndDate,
    });
  };

  const journalTotalsOnPage = useMemo(() => {
    return journals.reduce(
      (acc, entry) => {
        (entry.lines || []).forEach((line) => {
          acc.debit += Number(line.debit || 0);
          acc.credit += Number(line.credit || 0);
        });
        return acc;
      },
      { debit: 0, credit: 0 }
    );
  }, [journals]);

  const activeDocMeta = REPORT_DOC_INFO[activeTab];
  const isCurrentTabLoading = loadingTab[activeTab];

  const periodLabel = useMemo(() => {
    if (activeTab === "balance_sheet") {
      return `Per Tanggal ${formatDateID(balanceSheet?.as_of_date || asOfDate)}`;
    }
    if (activeTab === "profit_loss") {
      return `Periode ${formatDateID(profitLoss?.period?.start_date || startDate)} s.d. ${formatDateID(profitLoss?.period?.end_date || endDate)}`;
    }
    if (journalStartDate || journalEndDate) {
      return `Periode ${journalStartDate ? formatDateID(journalStartDate) : "Awal"} s.d. ${journalEndDate ? formatDateID(journalEndDate) : "Sekarang"} (Hal. ${journalsMeta.current_page})`;
    }
    return `Seluruh Periode (Halaman ${journalsMeta.current_page} dari ${journalsMeta.last_page})`;
  }, [
    activeTab,
    balanceSheet,
    asOfDate,
    profitLoss,
    startDate,
    endDate,
    journalStartDate,
    journalEndDate,
    journalsMeta,
  ]);

  const documentNumber = useMemo(() => {
    const refDate =
      activeTab === "balance_sheet"
        ? balanceSheet?.as_of_date || asOfDate
        : activeTab === "profit_loss"
        ? profitLoss?.period?.end_date || endDate
        : defaultAsOf;
    return buildDocumentNumber(activeTab, refDate);
  }, [activeTab, balanceSheet, asOfDate, profitLoss, endDate, defaultAsOf]);

  const openingParagraph = useMemo(() => {
    if (activeTab === "balance_sheet") {
      return `Bersama dokumen ini disampaikan Laporan Posisi Keuangan (Neraca) usaha Yuni Counter Taiwan ${periodLabel}, yang merangkum komposisi Aktiva (Aset), Kewajiban (Liabilitas), dan Ekuitas Pemilik berdasarkan sistem akuntansi double-entry dalam satuan Dolar Baru Taiwan (NT$).`;
    }
    if (activeTab === "profit_loss") {
      return `Dokumen ini menyajikan ikhtisar Laporan Laba Rugi Yuni Counter Taiwan untuk ${periodLabel}, meliputi pendapatan usaha bersih, beban pokok penjualan (HPP), laba kotor, beban operasional terperinci, serta laba atau rugi bersih periode berjalan dalam satuan NT$.`;
    }
    return `Dokumen ini memuat catatan kronologis Buku Jurnal Umum Yuni Counter Taiwan (${periodLabel}) yang mencatat mutasi Debit dan Kredit pada setiap akun sebagai dasar penyusunan laporan keuangan resmi.`;
  }, [activeTab, periodLabel]);

  const closingNote = useMemo(() => {
    if (activeTab === "balance_sheet" && balanceSheet) {
      const statusText = balanceSheet.is_balanced
        ? "Persamaan akuntansi terverifikasi SEIMBANG (Total Aset sama dengan Total Kewajiban + Ekuitas)."
        : "Terdapat selisih keseimbangan neraca yang perlu ditinjau ulang pada jurnal penyesuaian.";
      return `Demikian Laporan Posisi Keuangan ini disusun sesuai data pencatatan aktual sistem ERP Yuni Counter untuk digunakan sebagaimana mestinya. ${statusText}`;
    }
    if (activeTab === "profit_loss" && profitLoss) {
      const grossM = formatPercent(profitLoss.gross_profit, profitLoss.revenue.net_revenue);
      const netM = formatPercent(profitLoss.net_profit, profitLoss.revenue.net_revenue);
      return `Demikian Laporan Laba Rugi periode ini disajikan secara akurat dengan capaian Margin Kotor ${grossM} dan Margin Bersih ${netM}. Seluruh angka dinyatakan dalam NT$ dan nilai dalam tanda kurung menandakan pengurang/defisit.`;
    }
    return `Demikian salinan Buku Jurnal Umum ini diterbitkan sesuai bukti transaksi tercatat di sistem ERP Yuni Counter Taiwan.`;
  }, [activeTab, balanceSheet, profitLoss]);

  const signDateLabel = `Taichung, ${formatDateID(defaultAsOf)}`;

  const buildExportPayload = (): DocumentExportPayload => ({
    tab: activeTab,
    documentNumber,
    periodLabel,
    openingParagraph,
    closingNote,
    generatedAt,
    signDateLabel,
    balanceSheet,
    profitLoss,
    journals,
  });

  const canExport =
    !isCurrentTabLoading &&
    ((activeTab === "balance_sheet" && Boolean(balanceSheet)) ||
      (activeTab === "profit_loss" && Boolean(profitLoss)) ||
      (activeTab === "journals" && journals.length > 0));

  const handleDownloadPdf = () => {
    if (!canExport) {
      toast.error(ta("laporan.toastExportUnavailable"));
      return;
    }
    setIsExporting("pdf");
    try {
      downloadFinancialReportPdf(buildExportPayload());
      toast.success(ta("laporan.toastPdfDownloaded"));
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, ta("laporan.toastPdfFailed")));
    } finally {
      setIsExporting(null);
    }
  };

  const handleDownloadDocx = async () => {
    if (!canExport) {
      toast.error(ta("laporan.toastExportUnavailable"));
      return;
    }
    setIsExporting("docx");
    try {
      await downloadFinancialReportDocx(buildExportPayload());
      toast.success(ta("laporan.toastWordDownloaded"));
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, ta("laporan.toastWordFailed")));
    } finally {
      setIsExporting(null);
    }
  };

  return (
    <div className="space-y-5 pb-12 print:space-y-0 print:pb-0">
      {/* Top Toolbar: Document Actions (Hidden on Print) */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 print:hidden">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            {ta("laporan.title")}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {ta("laporan.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefreshActive}
            disabled={isCurrentTabLoading}
            className="gap-1.5"
          >
            <RefreshCw
              className={`h-4 w-4 ${isCurrentTabLoading ? "animate-spin" : ""}`}
            />
            {ta("laporan.refreshBtn")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadDocx}
            disabled={!canExport || isExporting !== null}
            className="gap-1.5"
          >
            <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            {isExporting === "docx" ? ta("laporan.preparingWord") : ta("laporan.downloadWordBtn")}
          </Button>
          <Button
            size="sm"
            onClick={handleDownloadPdf}
            disabled={!canExport || isExporting !== null}
            className="gap-1.5"
          >
            <FileDown className="h-4 w-4" />
            {isExporting === "pdf" ? ta("laporan.preparingPdf") : ta("laporan.downloadPdfBtn")}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => window.print()}
            disabled={!canExport}
            className="gap-1.5"
          >
            <Printer className="h-4 w-4" />
            {ta("laporan.printBtn")}
          </Button>
        </div>
      </div>

      {/* Document Type Switcher & Filter Bar (Hidden on Print) */}
      <div className="rounded-xl border bg-card/60 p-4 space-y-4 print:hidden">
        <Tabs
          value={activeTab}
          onValueChange={(val) => setActiveTab(val as ReportTab)}
        >
          <TabsList className="h-auto p-1 flex-wrap justify-start gap-1">
            <TabsTrigger value="balance_sheet" className="gap-2 px-4 py-2">
              <Scale className="h-4 w-4" />
              {ta("laporan.tabBalanceSheet")}
            </TabsTrigger>
            <TabsTrigger value="profit_loss" className="gap-2 px-4 py-2">
              <FileText className="h-4 w-4" />
              {ta("laporan.tabProfitLoss")}
            </TabsTrigger>
            <TabsTrigger value="journals" className="gap-2 px-4 py-2">
              <BookOpen className="h-4 w-4" />
              {ta("laporan.tabJournals")}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="pt-2 border-t">
          {activeTab === "balance_sheet" && (
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="neraca-date"
                    className="text-xs font-medium text-muted-foreground flex items-center gap-1.5"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    {ta("laporan.neracaDateLabel")}
                  </Label>
                  <Input
                    id="neraca-date"
                    type="date"
                    value={asOfDate}
                    onChange={(e) => setAsOfDate(e.target.value)}
                    className="w-44 bg-background"
                  />
                </div>
                <Button
                  size="sm"
                  onClick={() => fetchBalanceSheet(asOfDate)}
                  disabled={loadingTab.balance_sheet}
                >
                  {ta("laporan.applyBtn")}
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground mr-1">
                  {ta("laporan.shortcutsLabel")}
                </span>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => applyNeracaPreset("today")}
                  disabled={loadingTab.balance_sheet}
                >
                  {ta("laporan.todayBtn")}
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => applyNeracaPreset("prev_month_end")}
                  disabled={loadingTab.balance_sheet}
                >
                  {ta("laporan.prevMonthEndBtn")}
                </Button>
              </div>
            </div>
          )}

          {activeTab === "profit_loss" && (
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="pl-start"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    {ta("laporan.fromDateLabel")}
                  </Label>
                  <Input
                    id="pl-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-44 bg-background"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label
                    htmlFor="pl-end"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    {ta("laporan.toDateLabel")}
                  </Label>
                  <Input
                    id="pl-end"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-44 bg-background"
                  />
                </div>
                <Button
                  size="sm"
                  onClick={() => fetchProfitLoss(startDate, endDate)}
                  disabled={loadingTab.profit_loss}
                >
                  {ta("laporan.applyBtn")}
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground mr-1">
                  {ta("laporan.quickPeriodLabel")}
                </span>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => applyProfitLossPreset("this_month")}
                  disabled={loadingTab.profit_loss}
                >
                  {ta("laporan.thisMonthBtn")}
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => applyProfitLossPreset("prev_month")}
                  disabled={loadingTab.profit_loss}
                >
                  {ta("laporan.prevMonthBtn")}
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => applyProfitLossPreset("this_year")}
                  disabled={loadingTab.profit_loss}
                >
                  {ta("laporan.thisYearBtn")}
                </Button>
              </div>
            </div>
          )}

          {activeTab === "journals" && (
            <form
              onSubmit={handleApplyJournalFilter}
              className="flex flex-col lg:flex-row lg:items-end justify-between gap-3"
            >
              <div className="flex flex-wrap items-end gap-3 flex-1">
                <div className="space-y-1.5 flex-1 min-w-[220px]">
                  <Label
                    htmlFor="journal-search"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    {ta("laporan.journalSearchLabel")}
                  </Label>
                  <div className="relative">
                    <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="journal-search"
                      placeholder={ta("laporan.journalSearchPh")}
                      value={journalSearch}
                      onChange={(e) => setJournalSearch(e.target.value)}
                      className="pl-9 bg-background"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label
                    htmlFor="journal-start"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    {ta("laporan.fromShortLabel")}
                  </Label>
                  <Input
                    id="journal-start"
                    type="date"
                    value={journalStartDate}
                    onChange={(e) => setJournalStartDate(e.target.value)}
                    className="w-40 bg-background"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label
                    htmlFor="journal-end"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    {ta("laporan.toShortLabel")}
                  </Label>
                  <Input
                    id="journal-end"
                    type="date"
                    value={journalEndDate}
                    onChange={(e) => setJournalEndDate(e.target.value)}
                    className="w-40 bg-background"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="submit"
                  size="sm"
                  disabled={loadingTab.journals}
                >
                  {ta("laporan.filterBtn")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleResetJournalFilter}
                  disabled={loadingTab.journals}
                >
                  {ta("laporan.resetBtn")}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Desk Backdrop & Crisp White A4 Paper Document Sheet */}
      <div className="rounded-2xl bg-zinc-200/75 dark:bg-zinc-900/90 border border-border/60 p-3 sm:p-6 md:p-10 print:p-0 print:bg-white print:border-none print:rounded-none">
        <article className="mx-auto w-full max-w-[210mm] bg-white text-zinc-900 shadow-[0_14px_45px_rgba(0,0,0,0.2)] border border-zinc-300 rounded-sm px-6 py-8 sm:px-12 sm:py-12 print:shadow-none print:border-none print:rounded-none print:p-0 print:max-w-none">
          {/* Kop Surat Resmi */}
          <header className="pb-4 border-b-[3px] border-double border-zinc-900">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-1.5 self-stretch rounded-full bg-[#E33038] print:bg-[#E33038]" />
                <div>
                  <h2 className="text-xl font-bold tracking-wide uppercase text-zinc-900">
                    YUNI COUNTER TAIWAN
                  </h2>
                  <p className="text-xs font-medium text-zinc-600">
                    Pusat Penjualan Gadget, Aksesoris &amp; Servis Resmi
                  </p>
                  <p className="text-xs text-zinc-600 mt-0.5">
                    First Square Lt. 3 Room 281 &amp; Room 330, Central District, Taichung City
                  </p>
                </div>
              </div>

              <div className="text-left sm:text-right text-xs text-zinc-600 space-y-1 shrink-0">
                <span className="inline-block font-mono text-[11px] font-bold px-2.5 py-0.5 rounded border border-zinc-400 bg-zinc-100 text-zinc-900">
                  {activeDocMeta.docCode}
                </span>
                <div>
                  Mata Uang:{" "}
                  <strong className="text-zinc-900">NTD (NT$)</strong>
                </div>
                <div>
                  Dicetak:{" "}
                  <span className="font-medium text-zinc-800">
                    {generatedAt ? formatDateTimeID(generatedAt) : "-"}
                  </span>
                </div>
              </div>
            </div>
          </header>

          {/* Judul Dokumen */}
          <div className="pt-6 pb-4 text-center space-y-1">
            <h3 className="text-base sm:text-lg font-bold tracking-wide uppercase underline underline-offset-4 decoration-zinc-400 text-zinc-900">
              {activeDocMeta.title}
            </h3>
            <p className="text-sm font-semibold text-zinc-700">{periodLabel}</p>
          </div>

          {/* Metadata Dokumen Formal (Nomor, Lampiran, Perihal) */}
          <div className="mb-4 text-xs sm:text-[13px] text-zinc-800 space-y-1 border-y border-zinc-200 py-3 bg-zinc-50/70 px-3">
            <div className="grid grid-cols-[120px_12px_1fr] items-baseline">
              <span className="font-semibold text-zinc-600">Nomor Dokumen</span>
              <span>:</span>
              <span className="font-mono font-semibold text-zinc-900">
                {documentNumber}
              </span>
            </div>
            <div className="grid grid-cols-[120px_12px_1fr] items-baseline">
              <span className="font-semibold text-zinc-600">Lampiran</span>
              <span>:</span>
              <span>1 (Satu) Berkas Rincian Keuangan</span>
            </div>
            <div className="grid grid-cols-[120px_12px_1fr] items-baseline">
              <span className="font-semibold text-zinc-600">Perihal</span>
              <span>:</span>
              <span className="font-medium text-zinc-900">
                {activeDocMeta.subtitle}
              </span>
            </div>
          </div>

          {/* Paragraf Pembuka Dokumen */}
          <p className="text-xs sm:text-[13px] leading-relaxed text-zinc-700 text-justify mb-5">
            {openingParagraph}
          </p>

          {/* Isi Tabel Dokumen */}
          {isCurrentTabLoading ? (
            <div className="py-20 text-center space-y-2 text-zinc-500 print:hidden">
              <RefreshCw className="h-6 w-6 animate-spin mx-auto" />
              <p className="text-sm">{ta("laporan.loadingDoc")}</p>
            </div>
          ) : (
            <div className="space-y-5">
              {activeTab === "balance_sheet" && (
                <BalanceSheetPaper
                  data={balanceSheet}
                  onRetry={() => fetchBalanceSheet(asOfDate)}
                />
              )}
              {activeTab === "profit_loss" && (
                <ProfitLossPaper
                  data={profitLoss}
                  onRetry={() => fetchProfitLoss(startDate, endDate)}
                />
              )}
              {activeTab === "journals" && (
                <JournalsPaper
                  journals={journals}
                  meta={journalsMeta}
                  totals={journalTotalsOnPage}
                  onPageChange={handlePageChange}
                />
              )}
            </div>
          )}

          {/* Penutup & Blok Tanda Tangan Dokumen */}
          <footer className="mt-8 pt-4 border-t border-zinc-300 break-inside-avoid space-y-6">
            <p className="text-xs sm:text-[13px] leading-relaxed text-zinc-700 text-justify">
              {closingNote}
            </p>

            <div className="grid grid-cols-2 gap-8 pt-2 text-center text-xs sm:text-[13px] text-zinc-800">
              <div className="space-y-16">
                <div>
                  <p className="text-zinc-600">Disusun Oleh,</p>
                  <p className="font-bold text-zinc-900">Admin / Keuangan</p>
                </div>
                <div className="mx-auto max-w-[200px] border-t border-zinc-800 pt-1.5 font-semibold text-zinc-900">
                  ( Nama &amp; Tanda Tangan )
                </div>
              </div>

              <div className="space-y-16">
                <div>
                  <p className="text-zinc-600">{signDateLabel}</p>
                  <p className="font-bold text-zinc-900">
                    Pemilik Usaha (Owner)
                  </p>
                </div>
                <div className="mx-auto max-w-[200px] border-t border-zinc-800 pt-1.5 font-semibold text-zinc-900">
                  ( Nama &amp; Tanda Tangan )
                </div>
              </div>
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Paper-styled Statement Components (Crisp Black/Zinc Ink on White Paper)    */
/* -------------------------------------------------------------------------- */

function PaperSectionRow({
  title,
  colSpan = 3,
}: {
  title: string;
  colSpan?: number;
}) {
  return (
    <tr className="bg-zinc-200/80 border-y border-zinc-400">
      <td
        colSpan={colSpan}
        className="py-2 px-3 text-xs font-bold uppercase tracking-wider text-zinc-900"
      >
        {title}
      </td>
    </tr>
  );
}

function PaperSubHeaderRow({
  title,
  colSpan = 3,
}: {
  title: string;
  colSpan?: number;
}) {
  return (
    <tr className="bg-zinc-100/80 border-b border-zinc-300">
      <td
        colSpan={colSpan}
        className="py-1.5 px-3 pl-5 text-xs font-semibold uppercase tracking-wide text-zinc-700"
      >
        {title}
      </td>
    </tr>
  );
}

function PaperAccountRow({
  code,
  name,
  amount,
  subtitle,
  deduction = false,
}: {
  code?: string;
  name: string;
  amount: number | string;
  subtitle?: string;
  deduction?: boolean;
}) {
  const numVal = Number(amount || 0);
  const isNegative = numVal < 0 || (deduction && numVal > 0);

  return (
    <tr className="border-b border-zinc-200">
      <td className="py-2 px-3 w-20 align-top font-mono text-xs text-zinc-600">
        {code || ""}
      </td>
      <td className="py-2 px-3 pl-5 align-top">
        <div className="text-[13px] text-zinc-900">{name}</div>
        {subtitle && <div className="text-[11px] text-zinc-500">{subtitle}</div>}
      </td>
      <td
        className={`py-2 px-3 text-right font-mono text-[13px] tabular-nums whitespace-nowrap align-top ${
          isNegative ? "text-rose-700" : "text-zinc-900"
        }`}
      >
        {formatAccountingTWD(amount, { deduction })}
      </td>
    </tr>
  );
}

function PaperTotalRow({
  label,
  amount,
  badgeText,
  variant = "subtotal",
}: {
  label: string;
  amount: number;
  badgeText?: string;
  variant?: "subtotal" | "grand";
}) {
  const isGrand = variant === "grand";
  return (
    <tr
      className={
        isGrand
          ? "bg-zinc-200/90 border-t-2 border-b-[3px] border-double border-zinc-900"
          : "bg-zinc-100 border-t border-b border-zinc-400"
      }
    >
      <td colSpan={2} className="py-2 px-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`text-[13px] text-zinc-900 ${
              isGrand ? "font-bold uppercase tracking-wide" : "font-semibold"
            }`}
          >
            {label}
          </span>
          {badgeText && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded border border-zinc-300 bg-white text-zinc-700">
              {badgeText}
            </span>
          )}
        </div>
      </td>
      <td
        className={`py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
          isGrand ? "text-sm font-bold" : "text-[13px] font-bold"
        } ${Number(amount) < 0 ? "text-rose-700" : "text-zinc-900"}`}
      >
        {formatAccountingTWD(amount)}
      </td>
    </tr>
  );
}

function BalanceSheetPaper({
  data,
  onRetry,
}: {
  data: BalanceSheetData | null;
  onRetry: () => void;
}) {
  const { ta } = useAdminI18n();
  const groupedAssets = useMemo(
    () => groupAssetAccounts(data?.assets?.accounts || []),
    [data?.assets?.accounts]
  );

  if (!data) {
    return (
      <div className="py-12 text-center space-y-3 border border-dashed border-zinc-300 rounded">
        <p className="text-sm text-zinc-600">
          {ta("laporan.balanceEmptyError")}
        </p>
        <Button variant="outline" size="sm" onClick={onRetry}>
          {ta("laporan.retryBtn")}
        </Button>
      </div>
    );
  }

  const diff = Number(data.assets.total) - Number(data.total_liabilities_and_equity);

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto print:overflow-visible">
        <table className="w-full text-sm border-collapse border border-zinc-400">
          <thead>
            <tr className="bg-zinc-900 text-white text-xs uppercase tracking-wider">
              <th className="py-2.5 px-3 text-left w-20">Kode</th>
              <th className="py-2.5 px-3 text-left">Uraian Pos &amp; Nama Akun</th>
              <th className="py-2.5 px-3 text-right w-40">Saldo (NTD)</th>
            </tr>
          </thead>
          <tbody>
            <PaperSectionRow title="I. AKTIVA (ASET)" />
            {groupedAssets.length === 0 ? (
              <tr>
                <td
                  colSpan={3}
                  className="py-5 px-3 text-center text-xs italic text-zinc-500 border-b border-zinc-200"
                >
                  Belum ada akun aset yang tercatat.
                </td>
              </tr>
            ) : (
              groupedAssets.map((group) => (
                <React.Fragment key={group.key}>
                  <PaperSubHeaderRow title={group.label} />
                  {group.accounts.map((acc) => (
                    <PaperAccountRow
                      key={acc.id}
                      code={acc.code}
                      name={acc.name}
                      amount={acc.balance}
                    />
                  ))}
                </React.Fragment>
              ))
            )}
            <PaperTotalRow
              label="TOTAL AKTIVA (ASET)"
              amount={data.assets.total}
              variant="grand"
            />

            <tr>
              <td colSpan={3} className="py-2 bg-white border-x border-white" />
            </tr>

            <PaperSectionRow title="II. PASIVA (KEWAJIBAN & EKUITAS)" />
            <PaperSubHeaderRow title="A. Kewajiban (Liabilitas)" />
            {data.liabilities.accounts.length === 0 ? (
              <PaperAccountRow
                code="-"
                name="Tidak ada saldo kewajiban aktif per tanggal pelaporan"
                amount={0}
              />
            ) : (
              data.liabilities.accounts.map((acc) => (
                <PaperAccountRow
                  key={acc.id}
                  code={acc.code}
                  name={acc.name}
                  amount={acc.balance}
                />
              ))
            )}
            <PaperTotalRow
              label="Total Kewajiban"
              amount={data.liabilities.total}
              variant="subtotal"
            />

            <PaperSubHeaderRow title="B. Ekuitas Pemilik (Modal)" />
            <PaperAccountRow
              code="3100"
              name="Modal Disetor Pemilik"
              amount={data.equity.paid_in_capital}
            />
            <PaperAccountRow
              code="3300"
              name="Laba Ditahan (Periode Sebelumnya)"
              amount={data.equity.retained_earnings}
            />
            <PaperAccountRow
              code="3999"
              name="Laba / Rugi Periode Berjalan"
              amount={data.equity.current_net_profit}
            />
            <PaperAccountRow
              code="3200"
              name="Prive / Penarikan Dana Pemilik"
              subtitle="Pengurang ekuitas usaha"
              amount={data.equity.drawings}
              deduction={Number(data.equity.drawings) > 0}
            />
            <PaperTotalRow
              label="Total Ekuitas"
              amount={data.equity.total}
              variant="subtotal"
            />

            <PaperTotalRow
              label="TOTAL KEWAJIBAN & EKUITAS"
              amount={data.total_liabilities_and_equity}
              variant="grand"
            />
          </tbody>
        </table>
      </div>

      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded border px-3.5 py-2.5 text-xs ${
          data.is_balanced
            ? "border-emerald-600/30 bg-emerald-50 text-emerald-900 print:border-zinc-400 print:bg-zinc-50 print:text-zinc-900"
            : "border-rose-600/30 bg-rose-50 text-rose-900 print:border-zinc-500 print:bg-zinc-100 print:text-zinc-900"
        }`}
      >
        <div className="flex items-center gap-2 font-medium">
          {data.is_balanced ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 print:text-zinc-900" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-700 print:text-zinc-900" />
          )}
          <span>
            {data.is_balanced
              ? "Verifikasi Neraca: SEIMBANG (Aktiva = Kewajiban + Ekuitas)"
              : `Terdapat selisih keseimbangan sebesar ${formatTWD(diff)}`}
          </span>
        </div>
        <span className="font-mono font-bold whitespace-nowrap">
          {formatTWD(data.assets.total)} = {formatTWD(data.total_liabilities_and_equity)}
        </span>
      </div>
    </div>
  );
}

function ProfitLossPaper({
  data,
  onRetry,
}: {
  data: ProfitLossData | null;
  onRetry: () => void;
}) {
  const { ta } = useAdminI18n();
  if (!data) {
    return (
      <div className="py-12 text-center space-y-3 border border-dashed border-zinc-300 rounded">
        <p className="text-sm text-zinc-600">
          {ta("laporan.pnlEmptyError")}
        </p>
        <Button variant="outline" size="sm" onClick={onRetry}>
          {ta("laporan.retryBtn")}
        </Button>
      </div>
    );
  }

  const grossMargin = formatPercent(data.gross_profit, data.revenue.net_revenue);
  const netMargin = formatPercent(data.net_profit, data.revenue.net_revenue);
  const isNetProfit = Number(data.net_profit) >= 0;

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto print:overflow-visible">
        <table className="w-full text-sm border-collapse border border-zinc-400">
          <thead>
            <tr className="bg-zinc-900 text-white text-xs uppercase tracking-wider">
              <th className="py-2.5 px-3 text-left w-20">Kode</th>
              <th className="py-2.5 px-3 text-left">Uraian Pos Pendapatan &amp; Beban</th>
              <th className="py-2.5 px-3 text-right w-40">Nominal (NTD)</th>
            </tr>
          </thead>
          <tbody>
            <PaperSectionRow title="I. PENDAPATAN USAHA" />
            <PaperAccountRow
              code="4100"
              name="Penjualan Produk & Unit"
              amount={data.revenue.sales}
            />
            <PaperAccountRow
              code="4200"
              name="Pendapatan Jasa & Biaya Admin Cicilan"
              amount={data.revenue.installment_fees}
            />
            <PaperAccountRow
              code="4004"
              name="Pendapatan Jasa Servis Unit HP"
              amount={data.revenue.service_revenue ?? 0}
            />
            <PaperAccountRow
              code="4900"
              name="Potongan, Diskon & Retur Penjualan"
              amount={data.revenue.discounts_and_returns}
              deduction={Number(data.revenue.discounts_and_returns) > 0}
            />
            <PaperTotalRow
              label="Penjualan Bersih (Net Revenue)"
              amount={data.revenue.net_revenue}
              variant="subtotal"
            />

            <PaperSectionRow title="II. HARGA POKOK PENJUALAN (HPP)" />
            <PaperAccountRow
              code="5100"
              name="Beban Pokok Penjualan Unit & Barang"
              amount={data.cogs}
              deduction={Number(data.cogs) > 0}
            />
            <PaperTotalRow
              label="LABA KOTOR (GROSS PROFIT)"
              amount={data.gross_profit}
              badgeText={`Margin Kotor: ${grossMargin}`}
              variant="subtotal"
            />

            <PaperSectionRow title="III. BEBAN OPERASIONAL USAHA" />
            {data.expenses.length === 0 ? (
              <PaperAccountRow
                code="-"
                name="Tidak ada beban operasional tercatat pada rentang periode ini"
                amount={0}
              />
            ) : (
              data.expenses.map((exp) => (
                <PaperAccountRow
                  key={exp.id}
                  code={exp.code}
                  name={exp.name}
                  amount={exp.balance}
                />
              ))
            )}
            <PaperTotalRow
              label="Total Beban Operasional"
              amount={data.total_expenses}
              variant="subtotal"
            />

            <PaperTotalRow
              label={
                isNetProfit
                  ? "LABA BERSIH USAHA (NET PROFIT)"
                  : "RUGI BERSIH USAHA (NET LOSS)"
              }
              amount={data.net_profit}
              badgeText={`Margin Bersih: ${netMargin}`}
              variant="grand"
            />
          </tbody>
        </table>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded border border-zinc-300 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-800">
        <div className="flex items-center gap-2 font-medium">
          {isNetProfit ? (
            <TrendingUp className="h-4 w-4 text-emerald-700 print:text-zinc-900 shrink-0" />
          ) : (
            <TrendingDown className="h-4 w-4 text-rose-700 print:text-zinc-900 shrink-0" />
          )}
          <span>
            {isNetProfit
              ? "Kinerja periode mencatat Laba Bersih usaha."
              : "Kinerja periode mencatat Rugi Bersih (beban melebihi laba kotor)."}
          </span>
        </div>
        <span className="font-mono font-bold whitespace-nowrap">
          Margin Kotor {grossMargin} &bull; Margin Bersih {netMargin}
        </span>
      </div>
    </div>
  );
}

function JournalsPaper({
  journals,
  meta,
  totals,
  onPageChange,
}: {
  journals: JournalEntryItem[];
  meta: JournalPaginationMeta;
  totals: { debit: number; credit: number };
  onPageChange: (page: number) => void;
}) {
  const { ta } = useAdminI18n();
  if (journals.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-zinc-600 border border-dashed border-zinc-300 rounded">
        {ta("laporan.journalsEmpty")}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto print:overflow-visible">
        <table className="w-full text-sm border-collapse border border-zinc-400">
          <thead>
            <tr className="bg-zinc-900 text-white text-xs uppercase tracking-wider">
              <th className="py-2.5 px-3 text-left w-20">Kode</th>
              <th className="py-2.5 px-3 text-left">Nama Akun &amp; Keterangan</th>
              <th className="py-2.5 px-3 text-right w-32">Debit (NTD)</th>
              <th className="py-2.5 px-3 text-right w-32">Kredit (NTD)</th>
            </tr>
          </thead>

          {journals.map((entry) => {
            const lines = entry.lines || [];
            const entryDebit = lines.reduce((sum, l) => sum + Number(l.debit || 0), 0);
            const entryCredit = lines.reduce((sum, l) => sum + Number(l.credit || 0), 0);

            return (
              <tbody key={entry.id} className="break-inside-avoid">
                <tr className="bg-zinc-100 border-y border-zinc-300">
                  <td colSpan={4} className="py-2 px-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold px-2 py-0.5 rounded bg-white border border-zinc-300 text-zinc-900">
                          {entry.entry_number}
                        </span>
                        <span className="font-semibold text-zinc-700">
                          {formatDateID(entry.entry_date)}
                        </span>
                        <span className="font-medium text-zinc-900">
                          — {entry.description}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-zinc-600 whitespace-nowrap">
                        Mutasi: {formatTWD(entryDebit)}
                      </span>
                    </div>
                  </td>
                </tr>

                {lines.map((line) => {
                  const debit = Number(line.debit || 0);
                  const credit = Number(line.credit || 0);
                  const isCreditOnly = debit === 0 && credit > 0;

                  return (
                    <tr key={line.id} className="border-b border-zinc-200">
                      <td className="py-2 px-3 font-mono text-xs text-zinc-600 align-top">
                        {line.account?.code || "-"}
                      </td>
                      <td
                        className={`py-2 px-3 align-top ${
                          isCreditOnly ? "pl-8" : "pl-3"
                        }`}
                      >
                        <div className="text-[13px] font-medium text-zinc-900">
                          {line.account?.name || "Akun"}
                        </div>
                        {line.memo && line.memo !== entry.description && (
                          <div className="text-[11px] text-zinc-500">{line.memo}</div>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-[13px] tabular-nums whitespace-nowrap align-top text-zinc-900">
                        {debit > 0 ? formatTWD(debit) : "-"}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-[13px] tabular-nums whitespace-nowrap align-top text-zinc-900">
                        {credit > 0 ? formatTWD(credit) : "-"}
                      </td>
                    </tr>
                  );
                })}

                {Math.abs(entryDebit - entryCredit) >= 0.01 && (
                  <tr className="bg-rose-50 text-rose-800 border-b border-rose-200">
                    <td colSpan={2} className="py-1 px-3 text-xs font-medium">
                      Peringatan: Entri jurnal tidak seimbang
                    </td>
                    <td className="py-1 px-3 text-right font-mono text-xs">
                      {formatTWD(entryDebit)}
                    </td>
                    <td className="py-1 px-3 text-right font-mono text-xs">
                      {formatTWD(entryCredit)}
                    </td>
                  </tr>
                )}
              </tbody>
            );
          })}

          <tfoot>
            <tr className="bg-zinc-200/90 border-t-2 border-b-[3px] border-double border-zinc-900">
              <td
                colSpan={2}
                className="py-2.5 px-3 text-[13px] font-bold uppercase tracking-wide text-zinc-900"
              >
                TOTAL DEBIT &amp; KREDIT (HALAMAN INI)
              </td>
              <td className="py-2.5 px-3 text-right font-mono text-[13px] font-bold tabular-nums whitespace-nowrap text-zinc-900">
                {formatTWD(totals.debit)}
              </td>
              <td className="py-2.5 px-3 text-right font-mono text-[13px] font-bold tabular-nums whitespace-nowrap text-zinc-900">
                {formatTWD(totals.credit)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Pagination Bar (Hidden on Print) */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1 text-xs text-zinc-600 print:hidden">
        <span>
          {ta("laporan.journalsPageInfo", {
            count: journals.length,
            total: meta.total,
            current: meta.current_page,
            last: meta.last_page,
          })}
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(meta.current_page - 1)}
            disabled={meta.current_page <= 1}
            className="gap-1 bg-white text-zinc-900 border-zinc-300 hover:bg-zinc-100"
          >
            <ChevronLeft className="h-4 w-4" />
            {ta("laporan.prevBtn")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(meta.current_page + 1)}
            disabled={meta.current_page >= meta.last_page}
            className="gap-1 bg-white text-zinc-900 border-zinc-300 hover:bg-zinc-100"
          >
            {ta("laporan.nextBtn")}
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
