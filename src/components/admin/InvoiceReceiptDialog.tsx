"use client";

import { Printer, Copy, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatTWD } from "@/components/shared/ProductCard";
import { formatDateID, formatDateTimeID } from "@/lib/date";
import { toast } from "sonner";

export interface ReceiptSaleData {
  id: number;
  invoice_number: string;
  branch: string;
  sale_date: string;
  subtotal: string | number;
  discount_amount: string | number;
  trade_in_amount: string | number;
  total_amount: string | number;
  paid_amount: string | number;
  payment_type: "full" | "installment";
  payment_method: string;
  customer?: { name: string; phone?: string | null; whatsapp?: string | null } | null;
  items?: Array<{
    id: number;
    qty: number;
    unit_price: string | number;
    subtotal: string | number;
    warranty_days: number;
    warranty_until: string | null;
    product?: { name: string };
    product_unit?: { imei_1?: string | null; imei_2?: string | null; storage?: string | null; color?: string | null } | null;
  }>;
  trade_ins?: Array<{
    id: number;
    agreed_value: string | number;
    product_unit?: { imei_1?: string | null; product?: { name: string } };
  }>;
  installment_plan?: {
    dp_amount: string | number;
    admin_fee: string | number;
    total_receivable: string | number;
    tenor_months: number;
    monthly_amount: string | number;
    next_due_date: string | null;
  } | null;
}

export function InvoiceReceiptDialog({
  sale,
  open,
  onOpenChange,
}: {
  sale: ReceiptSaleData | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!sale) return null;

  const copySummary = () => {
    const lines = [
      `*YUNI COUNTER - INVOICE ${sale.invoice_number}*`,
      `Cabang: ${sale.branch === "room330" ? "Room 330" : "Room 281"}`,
      `Tanggal: ${formatDateTimeID(sale.sale_date)}`,
      sale.customer ? `Pelanggan: ${sale.customer.name}` : null,
      "---",
      ...(sale.items || []).map((item) => {
        const imeis = [item.product_unit?.imei_1, item.product_unit?.imei_2].filter(Boolean).join(" / ");
        const imei = imeis ? ` [IMEI: ${imeis}]` : "";
        const war = item.warranty_until ? ` (Garansi s/d ${formatDateID(item.warranty_until)})` : "";
        return `• ${item.product?.name || "Item"} x${item.qty}${imei} = ${formatTWD(item.subtotal)}${war}`;
      }),
      Number(sale.discount_amount) > 0 ? `Diskon: -${formatTWD(sale.discount_amount)}` : null,
      Number(sale.trade_in_amount) > 0 ? `Tukar Tambah: -${formatTWD(sale.trade_in_amount)}` : null,
      `*Total Tagihan: ${formatTWD(sale.total_amount)}*`,
      `Dibayar Sekarang: ${formatTWD(sale.paid_amount)} (${sale.payment_method.toUpperCase()})`,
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
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto print:shadow-none print:border-none">
        <DialogHeader className="print:hidden">
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-green-500" />
            Struk Transaksi #{sale.invoice_number}
          </DialogTitle>
        </DialogHeader>

        <div className="p-5 rounded-xl border bg-card text-card-foreground space-y-4 text-sm">
          <div className="text-center border-b pb-3">
            <h3 className="font-bold text-lg tracking-tight">YUNI COUNTER</h3>
            <p className="text-xs text-muted-foreground">
              First Square Lt. 3, {sale.branch === "room330" ? "Room 330" : "Room 281"}, Taichung
            </p>
            <p className="text-xs font-mono mt-1">{sale.invoice_number}</p>
          </div>

          <div className="grid grid-cols-2 gap-1 text-xs">
            <span className="text-muted-foreground">Tanggal:</span>
            <span className="text-right">{formatDateTimeID(sale.sale_date)}</span>
            <span className="text-muted-foreground">Pelanggan:</span>
            <span className="text-right font-medium">{sale.customer?.name || "Umum / Walk-in"}</span>
            <span className="text-muted-foreground">Metode:</span>
            <span className="text-right uppercase">
              {sale.payment_type === "installment" ? "Cicilan Toko" : sale.payment_method}
            </span>
          </div>

          <div className="border-t border-b py-3 space-y-2">
            {(sale.items || []).map((item) => (
              <div key={item.id} className="space-y-0.5">
                <div className="flex justify-between font-medium">
                  <span>
                    {item.product?.name} × {item.qty}
                  </span>
                  <span>{formatTWD(item.subtotal)}</span>
                </div>
                {item.product_unit && (
                  <p className="text-[11px] text-muted-foreground font-mono">
                    IMEI: {[item.product_unit.imei_1, item.product_unit.imei_2].filter(Boolean).join(" / ") || "-"}{" "}
                    {[item.product_unit.storage, item.product_unit.color].filter(Boolean).join(" / ")}
                  </p>
                )}
                {item.warranty_until && (
                  <p className="text-[11px] text-green-600 dark:text-green-400">
                    Garansi Toko ({item.warranty_days} hari) s/d {formatDateID(item.warranty_until)}
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{formatTWD(sale.subtotal)}</span>
            </div>
            {Number(sale.discount_amount) > 0 && (
              <div className="flex justify-between text-orange-500">
                <span>Diskon</span>
                <span>-{formatTWD(sale.discount_amount)}</span>
              </div>
            )}
            {Number(sale.trade_in_amount) > 0 && (
              <div className="flex justify-between text-blue-500">
                <span>Tukar Tambah (Trade-In)</span>
                <span>-{formatTWD(sale.trade_in_amount)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-base pt-2 border-t">
              <span>Total Net</span>
              <span>{formatTWD(sale.total_amount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Dibayar Saat Ini</span>
              <span className="font-semibold">{formatTWD(sale.paid_amount)}</span>
            </div>
          </div>

          {sale.installment_plan && (
            <div className="p-3 rounded-lg bg-muted/50 border text-xs space-y-1">
              <p className="font-semibold">Rincian Cicilan Toko</p>
              <div className="flex justify-between">
                <span>Biaya Admin/Bunga</span>
                <span>{formatTWD(sale.installment_plan.admin_fee)}</span>
              </div>
              <div className="flex justify-between">
                <span>Sisa Cicilan</span>
                <span className="font-semibold">{formatTWD(sale.installment_plan.total_receivable)}</span>
              </div>
              <div className="flex justify-between">
                <span>Angsuran</span>
                <span>
                  {sale.installment_plan.tenor_months}× @ {formatTWD(sale.installment_plan.monthly_amount)}/bln
                </span>
              </div>
              {sale.installment_plan.next_due_date && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Jatuh Tempo Berikutnya</span>
                  <span>{formatDateID(sale.installment_plan.next_due_date)}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 print:hidden">
          <Button type="button" variant="outline" onClick={copySummary}>
            <Copy className="w-4 h-4 mr-1.5" /> Salin Teks WA
          </Button>
          <Button type="button" onClick={() => window.print()}>
            <Printer className="w-4 h-4 mr-1.5" /> Cetak Struk
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
