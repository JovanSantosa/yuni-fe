import { jsPDF } from "jspdf";
import autoTable, { type RowInput } from "jspdf-autotable";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { formatTWD } from "@/components/shared/ProductCard";
import { formatDateID, formatDateTimeID } from "@/lib/date";

export type ReportTab = "balance_sheet" | "profit_loss" | "journals";

export interface AccountLine {
  id: number | string;
  code: string;
  name: string;
  subtype?: string | null;
  balance: number | string;
}

export interface BalanceSheetData {
  as_of_date: string;
  assets: {
    accounts: AccountLine[];
    total: number;
  };
  liabilities: {
    accounts: AccountLine[];
    total: number;
  };
  equity: {
    paid_in_capital: number;
    drawings: number;
    retained_earnings: number;
    current_net_profit: number;
    total: number;
  };
  total_liabilities_and_equity: number;
  is_balanced: boolean;
}

export interface ProfitLossData {
  period: {
    start_date: string;
    end_date: string;
  };
  revenue: {
    sales: number;
    installment_fees: number;
    service_revenue?: number;
    discounts_and_returns: number;
    net_revenue: number;
  };
  cogs: number;
  gross_profit: number;
  expenses: AccountLine[];
  total_expenses: number;
  net_profit: number;
}

export interface JournalLineItem {
  id: number | string;
  debit: number | string;
  credit: number | string;
  memo?: string | null;
  account?: {
    code?: string | null;
    name?: string | null;
  } | null;
}

export interface JournalEntryItem {
  id: number | string;
  entry_number: string;
  entry_date: string;
  description: string;
  lines?: JournalLineItem[];
}

export const SUBTYPE_LABELS: Record<string, string> = {
  cash_bank: "Kas & Bank",
  ewallet: "Dompet Digital / E-Wallet",
  receivable: "Piutang Usaha & Cicilan",
  inventory: "Persediaan Barang Dagang",
  fixed_asset: "Aset Tetap",
  payable: "Hutang Usaha",
  tax_payable: "Hutang Pajak",
};

export const ASSET_SUBTYPE_ORDER = [
  "cash_bank",
  "ewallet",
  "receivable",
  "inventory",
  "fixed_asset",
];

export const REPORT_DOC_INFO: Record<
  ReportTab,
  { docCode: string; shortCode: string; title: string; subtitle: string }
> = {
  balance_sheet: {
    docCode: "DOC-FIN-NERACA",
    shortCode: "NRC",
    title: "LAPORAN POSISI KEUANGAN (NERACA)",
    subtitle: "Ikhtisar Aktiva (Aset), Kewajiban, dan Ekuitas Usaha",
  },
  profit_loss: {
    docCode: "DOC-FIN-LABARUGI",
    shortCode: "LR",
    title: "LAPORAN LABA RUGI (PROFIT & LOSS)",
    subtitle: "Ikhtisar Pendapatan, Harga Pokok Penjualan, dan Beban Operasional",
  },
  journals: {
    docCode: "DOC-FIN-JURNAL",
    shortCode: "JRN",
    title: "BUKU JURNAL UMUM (GENERAL LEDGER)",
    subtitle: "Catatan Kronologis Transaksi Akuntansi Double-Entry",
  },
};

export function formatAccountingTWD(
  value: number | string | null | undefined,
  options?: { deduction?: boolean }
): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return "NT$ 0";
  if (num < 0 || (options?.deduction && num > 0)) {
    return `(${formatTWD(Math.abs(num))})`;
  }
  return formatTWD(num);
}

export function formatPercent(part: number, whole: number): string {
  if (!whole || Number.isNaN(part) || Number.isNaN(whole)) return "0,0%";
  const pct = (part / whole) * 100;
  return `${pct.toFixed(1).replace(".", ",")}%`;
}

export function groupAssetAccounts(accounts: AccountLine[] = []) {
  const groups = new Map<string, AccountLine[]>();
  accounts.forEach((acc) => {
    const key = acc.subtype || "other_asset";
    const list = groups.get(key) || [];
    list.push(acc);
    groups.set(key, list);
  });

  const keys = Array.from(groups.keys()).sort((a, b) => {
    const idxA = ASSET_SUBTYPE_ORDER.indexOf(a);
    const idxB = ASSET_SUBTYPE_ORDER.indexOf(b);
    if (idxA === -1 && idxB === -1) return a.localeCompare(b);
    if (idxA === -1) return 1;
    if (idxB === -1) return -1;
    return idxA - idxB;
  });

  return keys.map((key) => ({
    key,
    label: SUBTYPE_LABELS[key] || "Aset Lainnya",
    accounts: groups.get(key) || [],
  }));
}

