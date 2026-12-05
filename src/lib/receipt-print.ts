import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { formatTWD } from "@/components/shared/ProductCard";
import { formatDateEN, formatDateTimeEN } from "@/lib/date";

export type ReceiptPrintFormat = "thermal" | "invoice";

export interface ReceiptStoreInfo {
  phone?: string;
  whatsapp?: string;
}

export interface ReceiptSaleData {
  id: number;
  invoice_number: string;
  branch: string;
  sale_date: string;
  status?: string;
  subtotal: string | number;
  discount_amount: string | number;
  trade_in_amount: string | number;
  trade_in_payout?: number;
  total_amount: string | number;
  paid_amount: string | number;
  payment_type: "full" | "installment";
  payment_method: string;
  notes?: string | null;
  account?: { id?: number; name: string; code?: string } | null;
  customer?: { name: string; phone?: string | null; whatsapp?: string | null } | null;
  items?: Array<{
    id: number;
    qty: number;
    unit_price: string | number;
    subtotal: string | number;
    warranty_days: number;
    warranty_until: string | null;
    product?: { name: string };
    product_unit?: {
      imei_1?: string | null;
      imei_2?: string | null;
      serial_number?: string | null;
      storage?: string | null;
      color?: string | null;
      cosmetic_grade?: string | null;
      battery_health?: number | null;
    } | null;
  }>;
  trade_ins?: Array<{
    id: number;
    agreed_value: string | number;
    product_unit?: {
      imei_1?: string | null;
      imei_2?: string | null;
      storage?: string | null;
      color?: string | null;
      product?: { name: string };
    } | null;
  }>;
  installment_plan?: {
    dp_amount: string | number;
    admin_fee: string | number;
    total_receivable: string | number;
    remaining_balance?: string | number;
    tenor_months: number;
    monthly_amount: string | number;
    next_due_date: string | null;
    status?: string;
  } | null;
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function getBranchLabel(branch: string): string {
  return branch === "room281" ? "Room 281" : "Room 330";
}

export function getPaymentMethodLabel(sale: ReceiptSaleData): string {
  if (sale.payment_type === "installment") return "Store Installment";
  switch (sale.payment_method) {
    case "cash":
      return "Cash (TWD)";
    case "transfer":
      return "Bank Transfer";
    case "linepay":
      return "Line Pay / QR";
    case "mixed":
      return "Mixed Payment";
    default:
      return sale.payment_method.toUpperCase();
  }
}

export function getTradeInPayout(sale: ReceiptSaleData): number {
  return Math.max(0, Number(sale.trade_in_amount || 0) - Number(sale.total_amount || 0));
}

export function getSaleStatusLabel(sale: ReceiptSaleData): string {
  if (sale.status === "partial_refund") {
    return "PARTIAL REFUND";
  }
  if (sale.status && sale.status !== "completed") {
    return sale.status.toUpperCase();
  }
  if (getTradeInPayout(sale) > 0) {
    return "PAID (DOWNGRADE)";
  }
  return sale.payment_type === "installment" ? "INSTALLMENT DP" : "PAID";
}

export function formatReceiptWarranty(
  warrantyDays: number,
  warrantyUntil: string | null,
  style: "long" | "short" = "long"
): string {
  if (warrantyUntil) {
    return style === "long"
      ? `${warrantyDays}-day warranty until ${formatDateEN(warrantyUntil)}`
      : `${warrantyDays} days (until ${formatDateEN(warrantyUntil)})`;
  }
  if (warrantyDays > 0) {
    return style === "long" ? `${warrantyDays}-day store warranty` : `${warrantyDays} days`;
  }
  return style === "long" ? "No store warranty" : "-";
}

export function buildUnitSpecs(
  unit?: NonNullable<ReceiptSaleData["items"]>[number]["product_unit"]
): string {
  if (!unit) return "";
  return [
    unit.storage,
    unit.color,
    unit.cosmetic_grade,
    unit.battery_health ? `BH ${unit.battery_health}%` : null,
  ]
    .filter(Boolean)
    .join(" / ");
}

export function buildUnitIdentifiers(
  unit?: NonNullable<ReceiptSaleData["items"]>[number]["product_unit"]
): string {
  if (!unit) return "";
  const imeis = [unit.imei_1, unit.imei_2].filter(Boolean).join(" / ");
  if (imeis && unit.serial_number) {
    return `IMEI: ${imeis} • SN: ${unit.serial_number}`;
  }
  if (imeis) return `IMEI: ${imeis}`;
  if (unit.serial_number) return `SN: ${unit.serial_number}`;
  return "";
}

function buildThermalHtml(sale: ReceiptSaleData, store: ReceiptStoreInfo): string {
  const branchLabel = getBranchLabel(sale.branch);
  const phone = store.phone || "0987-872-888";
  const whatsapp = store.whatsapp ? `+${store.whatsapp.replace(/\D/g, "")}` : "+886 987-872-888";
  const statusLabel = getSaleStatusLabel(sale);
  const tradeInPayout = getTradeInPayout(sale);
  const netPayable = Math.max(
    0,
    Number(sale.total_amount || 0) - Number(sale.trade_in_amount || 0)
  );

  const itemsHtml = (sale.items || [])
    .map((item) => {
      const specs = buildUnitSpecs(item.product_unit);
      const ids = buildUnitIdentifiers(item.product_unit);
      const warranty = formatReceiptWarranty(item.warranty_days, item.warranty_until, "long");

      return `
        <div class="item">
          <div class="item-title">${escapeHtml(item.product?.name || "Item")}</div>
          ${specs ? `<div class="item-meta">${escapeHtml(specs)}</div>` : ""}
          ${ids ? `<div class="item-meta mono">${escapeHtml(ids)}</div>` : ""}
          <div class="row item-price">
            <span>${item.qty} x ${escapeHtml(formatTWD(item.unit_price))}</span>
            <span class="bold">${escapeHtml(formatTWD(item.subtotal))}</span>
          </div>
          <div class="item-warranty">${escapeHtml(warranty)}</div>
        </div>
      `;
    })
    .join("");

  const tradeInsHtml =
    sale.trade_ins && sale.trade_ins.length > 0
      ? `
        <div class="dash"></div>
        <div class="section-title">TRADE-IN DEVICES</div>
        ${sale.trade_ins
          .map((ti) => {
            const name = ti.product_unit?.product?.name || "Trade-In Device";
            const imei = [ti.product_unit?.imei_1, ti.product_unit?.imei_2]
              .filter(Boolean)
              .join(" / ");
            return `
              <div class="row small">
                <span>${escapeHtml(name)}${imei ? ` (${escapeHtml(imei)})` : ""}</span>
                <span>-${escapeHtml(formatTWD(ti.agreed_value))}</span>
              </div>
            `;
          })
          .join("")}
      `
      : "";

  const installmentHtml = sale.installment_plan
    ? `
      <div class="dash"></div>
      <div class="box">
        <div class="section-title">INSTALLMENT PLAN</div>
        <div class="row small"><span>Down Payment (DP)</span><span>${escapeHtml(formatTWD(sale.installment_plan.dp_amount))}</span></div>
        <div class="row small"><span>Admin / Interest Fee</span><span>${escapeHtml(formatTWD(sale.installment_plan.admin_fee))}</span></div>
        <div class="row small bold"><span>Total Receivable</span><span>${escapeHtml(formatTWD(sale.installment_plan.total_receivable))}</span></div>
        <div class="row small"><span>Term &amp; Monthly</span><span>${sale.installment_plan.tenor_months}x @ ${escapeHtml(formatTWD(sale.installment_plan.monthly_amount))}</span></div>
        ${
          sale.installment_plan.next_due_date
            ? `<div class="row small"><span>Next Due Date</span><span>${escapeHtml(formatDateEN(sale.installment_plan.next_due_date))}</span></div>`
            : ""
        }
      </div>
    `
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Receipt ${escapeHtml(sale.invoice_number)}</title>
  <style>
    @page {
      size: 80mm auto;
      margin: 3mm 4mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      width: 72mm;
      margin: 0 auto;
      padding: 4px 0 10px;
      font-family: "Courier New", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11px;
      line-height: 1.4;
      color: #000000;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .center { text-align: center; }
    .bold { font-weight: 700; }
    .mono { font-family: "Courier New", ui-monospace, monospace; }
    .small { font-size: 10px; }
    .store-name {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 17px;
      font-weight: 800;
      letter-spacing: 0.08em;
    }
    .store-sub {
      font-size: 9.5px;
      margin-top: 2px;
    }
    .dash {
      border-top: 1px dashed #111;
      margin: 7px 0;
    }
    .solid {
      border-top: 1.5px solid #000;
      margin: 7px 0;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 8px;
    }
    .row > span:last-child {
      text-align: right;
      white-space: nowrap;
    }
    .meta {
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-size: 10.5px;
    }
    .badge {
      display: inline-block;
      border: 1px solid #000;
      padding: 1px 6px;
      font-size: 10px;
      font-weight: 700;
      margin-top: 4px;
      letter-spacing: 0.06em;
    }
    .section-title {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.04em;
      margin-bottom: 4px;
    }
    .item {
      margin-bottom: 6px;
    }
    .item:last-child {
      margin-bottom: 0;
    }
    .item-title {
      font-weight: 700;
      font-size: 11px;
    }
    .item-meta {
      font-size: 9.5px;
      color: #222;
      word-break: break-word;
    }
    .item-price {
      margin-top: 1px;
      font-size: 10.5px;
    }
    .item-warranty {
      font-size: 9.5px;
      font-style: italic;
      color: #222;
    }
    .total-row {
      font-size: 13px;
      font-weight: 700;
      padding: 2px 0;
    }
    .box {
      border: 1px dashed #000;
      padding: 5px 6px;
      margin-top: 4px;
    }
    .notes {
      font-size: 10px;
      margin-top: 4px;
      word-break: break-word;
    }
    .footer {
      margin-top: 8px;
      text-align: center;
      font-size: 9.5px;
      line-height: 1.45;
    }
    .footer-thanks {
      margin-top: 5px;
      font-weight: 700;
      font-size: 10px;
    }
  </style>
</head>
<body>
  <div class="center">
    <div class="store-name">YUNI COUNTER</div>
    <div class="store-sub">First Square 3F, ${escapeHtml(branchLabel)}, Taichung</div>
    <div class="store-sub">Tel: ${escapeHtml(phone)} | WA: ${escapeHtml(whatsapp)}</div>
    <div class="badge">${escapeHtml(statusLabel)}</div>
  </div>

  <div class="dash"></div>

  <div class="meta">
    <div class="row"><span>Receipt No.</span><span class="bold">${escapeHtml(sale.invoice_number)}</span></div>
    <div class="row"><span>Date</span><span>${escapeHtml(formatDateTimeEN(sale.sale_date))}</span></div>
    <div class="row"><span>Branch</span><span>${escapeHtml(branchLabel)}</span></div>
    <div class="row"><span>Customer</span><span>${escapeHtml(sale.customer?.name || "Walk-in Customer")}</span></div>
    ${sale.customer?.phone ? `<div class="row"><span>Phone</span><span>${escapeHtml(sale.customer.phone)}</span></div>` : ""}
    <div class="row"><span>Payment</span><span>${escapeHtml(getPaymentMethodLabel(sale))}</span></div>
    ${sale.account?.name ? `<div class="row"><span>Account</span><span>${escapeHtml(sale.account.name)}</span></div>` : ""}
  </div>

  <div class="dash"></div>
  <div class="section-title">ITEMS</div>
  ${itemsHtml}
  ${tradeInsHtml}

  <div class="solid"></div>

  <div class="meta">
    <div class="row"><span>Subtotal</span><span>${escapeHtml(formatTWD(sale.subtotal))}</span></div>
    ${
      Number(sale.discount_amount) > 0
        ? `<div class="row"><span>Discount</span><span>-${escapeHtml(formatTWD(sale.discount_amount))}</span></div>`
        : ""
    }
    ${
      Number(sale.trade_in_amount) > 0
        ? `<div class="row"><span>Trade-In Credit</span><span>-${escapeHtml(formatTWD(sale.trade_in_amount))}</span></div>`
        : ""
    }
    <div class="row total-row"><span>TOTAL DUE</span><span>${escapeHtml(formatTWD(netPayable))}</span></div>
    <div class="row bold"><span>Paid Now</span><span>${escapeHtml(formatTWD(sale.paid_amount))}</span></div>
    ${
      tradeInPayout > 0
        ? `<div class="row bold"><span>Store Payout (Downgrade)</span><span>${escapeHtml(formatTWD(tradeInPayout))}</span></div>`
        : ""
    }
  </div>

  ${installmentHtml}
  ${sale.notes ? `<div class="dash"></div><div class="notes"><span class="bold">Notes:</span> ${escapeHtml(sale.notes)}</div>` : ""}

  <div class="dash"></div>
  <div class="footer">
    <div>Keep this receipt as proof of purchase &amp; store warranty claim.</div>
    <div>Warranty is void if seal is broken, dropped, liquid-damaged, or software-modified.</div>
    <div class="footer-thanks">*** THANK YOU FOR YOUR VISIT ***</div>
  </div>
</body>
</html>`;
}

function buildInvoiceHtml(sale: ReceiptSaleData, store: ReceiptStoreInfo): string {
  const branchLabel = getBranchLabel(sale.branch);
  const phone = store.phone || "0987-872-888";
  const whatsapp = store.whatsapp ? `+${store.whatsapp.replace(/\D/g, "")}` : "+886 987-872-888";
  const statusLabel = getSaleStatusLabel(sale);
  const tradeInPayout = getTradeInPayout(sale);
  const netPayable = Math.max(
    0,
    Number(sale.total_amount || 0) - Number(sale.trade_in_amount || 0)
  );

  const rowsHtml = (sale.items || [])
    .map((item, idx) => {
      const specs = buildUnitSpecs(item.product_unit);
      const ids = buildUnitIdentifiers(item.product_unit);
      const warranty = formatReceiptWarranty(item.warranty_days, item.warranty_until, "short");

      return `
        <tr>
          <td class="num">${idx + 1}</td>
          <td>
            <div class="item-name">${escapeHtml(item.product?.name || "Item")}</div>
            ${specs ? `<div class="item-sub">${escapeHtml(specs)}</div>` : ""}
            ${ids ? `<div class="item-sub mono">${escapeHtml(ids)}</div>` : ""}
          </td>
          <td>${escapeHtml(warranty)}</td>
          <td class="num">${item.qty}</td>
          <td class="right">${escapeHtml(formatTWD(item.unit_price))}</td>
          <td class="right bold">${escapeHtml(formatTWD(item.subtotal))}</td>
        </tr>
      `;
    })
    .join("");

  const tradeInRowsHtml =
    sale.trade_ins && sale.trade_ins.length > 0
      ? `
      <div class="sub-box">
        <div class="box-title">Trade-In Device Details</div>
        ${sale.trade_ins
          .map((ti) => {
            const name = ti.product_unit?.product?.name || "Trade-In Device";
            const imei = [ti.product_unit?.imei_1, ti.product_unit?.imei_2]
              .filter(Boolean)
              .join(" / ");
            return `<div class="line"><span>${escapeHtml(name)}${imei ? ` — IMEI: ${escapeHtml(imei)}` : ""}</span><span class="bold">-${escapeHtml(formatTWD(ti.agreed_value))}</span></div>`;
          })
          .join("")}
      </div>
    `
      : "";

  const installmentBoxHtml = sale.installment_plan
    ? `
      <div class="sub-box">
        <div class="box-title">Store Installment Plan</div>
        <div class="line"><span>Down Payment (DP)</span><span>${escapeHtml(formatTWD(sale.installment_plan.dp_amount))}</span></div>
        <div class="line"><span>Admin / Interest Fee</span><span>${escapeHtml(formatTWD(sale.installment_plan.admin_fee))}</span></div>
        <div class="line bold"><span>Total Receivable</span><span>${escapeHtml(formatTWD(sale.installment_plan.total_receivable))}</span></div>
        <div class="line"><span>Monthly Installment</span><span>${sale.installment_plan.tenor_months}× @ ${escapeHtml(formatTWD(sale.installment_plan.monthly_amount))}/mo</span></div>
        ${
          sale.installment_plan.next_due_date
            ? `<div class="line"><span>Next Due Date</span><span>${escapeHtml(formatDateEN(sale.installment_plan.next_due_date))}</span></div>`
            : ""
        }
      </div>
    `
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Invoice ${escapeHtml(sale.invoice_number)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 14mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 12px;
      line-height: 1.5;
      color: #111827;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .accent-bar {
      height: 5px;
      background: #dc2626;
      border-radius: 3px;
      margin-bottom: 14px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 1.5px solid #e5e7eb;
      padding-bottom: 14px;
      margin-bottom: 16px;
    }
    .brand {
      font-size: 22px;
      font-weight: 800;
      letter-spacing: 0.04em;
      color: #111827;
    }
    .brand-sub {
      font-size: 11px;
      color: #4b5563;
      margin-top: 2px;
    }
    .inv-block {
      text-align: right;
    }
    .inv-title {
      font-size: 16px;
      font-weight: 800;
      letter-spacing: 0.08em;
      color: #dc2626;
    }
    .inv-num {
      font-family: "Courier New", monospace;
      font-size: 13px;
      font-weight: 700;
      margin-top: 2px;
    }
    .status-pill {
      display: inline-block;
      margin-top: 6px;
      padding: 2px 10px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.06em;
      border: 1px solid #111827;
      background: #f9fafb;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      margin-bottom: 18px;
    }
    .meta-card {
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 10px 12px;
      background: #f9fafb;
    }
    .meta-card h4 {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #6b7280;
      margin-bottom: 6px;
    }
    .meta-line {
      display: flex;
      justify-content: space-between;
      font-size: 11.5px;
      padding: 1.5px 0;
      gap: 8px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 16px;
    }
    th {
      background: #111827;
      color: #ffffff;
      font-size: 11px;
      font-weight: 600;
      text-align: left;
      padding: 8px 10px;
    }
    td {
      border-bottom: 1px solid #e5e7eb;
      padding: 9px 10px;
      vertical-align: top;
      font-size: 11.5px;
    }
    th.num, td.num { text-align: center; width: 42px; }
    th.right, td.right { text-align: right; white-space: nowrap; }
    .bold { font-weight: 700; }
    .mono { font-family: "Courier New", monospace; }
    .item-name { font-weight: 600; color: #111827; }
    .item-sub { font-size: 10.5px; color: #4b5563; margin-top: 2px; }
    .bottom-grid {
      display: grid;
      grid-template-columns: 1.25fr 1fr;
      gap: 18px;
      align-items: start;
    }
    .sub-box {
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 10px 12px;
      margin-bottom: 10px;
      background: #f9fafb;
    }
    .box-title {
      font-size: 11px;
      font-weight: 700;
      margin-bottom: 6px;
      color: #111827;
    }
    .line {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      padding: 2px 0;
      gap: 10px;
    }
    .totals-card {
      border: 1.5px solid #111827;
      border-radius: 8px;
      padding: 12px 14px;
    }
    .total-final {
      display: flex;
      justify-content: space-between;
      font-size: 15px;
      font-weight: 800;
      border-top: 1.5px solid #e5e7eb;
      padding-top: 8px;
      margin-top: 6px;
      color: #111827;
    }
    .signatures {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 40px;
      margin-top: 32px;
      text-align: center;
      font-size: 11px;
    }
    .sig-space {
      height: 54px;
      border-bottom: 1px solid #9ca3af;
      margin: 8px auto 6px;
      width: 180px;
    }
    .terms {
      margin-top: 22px;
      padding-top: 10px;
      border-top: 1px dashed #d1d5db;
      font-size: 10px;
      color: #4b5563;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <div class="accent-bar"></div>
  <div class="header">
    <div>
      <div class="brand">YUNI COUNTER</div>
      <div class="brand-sub">First Square (Asean Square Pyramid) 3F, ${escapeHtml(branchLabel)}, Taichung, Taiwan</div>
      <div class="brand-sub">Tel: ${escapeHtml(phone)} &bull; WhatsApp: ${escapeHtml(whatsapp)}</div>
    </div>
    <div class="inv-block">
      <div class="inv-title">SALES INVOICE</div>
      <div class="inv-num">${escapeHtml(sale.invoice_number)}</div>
      <div class="status-pill">${escapeHtml(statusLabel)}</div>
    </div>
  </div>

  <div class="meta-grid">
    <div class="meta-card">
      <h4>Customer Information</h4>
      <div class="meta-line"><span>Name</span><span class="bold">${escapeHtml(sale.customer?.name || "Walk-in Customer")}</span></div>
      <div class="meta-line"><span>Phone / WA</span><span>${escapeHtml(sale.customer?.whatsapp || sale.customer?.phone || "-")}</span></div>
    </div>
    <div class="meta-card">
      <h4>Transaction Details</h4>
      <div class="meta-line"><span>Date</span><span>${escapeHtml(formatDateTimeEN(sale.sale_date))}</span></div>
      <div class="meta-line"><span>Branch</span><span>${escapeHtml(branchLabel)}</span></div>
      <div class="meta-line"><span>Payment Method</span><span>${escapeHtml(getPaymentMethodLabel(sale))}</span></div>
      ${sale.account?.name ? `<div class="meta-line"><span>Account</span><span>${escapeHtml(sale.account.name)}</span></div>` : ""}
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th class="num">No</th>
        <th>Product &amp; Serial / IMEI</th>
        <th>Store Warranty</th>
        <th class="num">Qty</th>
        <th class="right">Price</th>
        <th class="right">Subtotal</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="bottom-grid">
    <div>
      ${tradeInRowsHtml}
      ${installmentBoxHtml}
      ${
        sale.notes
          ? `<div class="sub-box"><div class="box-title">Transaction Notes</div><div style="font-size:11px;">${escapeHtml(sale.notes)}</div></div>`
          : ""
      }
    </div>
    <div class="totals-card">
      <div class="line"><span>Subtotal</span><span>${escapeHtml(formatTWD(sale.subtotal))}</span></div>
      ${
        Number(sale.discount_amount) > 0
          ? `<div class="line" style="color:#c2410c;"><span>Discount</span><span>-${escapeHtml(formatTWD(sale.discount_amount))}</span></div>`
          : ""
      }
      ${
        Number(sale.trade_in_amount) > 0
          ? `<div class="line" style="color:#1d4ed8;"><span>Trade-In Credit</span><span>-${escapeHtml(formatTWD(sale.trade_in_amount))}</span></div>`
          : ""
      }
      <div class="total-final">
        <span>Total Due</span>
        <span>${escapeHtml(formatTWD(netPayable))}</span>
      </div>
      <div class="line bold" style="margin-top:6px;">
        <span>Paid Now</span>
        <span>${escapeHtml(formatTWD(sale.paid_amount))}</span>
      </div>
      ${
        tradeInPayout > 0
          ? `<div class="line bold" style="margin-top:4px;color:#b45309;"><span>Store Payout to Buyer (Downgrade)</span><span>${escapeHtml(formatTWD(tradeInPayout))}</span></div>`
          : ""
      }
    </div>
  </div>

  <div class="signatures">
    <div>
      <div>Customer / Recipient</div>
      <div class="sig-space"></div>
      <div class="bold">${escapeHtml(sale.customer?.name || "Customer")}</div>
    </div>
    <div>
      <div>Authorized Signature,</div>
      <div class="sig-space"></div>
      <div class="bold">Yuni Counter (${escapeHtml(branchLabel)})</div>
    </div>
  </div>

  <div class="terms">
    <strong>Store Warranty Terms &amp; Conditions:</strong> This invoice serves as valid proof of purchase and store warranty claim for the specified duration per unit. Warranty is void if the store seal is broken/removed, or in case of liquid damage, drops/cracks, screen lines caused by usage, or unauthorized software modification/jailbreak.
  </div>
</body>
</html>`;
}

/**
 * Prints the sale receipt in a clean isolated hidden iframe so dashboard UI,
 * tables, modals, and dark-mode styles never leak into the printed document.
 */
export function printReceiptDocument(
  sale: ReceiptSaleData,
  format: ReceiptPrintFormat,
  store: ReceiptStoreInfo = {}
): void {
  const html =
    format === "thermal"
      ? buildThermalHtml(sale, store)
      : buildInvoiceHtml(sale, store);

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.visibility = "hidden";
  document.body.appendChild(iframe);

  const cleanup = () => {
    setTimeout(() => {
      iframe.remove();
    }, 500);
  };

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    cleanup();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const win = iframe.contentWindow;
  let printed = false;
  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    win.addEventListener("afterprint", cleanup, { once: true });
    win.focus();
    win.print();
    setTimeout(cleanup, 60_000);
  };

  if (doc.readyState === "complete") {
    setTimeout(triggerPrint, 80);
  } else {
    iframe.onload = () => setTimeout(triggerPrint, 80);
  }
}

/**
 * Exports a standalone A4 PDF invoice suitable for sharing with customers via WhatsApp or LINE.
 */
export function downloadReceiptPdf(
  sale: ReceiptSaleData,
  store: ReceiptStoreInfo = {}
): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const branchLabel = getBranchLabel(sale.branch);
  const phone = store.phone || "0987-872-888";
  const whatsapp = store.whatsapp ? `+${store.whatsapp.replace(/\D/g, "")}` : "+886 987-872-888";
  const statusLabel = getSaleStatusLabel(sale);
  const tradeInPayout = getTradeInPayout(sale);
  const netPayable = Math.max(
    0,
    Number(sale.total_amount || 0) - Number(sale.trade_in_amount || 0)
  );

