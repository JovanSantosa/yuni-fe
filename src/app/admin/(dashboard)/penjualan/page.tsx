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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ReceiptText, RotateCcw, Loader2 } from "lucide-react";
import { formatTWD } from "@/components/shared/ProductCard";
import { InvoiceReceiptDialog, ReceiptSaleData } from "@/components/admin/InvoiceReceiptDialog";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { useActionLock } from "@/hooks/useActionLock";
import { formatDateTimeID } from "@/lib/date";

export default function PenjualanPage() {
  const [search, setSearch] = useState("");
  const { data: salesRes, mutate } = useSWR<PaginatedResponse<any>>(
    `/admin/sales${search ? `?search=${encodeURIComponent(search)}` : ""}`,
    swrFetcher
  );
  const { data: accountsRes, mutate: mutateAccounts } = useSWR<{ data: AccountBalance[] }>("/admin/accounts", swrFetcher);
  const { data: unitsRes, mutate: mutateUnits } = useSWR<PaginatedResponse<ProductUnit>>("/admin/units?status=available&per_page=100", swrFetcher);

  const sales = salesRes?.data || [];
  const paymentAccounts = (accountsRes?.data || []).filter((a) => ["cash", "bank", "ewallet"].includes(a.subtype || ""));
  const replacementUnits = unitsRes?.data || [];

  const [receiptSale, setReceiptSale] = useState<ReceiptSaleData | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const [returnOpen, setReturnOpen] = useState(false);
  const [selectedSale, setSelectedSale] = useState<any>(null);
  const [saleItemId, setSaleItemId] = useState("");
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
          toast.error("Gagal memuat detail nota", { description: e.message });
        }
      },
      { key: `receipt-${saleId}` }
    );
  };

  const openReturnModal = (sale: any) => {
    setSelectedSale(sale);
    const firstItem = sale.items?.[0];
    setSaleItemId(firstItem ? String(firstItem.id) : "");
    setRefundAmount(firstItem ? String(firstItem.subtotal) : "0");
    setReturnType("refund");
    setReason("");
    setRestock(true);
    setAccountId(paymentAccounts[0]?.id ? String(paymentAccounts[0].id) : "");
    setReplacementUnitId(replacementUnits[0]?.id ? String(replacementUnits[0].id) : "");
    setReturnOpen(true);
  };

  const submitReturn = async () => {
    if (!selectedSale || !saleItemId || !reason) {
      toast.error("Lengkapi item dan alasan retur.");
      return;
    }
    await run(
      async () => {
        try {
          await fetchApi(`/admin/sales/${selectedSale.id}/return`, {
            method: "POST",
            requireAuth: true,
            body: JSON.stringify({
              sale_item_id: Number(saleItemId),
              return_type: returnType,
              reason,
              restock,
              refund_amount: returnType === "refund" ? Number(refundAmount || 0) : 0,
              account_id: accountId ? Number(accountId) : null,
              replacement_unit_id: returnType === "exchange" && replacementUnitId ? Number(replacementUnitId) : null,
            }),
          });
          toast.success("Retur / klaim garansi diproses!");
          setReturnOpen(false);
          await Promise.all([mutate(), mutateAccounts(), mutateUnits()]);
        } catch (e: any) {
          toast.error("Gagal memproses retur", { description: e.message });
        }
      },
      { key: "submit-return" }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Riwayat Penjualan & Retur</h1>
          <p className="text-muted-foreground mt-1">Audit nota kasir, keuntungan kotor per transaksi, dan klaim garansi / retur.</p>
        </div>
        <Input
          placeholder="Cari No. Invoice / Pelanggan..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs bg-card"
        />
      </div>

      <div className="rounded-xl border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice</TableHead>
              <TableHead>Tanggal & Cabang</TableHead>
              <TableHead>Pelanggan</TableHead>
              <TableHead>Total Jual</TableHead>
              <TableHead>HPP / Laba Kotor</TableHead>
              <TableHead>Pembayaran</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sales.map((sale) => (
              <TableRow key={sale.id}>
                <TableCell className="font-mono text-xs font-medium">{sale.invoice_number}</TableCell>
                <TableCell className="text-xs">
                  <p>{formatDateTimeID(sale.sale_date)}</p>
                  <span className="uppercase text-muted-foreground">{sale.branch}</span>
                </TableCell>
                <TableCell className="text-xs">{sale.customer?.name || "Walk-in"}</TableCell>
                <TableCell className="font-semibold">{formatTWD(sale.total_amount)}</TableCell>
                <TableCell className="text-xs">
                  <p className="text-muted-foreground">HPP: {formatTWD(sale.total_cogs)}</p>
                  <p className="font-semibold text-green-600 dark:text-green-400">Laba: {formatTWD(sale.gross_profit)}</p>
                </TableCell>
                <TableCell className="text-xs">
                  <Badge variant="outline">{sale.payment_type === "installment" ? "Cicilan" : sale.payment_method}</Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={sale.status === "completed" ? "secondary" : "destructive"}>{sale.status}</Badge>
                </TableCell>
                <TableCell className="text-right space-x-1">
                  <Button variant="ghost" size="sm" disabled={isLocked(`receipt-${sale.id}`)} onClick={() => openReceipt(sale.id)}>
                    {isLocked(`receipt-${sale.id}`) ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <ReceiptText className="w-4 h-4 mr-1" />} Struk
                  </Button>
                  {sale.status === "completed" && (
                    <Button variant="ghost" size="sm" className="text-orange-500" onClick={() => openReturnModal(sale)}>
                      <RotateCcw className="w-4 h-4 mr-1" /> Retur
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={returnOpen} onOpenChange={setReturnOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Proses Retur / Garansi ({selectedSale?.invoice_number})</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2 text-sm">
            <div className="space-y-1">
              <Label>Item yang Diretur</Label>
              <SearchableSelect
                value={saleItemId}
                searchPlaceholder="Cari item..."
                onValueChange={setSaleItemId}
                options={(selectedSale?.items || []).map((it: any) => ({
                  value: String(it.id),
                  label: it.product?.name || "Item",
                  badge: formatTWD(it.subtotal),
                  description: it.product_unit?.imei_1 ? `IMEI: ${it.product_unit.imei_1}` : undefined,
                }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Jenis Retur</Label>
              <SearchableSelect
                value={returnType}
                searchable={false}
                onValueChange={(val) => setReturnType(val as any)}
                options={[
                  { value: "refund", label: "Refund Uang" },
                  { value: "exchange", label: "Tukar Unit Pengganti (Garansi)" },
                ]}
              />
            </div>
            {returnType === "refund" ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1"><Label>Nominal Refund (NT$)</Label><Input type="number" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} /></div>
                <div className="space-y-1">
                  <Label>Akun Sumber Refund</Label>
                  <SearchableSelect
                    value={accountId}
                    searchPlaceholder="Cari akun..."
                    onValueChange={setAccountId}
                    options={paymentAccounts.map((a) => ({
                      value: String(a.id),
                      label: a.name,
                      badge: formatTWD(a.balance),
                    }))}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                <Label>Unit Pengganti (Status Available)</Label>
                <SearchableSelect
                  value={replacementUnitId}
                  placeholder="Pilih unit pengganti..."
                  searchPlaceholder="Cari produk atau IMEI pengganti..."
                  onValueChange={setReplacementUnitId}
                  options={replacementUnits.map((u) => ({
                    value: String(u.id),
                    label: u.product?.name || "Unit",
                    badge: u.branch.toUpperCase(),
                    description: `IMEI: ${u.imei_1 || u.serial_number || "-"}`,
                    keywords: `${u.product?.name || ""} ${u.imei_1 || ""} ${u.serial_number || ""}`,
                  }))}
                />
              </div>
            )}
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
              <span>Kembalikan unit lama ke stok siap jual (centang jika barang masih layak jual)</span>
            </label>
            <div className="space-y-1"><Label>Alasan Retur / Keluhan</Label><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="cth: Speaker bermasalah dalam masa garansi" /></div>
            <div className="flex justify-end">
              <Button onClick={submitReturn} disabled={isReturning}>
                {isReturning && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Konfirmasi Retur
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <InvoiceReceiptDialog sale={receiptSale} open={receiptOpen} onOpenChange={setReceiptOpen} />
    </div>
  );
}