export function buildDocumentNumber(tab: ReportTab, dateStr?: string): string {
  const seq = tab === "balance_sheet" ? "01" : tab === "profit_loss" ? "02" : "03";
  const shortCode = REPORT_DOC_INFO[tab].shortCode;
  const match = dateStr?.match(/^(\d{4})-(\d{2})/);
  const now = new Date();
  const year = match ? match[1] : String(now.getFullYear());
  const month = match ? match[2] : String(now.getMonth() + 1).padStart(2, "0");
  return `${seq}/YC-FIN/${shortCode}/${month}/${year}`;
}

export interface DocumentExportPayload {
  tab: ReportTab;
  documentNumber: string;
  periodLabel: string;
  openingParagraph: string;
  closingNote: string;
  generatedAt: string;
  signDateLabel: string;
  balanceSheet?: BalanceSheetData | null;
  profitLoss?: ProfitLossData | null;
  journals?: JournalEntryItem[];
}

interface StatementExportRow {
  kind: "section" | "subheader" | "item" | "subtotal" | "grand";
  code?: string;
  label: string;
  sublabel?: string;
  amountText?: string;
  isNegative?: boolean;
}

function buildBalanceSheetRows(data: BalanceSheetData): StatementExportRow[] {
  const rows: StatementExportRow[] = [{ kind: "section", label: "I. AKTIVA (ASET)" }];
  const grouped = groupAssetAccounts(data.assets.accounts);

  if (grouped.length === 0) {
    rows.push({ kind: "item", code: "-", label: "Belum ada akun aset tercatat", amountText: "NT$ 0" });
  } else {
    grouped.forEach((group) => {
      rows.push({ kind: "subheader", label: group.label });
      group.accounts.forEach((acc) => {
        const val = Number(acc.balance || 0);
        rows.push({
          kind: "item",
          code: acc.code,
          label: acc.name,
          amountText: formatAccountingTWD(val),
          isNegative: val < 0,
        });
      });
    });
  }

  rows.push({
    kind: "grand",
    label: "TOTAL AKTIVA (ASET)",
    amountText: formatAccountingTWD(data.assets.total),
  });

  rows.push({ kind: "section", label: "II. PASIVA (KEWAJIBAN & EKUITAS)" });
  rows.push({ kind: "subheader", label: "A. Kewajiban (Liabilitas)" });

  if (data.liabilities.accounts.length === 0) {
    rows.push({
      kind: "item",
      code: "-",
      label: "Tidak ada saldo kewajiban aktif per tanggal pelaporan",
      amountText: "NT$ 0",
    });
  } else {
    data.liabilities.accounts.forEach((acc) => {
      const val = Number(acc.balance || 0);
      rows.push({
        kind: "item",
        code: acc.code,
        label: acc.name,
        amountText: formatAccountingTWD(val),
        isNegative: val < 0,
      });
    });
  }

  rows.push({
    kind: "subtotal",
    label: "Total Kewajiban",
    amountText: formatAccountingTWD(data.liabilities.total),
  });

  rows.push({ kind: "subheader", label: "B. Ekuitas Pemilik (Modal)" });
  rows.push({
    kind: "item",
    code: "3100",
    label: "Modal Disetor Pemilik",
    amountText: formatAccountingTWD(data.equity.paid_in_capital),
  });
  rows.push({
    kind: "item",
    code: "3300",
    label: "Laba Ditahan (Periode Sebelumnya)",
    amountText: formatAccountingTWD(data.equity.retained_earnings),
  });
  rows.push({
    kind: "item",
    code: "3999",
    label: "Laba / Rugi Periode Berjalan",
    amountText: formatAccountingTWD(data.equity.current_net_profit),
    isNegative: Number(data.equity.current_net_profit) < 0,
  });
  rows.push({
    kind: "item",
    code: "3200",
    label: "Prive / Penarikan Dana Pemilik",
    amountText: formatAccountingTWD(data.equity.drawings, {
      deduction: Number(data.equity.drawings) > 0,
    }),
    isNegative: Number(data.equity.drawings) > 0,
  });
  rows.push({
    kind: "subtotal",
    label: "Total Ekuitas",
    amountText: formatAccountingTWD(data.equity.total),
  });
  rows.push({
    kind: "grand",
    label: "TOTAL KEWAJIBAN & EKUITAS",
    amountText: formatAccountingTWD(data.total_liabilities_and_equity),
  });

  return rows;
}