  // Red top accent line
  doc.setFillColor(220, 38, 38);
  doc.rect(14, 12, 182, 1.5, "F");

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(17, 24, 39);
  doc.text("YUNI COUNTER", 14, 21);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(75, 85, 99);
  doc.text(
    `First Square 3F, ${branchLabel}, Taichung, Taiwan`,
    14,
    26
  );
  doc.text(`Tel: ${phone} | WhatsApp: ${whatsapp}`, 14, 30.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(220, 38, 38);
  doc.text("SALES INVOICE", 196, 20, { align: "right" });

  doc.setFont("courier", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(17, 24, 39);
  doc.text(sale.invoice_number, 196, 25.5, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(`STATUS: ${statusLabel}`, 196, 30.5, { align: "right" });

  doc.setDrawColor(229, 231, 235);
  doc.line(14, 34, 196, 34);

  // Metadata
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(17, 24, 39);
  doc.text(`Customer : ${sale.customer?.name || "Walk-in Customer"}`, 14, 41);
  doc.text(
    `Contact  : ${sale.customer?.whatsapp || sale.customer?.phone || "-"}`,
    14,
    46
  );
  doc.text(`Date     : ${formatDateTimeEN(sale.sale_date)}`, 115, 41);
  doc.text(`Payment  : ${getPaymentMethodLabel(sale)}`, 115, 46);

  const tableRows = (sale.items || []).map((item, idx) => {
    const specs = buildUnitSpecs(item.product_unit);
    const ids = buildUnitIdentifiers(item.product_unit);
    const detail = [item.product?.name || "Item", specs, ids]
      .filter(Boolean)
      .join("\n");
    const warranty = item.warranty_until
      ? `${item.warranty_days} days\n(${formatDateEN(item.warranty_until)})`
      : item.warranty_days > 0
      ? `${item.warranty_days} days`
      : "-";

    return [
      String(idx + 1),
      detail,
      warranty,
      String(item.qty),
      formatTWD(item.unit_price),
      formatTWD(item.subtotal),
    ];
  });

  autoTable(doc, {
    startY: 52,
    head: [["No", "Product & IMEI / SN", "Warranty", "Qty", "Price", "Subtotal"]],
    body: tableRows,
    theme: "grid",
    styles: {
      fontSize: 8.5,
      cellPadding: 3,
      textColor: [17, 24, 39],
      lineColor: [229, 231, 235],
    },
    headStyles: {
      fillColor: [17, 24, 39],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      1: { cellWidth: 78 },
      2: { halign: "center", cellWidth: 26 },
      3: { halign: "center", cellWidth: 12 },
      4: { halign: "right", cellWidth: 28 },
      5: { halign: "right", cellWidth: 28 },
    },
  });

  const finalY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY || 90) + 8;

  let leftY = finalY;
  if (sale.trade_ins && sale.trade_ins.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("Trade-In Devices:", 14, leftY);
    leftY += 4.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    for (const ti of sale.trade_ins) {
      const name = ti.product_unit?.product?.name || "Trade-In Device";
      const imei = ti.product_unit?.imei_1 ? ` (${ti.product_unit.imei_1})` : "";
      doc.text(`• ${name}${imei}: -${formatTWD(ti.agreed_value)}`, 14, leftY);
      leftY += 4.5;
    }
    leftY += 2;
  }

  if (sale.installment_plan) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("Store Installment Plan:", 14, leftY);
    leftY += 4.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(
      `DP: ${formatTWD(sale.installment_plan.dp_amount)} | Admin: ${formatTWD(
        sale.installment_plan.admin_fee
      )}`,
      14,
      leftY
    );
    leftY += 4.5;
    doc.text(
      `Remaining Balance: ${formatTWD(
        sale.installment_plan.total_receivable
      )} (${sale.installment_plan.tenor_months}x @ ${formatTWD(
        sale.installment_plan.monthly_amount
      )}/mo)`,
      14,
      leftY
    );
    leftY += 4.5;
  }

  // Right totals
  let rightY = finalY;
  const labelX = 128;
  const valX = 196;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text("Subtotal", labelX, rightY);
  doc.text(formatTWD(sale.subtotal), valX, rightY, { align: "right" });
  rightY += 5;

  if (Number(sale.discount_amount) > 0) {
    doc.text("Discount", labelX, rightY);
    doc.text(`-${formatTWD(sale.discount_amount)}`, valX, rightY, {
      align: "right",
    });
    rightY += 5;
  }
  if (Number(sale.trade_in_amount) > 0) {
    doc.text("Trade-In Credit", labelX, rightY);
    doc.text(`-${formatTWD(sale.trade_in_amount)}`, valX, rightY, {
      align: "right",
    });
    rightY += 5;
  }

  doc.setDrawColor(17, 24, 39);
  doc.line(labelX, rightY - 1.5, valX, rightY - 1.5);
  rightY += 3;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Total Due", labelX, rightY);
  doc.text(formatTWD(netPayable), valX, rightY, { align: "right" });
  rightY += 5.5;

  doc.setFontSize(9.5);
  doc.text("Paid Now", labelX, rightY);
  doc.text(formatTWD(sale.paid_amount), valX, rightY, { align: "right" });
  if (tradeInPayout > 0) {
    rightY += 5;
    doc.setTextColor(180, 83, 9);
    doc.text("Store Payout (Downgrade)", labelX, rightY);
    doc.text(formatTWD(tradeInPayout), valX, rightY, { align: "right" });
    doc.setTextColor(17, 24, 39);
  }

  const footerY = Math.max(leftY, rightY) + 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(107, 114, 128);
  doc.text(
    "Warranty Terms: Keep this invoice as proof of purchase and store warranty claim. Warranty is void if seal is broken, liquid-damaged, or dropped.",
    14,
    footerY,
    { maxWidth: 182 }
  );

  doc.save(`Receipt-${sale.invoice_number}.pdf`);
}
