// @ts-nocheck
"use client";

import { useState } from "react";
import useSWR from "swr";
import { swrFetcher, fetchApi } from "@/lib/api";
import { AccountBalance, PaginatedResponse, ProductUnit } from "@/types/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  BarChart3,
  Calendar,
  Loader2,
  Package,
  ReceiptText,
  RotateCcw,
  ShoppingCart,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { formatTWD } from "@/components/shared/ProductCard";
import { InvoiceReceiptDialog, ReceiptSaleData } from "@/components/admin/InvoiceReceiptDialog";
import { TablePagination, extractPaginationMeta } from "@/components/admin/TablePagination";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { useActionLock } from "@/hooks/useActionLock";
import { toLocalDateInput } from "@/lib/date";
import { useAdminI18n } from "@/hooks/useAdminI18n";

type DatePreset = "all" | "today" | "7d" | "month" | "last_month" | "custom";

interface SalesSummary {
  completed_count: number;
  refunded_count: number;
  total_revenue: number;
  total_cogs: number;
  gross_profit: number;
  total_paid: number;
  total_trade_in_payout?: number;
  total_discount: number;
  refunded_amount: number;
  profit_margin: number;
}

type SalesApiResponse = PaginatedResponse<any> & {
  summary?: SalesSummary;
};