function buildProfitLossRows(data: ProfitLossData): StatementExportRow[] {
  const grossMargin = formatPercent(data.gross_profit, data.revenue.net_revenue);
  const netMargin = formatPercent(data.net_profit, data.revenue.net_revenue);
  const rows: StatementExportRow[] = [
    { kind: "section", label: "I. PENDAPATAN USAHA" },
    {
      kind: "item",
      code: "4100",
      label: "Penjualan Produk & Unit",
      amountText: formatAccountingTWD(data.revenue.sales),
    },
    {
      kind: "item",
      code: "4200",
      label: "Pendapatan Jasa & Biaya Admin Cicilan",
      amountText: formatAccountingTWD(data.revenue.installment_fees),
    },
    {
      kind: "item",
      code: "4004",
      label: "Pendapatan Jasa Servis Unit HP",
      amountText: formatAccountingTWD(data.revenue.service_revenue ?? 0),
    },
    {
      kind: "item",
      code: "4900",
      label: "Potongan, Diskon & Retur Penjualan",
      amountText: formatAccountingTWD(data.revenue.discounts_and_returns, {
        deduction: Number(data.revenue.discounts_and_returns) > 0,
      }),
      isNegative: Number(data.revenue.discounts_and_returns) > 0,
    },
    {
      kind: "subtotal",
      label: "Penjualan Bersih (Net Revenue)",
      amountText: formatAccountingTWD(data.revenue.net_revenue),
    },
    { kind: "section", label: "II. HARGA POKOK PENJUALAN (HPP)" },
    {
      kind: "item",
      code: "5100",
      label: "Beban Pokok Penjualan Unit & Barang",
      amountText: formatAccountingTWD(data.cogs, { deduction: Number(data.cogs) > 0 }),
      isNegative: Number(data.cogs) > 0,
    },
    {
      kind: "subtotal",
      label: `LABA KOTOR (GROSS PROFIT) — Margin ${grossMargin}`,
      amountText: formatAccountingTWD(data.gross_profit),
    },
    { kind: "section", label: "III. BEBAN OPERASIONAL USAHA" },
  ];

  if (data.expenses.length === 0) {
    rows.push({
      kind: "item",
      code: "-",
      label: "Tidak ada beban operasional tercatat pada periode ini",
      amountText: "NT$ 0",
    });
  } else {
    data.expenses.forEach((exp) => {
      rows.push({
        kind: "item",
        code: exp.code,
        label: exp.name,
        amountText: formatAccountingTWD(exp.balance),
      });
    });
  }

  rows.push({
    kind: "subtotal",
    label: "Total Beban Operasional",
    amountText: formatAccountingTWD(data.total_expenses),
  });
  rows.push({
    kind: "grand",
    label: `${
      Number(data.net_profit) >= 0 ? "LABA BERSIH USAHA" : "RUGI BERSIH USAHA"
    } — Margin ${netMargin}`,
    amountText: formatAccountingTWD(data.net_profit),
    isNegative: Number(data.net_profit) < 0,
  });

  return rows;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/* -------------------------------------------------------------------------- */
/* PDF Export (.pdf)                                                          */
/* -------------------------------------------------------------------------- */

export function downloadFinancialReportPdf(payload: DocumentExportPayload) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const info = REPORT_DOC_INFO[payload.tab];
  const marginX = 16;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - marginX * 2;
  let y = 16;

  // Kop Surat
  doc.setFillColor(227, 48, 56);
  doc.rect(marginX, y, 1.8, 12, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(24, 24, 27);
  doc.text("YUNI COUNTER TAIWAN", marginX + 4.5, y + 4.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(82, 82, 91);
  doc.text("Pusat Penjualan Gadget, Aksesoris & Servis Resmi", marginX + 4.5, y + 8.8);
  doc.text(
    "First Square Lt. 3 Room 281 & Room 330, Central District, Taichung City",
    marginX + 4.5,
    y + 12.6
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(24, 24, 27);
  doc.text(info.docCode, pageWidth - marginX, y + 4, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setTextColor(82, 82, 91);
  doc.text("Mata Uang: NTD (NT$)", pageWidth - marginX, y + 8.5, { align: "right" });
  doc.text(
    `Dicetak: ${payload.generatedAt ? formatDateTimeID(payload.generatedAt) : "-"}`,
    pageWidth - marginX,
    y + 12.5,
    { align: "right" }
  );

  y += 16;
  doc.setDrawColor(24, 24, 27);
  doc.setLineWidth(0.7);
  doc.line(marginX, y, pageWidth - marginX, y);
  doc.setLineWidth(0.25);
  doc.line(marginX, y + 1.1, pageWidth - marginX, y + 1.1);

  // Title
  y += 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(24, 24, 27);
  doc.text(info.title, pageWidth / 2, y, { align: "center" });

  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(63, 63, 70);
  doc.text(payload.periodLabel, pageWidth / 2, y, { align: "center" });

  // Formal Letter Metadata
  y += 7;
  doc.setFontSize(8.5);
  const metaRows = [
    ["Nomor Dokumen", ":", payload.documentNumber],
    ["Perihal", ":", info.title],
    ["Periode Laporan", ":", payload.periodLabel],
  ];
  metaRows.forEach(([label, colon, val]) => {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(63, 63, 70);
    doc.text(label, marginX, y);
    doc.text(colon, marginX + 30, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(24, 24, 27);
    doc.text(val, marginX + 33, y);
    y += 4.5;
  });

  // Opening paragraph
  y += 2;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.setTextColor(39, 39, 42);
  const openingLines = doc.splitTextToSize(payload.openingParagraph, contentWidth);
  doc.text(openingLines, marginX, y);
  y += openingLines.length * 4.2 + 3;

  // Statement Table
  if (payload.tab === "balance_sheet" || payload.tab === "profit_loss") {
    const statementRows =
      payload.tab === "balance_sheet" && payload.balanceSheet
        ? buildBalanceSheetRows(payload.balanceSheet)
        : payload.profitLoss
        ? buildProfitLossRows(payload.profitLoss)
        : [];

    const body: RowInput[] = statementRows.map((row) => {
      if (row.kind === "section") {
        return [
          {
            content: row.label,
            colSpan: 3,
            styles: {
              fontStyle: "bold",
              fillColor: [228, 228, 231],
              textColor: [24, 24, 27],
              fontSize: 8.5,
              cellPadding: { top: 2.2, bottom: 2.2, left: 2.5, right: 2.5 },
            },
          },
        ];
      }
      if (row.kind === "subheader") {
        return [
          {
            content: row.label,
            colSpan: 3,
            styles: {
              fontStyle: "bold",
              fillColor: [244, 244, 245],
              textColor: [63, 63, 70],
              fontSize: 8.2,
              cellPadding: { top: 1.8, bottom: 1.8, left: 4, right: 2.5 },
            },
          },
        ];
      }
      if (row.kind === "subtotal" || row.kind === "grand") {
        const isGrand = row.kind === "grand";
        return [
          {
            content: row.label,
            colSpan: 2,
            styles: {
              fontStyle: "bold",
              fillColor: isGrand ? [228, 228, 231] : [244, 244, 245],
              textColor: [24, 24, 27],
              fontSize: isGrand ? 9 : 8.5,
              cellPadding: { top: 2.2, bottom: 2.2, left: 2.5, right: 2.5 },
            },
          },
          {
            content: row.amountText || "NT$ 0",
            styles: {
              fontStyle: "bold",
              halign: "right",
              fillColor: isGrand ? [228, 228, 231] : [244, 244, 245],
              textColor: row.isNegative ? [190, 18, 60] : [24, 24, 27],
              fontSize: isGrand ? 9 : 8.5,
              cellPadding: { top: 2.2, bottom: 2.2, left: 2.5, right: 2.5 },
            },
          },
        ];
      }
      return [
        {
          content: row.code || "",
          styles: { textColor: [82, 82, 91], fontSize: 8 },
        },
        {
          content: row.label,
          styles: { cellPadding: { top: 1.8, bottom: 1.8, left: 4, right: 2.5 } },
        },
        {
          content: row.amountText || "NT$ 0",
          styles: {
            halign: "right",
            textColor: row.isNegative ? [190, 18, 60] : [24, 24, 27],
          },
        },
      ];
    });

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [["Kode", "Uraian Pos & Nama Akun", "Nominal (NTD)"]],
      body,
      theme: "grid",
      headStyles: {
        fillColor: [24, 24, 27],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 8.5,
      },
      styles: {
        font: "helvetica",
        fontSize: 8.3,
        lineColor: [212, 212, 216],
        lineWidth: 0.2,
        cellPadding: { top: 1.8, bottom: 1.8, left: 2.5, right: 2.5 },
      },
      columnStyles: {
        0: { cellWidth: 22 },
        1: { cellWidth: contentWidth - 64 },
        2: { cellWidth: 42, halign: "right" },
      },
    });
  } else {
    const entries = payload.journals || [];
    let totalDebit = 0;
    let totalCredit = 0;
    const body: RowInput[] = [];

    entries.forEach((entry) => {
      body.push([
        {
          content: `${entry.entry_number}  |  ${formatDateID(entry.entry_date)}  —  ${entry.description}`,
          colSpan: 4,
          styles: {
            fontStyle: "bold",
            fillColor: [244, 244, 245],
            textColor: [24, 24, 27],
            fontSize: 8,
          },
        },
      ]);
      (entry.lines || []).forEach((line) => {
        const debit = Number(line.debit || 0);
        const credit = Number(line.credit || 0);
        totalDebit += debit;
        totalCredit += credit;
        const accountLabel = line.memo && line.memo !== entry.description
          ? `${line.account?.name || "Akun"} (${line.memo})`
          : line.account?.name || "Akun";

        body.push([
          { content: line.account?.code || "-", styles: { textColor: [82, 82, 91] } },
          {
            content: accountLabel,
            styles: {
              cellPadding: {
                top: 1.6,
                bottom: 1.6,
                left: debit === 0 && credit > 0 ? 7 : 2.5,
                right: 2.5,
              },
            },
          },
          { content: debit > 0 ? formatTWD(debit) : "-", styles: { halign: "right" } },
          { content: credit > 0 ? formatTWD(credit) : "-", styles: { halign: "right" } },
        ]);
      });
    });

    body.push([
      {
        content: "TOTAL DEBIT & KREDIT",
        colSpan: 2,
        styles: {
          fontStyle: "bold",
          fillColor: [228, 228, 231],
          textColor: [24, 24, 27],
        },
      },
      {
        content: formatTWD(totalDebit),
        styles: {
          fontStyle: "bold",
          halign: "right",
          fillColor: [228, 228, 231],
          textColor: [24, 24, 27],
        },
      },
      {
        content: formatTWD(totalCredit),
        styles: {
          fontStyle: "bold",
          halign: "right",
          fillColor: [228, 228, 231],
          textColor: [24, 24, 27],
        },
      },
    ]);

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [["Kode", "Nama Akun & Keterangan", "Debit (NTD)", "Kredit (NTD)"]],
      body,
      theme: "grid",
      headStyles: {
        fillColor: [24, 24, 27],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 8.5,
      },
      styles: {
        font: "helvetica",
        fontSize: 8,
        lineColor: [212, 212, 216],
        lineWidth: 0.2,
      },
      columnStyles: {
        0: { cellWidth: 20 },
        1: { cellWidth: contentWidth - 88 },
        2: { cellWidth: 34, halign: "right" },
        3: { cellWidth: 34, halign: "right" },
      },
    });
  }

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } })
    .lastAutoTable?.finalY ?? y + 40;
  let footerY = finalY + 8;

  if (footerY > pageHeight - 55) {
    doc.addPage();
    footerY = 20;
  }

  // Closing Note & Verification
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(39, 39, 42);
  const closingLines = doc.splitTextToSize(payload.closingNote, contentWidth);
  doc.text(closingLines, marginX, footerY);
  footerY += closingLines.length * 4.2 + 8;

  // Dual Signature Columns
  const colLeftCenter = marginX + 38;
  const colRightCenter = pageWidth - marginX - 38;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(82, 82, 91);
  doc.text("Disusun Oleh,", colLeftCenter, footerY, { align: "center" });
  doc.text(payload.signDateLabel, colRightCenter, footerY, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setTextColor(24, 24, 27);
  doc.text("Admin / Keuangan", colLeftCenter, footerY + 4.5, { align: "center" });
  doc.text("Pemilik Usaha (Owner)", colRightCenter, footerY + 4.5, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.text("( ________________________ )", colLeftCenter, footerY + 24, {
    align: "center",
  });
  doc.text("( ________________________ )", colRightCenter, footerY + 24, {
    align: "center",
  });

  // Page numbers on all pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(113, 113, 122);
    doc.text(
      `${info.docCode} • Yuni Counter Taiwan`,
      marginX,
      pageHeight - 8
    );
    doc.text(
      `Halaman ${i} dari ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 8,
      { align: "right" }
    );
  }

  const safeSlug = payload.tab === "balance_sheet"
    ? "Neraca"
    : payload.tab === "profit_loss"
    ? "Laba-Rugi"
    : "Jurnal-Umum";
  doc.save(`Dokumen-${safeSlug}-Yuni-Counter.pdf`);
}

/* -------------------------------------------------------------------------- */
/* Word Export (.docx)                                                        */
/* -------------------------------------------------------------------------- */

const DOCX_NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
};

const DOCX_CELL_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 4, color: "D4D4D8" },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: "D4D4D8" },
  left: { style: BorderStyle.SINGLE, size: 4, color: "D4D4D8" },
  right: { style: BorderStyle.SINGLE, size: 4, color: "D4D4D8" },
};

function makeDocxCell(
  text: string,
  options?: {
    bold?: boolean;
    italic?: boolean;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    fill?: string;
    color?: string;
    size?: number;
    colSpan?: number;
    widthPct?: number;
    indentLeft?: number;
    noBorders?: boolean;
  }
): TableCell {
  return new TableCell({
    columnSpan: options?.colSpan,
    width: options?.widthPct
      ? { size: options.widthPct, type: WidthType.PERCENTAGE }
      : undefined,
    shading: options?.fill
      ? { type: ShadingType.CLEAR, fill: options.fill, color: "auto" }
      : undefined,
    borders: options?.noBorders ? DOCX_NO_BORDERS : DOCX_CELL_BORDERS,
    margins: {
      top: 90,
      bottom: 90,
      left: options?.indentLeft ?? 130,
      right: 130,
    },
    children: text.split("\n").map(
      (line) =>
        new Paragraph({
          alignment: options?.align ?? AlignmentType.LEFT,
          children: [
            new TextRun({
              text: line,
              bold: options?.bold,
              italics: options?.italic,
              color: options?.color ?? "18181B",
              size: options?.size ?? 19,
              font: "Calibri",
            }),
          ],
        })
    ),
  });
}

export async function downloadFinancialReportDocx(payload: DocumentExportPayload) {
  const info = REPORT_DOC_INFO[payload.tab];

  const letterhead = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 68, type: WidthType.PERCENTAGE },
            borders: {
              ...DOCX_NO_BORDERS,
              bottom: { style: BorderStyle.DOUBLE, size: 12, color: "18181B" },
            },
            margins: { bottom: 120, top: 40, left: 0, right: 100 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: "YUNI COUNTER TAIWAN",
                    bold: true,
                    size: 28,
                    color: "18181B",
                    font: "Calibri",
                  }),
                ],
              }),
              new Paragraph({
                children: [
                  new TextRun({
                    text: "Pusat Penjualan Gadget, Aksesoris & Servis Resmi",
                    size: 18,
                    color: "52525B",
                    font: "Calibri",
                  }),
                ],
              }),
              new Paragraph({
                children: [
                  new TextRun({
                    text: "First Square Lt. 3 Room 281 & Room 330, Central District, Taichung City",
                    size: 17,
                    color: "52525B",
                    font: "Calibri",
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 32, type: WidthType.PERCENTAGE },
            borders: {
              ...DOCX_NO_BORDERS,
              bottom: { style: BorderStyle.DOUBLE, size: 12, color: "18181B" },
            },
            margins: { bottom: 120, top: 40, left: 100, right: 0 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: info.docCode,
                    bold: true,
                    size: 18,
                    color: "18181B",
                    font: "Consolas",
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: "Mata Uang: NTD (NT$)",
                    size: 17,
                    color: "52525B",
                    font: "Calibri",
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `Dicetak: ${payload.generatedAt ? formatDateTimeID(payload.generatedAt) : "-"}`,
                    size: 17,
                    color: "52525B",
                    font: "Calibri",
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const metaTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      ["Nomor Dokumen", payload.documentNumber],
      ["Perihal", info.title],
      ["Periode Laporan", payload.periodLabel],
    ].map(
      ([label, val]) =>
        new TableRow({
          children: [
            makeDocxCell(label, { bold: true, widthPct: 24, noBorders: true, size: 18, color: "52525B" }),
            makeDocxCell(`:  ${val}`, { widthPct: 76, noBorders: true, size: 18 }),
          ],
        })
    ),
  });

  let mainTable: Table;

  if (payload.tab === "balance_sheet" || payload.tab === "profit_loss") {
    const statementRows =
      payload.tab === "balance_sheet" && payload.balanceSheet
        ? buildBalanceSheetRows(payload.balanceSheet)
        : payload.profitLoss
        ? buildProfitLossRows(payload.profitLoss)
        : [];

    mainTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            makeDocxCell("Kode", { bold: true, fill: "18181B", color: "FFFFFF", widthPct: 14, size: 19 }),
            makeDocxCell("Uraian Pos & Nama Akun", { bold: true, fill: "18181B", color: "FFFFFF", widthPct: 58, size: 19 }),
            makeDocxCell("Nominal (NTD)", {
              bold: true,
              fill: "18181B",
              color: "FFFFFF",
              widthPct: 28,
              align: AlignmentType.RIGHT,
              size: 19,
            }),
          ],
        }),
        ...statementRows.map((row) => {
          if (row.kind === "section") {
            return new TableRow({
              children: [
                makeDocxCell(row.label, { colSpan: 3, bold: true, fill: "E4E4E7", size: 19 }),
              ],
            });
          }
          if (row.kind === "subheader") {
            return new TableRow({
              children: [
                makeDocxCell(row.label, { colSpan: 3, bold: true, fill: "F4F4F5", color: "3F3F46", size: 18, indentLeft: 220 }),
              ],
            });
          }
          if (row.kind === "subtotal" || row.kind === "grand") {
            const fill = row.kind === "grand" ? "E4E4E7" : "F4F4F5";
            return new TableRow({
              children: [
                makeDocxCell(row.label, { colSpan: 2, bold: true, fill, size: row.kind === "grand" ? 20 : 19 }),
                makeDocxCell(row.amountText || "NT$ 0", {
                  bold: true,
                  fill,
                  align: AlignmentType.RIGHT,
                  color: row.isNegative ? "BE123C" : "18181B",
                  size: row.kind === "grand" ? 20 : 19,
                }),
              ],
            });
          }
          return new TableRow({
            children: [
              makeDocxCell(row.code || "", { color: "52525B", size: 18 }),
              makeDocxCell(row.label, { indentLeft: 220, size: 19 }),
              makeDocxCell(row.amountText || "NT$ 0", {
                align: AlignmentType.RIGHT,
                color: row.isNegative ? "BE123C" : "18181B",
                size: 19,
              }),
            ],
          });
        }),
      ],
    });
  } else {
    const entries = payload.journals || [];
    let totalDebit = 0;
    let totalCredit = 0;
    const rows: TableRow[] = [
      new TableRow({
        tableHeader: true,
        children: [
          makeDocxCell("Kode", { bold: true, fill: "18181B", color: "FFFFFF", widthPct: 12, size: 18 }),
          makeDocxCell("Nama Akun & Keterangan", { bold: true, fill: "18181B", color: "FFFFFF", widthPct: 48, size: 18 }),
          makeDocxCell("Debit (NTD)", { bold: true, fill: "18181B", color: "FFFFFF", widthPct: 20, align: AlignmentType.RIGHT, size: 18 }),
          makeDocxCell("Kredit (NTD)", { bold: true, fill: "18181B", color: "FFFFFF", widthPct: 20, align: AlignmentType.RIGHT, size: 18 }),
        ],
      }),
    ];

    entries.forEach((entry) => {
      rows.push(
        new TableRow({
          children: [
            makeDocxCell(
              `${entry.entry_number}  |  ${formatDateID(entry.entry_date)} — ${entry.description}`,
              { colSpan: 4, bold: true, fill: "F4F4F5", size: 18 }
            ),
          ],
        })
      );
      (entry.lines || []).forEach((line) => {
        const debit = Number(line.debit || 0);
        const credit = Number(line.credit || 0);
        totalDebit += debit;
        totalCredit += credit;
        const label =
          line.memo && line.memo !== entry.description
            ? `${line.account?.name || "Akun"} (${line.memo})`
            : line.account?.name || "Akun";

        rows.push(
          new TableRow({
            children: [
              makeDocxCell(line.account?.code || "-", { color: "52525B", size: 18 }),
              makeDocxCell(label, {
                indentLeft: debit === 0 && credit > 0 ? 320 : 130,
                size: 18,
              }),
              makeDocxCell(debit > 0 ? formatTWD(debit) : "-", {
                align: AlignmentType.RIGHT,
                size: 18,
              }),
              makeDocxCell(credit > 0 ? formatTWD(credit) : "-", {
                align: AlignmentType.RIGHT,
                size: 18,
              }),
            ],
          })
        );
      });
    });

    rows.push(
      new TableRow({
        children: [
          makeDocxCell("TOTAL DEBIT & KREDIT", { colSpan: 2, bold: true, fill: "E4E4E7", size: 19 }),
          makeDocxCell(formatTWD(totalDebit), { bold: true, fill: "E4E4E7", align: AlignmentType.RIGHT, size: 19 }),
          makeDocxCell(formatTWD(totalCredit), { bold: true, fill: "E4E4E7", align: AlignmentType.RIGHT, size: 19 }),
        ],
      })
    );

    mainTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows,
    });
  }

  const signatureTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          makeDocxCell("Disusun Oleh,\nAdmin / Keuangan", {
            align: AlignmentType.CENTER,
            widthPct: 50,
            noBorders: true,
            size: 18,
            color: "3F3F46",
          }),
          makeDocxCell(`${payload.signDateLabel}\nPemilik Usaha (Owner)`, {
            align: AlignmentType.CENTER,
            widthPct: 50,
            noBorders: true,
            size: 18,
            color: "3F3F46",
          }),
        ],
      }),
      new TableRow({
        children: [
          makeDocxCell("\n\n( ________________________ )", {
            align: AlignmentType.CENTER,
            bold: true,
            widthPct: 50,
            noBorders: true,
            size: 18,
          }),
          makeDocxCell("\n\n( ________________________ )", {
            align: AlignmentType.CENTER,
            bold: true,
            widthPct: 50,
            noBorders: true,
            size: 18,
          }),
        ],
      }),
    ],
  });

  const document = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4 Portrait
            margin: { top: 900, right: 900, bottom: 900, left: 900 },
          },
        },
        children: [
          letterhead,
          new Paragraph({ spacing: { before: 220, after: 40 } }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: info.title,
                bold: true,
                size: 24,
                color: "18181B",
                font: "Calibri",
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: payload.periodLabel,
                size: 20,
                color: "52525B",
                font: "Calibri",
              }),
            ],
          }),
          metaTable,
          new Paragraph({
            spacing: { before: 180, after: 180 },
            children: [
              new TextRun({
                text: payload.openingParagraph,
                size: 19,
                color: "27272A",
                font: "Calibri",
              }),
            ],
          }),
          mainTable,
          new Paragraph({
            spacing: { before: 200, after: 220 },
            children: [
              new TextRun({
                text: payload.closingNote,
                size: 18,
                color: "3F3F46",
                font: "Calibri",
              }),
            ],
          }),
          signatureTable,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(document);
  const safeSlug = payload.tab === "balance_sheet"
    ? "Neraca"
    : payload.tab === "profit_loss"
    ? "Laba-Rugi"
    : "Jurnal-Umum";
  triggerBlobDownload(blob, `Dokumen-${safeSlug}-Yuni-Counter.docx`);
}
