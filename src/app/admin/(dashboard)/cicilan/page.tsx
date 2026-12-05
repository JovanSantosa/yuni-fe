// @ts-nocheck
"use client";

import { useState } from "react";
import useSWR from "swr";
import { swrFetcher, fetchApi } from "@/lib/api";
import { AccountBalance, PaginatedResponse } from "@/types/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CreditCard, Loader2 } from "lucide-react";
import { formatTWD } from "@/components/shared/ProductCard";
import { useActionLock } from "@/hooks/useActionLock";
import { toLocalDateInput } from "@/lib/date";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { useAdminI18n } from "@/hooks/useAdminI18n";

export default function CicilanPage() {
  const { ta, fmtDate, accountName } = useAdminI18n();
  const [statusFilter, setStatusFilter] = useState("all");
  const { data: plansRes, mutate } = useSWR<PaginatedResponse<any>>(
    `/admin/installments?status=${statusFilter}`,
    swrFetcher
  );
  const { data: accountsRes, mutate: mutateAccounts } = useSWR<{ data: AccountBalance[] }>("/admin/accounts", swrFetcher);

  const plans = plansRes?.data || [];
  const paymentAccounts = (accountsRes?.data || []).filter((a) => ["cash", "bank", "ewallet"].includes(a.subtype || ""));

  const [payOpen, setPayOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<any>(null);
  const [amount, setAmount] = useState("");
  const [payDate, setPayDate] = useState(() => toLocalDateInput());
  const [accountId, setAccountId] = useState("");
  const [notes, setNotes] = useState("");
  const { run, isLocked } = useActionLock();
  const isPaying = isLocked("pay-inst");

  const openPayDialog = (plan: any) => {
    setSelectedPlan(plan);
    const suggested = Math.min(Number(plan.monthly_amount), Number(plan.remaining_balance));
    setAmount(String(suggested));
    setAccountId(paymentAccounts[0]?.id ? String(paymentAccounts[0].id) : "");
    setNotes("");
    setPayOpen(true);
  };

  const submitPayment = async () => {
    if (!selectedPlan) return;
    await run(
      async () => {
        try {
          await fetchApi(`/admin/installments/${selectedPlan.id}/pay`, {
            method: "POST",
            requireAuth: true,
            body: JSON.stringify({
              amount: Number(amount),
              payment_date: payDate,
              account_id: Number(accountId),
              notes,
            }),
          });
          toast.success(ta("cicilan.toastPaySuccess"));
          setPayOpen(false);
          await Promise.all([mutate(), mutateAccounts()]);
        } catch (e: any) {
          toast.error(ta("cicilan.toastPayFailed"), { description: e.message });
        }
      },
      { key: "pay-inst" }
    );
  };

  const installmentStatusLabel = (status: string) => {
    if (status === "completed") return ta("cicilan.statusCompleted");
    if (status === "overdue") return ta("cicilan.statusOverdue");
    if (status === "active") return ta("cicilan.statusActive");
    return status;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{ta("cicilan.title")}</h1>
          <p className="text-muted-foreground mt-1">{ta("cicilan.subtitle")}</p>
        </div>
        <div className="w-44">
          <SearchableSelect
            value={statusFilter}
            searchable={false}
            onValueChange={setStatusFilter}
            options={[
              { value: "all", label: ta("cicilan.allStatuses") },
              { value: "active", label: ta("cicilan.statusActive") },
              { value: "overdue", label: ta("cicilan.statusOverdue") },
              { value: "completed", label: ta("cicilan.statusCompleted") },
            ]}
          />
        </div>
      </div>

      <div className="rounded-xl border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{ta("cicilan.colInvoiceCustomer")}</TableHead>
              <TableHead>{ta("cicilan.colDpReceivable")}</TableHead>
              <TableHead>{ta("cicilan.colTenorInstallment")}</TableHead>
              <TableHead>{ta("cicilan.colRemaining")}</TableHead>
              <TableHead>{ta("cicilan.colDueDate")}</TableHead>
              <TableHead>{ta("cicilan.colStatus")}</TableHead>
              <TableHead className="text-right">{ta("cicilan.colActions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {plans.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="h-24 text-center text-muted-foreground">{ta("cicilan.emptyTable")}</TableCell></TableRow>
            ) : (
              plans.map((plan) => (
                <TableRow key={plan.id}>
                  <TableCell className="text-xs">
                    <p className="font-mono font-semibold">{plan.sale?.invoice_number}</p>
                    <p>{plan.customer?.name} ({plan.customer?.whatsapp || plan.customer?.phone || "-"})</p>
                  </TableCell>
                  <TableCell className="text-xs">
                    <p>{ta("cicilan.dpPrefix", { amount: formatTWD(plan.dp_amount) })}</p>
                    <p className="text-muted-foreground">{ta("cicilan.totalReceivablePrefix", { amount: formatTWD(plan.total_receivable) })}</p>
                  </TableCell>
                  <TableCell className="text-xs">
                    <p>{ta("cicilan.tenorProgress", { paid: plan.payments?.length || 0, total: plan.tenor_months })}</p>
                    <p className="text-muted-foreground">{ta("cicilan.monthlyRate", { amount: formatTWD(plan.monthly_amount) })}</p>
                  </TableCell>
                  <TableCell className="font-bold text-[var(--red)]">{formatTWD(plan.remaining_balance)}</TableCell>
                  <TableCell className="text-xs">{fmtDate(plan.next_due_date)}</TableCell>
                  <TableCell>
                    <Badge variant={plan.status === "completed" ? "outline" : plan.status === "overdue" ? "destructive" : "secondary"}>
                      {installmentStatusLabel(plan.status)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {Number(plan.remaining_balance) > 0 && (
                      <Button size="sm" onClick={() => openPayDialog(plan)}>
                        <CreditCard className="w-3.5 h-3.5 mr-1" /> {ta("cicilan.payBtn")}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{ta("cicilan.payDialogTitle", { name: selectedPlan?.customer?.name || "-" })}</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2 text-sm">
            <p className="text-xs text-muted-foreground">{ta("cicilan.remainingLabel")} <strong>{formatTWD(selectedPlan?.remaining_balance)}</strong></p>
            <div className="space-y-1"><Label>{ta("cicilan.payAmountLabel")}</Label><Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
            <div className="space-y-1"><Label>{ta("cicilan.payDateLabel")}</Label><Input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} /></div>
            <div className="space-y-1">
              <Label>{ta("cicilan.accountLabel")}</Label>
              <SearchableSelect
                value={accountId}
                searchPlaceholder={ta("cicilan.accountSearch")}
                onValueChange={setAccountId}
                options={paymentAccounts.map((a) => ({
                  value: String(a.id),
                  label: accountName(a),
                  badge: formatTWD(a.balance),
                }))}
              />
            </div>
            <div className="space-y-1"><Label>{ta("common.notes")}</Label><Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={ta("cicilan.notesPlaceholder")} /></div>
            <div className="flex justify-end">
              <Button onClick={submitPayment} disabled={isPaying}>
                {isPaying && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                {ta("cicilan.submitBtn")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
