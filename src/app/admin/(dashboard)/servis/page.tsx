"use client";

import { useState } from "react";
import useSWR from "swr";
import { swrFetcher, fetchApi } from "@/lib/api";
import {
  AccountBalance,
  Customer,
  PaginatedResponse,
  ServiceOrder,
  ServiceOrderStatus,
  ServiceOrderSummary,
  ServicePaymentMethod,
  ServicePaymentStatus,
} from "@/types/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { ImeiCameraScanner } from "@/components/admin/ImeiCameraScanner";
import { TablePagination, extractPaginationMeta } from "@/components/admin/TablePagination";
import { formatTWD } from "@/components/shared/ProductCard";
import { formatDateTimeEN, toLocalDateInput } from "@/lib/date";
import { useActionLock } from "@/hooks/useActionLock";
import { useAdminI18n } from "@/hooks/useAdminI18n";
import {
  Check,
  ChevronDown,
  Copy,
  CreditCard,
  Edit2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Plus,
  Printer,
  Trash2,
  UserPlus,
  Wrench,
} from "lucide-react";

type ServicesApiResponse = PaginatedResponse<ServiceOrder> & {
  summary?: ServiceOrderSummary;
};

const RECEIPT_STATUS_LABELS: Record<ServiceOrderStatus, string> = {
  queued: "Queued",
  in_progress: "In Progress",
  completed: "Completed",
  picked_up: "Picked Up",
  cancelled: "Cancelled",
};

const RECEIPT_PAYMENT_STATUS_LABELS: Record<ServicePaymentStatus, string> = {
  unpaid: "Unpaid",
  partial: "Partial / DP",
  paid: "Paid",
};

function statusBadgeVariant(status: ServiceOrderStatus): "default" | "secondary" | "outline" | "destructive" {
  switch (status) {
    case "completed":
    case "picked_up":
      return "default";
    case "in_progress":
      return "secondary";
    case "cancelled":
      return "destructive";
    default:
      return "outline";
  }
}

function paymentStatusBadgeClass(status: ServicePaymentStatus): string {
  switch (status) {
    case "paid":
      return "border-emerald-500/40 bg-emerald-500/10 text-emerald-500";
    case "partial":
      return "border-amber-500/40 bg-amber-500/10 text-amber-500";
    default:
      return "border-rose-500/40 bg-rose-500/10 text-rose-500";
  }
}

function getBranchLabel(branch: "room330" | "room281"): string {
  return branch === "room281" ? "Room 281" : "Room 330";
}

function getErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export default function ServisPage() {
  const { ta, fmtDate, fmtDateTime, accountName, branchLabel } = useAdminI18n();
  const statusLabels: Record<ServiceOrderStatus, string> = {
    queued: ta("servis.statusQueued"),
    in_progress: ta("servis.statusInProgress"),
    completed: ta("servis.statusCompleted"),
    picked_up: ta("servis.statusPickedUp"),
    cancelled: ta("servis.statusCancelled"),
  };
  const serviceStatusOptions: Array<{ value: ServiceOrderStatus; label: string }> = [
    { value: "queued", label: ta("servis.statusQueued") },
    { value: "in_progress", label: ta("servis.statusInProgressLong") },
    { value: "completed", label: ta("servis.statusCompleted") },
    { value: "picked_up", label: ta("servis.statusPickedUpLong") },
    { value: "cancelled", label: ta("servis.statusCancelled") },
  ];
  const paymentStatusLabels: Record<ServicePaymentStatus, string> = {
    unpaid: ta("servis.payUnpaid"),
    partial: ta("servis.payPartial"),
    paid: ta("servis.payPaid"),
  };
  const paymentMethodLabels: Record<ServicePaymentMethod, string> = {
    cash: ta("common.cash"),
    transfer: ta("common.transfer"),
    linepay: ta("common.linepay"),
    mixed: ta("common.mixed"),
  };
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("all");
  const [revealedNotes, setRevealedNotes] = useState<Record<number, boolean>>({});

  const { data: servicesRes, isLoading, mutate } = useSWR<ServicesApiResponse>(
    `/admin/services?page=${page}&per_page=${perPage}&branch=${branchFilter}&status=${statusFilter}&payment_status=${paymentStatusFilter}${search ? `&search=${encodeURIComponent(search)}` : ""}`,
    swrFetcher
  );
  const { data: customersRes, mutate: mutateCustomers } = useSWR<{ data: Customer[] }>("/admin/customers", swrFetcher);
  const { data: accountsRes, mutate: mutateAccounts } = useSWR<{ data: AccountBalance[] }>("/admin/accounts", swrFetcher);

  const orders = servicesRes?.data || [];
  const meta = extractPaginationMeta(servicesRes, perPage);
  const summary = servicesRes?.summary || {
    active_count: 0,
    unpaid_count: 0,
    total_paid: 0,
    total_cost: 0,
    total_fee: 0,
    net_profit: 0,
  };
  const customers = customersRes?.data || [];
  const paymentAccounts = (accountsRes?.data || []).filter((a) =>
    ["cash", "bank", "ewallet"].includes(a.subtype || "")
  );

  // Create / Edit Service Order Dialog State
  const [formOpen, setFormOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<ServiceOrder | null>(null);
  const [branch, setBranch] = useState<"room330" | "room281">("room330");
  const [customerId, setCustomerId] = useState("");
  const [deviceType, setDeviceType] = useState("");
  const [imeiOrSn, setImeiOrSn] = useState("");
  const [serviceDescription, setServiceDescription] = useState("");
  const [accountSecurityNote, setAccountSecurityNote] = useState("");
  const [serviceCost, setServiceCost] = useState("0");
  const [costAccountId, setCostAccountId] = useState("");
  const [serviceFee, setServiceFee] = useState("0");
  const [paidAmount, setPaidAmount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<ServicePaymentMethod>("cash");
  const [paymentAccountId, setPaymentAccountId] = useState("");
  const [status, setStatus] = useState<ServiceOrderStatus>("queued");
  const [notes, setNotes] = useState("");

  // Quick Customer Modal
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custIdNo, setCustIdNo] = useState("");

  // Record Payment Modal (DP / Pelunasan)
  const [payOpen, setPayOpen] = useState(false);
  const [payOrder, setPayOrder] = useState<ServiceOrder | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payDate, setPayDate] = useState(() => toLocalDateInput());
  const [payMethod, setPayMethod] = useState<ServicePaymentMethod>("cash");
  const [payAccountId, setPayAccountId] = useState("");
  const [payNotes, setPayNotes] = useState("");

  // Receipt / Tanda Terima Modal
  const [receiptOrder, setReceiptOrder] = useState<ServiceOrder | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const { run, isLocked } = useActionLock();
  const isSavingOrder = isLocked("save-service");
  const isSavingCust = isLocked("quick-service-cust");
  const isSavingPayment = isLocked("pay-service");

  const defaultAccountForBranch = (targetBranch: "room330" | "room281") => {
    const found = paymentAccounts.find((a) => a.branch === targetBranch) || paymentAccounts[0];
    return found ? String(found.id) : "";
  };

  const openCreateModal = () => {
    const defaultAcc = defaultAccountForBranch("room330");
    setEditingOrder(null);
    setBranch("room330");
    setCustomerId("");
    setDeviceType("");
    setImeiOrSn("");
    setServiceDescription("");
    setAccountSecurityNote("");
    setServiceCost("0");
    setCostAccountId(defaultAcc);
    setServiceFee("0");
    setPaidAmount("0");
    setPaymentMethod("cash");
    setPaymentAccountId(defaultAcc);
    setStatus("queued");
    setNotes("");
    setFormOpen(true);
  };

  const openEditModal = (order: ServiceOrder) => {
    const defaultAcc = defaultAccountForBranch(order.branch);
    setEditingOrder(order);
    setBranch(order.branch);
    setCustomerId(String(order.customer_id));
    setDeviceType(order.device_type);
    setImeiOrSn(order.imei_or_sn || "");
    setServiceDescription(order.service_description);
    setAccountSecurityNote(order.account_security_note || "");
    setServiceCost(String(Number(order.service_cost || 0)));
    setCostAccountId(order.cost_account_id ? String(order.cost_account_id) : defaultAcc);
    setServiceFee(String(Number(order.service_fee || 0)));
    setPaidAmount(String(Number(order.paid_amount || 0)));
    setPaymentMethod(order.payment_method || "cash");
    setPaymentAccountId(order.payment_account_id ? String(order.payment_account_id) : defaultAcc);
    setStatus(order.status);
    setNotes(order.notes || "");
    setFormOpen(true);
  };

  const openPayModal = (order: ServiceOrder) => {
    const remaining = Math.max(0, Number(order.service_fee || 0) - Number(order.paid_amount || 0));
    setPayOrder(order);
    setPayAmount(remaining > 0 ? String(remaining) : "");
    setPayDate(toLocalDateInput());
    setPayMethod(order.payment_method || "cash");
    setPayAccountId(
      order.payment_account_id ? String(order.payment_account_id) : defaultAccountForBranch(order.branch)
    );
    setPayNotes("");
    setPayOpen(true);
  };

  const handleBranchChange = (nextBranch: "room330" | "room281") => {
    setBranch(nextBranch);
    const branchAcc = defaultAccountForBranch(nextBranch);
    if (branchAcc && !editingOrder) {
      setCostAccountId(branchAcc);
      setPaymentAccountId(branchAcc);
    }
  };

  const handleScannedImei = async (scanned: string) => {
    setImeiOrSn(scanned);
    const digits = scanned.replace(/\D+/g, "");
    if (digits.length < 8 || deviceType.trim()) {
      return;
    }
    try {
      const res = await fetchApi("/admin/imei/lookup", {
        method: "POST",
        requireAuth: true,
        body: JSON.stringify({ imei: digits, use_external_api: false }),
      });
      const suggested = res?.data?.suggested;
      if (suggested?.model_name) {
        const label = [suggested.brand_name, suggested.model_name].filter(Boolean).join(" ").trim();
        if (label) {
          setDeviceType(label);
          toast.success(ta("servis.toastDeviceDetected", { device: label }));
        }
      }
    } catch {
      // Optional TAC hint only; ignore lookup errors during scan
    }
  };

  const handleSaveOrder = async () => {
    if (!customerId) {
      toast.error(ta("servis.toastCustomerRequired"));
      return;
    }
    if (!deviceType.trim()) {
      toast.error(ta("servis.toastDeviceRequired"));
      return;
    }
    if (!serviceDescription.trim()) {
      toast.error(ta("servis.toastIssueRequired"));
      return;
    }

    const numCost = Math.max(0, Number(serviceCost || 0));
    const numFee = Math.max(0, Number(serviceFee || 0));
    const numPaid = Math.max(0, Number(paidAmount || 0));

    if (!editingOrder && numFee > 0 && numPaid > numFee) {
      toast.error(ta("servis.toastPaidExceedsFee"));
      return;
    }

    await run(
      async () => {
        try {
          if (editingOrder) {
            await fetchApi(`/admin/services/${editingOrder.id}`, {
              method: "PUT",
              requireAuth: true,
              body: JSON.stringify({
                branch,
                customer_id: Number(customerId),
                device_type: deviceType.trim(),
                imei_or_sn: imeiOrSn.trim() || null,
                service_description: serviceDescription.trim(),
                account_security_note: accountSecurityNote.trim() || null,
                service_cost: numCost,
                cost_account_id: costAccountId ? Number(costAccountId) : null,
                service_fee: numFee,
                status,
                notes: notes.trim() || null,
              }),
            });
            toast.success(ta("servis.toastOrderUpdated"));
          } else {
            await fetchApi("/admin/services", {
              method: "POST",
              requireAuth: true,
              body: JSON.stringify({
                branch,
                customer_id: Number(customerId),
                device_type: deviceType.trim(),
                imei_or_sn: imeiOrSn.trim() || null,
                service_description: serviceDescription.trim(),
                account_security_note: accountSecurityNote.trim() || null,
                service_cost: numCost,
                cost_account_id: numCost > 0 && costAccountId ? Number(costAccountId) : null,
                service_fee: numFee,
                paid_amount: numPaid,
                payment_method: numPaid > 0 ? paymentMethod : null,
                payment_account_id: numPaid > 0 && paymentAccountId ? Number(paymentAccountId) : null,
                status,
                notes: notes.trim() || null,
              }),
            });
            toast.success(ta("servis.toastOrderCreated"));
          }
          setFormOpen(false);
          await Promise.all([mutate(), mutateAccounts()]);
        } catch (err: unknown) {
          toast.error(ta("servis.toastOrderSaveFailed"), {
            description: getErrorMessage(err, ta("errorBoundary.fallbackMsg")),
          });
        }
      },
      { key: "save-service" }
    );
  };

  const handleQuickAddCustomer = async () => {
    if (!custName.trim()) {
      toast.error(ta("servis.toastCustNameRequired"));
      return;
    }
    await run(
      async () => {
        try {
          const res = await fetchApi("/admin/customers", {
            method: "POST",
            requireAuth: true,
            body: JSON.stringify({
              name: custName.trim(),
              phone: custPhone.trim() || null,
              whatsapp: custPhone.trim() || null,
              id_number: custIdNo.trim() || null,
            }),
          });
          await mutateCustomers();
          setCustomerId(String(res.data.id));
          setCustName("");
          setCustPhone("");
          setCustIdNo("");
          setNewCustomerOpen(false);
          toast.success(ta("servis.toastCustAdded"));
        } catch (err: unknown) {
          toast.error(ta("servis.toastCustFailed"), {
            description: getErrorMessage(err, ta("errorBoundary.fallbackMsg")),
          });
        }
      },
      { key: "quick-service-cust" }
    );
  };

  const handleSubmitPayment = async () => {
    if (!payOrder) return;
    const amt = Number(payAmount);
    if (!amt || amt <= 0) {
      toast.error(ta("servis.toastPayPositive"));
      return;
    }
    if (!payAccountId) {
      toast.error(ta("servis.toastPayAccountRequired"));
      return;
    }

    await run(
      async () => {
        try {
          await fetchApi(`/admin/services/${payOrder.id}/payments`, {
            method: "POST",
            requireAuth: true,
            body: JSON.stringify({
              amount: amt,
              payment_date: payDate,
              payment_method: payMethod,
              account_id: Number(payAccountId),
              notes: payNotes.trim() || null,
            }),
          });
          toast.success(ta("servis.toastPaySuccess"));
          setPayOpen(false);
          await Promise.all([mutate(), mutateAccounts()]);
        } catch (err: unknown) {
          toast.error(ta("servis.toastPayFailed"), {
            description: getErrorMessage(err, ta("errorBoundary.fallbackMsg")),
          });
        }
      },
      { key: "pay-service" }
    );
  };

  const handleQuickStatusChange = async (order: ServiceOrder, nextStatus: ServiceOrderStatus) => {
    if (order.status === nextStatus) return;
    await run(
      async () => {
        try {
          await fetchApi(`/admin/services/${order.id}`, {
            method: "PUT",
            requireAuth: true,
            body: JSON.stringify({ status: nextStatus }),
          });
          toast.success(ta("servis.toastStatusUpdated", { number: order.service_number, status: statusLabels[nextStatus] }));
          await mutate();
        } catch (err: unknown) {
          toast.error(ta("servis.toastStatusFailed"), {
            description: getErrorMessage(err, ta("errorBoundary.fallbackMsg")),
          });
        }
      },
      { key: `status-srv-${order.id}` }
    );
  };

  const handleDeleteOrder = async (order: ServiceOrder) => {
    await run(
      async () => {
        try {
          await fetchApi(`/admin/services/${order.id}`, {
            method: "DELETE",
            requireAuth: true,
          });
          toast.success(ta("servis.toastDeleteSuccess"));
          if (orders.length === 1 && page > 1) {
            setPage((p) => Math.max(1, p - 1));
          }
          await mutate();
        } catch (err: unknown) {
          toast.error(ta("servis.toastDeleteFailed"), {
            description: getErrorMessage(err, ta("errorBoundary.fallbackMsg")),
          });
        }
      },
      { key: `del-srv-${order.id}` }
    );
  };

  const copyServiceReceipt = (order: ServiceOrder) => {
    const remaining = Math.max(0, Number(order.service_fee || 0) - Number(order.paid_amount || 0));
    const lines = [
      `*YUNI COUNTER - SERVICE RECEIPT ${order.service_number}*`,
      `Branch: ${getBranchLabel(order.branch)}`,
      `Received Date: ${formatDateTimeEN(order.received_at)}`,
      `Customer: ${order.customer?.name || "-"}${order.customer?.phone ? ` (${order.customer.phone})` : ""}`,
      `Device / Model: ${order.device_type}${order.imei_or_sn ? ` [${order.imei_or_sn}]` : ""}`,
      `Service Details: ${order.service_description}`,
      `Status: ${RECEIPT_STATUS_LABELS[order.status]}`,
      "---",
      `Service Fee: ${formatTWD(Number(order.service_fee || 0))}`,
      `Paid Amount: ${formatTWD(Number(order.paid_amount || 0))} (${RECEIPT_PAYMENT_STATUS_LABELS[order.payment_status]})`,
      remaining > 0 ? `Remaining Balance: ${formatTWD(remaining)}` : null,
      "Thank you for trusting Yuni Counter!",
    ]
      .filter(Boolean)
      .join("\n");

    navigator.clipboard.writeText(lines);
    toast.success(ta("servis.toastReceiptCopied"));
  };

  const printServiceReceipt = (order: ServiceOrder) => {
    const remaining = Math.max(0, Number(order.service_fee || 0) - Number(order.paid_amount || 0));
    const win = window.open("", "_blank", "width=420,height=640");
    if (!win) {
      toast.error(ta("servis.toastPopupBlocked"));
      return;
    }

    const esc = (val: string) =>
      val.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

    win.document.write(`
      <!doctype html>
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <title>Service Receipt ${esc(order.service_number)}</title>
          <style>
            body { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; padding: 16px; color: #111; max-width: 320px; margin: 0 auto; }
            h1 { font-size: 15px; margin: 0 0 2px; text-align: center; }
            .sub { text-align: center; font-size: 11px; color: #555; margin-bottom: 12px; }
            hr { border: none; border-top: 1px dashed #999; margin: 10px 0; }
            .row { display: flex; justify-content: space-between; gap: 8px; margin: 4px 0; }
            .lbl { color: #555; }
            .val { font-weight: 600; text-align: right; }
            .box { background: #f5f5f5; padding: 8px; border-radius: 4px; margin: 8px 0; white-space: pre-wrap; }
            .foot { text-align: center; font-size: 10px; color: #666; margin-top: 14px; }
          </style>
        </head>
        <body>
          <h1>YUNI COUNTER</h1>
          <div class="sub">Phone Repair &amp; Service Receipt<br/>${esc(getBranchLabel(order.branch))}</div>
          <hr />
          <div class="row"><span class="lbl">Service No.</span><span class="val">${esc(order.service_number)}</span></div>
          <div class="row"><span class="lbl">Received Date</span><span class="val">${esc(formatDateTimeEN(order.received_at))}</span></div>
          <div class="row"><span class="lbl">Customer</span><span class="val">${esc(order.customer?.name || "-")}</span></div>
          ${order.customer?.phone ? `<div class="row"><span class="lbl">Phone</span><span class="val">${esc(order.customer.phone)}</span></div>` : ""}
          <div class="row"><span class="lbl">Device / Model</span><span class="val">${esc(order.device_type)}</span></div>
          ${order.imei_or_sn ? `<div class="row"><span class="lbl">IMEI / SN</span><span class="val">${esc(order.imei_or_sn)}</span></div>` : ""}
          <div class="row"><span class="lbl">Status</span><span class="val">${esc(RECEIPT_STATUS_LABELS[order.status])}</span></div>
          <div class="box"><strong>Service Details:</strong>\n${esc(order.service_description)}</div>
          <hr />
          <div class="row"><span class="lbl">Service Fee</span><span class="val">${esc(formatTWD(Number(order.service_fee || 0)))}</span></div>
          <div class="row"><span class="lbl">Paid Amount</span><span class="val">${esc(formatTWD(Number(order.paid_amount || 0)))}</span></div>
          <div class="row"><span class="lbl">Remaining Balance</span><span class="val">${esc(formatTWD(remaining))}</span></div>
          <div class="row"><span class="lbl">Payment Status</span><span class="val">${esc(RECEIPT_PAYMENT_STATUS_LABELS[order.payment_status])}</span></div>
          <div class="foot">Please keep this receipt as proof for device pickup.<br/>Thank you for trusting our repair service.</div>
          <script>window.onload = function(){ window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const formEstimatedRevenue = Number(serviceFee || 0) > 0 ? Number(serviceFee || 0) : Number(paidAmount || 0);
  const formEstimatedProfit = formEstimatedRevenue - Number(serviceCost || 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{ta("servis.title")}</h1>
          <p className="text-muted-foreground mt-1">
            {ta("servis.subtitle")}
          </p>
        </div>
        <Button onClick={openCreateModal} className="bg-[var(--red)] hover:bg-[var(--red-hover)] text-white shrink-0">
          <Plus className="h-4 w-4 mr-1.5" />
          {ta("servis.createBtn")}
        </Button>
      </div>

      {/* KPI Ringkasan Servis */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">{ta("servis.kpiActiveTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{ta("servis.kpiActiveValue", { count: summary.active_count })}</div>
            <p className="text-xs text-muted-foreground mt-1">{ta("servis.kpiActiveDesc")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">{ta("servis.kpiUnpaidTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500">{ta("servis.kpiUnpaidValue", { count: summary.unpaid_count })}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {ta("servis.kpiUnpaidDesc", { amount: formatTWD(summary.total_fee) })}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">{ta("servis.kpiPaidTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-500">{formatTWD(summary.total_paid)}</div>
            <p className="text-xs text-muted-foreground mt-1">{ta("servis.kpiPaidDesc")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">{ta("servis.kpiProfitTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${summary.net_profit >= 0 ? "text-foreground" : "text-rose-500"}`}>
              {formatTWD(summary.net_profit)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {ta("servis.kpiProfitDesc", { amount: formatTWD(summary.total_cost) })}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <Input
          placeholder={ta("servis.searchPlaceholder")}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="max-w-xs bg-card"
        />
        <div className="w-44">
          <SearchableSelect
            value={statusFilter}
            searchable={false}
            onValueChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            options={[
              { value: "all", label: ta("servis.allWorkStatuses") },
              { value: "queued", label: ta("servis.statusQueued") },
              { value: "in_progress", label: ta("servis.statusInProgress") },
              { value: "completed", label: ta("servis.statusCompleted") },
              { value: "picked_up", label: ta("servis.statusPickedUpLong") },
              { value: "cancelled", label: ta("servis.statusCancelled") },
            ]}
          />
        </div>
        <div className="w-44">
          <SearchableSelect
            value={paymentStatusFilter}
            searchable={false}
            onValueChange={(val) => {
              setPaymentStatusFilter(val);
              setPage(1);
            }}
            options={[
              { value: "all", label: ta("servis.allPaymentStatuses") },
              { value: "unpaid", label: ta("servis.payUnpaid") },
              { value: "partial", label: ta("servis.payPartial") },
              { value: "paid", label: ta("servis.payPaid") },
            ]}
          />
        </div>
        <div className="w-40">
          <SearchableSelect
            value={branchFilter}
            searchable={false}
            onValueChange={(val) => {
              setBranchFilter(val);
              setPage(1);
            }}
            options={[
              { value: "all", label: ta("common.allBranches") },
              { value: "room330", label: ta("common.room330") },
              { value: "room281", label: ta("common.room281") },
            ]}
          />
        </div>
      </div>

      {/* Tabel Servis */}
      <div className="rounded-xl border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{ta("servis.colServiceNo")}</TableHead>
              <TableHead>{ta("servis.colCustomer")}</TableHead>
              <TableHead>{ta("servis.colDeviceIssue")}</TableHead>
              <TableHead>{ta("servis.colCost")}</TableHead>
              <TableHead>{ta("servis.colFeePaid")}</TableHead>
              <TableHead>{ta("servis.colStatus")}</TableHead>
              <TableHead className="text-right">{ta("servis.colActions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center">
                  <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
                </TableCell>
              </TableRow>
            ) : orders.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                  {ta("servis.emptyTable")}
                </TableCell>
              </TableRow>
            ) : (
              orders.map((order) => {
                const cost = Number(order.service_cost || 0);
                const fee = Number(order.service_fee || 0);
                const paid = Number(order.paid_amount || 0);
                const remaining = Math.max(0, fee - paid);
                const profit = (fee > 0 ? fee : paid) - cost;
                const isNoteShown = !!revealedNotes[order.id];
                const canDelete = paid === 0 && Number(order.cost_journaled_amount || cost) === 0;

                return (
                  <TableRow key={order.id}>
                    <TableCell className="align-top">
                      <p className="font-mono text-xs font-semibold">{order.service_number}</p>
                      <p className="text-[11px] text-muted-foreground">{fmtDateTime(order.received_at)}</p>
                      <Badge variant="outline" className="mt-1 text-[10px] uppercase">
                        {branchLabel(order.branch)}
                      </Badge>
                    </TableCell>
                    <TableCell className="align-top">
                      <p className="font-medium text-sm">{order.customer?.name || "-"}</p>
                      {order.customer?.phone && (
                        <p className="text-xs text-muted-foreground">{order.customer.phone}</p>
                      )}
                    </TableCell>
                    <TableCell className="align-top max-w-xs space-y-1">
                      <p className="font-medium text-sm flex items-center gap-1.5">
                        <Wrench className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <span>{order.device_type}</span>
                      </p>
                      {order.imei_or_sn && (
                        <p className="text-[11px] font-mono text-muted-foreground">IMEI/SN: {order.imei_or_sn}</p>
                      )}
                      <p className="text-xs text-muted-foreground whitespace-pre-line">
                        {order.service_description}
                      </p>
                      {order.account_security_note && (
                        <div className="mt-1.5 flex items-start gap-1.5 rounded-md border bg-muted/40 px-2 py-1 text-[11px]">
                          <KeyRound className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
                          <span className="font-mono flex-1 break-all">
                            {isNoteShown ? order.account_security_note : ta("servis.maskedSecurityNote")}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedNotes((prev) => ({ ...prev, [order.id]: !prev[order.id] }))
                            }
                            className="text-muted-foreground hover:text-foreground shrink-0"
                            title={isNoteShown ? ta("servis.hideSecurityTitle") : ta("servis.showSecurityTitle")}
                          >
                            {isNoteShown ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="align-top text-xs">
                      <p className="font-medium">{formatTWD(cost)}</p>
                      {order.cost_account && (
                        <p className="text-[11px] text-muted-foreground">{accountName(order.cost_account)}</p>
                      )}
                    </TableCell>
                    <TableCell className="align-top text-xs space-y-0.5">
                      <p className="font-semibold text-sm">{formatTWD(paid)}</p>
                      <p className="text-muted-foreground">{ta("servis.feePrefix", { amount: formatTWD(fee) })}</p>
                      {remaining > 0 && (
                        <p className="text-amber-500 font-medium">{ta("servis.remainingPrefix", { amount: formatTWD(remaining) })}</p>
                      )}
                      <p className={profit >= 0 ? "text-emerald-500 font-medium" : "text-rose-500 font-medium"}>
                        {ta("servis.profitPrefix", { amount: formatTWD(profit) })}
                      </p>
                    </TableCell>
                    <TableCell className="align-top space-y-1.5">
                      <div>
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <button
                                type="button"
                                disabled={isLocked(`status-srv-${order.id}`)}
                                title={ta("servis.statusTriggerTitle")}
                                className="inline-flex items-center gap-1 rounded-full focus:outline-none cursor-pointer disabled:opacity-60"
                              />
                            }
                          >
                            <Badge
                              variant={statusBadgeVariant(order.status)}
                              className="text-[11px] gap-1 pr-1.5 hover:opacity-85 transition-opacity"
                            >
                              {isLocked(`status-srv-${order.id}`) ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : null}
                              <span>{statusLabels[order.status]}</span>
                              <ChevronDown className="h-3 w-3 opacity-70" />
                            </Badge>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="start"
                            className="border border-border bg-popover shadow-xl min-w-[170px]"
                          >
                            {serviceStatusOptions.map((opt) => (
                              <DropdownMenuItem
                                key={opt.value}
                                variant={opt.value === "cancelled" ? "destructive" : "default"}
                                className="text-xs justify-between cursor-pointer"
                                onClick={() => handleQuickStatusChange(order, opt.value)}
                              >
                                <span>{opt.label}</span>
                                {order.status === opt.value && <Check className="h-3.5 w-3.5" />}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                      <div>
                        <Badge
                          variant="outline"
                          className={`text-[10px] ${paymentStatusBadgeClass(order.payment_status)}`}
                        >
                          {paymentStatusLabels[order.payment_status]}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="align-top text-right">
                      <div className="flex justify-end gap-1 flex-wrap">
                        {order.payment_status !== "paid" && order.status !== "cancelled" && (
                          <Button size="sm" variant="outline" onClick={() => openPayModal(order)}>
                            <CreditCard className="h-3.5 w-3.5 mr-1" />
                            {ta("servis.payBtn")}
                          </Button>
                        )}
                        <Button
                          size="icon"
                          variant="ghost"
                          title={ta("servis.receiptBtnTitle")}
                          onClick={() => {
                            setReceiptOrder(order);
                            setReceiptOpen(true);
                          }}
                        >
                          <Printer className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title={ta("servis.editBtnTitle")}
                          onClick={() => openEditModal(order)}
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        {canDelete && (
                          <AlertDialog>
                            <AlertDialogTrigger
                              render={
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="text-destructive hover:bg-destructive/10"
                                  title={ta("servis.deleteBtnTitle")}
                                  disabled={isLocked(`del-srv-${order.id}`)}
                                />
                              }
                            >
                              {isLocked(`del-srv-${order.id}`) ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>{ta("servis.deleteConfirmTitle")}</AlertDialogTitle>
                                <AlertDialogDescription>
                                  {ta("servis.deleteConfirmDesc", {
                                    number: order.service_number,
                                    device: order.device_type,
                                  })}
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>{ta("common.cancel")}</AlertDialogCancel>
                                <AlertDialogAction
                                  className="bg-destructive text-destructive-foreground"
                                  onClick={() => handleDeleteOrder(order)}
                                >
                                  {ta("common.delete")}
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <TablePagination
        meta={meta}
        perPage={perPage}
        itemLabel={ta("servis.paginationLabel")}
        isLoading={isLoading}
        onPageChange={setPage}
        onPerPageChange={(next) => {
          setPerPage(next);
          setPage(1);
        }}
      />

      {/* DIALOG INPUT / EDIT SERVIS */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-[680px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingOrder
                ? ta("servis.formEditTitle", { number: editingOrder.service_number })
                : ta("servis.formCreateTitle")}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-5 pt-2">
            {/* 1. Data Pelanggan & Cabang */}
            <div className="grid sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label>{ta("servis.customerFieldLabel")}</Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-xs text-[var(--red)]"
                    onClick={() => setNewCustomerOpen(true)}
                  >
                    <UserPlus className="h-3.5 w-3.5 mr-1" /> {ta("servis.newCustomerQuickBtn")}
                  </Button>
                </div>
                <SearchableSelect
                  value={customerId}
                  placeholder={ta("servis.customerPlaceholder")}
                  searchPlaceholder={ta("servis.customerSearch")}
                  onValueChange={setCustomerId}
                  options={customers.map((c) => ({
                    value: String(c.id),
                    label: `${c.name}${c.phone ? ` (${c.phone})` : ""}`,
                  }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label>{ta("common.branch")}</Label>
                <SearchableSelect
                  value={branch}
                  searchable={false}
                  onValueChange={(v) => handleBranchChange(v as "room330" | "room281")}
                  options={[
                    { value: "room330", label: ta("common.room330") },
                    { value: "room281", label: ta("common.room281") },
                  ]}
                />
              </div>
            </div>

            {/* 2. Tipe HP & IMEI */}
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{ta("servis.deviceFieldLabel")}</Label>
                <Input
                  value={deviceType}
                  onChange={(e) => setDeviceType(e.target.value)}
                  placeholder={ta("servis.devicePlaceholder")}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{ta("servis.imeiFieldLabel")}</Label>
                <div className="flex items-center gap-2">
                  <Input
                    value={imeiOrSn}
                    onChange={(e) => setImeiOrSn(e.target.value)}
                    placeholder={ta("servis.imeiPlaceholder")}
                    className="font-mono flex-1"
                  />
                  <ImeiCameraScanner
                    onScan={handleScannedImei}
                    buttonLabel={ta("servis.scanBtnLabel")}
                    buttonSize="default"
                    className="shrink-0"
                  />
                </div>
              </div>
            </div>

            {/* 3. Keterangan Servis & Note Akun/Password */}
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>{ta("servis.issueFieldLabel")}</Label>
                <Textarea
                  rows={2}
                  value={serviceDescription}
                  onChange={(e) => setServiceDescription(e.target.value)}
                  placeholder={ta("servis.issuePlaceholder")}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-amber-500" />
                  {ta("servis.securityNoteLabel")}
                </Label>
                <Textarea
                  rows={2}
                  value={accountSecurityNote}
                  onChange={(e) => setAccountSecurityNote(e.target.value)}
                  placeholder={ta("servis.securityNotePlaceholder")}
                  className="font-mono text-xs"
                />
              </div>
            </div>

            {/* 4. Modal Servis, Tagihan & Pembayaran */}
            <div className="rounded-lg border p-3.5 space-y-3 bg-muted/20">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {ta("servis.financeSectionTitle")}
              </p>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>{ta("servis.costLabel")}</Label>
                  <Input
                    type="number"
                    min={0}
                    value={serviceCost}
                    onChange={(e) => setServiceCost(e.target.value)}
                    placeholder="0"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    {ta("servis.costHint")}
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label>{ta("servis.costAccountLabel")}</Label>
                  <SearchableSelect
                    value={costAccountId}
                    searchable={false}
                    placeholder={ta("servis.costAccountPlaceholder")}
                    onValueChange={setCostAccountId}
                    options={paymentAccounts.map((acc) => ({
                      value: String(acc.id),
                      label: `${acc.code} - ${accountName(acc)}`,
                    }))}
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label>{ta("servis.feeLabel")}</Label>
                    {!editingOrder && Number(serviceFee || 0) > 0 && (
                      <button
                        type="button"
                        className="text-[11px] text-[var(--red)] hover:underline"
                        onClick={() => setPaidAmount(serviceFee)}
                      >
                        {ta("servis.payFullShortcut")}
                      </button>
                    )}
                  </div>
                  <Input
                    type="number"
                    min={0}
                    value={serviceFee}
                    onChange={(e) => setServiceFee(e.target.value)}
                    placeholder="0"
                  />
                </div>

                {!editingOrder ? (
                  <div className="space-y-1.5">
                    <Label>{ta("servis.paidNowLabel")}</Label>
                    <Input
                      type="number"
                      min={0}
                      value={paidAmount}
                      onChange={(e) => setPaidAmount(e.target.value)}
                      placeholder={ta("servis.paidNowPlaceholder")}
                    />
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Label>{ta("servis.alreadyPaidLabel")}</Label>
                    <div className="h-10 px-3 rounded-lg border bg-muted/40 flex items-center justify-between text-sm">
                      <span className="font-semibold">{formatTWD(Number(editingOrder.paid_amount || 0))}</span>
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${paymentStatusBadgeClass(editingOrder.payment_status)}`}
                      >
                        {paymentStatusLabels[editingOrder.payment_status]}
                      </Badge>
                    </div>
                  </div>
                )}
              </div>

              {!editingOrder && Number(paidAmount || 0) > 0 && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>{ta("servis.payMethodLabel")}</Label>
                    <SearchableSelect
                      value={paymentMethod}
                      searchable={false}
                      onValueChange={(v) => setPaymentMethod(v as ServicePaymentMethod)}
                      options={[
                        { value: "cash", label: ta("common.cash") },
                        { value: "transfer", label: ta("common.transfer") },
                        { value: "linepay", label: ta("common.linepay") },
                        { value: "mixed", label: ta("common.mixed") },
                      ]}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{ta("servis.payAccountLabel")}</Label>
                    <SearchableSelect
                      value={paymentAccountId}
                      searchable={false}
                      placeholder={ta("servis.payAccountPlaceholder")}
                      onValueChange={setPaymentAccountId}
                      options={paymentAccounts.map((acc) => ({
                        value: String(acc.id),
                        label: `${acc.code} - ${accountName(acc)}`,
                      }))}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between text-xs pt-2 border-t">
                <span className="text-muted-foreground">{ta("servis.estProfitLabel")}</span>
                <span className={`font-bold text-sm ${formEstimatedProfit >= 0 ? "text-emerald-500" : "text-rose-500"}`}>
                  {formatTWD(formEstimatedProfit)}
                </span>
              </div>
            </div>

            {/* 5. Status Pengerjaan & Catatan */}
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{ta("servis.workStatusLabel")}</Label>
                <SearchableSelect
                  value={status}
                  searchable={false}
                  onValueChange={(v) => setStatus(v as ServiceOrderStatus)}
                  options={serviceStatusOptions}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{ta("servis.notesOptionalLabel")}</Label>
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={ta("servis.notesOptionalPlaceholder")}
                />
              </div>
            </div>

            {/* Riwayat Pembayaran saat Edit */}
            {editingOrder && editingOrder.payments && editingOrder.payments.length > 0 && (
              <div className="rounded-lg border p-3 space-y-2">
                <p className="text-xs font-semibold">{ta("servis.paymentHistoryTitle")}</p>
                <div className="space-y-1.5">
                  {editingOrder.payments.map((p) => (
                    <div key={p.id} className="flex items-center justify-between text-xs border-b last:border-0 pb-1 last:pb-0">
                      <div>
                        <span className="font-medium">{fmtDate(p.payment_date)}</span>
                        <span className="text-muted-foreground">
                          {" "}
                          • {paymentMethodLabels[p.payment_method]} ({accountName(p.account)})
                        </span>
                        {p.notes && <span className="text-muted-foreground"> — {p.notes}</span>}
                      </div>
                      <span className="font-semibold text-emerald-500">{formatTWD(Number(p.amount))}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} disabled={isSavingOrder}>
                {ta("common.cancel")}
              </Button>
              <Button
                type="button"
                onClick={handleSaveOrder}
                disabled={isSavingOrder}
                className="bg-[var(--red)] hover:bg-[var(--red-hover)] text-white"
              >
                {isSavingOrder && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
                {editingOrder ? ta("servis.saveChangesBtn") : ta("servis.saveOrderBtn")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* DIALOG QUICK CREATE PELANGGAN */}
      <Dialog open={newCustomerOpen} onOpenChange={setNewCustomerOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>{ta("servis.quickCustTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <div className="space-y-1.5">
              <Label>{ta("servis.quickCustName")}</Label>
              <Input value={custName} onChange={(e) => setCustName(e.target.value)} placeholder={ta("servis.quickCustNamePlaceholder")} />
            </div>
            <div className="space-y-1.5">
              <Label>{ta("servis.quickCustPhone")}</Label>
              <Input value={custPhone} onChange={(e) => setCustPhone(e.target.value)} placeholder="09xx-xxx-xxx" />
            </div>
            <div className="space-y-1.5">
              <Label>{ta("servis.quickCustId")}</Label>
              <Input value={custIdNo} onChange={(e) => setCustIdNo(e.target.value)} placeholder={ta("servis.quickCustIdPlaceholder")} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setNewCustomerOpen(false)} disabled={isSavingCust}>
                {ta("common.cancel")}
              </Button>
              <Button onClick={handleQuickAddCustomer} disabled={isSavingCust}>
                {isSavingCust && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
                {ta("servis.quickCustSaveBtn")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* DIALOG CATAT PEMBAYARAN SERVIS (DP / PELUNASAN) */}
      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>{ta("servis.payModalTitle")}</DialogTitle>
          </DialogHeader>
          {payOrder && (
            <div className="space-y-4 pt-2">
              <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{ta("servis.payModalOrderNo")}</span>
                  <span className="font-mono font-semibold">{payOrder.service_number}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{ta("servis.payModalCustomerDevice")}</span>
                  <span className="font-medium">
                    {payOrder.customer?.name} — {payOrder.device_type}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{ta("servis.payModalTotalFee")}</span>
                  <span>{formatTWD(Number(payOrder.service_fee || 0))}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{ta("servis.payModalPaid")}</span>
                  <span>{formatTWD(Number(payOrder.paid_amount || 0))}</span>
                </div>
                <div className="flex justify-between font-bold text-amber-500 pt-1 border-t">
                  <span>{ta("servis.payModalRemaining")}</span>
                  <span>
                    {formatTWD(Math.max(0, Number(payOrder.service_fee || 0) - Number(payOrder.paid_amount || 0)))}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>{ta("servis.payModalAmount")}</Label>
                  <Input
                    type="number"
                    min={1}
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder={ta("servis.payModalAmountPlaceholder")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{ta("servis.payModalDate")}</Label>
                  <Input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>{ta("servis.payModalMethod")}</Label>
                  <SearchableSelect
                    value={payMethod}
                    searchable={false}
                    onValueChange={(v) => setPayMethod(v as ServicePaymentMethod)}
                    options={[
                      { value: "cash", label: ta("common.cash") },
                      { value: "transfer", label: ta("common.transfer") },
                      { value: "linepay", label: ta("common.linepay") },
                      { value: "mixed", label: ta("common.mixed") },
                    ]}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{ta("servis.payModalAccount")}</Label>
                  <SearchableSelect
                    value={payAccountId}
                    searchable={false}
                    placeholder={ta("servis.payModalAccountPlaceholder")}
                    onValueChange={setPayAccountId}
                    options={paymentAccounts.map((acc) => ({
                      value: String(acc.id),
                      label: `${acc.code} - ${accountName(acc)}`,
                    }))}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>{ta("servis.payModalNotes")}</Label>
                <Input value={payNotes} onChange={(e) => setPayNotes(e.target.value)} placeholder={ta("servis.payModalNotesPlaceholder")} />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setPayOpen(false)} disabled={isSavingPayment}>
                  {ta("common.cancel")}
                </Button>
                <Button
                  onClick={handleSubmitPayment}
                  disabled={isSavingPayment}
                  className="bg-[var(--red)] hover:bg-[var(--red-hover)] text-white"
                >
                  {isSavingPayment && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
                  {ta("servis.payModalSaveBtn")}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* DIALOG NOTA / TANDA TERIMA SERVIS */}
      <Dialog open={receiptOpen} onOpenChange={setReceiptOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>{ta("servis.receiptModalTitle")}</DialogTitle>
          </DialogHeader>
          {receiptOrder && (
            <div className="space-y-4 pt-2 text-xs">
              <div className="rounded-lg border p-4 space-y-2 bg-muted/20">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Service No.</span>
                  <span className="font-mono font-bold">{receiptOrder.service_number}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Branch / Date</span>
                  <span>
                    {getBranchLabel(receiptOrder.branch)} • {formatDateTimeEN(receiptOrder.received_at)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Customer</span>
                  <span className="font-medium">
                    {receiptOrder.customer?.name}
                    {receiptOrder.customer?.phone ? ` (${receiptOrder.customer.phone})` : ""}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Device / Model</span>
                  <span className="font-medium">{receiptOrder.device_type}</span>
                </div>
                {receiptOrder.imei_or_sn && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">IMEI / SN</span>
                    <span className="font-mono">{receiptOrder.imei_or_sn}</span>
                  </div>
                )}
                <div className="border-t pt-2">
                  <p className="text-muted-foreground mb-0.5">Service Details:</p>
                  <p className="whitespace-pre-line font-medium">{receiptOrder.service_description}</p>
                </div>
                <div className="border-t pt-2 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Service Fee</span>
                    <span className="font-semibold">{formatTWD(Number(receiptOrder.service_fee || 0))}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Paid Amount</span>
                    <span className="text-emerald-500 font-semibold">
                      {formatTWD(Number(receiptOrder.paid_amount || 0))}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Remaining Balance</span>
                    <span className="font-bold text-amber-500">
                      {formatTWD(
                        Math.max(0, Number(receiptOrder.service_fee || 0) - Number(receiptOrder.paid_amount || 0))
                      )}
                    </span>
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {ta("servis.receiptSecurityNotice")}
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => copyServiceReceipt(receiptOrder)}>
                  <Copy className="h-3.5 w-3.5 mr-1.5" /> {ta("servis.receiptCopyWaBtn")}
                </Button>
                <Button size="sm" onClick={() => printServiceReceipt(receiptOrder)}>
                  <Printer className="h-3.5 w-3.5 mr-1.5" /> {ta("servis.receiptPrintBtn")}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