export default function PenjualanPage() {
  const { ta, fmtDateTime, branchLabel, accountName } = useAdminI18n();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("all");
  const [paymentTypeFilter, setPaymentTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const queryParams = new URLSearchParams({
    page: String(page),
    per_page: String(perPage),
    branch: branchFilter,
    payment_type: paymentTypeFilter,
    status: statusFilter,
  });
  if (search.trim()) queryParams.set("search", search.trim());
  if (startDate) queryParams.set("start_date", startDate);
  if (endDate) queryParams.set("end_date", endDate);

  const { data: salesRes, isLoading, mutate } = useSWR<SalesApiResponse>(
    `/admin/sales?${queryParams.toString()}`,
    swrFetcher
  );
  const { data: accountsRes, mutate: mutateAccounts } = useSWR<{ data: AccountBalance[] }>("/admin/accounts", swrFetcher);
  const { data: unitsRes, mutate: mutateUnits } = useSWR<PaginatedResponse<ProductUnit>>("/admin/units?status=available&per_page=100", swrFetcher);

  const sales = salesRes?.data || [];
  const meta = extractPaginationMeta(salesRes, perPage);
  const summary: SalesSummary = salesRes?.summary || {
    completed_count: 0,
    refunded_count: 0,
    total_revenue: 0,
    total_cogs: 0,
    gross_profit: 0,
    total_paid: 0,
    total_discount: 0,
    refunded_amount: 0,
    profit_margin: 0,
  };
  const paymentAccounts = (accountsRes?.data || []).filter((a) => ["cash", "bank", "ewallet"].includes(a.subtype || ""));
  const replacementUnits = unitsRes?.data || [];

  const applyDatePreset = (preset: Exclude<DatePreset, "custom">) => {
    const now = new Date();
    const todayStr = toLocalDateInput(now);
    setDatePreset(preset);
    setPage(1);

    if (preset === "all") {
      setStartDate("");
      setEndDate("");
    } else if (preset === "today") {
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === "7d") {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      setStartDate(toLocalDateInput(start));
      setEndDate(todayStr);
    } else if (preset === "month") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(toLocalDateInput(start));
      setEndDate(todayStr);
    } else if (preset === "last_month") {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      setStartDate(toLocalDateInput(start));
      setEndDate(toLocalDateInput(end));
    }
  };

  const resetAllFilters = () => {
    setSearch("");
    setBranchFilter("all");
    setPaymentTypeFilter("all");
    setStatusFilter("all");
    setDatePreset("all");
    setStartDate("");
    setEndDate("");
    setPage(1);
  };

  const hasActiveFilter =
    search !== "" ||
    branchFilter !== "all" ||
    paymentTypeFilter !== "all" ||
    statusFilter !== "all" ||
    startDate !== "" ||
    endDate !== "";

  const [receiptSale, setReceiptSale] = useState<ReceiptSaleData | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const [returnOpen, setReturnOpen] = useState(false);
  const [selectedSale, setSelectedSale] = useState<any>(null);
  const [selectedItemIds, setSelectedItemIds] = useState<number[]>([]);
  const [returnType, setReturnType] = useState<"refund" | "exchange">("refund");
  const [reason, setReason] = useState("");
  const [refundAmount, setRefundAmount] = useState("");
  const [accountId, setAccountId] = useState("");
  const [replacementUnitId, setReplacementUnitId] = useState("");
  const [restock, setRestock] = useState(true);
  const { run, isLocked } = useActionLock();
  const isReturning = isLocked("submit-return");

  const openReceipt = async (saleId: number) => {
    await run(
      async () => {
        try {
          const res = await fetchApi(`/admin/sales/${saleId}`, { requireAuth: true });
          setReceiptSale(res.data);
          setReceiptOpen(true);
        } catch (e: any) {
          toast.error(ta("penjualan.toastReceiptFailed"), { description: e.message });
        }
      },
      { key: `receipt-${saleId}` }
    );
  };

  const getRefundedItemIds = (sale: any): Set<number> =>
    new Set(
      (sale?.returns || [])
        .filter((r: any) => r.return_type === "refund" && r.sale_item_id)
        .map((r: any) => Number(r.sale_item_id))
    );

  const getReturnableItems = (sale: any): any[] => {
    const refundedIds = getRefundedItemIds(sale);
    return (sale?.items || []).filter((it: any) => !refundedIds.has(Number(it.id)));
  };

  const getSaleRefundedTotal = (sale: any): number =>
    (sale?.returns || [])
      .filter((r: any) => r.return_type === "refund")
      .reduce((sum: number, r: any) => sum + Number(r.refund_amount || 0), 0);

  const computeRefundTotalForIds = (sale: any, ids: number[]): number =>
    (sale?.items || [])
      .filter((it: any) => ids.includes(Number(it.id)))
      .reduce((sum: number, it: any) => sum + Number(it.subtotal || 0), 0);

  const openReturnModal = (sale: any) => {
    setSelectedSale(sale);
    const returnable = getReturnableItems(sale);
    const firstItem = returnable[0] || sale.items?.[0];
    const initialIds = firstItem ? [Number(firstItem.id)] : [];
    setSelectedItemIds(initialIds);
    setRefundAmount(String(computeRefundTotalForIds(sale, initialIds)));
    setReturnType("refund");
    setReason("");
    setRestock(true);
    setAccountId(paymentAccounts[0]?.id ? String(paymentAccounts[0].id) : "");
    const branchUnits = replacementUnits.filter((u) => !sale.branch || u.branch === sale.branch);
    setReplacementUnitId(branchUnits[0]?.id ? String(branchUnits[0].id) : "");
    setReturnOpen(true);
  };

  const updateSelectedItems = (nextIds: number[]) => {
    setSelectedItemIds(nextIds);
    setRefundAmount(String(computeRefundTotalForIds(selectedSale, nextIds)));
    const selected = (selectedSale?.items || []).filter((it: any) => nextIds.includes(Number(it.id)));
    if (selected.length !== 1 || !selected[0]?.product_unit_id) {
      setReturnType("refund");
    }
  };

  const toggleReturnItem = (itemId: number) => {
    const exists = selectedItemIds.includes(itemId);
    const nextIds = exists
      ? selectedItemIds.filter((id) => id !== itemId)
      : [...selectedItemIds, itemId];
    updateSelectedItems(nextIds);
  };

  const submitReturn = async () => {
    if (!selectedSale || selectedItemIds.length === 0 || !reason) {
      toast.error(ta("penjualan.toastReturnValidation"));
      return;
    }
    await run(
      async () => {
        try {
          await fetchApi(`/admin/sales/${selectedSale.id}/return`, {
            method: "POST",
            requireAuth: true,
            body: JSON.stringify({
              sale_item_ids: selectedItemIds,
              return_type: returnType,
              reason,
              restock,
              refund_amount: returnType === "refund" ? Number(refundAmount || 0) : 0,
              account_id: accountId ? Number(accountId) : null,
              replacement_unit_id: returnType === "exchange" && replacementUnitId ? Number(replacementUnitId) : null,
            }),
          });
          toast.success(ta("penjualan.toastReturnSuccess"));
          setReturnOpen(false);
          await Promise.all([mutate(), mutateAccounts(), mutateUnits()]);
        } catch (e: any) {
          toast.error(ta("penjualan.toastReturnFailed"), { description: e.message });
        }
      },
      { key: "submit-return" }
    );
  };

  const saleStatusLabel = (status: string) => {
    if (status === "completed") return ta("common.completed");
    if (status === "partial_refund") return ta("penjualan.partialRefundBadge");
    if (status === "refunded") return ta("penjualan.refundedBadge");
    return status;
  };

  const paymentMethodLabel = (method: string) => {
    if (method === "cash") return ta("common.cash");
    if (method === "transfer") return ta("common.transfer");
    if (method === "linepay") return ta("common.linepay");
    if (method === "mixed") return ta("common.mixed");
    return method;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{ta("penjualan.title")}</h1>
          <p className="text-muted-foreground mt-1">
            {ta("penjualan.subtitle")}
          </p>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading && !salesRes ? (
          Array(4)
            .fill(0)
            .map((_, i) => (
              <Card key={i}>
                <CardHeader className="pb-2">
                  <Skeleton className="h-4 w-28" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-7 w-32 mb-2" />
                  <Skeleton className="h-3 w-40" />
                </CardContent>
              </Card>
            ))
        ) : (
          <>
            <Card data-tour="penjualan-kpi-revenue">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-xs font-medium text-muted-foreground">{ta("penjualan.kpiRevenueTitle")}</CardTitle>
                <ShoppingCart className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatTWD(summary.total_revenue)}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  {ta("penjualan.kpiRevenueCompleted", { count: summary.completed_count })}
                  {summary.total_discount > 0 ? ta("penjualan.kpiRevenueDiscount", { amount: formatTWD(summary.total_discount) }) : ""}
                </p>
              </CardContent>
            </Card>

            <Card data-tour="penjualan-kpi-cogs">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-xs font-medium text-muted-foreground">{ta("penjualan.kpiCogsTitle")}</CardTitle>
                <Package className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatTWD(summary.total_cogs)}</div>
                <p className="text-xs text-muted-foreground mt-1">{ta("penjualan.kpiCogsDesc")}</p>
              </CardContent>
            </Card>

            <Card data-tour="penjualan-kpi-profit">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-xs font-medium text-muted-foreground">{ta("penjualan.kpiProfitTitle")}</CardTitle>
                <TrendingUp className="h-4 w-4 text-emerald-500" />
              </CardHeader>
              <CardContent>
                <div
                  className={`text-2xl font-bold ${
                    summary.gross_profit >= 0 ? "text-emerald-500" : "text-rose-500"
                  }`}
                >
                  {formatTWD(summary.gross_profit)}
                </div>
                <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                  <BarChart3 className="h-3 w-3" />
                  <span>{ta("penjualan.kpiProfitMargin", { margin: summary.profit_margin })}</span>
                </p>
              </CardContent>
            </Card>

            <Card data-tour="penjualan-kpi-cashflow">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-xs font-medium text-muted-foreground">{ta("penjualan.kpiCashflowTitle")}</CardTitle>
                <Wallet className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatTWD(summary.total_paid)}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  {summary.refunded_count > 0
                    ? ta("penjualan.kpiRefundCount", { count: summary.refunded_count, amount: formatTWD(summary.refunded_amount) })
                    : ta("penjualan.kpiNoRefund")}
                  {(summary.total_trade_in_payout ?? 0) > 0
                    ? ta("penjualan.kpiDowngradeOut", { amount: formatTWD(summary.total_trade_in_payout ?? 0) })
                    : ""}
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Filter Rentang Waktu & Pencarian */}
      <div className="rounded-xl border bg-card p-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-2" data-tour="penjualan-filter-period">
          <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mr-1">
            <Calendar className="h-3.5 w-3.5" />
            {ta("penjualan.periodLabel")}
          </span>
          {[
            { id: "all", label: ta("penjualan.presetAll") },
            { id: "today", label: ta("penjualan.presetToday") },
            { id: "7d", label: ta("penjualan.preset7d") },
            { id: "month", label: ta("penjualan.presetMonth") },
            { id: "last_month", label: ta("penjualan.presetLastMonth") },
          ].map((item) => (
            <Button
              key={item.id}
              type="button"
              size="sm"
              variant={datePreset === item.id ? "default" : "outline"}
              className="h-7 text-xs px-2.5"
              onClick={() => applyDatePreset(item.id as Exclude<DatePreset, "custom">)}
            >
              {item.label}
            </Button>
          ))}

          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">{ta("penjualan.fromDate")}</span>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setDatePreset("custom");
                  setPage(1);
                }}
                className="h-8 w-36 text-xs bg-background"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">{ta("penjualan.toDate")}</span>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setDatePreset("custom");
                  setPage(1);
                }}
                className="h-8 w-36 text-xs bg-background"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2" data-tour="penjualan-filter-controls">
          <Input
            placeholder={ta("penjualan.searchPlaceholder")}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="max-w-xs bg-background"
          />
          <div className="w-40">
            <SearchableSelect
              value={branchFilter}
              searchable={false}
              onValueChange={(v) => {
                setBranchFilter(v);
                setPage(1);
              }}
              options={[
                { value: "all", label: ta("common.allBranches") },
                { value: "room330", label: ta("common.room330") },
                { value: "room281", label: ta("common.room281") },
              ]}
            />
          </div>
          <div className="w-40">
            <SearchableSelect
              value={paymentTypeFilter}
              searchable={false}
              onValueChange={(v) => {
                setPaymentTypeFilter(v);
                setPage(1);
              }}
              options={[
                { value: "all", label: ta("penjualan.allPaymentTypes") },
                { value: "full", label: ta("common.full") },
                { value: "installment", label: ta("common.installment") },
              ]}
            />
          </div>
          <div className="w-40">
            <SearchableSelect
              value={statusFilter}
              searchable={false}
              onValueChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
              options={[
                { value: "all", label: ta("penjualan.allStatuses") },
                { value: "completed", label: ta("penjualan.statusCompletedOpt") },
                { value: "partial_refund", label: ta("penjualan.statusPartialRefundOpt") },
                { value: "refunded", label: ta("penjualan.statusRefundedOpt") },
              ]}
            />
          </div>
          {hasActiveFilter && (
            <Button type="button" variant="ghost" size="sm" onClick={resetAllFilters} className="text-xs">
              <X className="h-3.5 w-3.5 mr-1" /> {ta("common.reset")}
            </Button>
          )}
        </div>
      </div>

      <div className="rounded-xl border bg-card overflow-hidden" data-tour="penjualan-table">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{ta("penjualan.colInvoice")}</TableHead>
              <TableHead>{ta("penjualan.colDateBranch")}</TableHead>
              <TableHead>{ta("penjualan.colCustomer")}</TableHead>
              <TableHead>{ta("penjualan.colTotalSale")}</TableHead>
              <TableHead>{ta("penjualan.colCogsProfit")}</TableHead>
              <TableHead>{ta("penjualan.colPayment")}</TableHead>
              <TableHead>{ta("penjualan.colStatus")}</TableHead>
              <TableHead className="text-right" data-tour={sales.length === 0 ? "penjualan-row-actions" : undefined}>{ta("penjualan.colActions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={8} className="h-24 text-center">
                  <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
                </TableCell>
              </TableRow>
            ) : sales.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                  {ta("penjualan.emptyTable")}
                </TableCell>
              </TableRow>
            ) : (
              sales.map((sale, idx) => (
              <TableRow key={sale.id}>
                <TableCell className="font-mono text-xs font-medium">{sale.invoice_number}</TableCell>
                <TableCell className="text-xs">
                  <p>{fmtDateTime(sale.sale_date)}</p>
                  <span className="uppercase text-muted-foreground">{branchLabel(sale.branch)}</span>
                </TableCell>
                <TableCell className="text-xs">{sale.customer?.name || ta("penjualan.walkIn")}</TableCell>
                <TableCell className="font-semibold">
                  <p>{formatTWD(sale.total_amount)}</p>
                  {getSaleRefundedTotal(sale) > 0 && (
                    <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                      {ta("penjualan.returnLabel", { amount: formatTWD(getSaleRefundedTotal(sale)) })}
                    </p>
                  )}
                </TableCell>
                <TableCell className="text-xs">
                  {(() => {
                    const netCogs = Number(sale.net_total_cogs ?? sale.total_cogs);
                    const netProfit = Number(sale.net_gross_profit ?? sale.gross_profit);
                    return (
                      <>
                        <p className="text-muted-foreground">{ta("penjualan.cogsLabel", { amount: formatTWD(netCogs) })}</p>
                        <p
                          className={`font-semibold ${
                            netProfit > 0
                              ? "text-green-600 dark:text-green-400"
                              : netProfit < 0
                                ? "text-red-500"
                                : "text-muted-foreground"
                          }`}
                        >
                          {ta("penjualan.profitLabel", { amount: formatTWD(netProfit) })}
                        </p>
                      </>
                    );
                  })()}
                </TableCell>
                <TableCell className="text-xs">
                  <Badge variant="outline">
                    {sale.payment_type === "installment"
                      ? ta("penjualan.installmentBadge")
                      : paymentMethodLabel(sale.payment_method)}
                  </Badge>
                  {Number(sale.trade_in_payout || 0) > 0 && (
                    <p className="text-[11px] text-amber-500 font-medium mt-1">
                      {ta("penjualan.downgradeBadge", { amount: formatTWD(sale.trade_in_payout) })}
                    </p>
                  )}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={
                      sale.status === "completed"
                        ? "secondary"
                        : sale.status === "partial_refund"
                          ? "outline"
                          : "destructive"
                    }
                    className={
                      sale.status === "partial_refund"
                        ? "border-amber-500/50 text-amber-600 dark:text-amber-400 bg-amber-500/10"
                        : undefined
                    }
                  >
                    {saleStatusLabel(sale.status)}
                  </Badge>
                </TableCell>
                <TableCell className="text-right space-x-1" data-tour={idx === 0 ? "penjualan-row-actions" : undefined}>
                  <Button variant="ghost" size="sm" disabled={isLocked(`receipt-${sale.id}`)} onClick={() => openReceipt(sale.id)}>
                    {isLocked(`receipt-${sale.id}`) ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <ReceiptText className="w-4 h-4 mr-1" />} {ta("penjualan.receiptBtn")}
                  </Button>
                  {(sale.status === "completed" || sale.status === "partial_refund") && getReturnableItems(sale).length > 0 && (
                    <Button variant="ghost" size="sm" className="text-orange-500" onClick={() => openReturnModal(sale)}>
                      <RotateCcw className="w-4 h-4 mr-1" /> {ta("penjualan.returnBtn")}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))
            )}
          </TableBody>
        </Table>
      </div>

      <div data-tour="penjualan-pagination">
        <TablePagination
          meta={meta}
          perPage={perPage}
          itemLabel={ta("penjualan.paginationLabel")}
          isLoading={isLoading}
          onPageChange={setPage}
          onPerPageChange={(next) => {
            setPerPage(next);
            setPage(1);
          }}
        />
      </div>

      <Dialog open={returnOpen} onOpenChange={setReturnOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{ta("penjualan.returnModalTitle", { invoice: selectedSale?.invoice_number || "-" })}</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2 text-sm">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label>{ta("penjualan.returnItemsLabel", { count: selectedItemIds.length })}</Label>
                {getReturnableItems(selectedSale).length > 1 && (
                  <button
                    type="button"
                    className="text-xs font-medium text-primary hover:underline"
                    onClick={() => {
                      const returnable = getReturnableItems(selectedSale);
                      const allSelected = selectedItemIds.length === returnable.length;
                      updateSelectedItems(
                        allSelected
                          ? [Number(returnable[0].id)]
                          : returnable.map((it: any) => Number(it.id))
                      );
                    }}
                  >
                    {selectedItemIds.length === getReturnableItems(selectedSale).length
                      ? ta("penjualan.selectOneOnly")
                      : ta("penjualan.selectAllItems", { count: getReturnableItems(selectedSale).length })}
                  </button>
                )}
              </div>
              <div className="rounded-lg border divide-y max-h-48 overflow-y-auto bg-background">
                {getReturnableItems(selectedSale).map((it: any) => {
                  const idNum = Number(it.id);
                  const checked = selectedItemIds.includes(idNum);
                  return (
                    <label
                      key={idNum}
                      className={`flex items-center justify-between gap-3 px-3 py-2 cursor-pointer transition-colors hover:bg-muted/50 ${
                        checked ? "bg-muted/40" : ""
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
                          checked={checked}
                          onChange={() => toggleReturnItem(idNum)}
                        />
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">{it.product?.name || "Item"}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {it.product_unit?.imei_1
                              ? `IMEI: ${it.product_unit.imei_1}`
                              : ta("penjualan.nonImeiQty", { qty: it.qty ?? 1 })}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold shrink-0">{formatTWD(it.subtotal)}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="space-y-1">
              <Label>{ta("penjualan.returnTypeLabel")}</Label>
              <SearchableSelect
                value={returnType}
                searchable={false}
                onValueChange={(val) => setReturnType(val as any)}
                options={
                  selectedItemIds.length === 1 &&
                  (selectedSale?.items || []).find((it: any) => Number(it.id) === selectedItemIds[0])?.product_unit_id
                    ? [
                        { value: "refund", label: ta("penjualan.returnTypeRefund") },
                        { value: "exchange", label: ta("penjualan.returnTypeExchange") },
                      ]
                    : [{ value: "refund", label: ta("penjualan.returnTypeRefund") }]
                }
              />
              {selectedItemIds.length > 1 && (
                <p className="text-[11px] text-muted-foreground">
                  {ta("penjualan.exchangeHint")}
                </p>
              )}
            </div>
            {returnType === "refund" ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1"><Label>{ta("penjualan.refundAmountLabel")}</Label><Input type="number" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} /></div>
                <div className="space-y-1">
                  <Label>{ta("penjualan.refundAccountLabel")}</Label>
                  <SearchableSelect
                    value={accountId}
                    searchPlaceholder={ta("kasir.accountSearch")}
                    onValueChange={setAccountId}
                    options={paymentAccounts.map((a) => ({
                      value: String(a.id),
                      label: accountName(a),
                      badge: formatTWD(a.balance),
                    }))}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                <Label>{ta("penjualan.replacementUnitLabel", { branch: branchLabel(selectedSale?.branch) })}</Label>
                <SearchableSelect
                  value={replacementUnitId}
                  placeholder={ta("penjualan.replacementPlaceholder")}
                  searchPlaceholder={ta("penjualan.replacementSearch")}
                  onValueChange={setReplacementUnitId}
                  options={replacementUnits
                    .filter((u) => !selectedSale?.branch || u.branch === selectedSale.branch)
                    .map((u) => ({
                      value: String(u.id),
                      label: u.product?.name || "Unit",
                      badge: branchLabel(u.branch),
                      description: `IMEI: ${u.imei_1 || u.serial_number || "-"}`,
                      keywords: `${u.product?.name || ""} ${u.imei_1 || ""} ${u.serial_number || ""}`,
                    }))}
                />
              </div>
            )}
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
              <span>{ta("penjualan.restockCheckbox")}</span>
            </label>
            <div className="space-y-1"><Label>{ta("penjualan.reasonLabel")}</Label><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={ta("penjualan.reasonPlaceholder")} /></div>
            <div className="flex justify-end">
              <Button onClick={submitReturn} disabled={isReturning}>
                {isReturning && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                {ta("penjualan.confirmReturnBtn")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <InvoiceReceiptDialog sale={receiptSale} open={receiptOpen} onOpenChange={setReceiptOpen} />
    </div>
  );
}
