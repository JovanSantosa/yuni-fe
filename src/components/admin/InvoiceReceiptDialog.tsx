"use client";

import { useState } from "react";
import { Printer, Copy, CheckCircle2, FileDown, Receipt, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatTWD } from "@/components/shared/ProductCard";
import { formatDateID, formatDateTimeID } from "@/lib/date";
import { useSettings } from "@/hooks/useCoreData";
import {
  buildUnitIdentifiers,
  buildUnitSpecs,
  downloadReceiptPdf,
  getBranchLabel,
  getPaymentMethodLabel,
  getSaleStatusLabel,
  getTradeInPayout,
  printReceiptDocument,
  type ReceiptPrintFormat,
  type ReceiptSaleData,
} from "@/lib/receipt-print";
import { toast } from "sonner";

export type { ReceiptSaleData };

export function InvoiceReceiptDialog({
  sale,
  open,
  onOpenChange,
}: {
  sale: ReceiptSaleData | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [format, setFormat] = useState<ReceiptPrintFormat>("thermal");
  const { settings } = useSettings();

  if (!sale) return null;

  const storeInfo = {
    phone: settings?.phone,
    whatsapp: settings?.whatsapp_number,
  };
  const branchLabel = getBranchLabel(sale.branch);
  const statusLabel = getSaleStatusLabel(sale);
  const tradeInPayout = getTradeInPayout(sale);
  const netPayable = Math.max(
    0,
    Number(sale.total_amount || 0) - Number(sale.trade_in_amount || 0)
  );
  const phoneDisplay = storeInfo.phone || "0987-872-888";
  const waDisplay = storeInfo.whatsapp
    ? `+${storeInfo.whatsapp.replace(/\D/g, "")}`
    : "+886 987-872-888";

  const copySummary = () => {
    const lines = [
      `*YUNI COUNTER - INVOICE ${sale.invoice_number}*`,
      `Cabang: ${branchLabel}`,
      `Tanggal: ${formatDateTimeID(sale.sale_date)}`,
      sale.customer ? `Pelanggan: ${sale.customer.name}` : null,
      "---",
      ...(sale.items || []).map((item) => {
        const imeis = [item.product_unit?.imei_1, item.product_unit?.imei_2]
          .filter(Boolean)
          .join(" / ");
        const imei = imeis ? ` [IMEI: ${imeis}]` : "";
        const war = item.warranty_until
          ? ` (Garansi s/d ${formatDateID(item.warranty_until)})`
          : "";
        return `• ${item.product?.name || "Item"} x${item.qty}${imei} = ${formatTWD(item.subtotal)}${war}`;
      }),
      Number(sale.discount_amount) > 0
        ? `Diskon: -${formatTWD(sale.discount_amount)}`
        : null,
      Number(sale.trade_in_amount) > 0
        ? `Tukar Tambah: -${formatTWD(sale.trade_in_amount)}`
        : null,
      `*Total Tagihan: ${formatTWD(netPayable)}*`,
      `Dibayar Sekarang: ${formatTWD(sale.paid_amount)} (${getPaymentMethodLabel(sale)})`,
      tradeInPayout > 0 ? `*Selisih Dibayar Toko ke Pembeli: ${formatTWD(tradeInPayout)}*` : null,
      sale.installment_plan
        ? `Cicilan Toko: ${sale.installment_plan.tenor_months}x @ ${formatTWD(sale.installment_plan.monthly_amount)}/bln`
        : null,
      "Terima kasih telah berbelanja di Yuni Counter Taichung!",
    ].filter(Boolean);

    navigator.clipboard.writeText(lines.join("\n"));
    toast.success("Ringkasan struk disalin! Siap paste ke WhatsApp.");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[92vh] flex flex-col">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-green-500" />
              Pratinjau Struk #{sale.invoice_number}
            </DialogTitle>
            <div className="inline-flex rounded-lg border bg-muted/40 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setFormat("thermal")}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                  format === "thermal"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Receipt className="w-3.5 h-3.5" />
                Struk Thermal (80mm)
              </button>
              <button
                type="button"
                onClick={() => setFormat("invoice")}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                  format === "invoice"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                Nota Resmi (A4)
              </button>
            </div>
          </div>
        </DialogHeader>

        {/* Dedicated White-Paper Receipt Preview */}
        <div className="flex-1 overflow-y-auto rounded-xl bg-muted/40 p-4 border">
          {format === "thermal" ? (
            <div className="mx-auto w-full max-w-[320px] bg-white text-black px-4 py-5 shadow-sm border border-zinc-200 font-mono text-[11px] leading-relaxed">
              <div className="text-center">
                <div className="font-sans font-extrabold text-base tracking-wider">
                  YUNI COUNTER
                </div>
                <div className="text-[10px] text-zinc-700">
                  First Square Lt. 3, {branchLabel}, Taichung
                </div>
                <div className="text-[10px] text-zinc-700">
                  Telp: {phoneDisplay} | WA: {waDisplay}
                </div>
                <span className="inline-block mt-1.5 px-2 py-0.5 border border-black text-[10px] font-bold tracking-wider">
                  {statusLabel}
                </span>
              </div>

              <div className="border-t border-dashed border-zinc-500 my-2.5" />

              <div className="space-y-0.5 text-[10.5px]">
                <div className="flex justify-between gap-2">
                  <span>No. Struk</span>
                  <span className="font-bold">{sale.invoice_number}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Tanggal</span>
                  <span className="text-right">{formatDateTimeID(sale.sale_date)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Cabang</span>
                  <span>{branchLabel}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Pelanggan</span>
                  <span className="text-right">{sale.customer?.name || "Umum / Walk-in"}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Pembayaran</span>
                  <span className="text-right">{getPaymentMethodLabel(sale)}</span>
                </div>
              </div>

              <div className="border-t border-dashed border-zinc-500 my-2.5" />
              <div className="text-[10px] font-bold tracking-wider mb-1.5">
                DAFTAR ITEM
              </div>

              <div className="space-y-2">
                {(sale.items || []).map((item) => {
                  const specs = buildUnitSpecs(item.product_unit);
                  const ids = buildUnitIdentifiers(item.product_unit);
                  const warranty = item.warranty_until
                    ? `Garansi ${item.warranty_days}hr s/d ${formatDateID(item.warranty_until)}`
                    : item.warranty_days > 0
                    ? `Garansi ${item.warranty_days} hari`
                    : "Tanpa garansi toko";

                  return (
                    <div key={item.id}>
                      <div className="font-bold">{item.product?.name || "Item"}</div>
                      {specs && (
                        <div className="text-[9.5px] text-zinc-700">{specs}</div>
                      )}
                      {ids && (
                        <div className="text-[9.5px] text-zinc-700 break-all">{ids}</div>
                      )}
                      <div className="flex justify-between mt-0.5">
                        <span>
                          {item.qty} x {formatTWD(item.unit_price)}
                        </span>
                        <span className="font-bold">{formatTWD(item.subtotal)}</span>
                      </div>
                      <div className="text-[9.5px] italic text-zinc-700">{warranty}</div>
                    </div>
                  );
                })}
              </div>

              {sale.trade_ins && sale.trade_ins.length > 0 && (
                <>
                  <div className="border-t border-dashed border-zinc-500 my-2.5" />
                  <div className="text-[10px] font-bold tracking-wider mb-1">
                    TUKAR TAMBAH (TRADE-IN)
                  </div>
                  {sale.trade_ins.map((ti) => (
                    <div key={ti.id} className="flex justify-between text-[10px]">
                      <span className="truncate pr-2">
                        {ti.product_unit?.product?.name || "Unit Trade-In"}
                      </span>
                      <span className="shrink-0">-{formatTWD(ti.agreed_value)}</span>
                    </div>
                  ))}
                </>
              )}

              <div className="border-t-2 border-black my-2.5" />

              <div className="space-y-0.5 text-[10.5px]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatTWD(sale.subtotal)}</span>
                </div>
                {Number(sale.discount_amount) > 0 && (
                  <div className="flex justify-between">
                    <span>Diskon</span>
                    <span>-{formatTWD(sale.discount_amount)}</span>
                  </div>
                )}
                {Number(sale.trade_in_amount) > 0 && (
                  <div className="flex justify-between">
                    <span>Potongan Trade-In</span>
                    <span>-{formatTWD(sale.trade_in_amount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[13px] font-bold pt-1">
                  <span>TOTAL TAGIHAN</span>
                  <span>{formatTWD(netPayable)}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>Dibayar Sekarang</span>
                  <span>{formatTWD(sale.paid_amount)}</span>
                </div>
                {tradeInPayout > 0 && (
                  <div className="flex justify-between font-bold text-amber-700">
                    <span>Dibayar Toko (Downgrade)</span>
                    <span>{formatTWD(tradeInPayout)}</span>
                  </div>
                )}
              </div>

              {sale.installment_plan && (
                <>
                  <div className="border-t border-dashed border-zinc-500 my-2.5" />
                  <div className="border border-dashed border-black p-2 space-y-0.5 text-[10px]">
                    <div className="font-bold">SKEMA CICILAN TOKO</div>
                    <div className="flex justify-between">
                      <span>DP Dibayar</span>
                      <span>{formatTWD(sale.installment_plan.dp_amount)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Biaya Admin/Bunga</span>
                      <span>{formatTWD(sale.installment_plan.admin_fee)}</span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>Total Piutang</span>
                      <span>{formatTWD(sale.installment_plan.total_receivable)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Angsuran</span>
                      <span>
                        {sale.installment_plan.tenor_months}x @{" "}
                        {formatTWD(sale.installment_plan.monthly_amount)}
                      </span>
                    </div>
                    {sale.installment_plan.next_due_date && (
                      <div className="flex justify-between">
                        <span>Jatuh Tempo</span>
                        <span>{formatDateID(sale.installment_plan.next_due_date)}</span>
                      </div>
                    )}
                  </div>
                </>
              )}

              <div className="border-t border-dashed border-zinc-500 my-2.5" />
              <div className="text-center text-[9.5px] text-zinc-700 space-y-1">
                <p>Simpan struk ini sebagai bukti sah pembelian &amp; klaim garansi toko.</p>
                <p className="font-bold text-black">
                  *** TERIMA KASIH ATAS KUNJUNGAN ANDA ***
                </p>
              </div>
            </div>
          ) : (
            <div className="mx-auto w-full bg-white text-zinc-900 p-5 shadow-sm border border-zinc-200 text-xs space-y-4">
              <div className="h-1 bg-red-600 rounded-full" />
              <div className="flex justify-between items-start border-b border-zinc-200 pb-3">
                <div>
                  <h3 className="text-lg font-extrabold tracking-wide text-zinc-900">
                    YUNI COUNTER
                  </h3>
                  <p className="text-[11px] text-zinc-600">
                    First Square (Asean Square Pyramid) Lt. 3, {branchLabel}, Taichung
                  </p>
                  <p className="text-[11px] text-zinc-600">
                    Telp: {phoneDisplay} • WA: {waDisplay}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-sm font-extrabold text-red-600 tracking-wider">
                    NOTA PENJUALAN
                  </div>
                  <div className="font-mono font-bold text-xs">{sale.invoice_number}</div>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded-full border border-zinc-900 text-[10px] font-bold">
                    {statusLabel}
                  </span>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-[11px]">
                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 space-y-1">
                  <div className="text-[10px] font-semibold uppercase text-zinc-500">
                    Pelanggan
                  </div>
                  <div className="flex justify-between">
                    <span>Nama</span>
                    <span className="font-semibold">{sale.customer?.name || "Umum / Walk-in"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>No. HP / WA</span>
                    <span>{sale.customer?.whatsapp || sale.customer?.phone || "-"}</span>
                  </div>
                </div>
                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 space-y-1">
                  <div className="text-[10px] font-semibold uppercase text-zinc-500">
                    Transaksi
                  </div>
                  <div className="flex justify-between">
                    <span>Tanggal</span>
                    <span>{formatDateTimeID(sale.sale_date)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Metode</span>
                    <span>{getPaymentMethodLabel(sale)}</span>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-zinc-900 text-white">
                      <th className="py-1.5 px-2 text-center w-8">No</th>
                      <th className="py-1.5 px-2 text-left">Produk &amp; IMEI / SN</th>
                      <th className="py-1.5 px-2 text-left">Garansi</th>
                      <th className="py-1.5 px-2 text-center w-10">Qty</th>
                      <th className="py-1.5 px-2 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(sale.items || []).map((item, idx) => {
                      const specs = buildUnitSpecs(item.product_unit);
                      const ids = buildUnitIdentifiers(item.product_unit);
                      const warranty = item.warranty_until
                        ? `${item.warranty_days} hr (s/d ${formatDateID(item.warranty_until)})`
                        : item.warranty_days > 0
                        ? `${item.warranty_days} hr`
                        : "-";
                      return (
                        <tr key={item.id} className="border-b border-zinc-200">
                          <td className="py-2 px-2 text-center">{idx + 1}</td>
                          <td className="py-2 px-2">
                            <div className="font-semibold">{item.product?.name || "Item"}</div>
                            {specs && <div className="text-[10px] text-zinc-600">{specs}</div>}
                            {ids && (
                              <div className="text-[10px] font-mono text-zinc-600">{ids}</div>
                            )}
                          </td>
                          <td className="py-2 px-2 text-[10.5px]">{warranty}</td>
                          <td className="py-2 px-2 text-center">{item.qty}</td>
                          <td className="py-2 px-2 text-right font-semibold">
                            {formatTWD(item.subtotal)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 items-start text-[11px]">
                <div className="space-y-2">
                  {sale.trade_ins && sale.trade_ins.length > 0 && (
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 space-y-1">
                      <div className="font-bold">Unit Tukar Tambah (Trade-In)</div>
                      {sale.trade_ins.map((ti) => (
                        <div key={ti.id} className="flex justify-between gap-2">
                          <span className="truncate">
                            {ti.product_unit?.product?.name || "Unit Trade-In"}
                            {ti.product_unit?.imei_1 ? ` (${ti.product_unit.imei_1})` : ""}
                          </span>
                          <span className="font-semibold shrink-0">
                            -{formatTWD(ti.agreed_value)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {sale.installment_plan && (
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 space-y-0.5">
                      <div className="font-bold">Rincian Cicilan Toko</div>
                      <div className="flex justify-between">
                        <span>Biaya Admin/Bunga</span>
                        <span>{formatTWD(sale.installment_plan.admin_fee)}</span>
                      </div>
                      <div className="flex justify-between font-bold">
                        <span>Sisa Piutang</span>
                        <span>{formatTWD(sale.installment_plan.total_receivable)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Angsuran</span>
                        <span>
                          {sale.installment_plan.tenor_months}× @{" "}
                          {formatTWD(sale.installment_plan.monthly_amount)}/bln
                        </span>
                      </div>
                    </div>
                  )}
                  {sale.notes && (
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2.5">
                      <span className="font-bold">Catatan: </span>
                      <span>{sale.notes}</span>
                    </div>
                  )}
                </div>
                <div className="rounded-lg border border-zinc-900 p-3 space-y-1">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>{formatTWD(sale.subtotal)}</span>
                  </div>
                  {Number(sale.discount_amount) > 0 && (
                    <div className="flex justify-between text-orange-700">
                      <span>Diskon</span>
                      <span>-{formatTWD(sale.discount_amount)}</span>
                    </div>
                  )}
                  {Number(sale.trade_in_amount) > 0 && (
                    <div className="flex justify-between text-blue-700">
                      <span>Tukar Tambah</span>
                      <span>-{formatTWD(sale.trade_in_amount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-extrabold text-sm border-t border-zinc-200 pt-1.5">
                    <span>Total Tagihan</span>
                    <span>{formatTWD(netPayable)}</span>
                  </div>
                  <div className="flex justify-between font-semibold">
                    <span>Dibayar Saat Ini</span>
                    <span>{formatTWD(sale.paid_amount)}</span>
                  </div>
                  {tradeInPayout > 0 && (
                    <div className="flex justify-between font-bold text-amber-700 pt-0.5">
                      <span>Selisih Dibayar Toko ke Pembeli</span>
                      <span>{formatTWD(tradeInPayout)}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={copySummary}>
            <Copy className="w-4 h-4 mr-1.5" /> Salin Teks WA
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => downloadReceiptPdf(sale, storeInfo)}
          >
            <FileDown className="w-4 h-4 mr-1.5" /> Download PDF
          </Button>
          <Button
            type="button"
            onClick={() => printReceiptDocument(sale, format, storeInfo)}
          >
            <Printer className="w-4 h-4 mr-1.5" />{" "}
            {format === "thermal" ? "Cetak Struk (80mm)" : "Cetak Nota (A4)"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
