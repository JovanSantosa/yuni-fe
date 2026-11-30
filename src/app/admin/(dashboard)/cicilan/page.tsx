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
import { formatDateID, toLocalDateInput } from "@/lib/date";
import { SearchableSelect } from "@/components/ui/searchable-select";

export default function CicilanPage() {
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
          toast.success("Angsuran cicilan berhasil dicatat!");
          setPayOpen(false);
          await Promise.all([mutate(), mutateAccounts()]);
        } catch (e: any) {
          toast.error("Gagal mencatat cicilan", { description: e.message });
        }
      },
      { key: "pay-inst" }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Cicilan Langsung ke Toko</h1>
          <p className="text-muted-foreground mt-1">Pantau piutang angsuran pelanggan, jatuh tempo, dan catat pembayaran cicilan.</p>
        </div>
        <div className="w-44">
          <SearchableSelect
            value={statusFilter}
            searchable={false}
            onValueChange={setStatusFilter}
            options={[
              { value: "all", label: "Semua Status" },
              { value: "active", label: "Aktif" },
              { value: "overdue", label: "Jatuh Tempo" },
              { value: "completed", label: "Lunas" },
            ]}
          />
        </div>
      </div>

      <div className="rounded-xl border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice & Pelanggan</TableHead>
              <TableHead>DP / Pokok + Fee</TableHead>
              <TableHead>Tenor & Angsuran</TableHead>
              <TableHead>Sisa Tagihan</TableHead>
              <TableHead>Jatuh Tempo</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {plans.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="h-24 text-center text-muted-foreground">Belum ada data cicilan.</TableCell></TableRow>
            ) : (
              plans.map((plan) => (
                <TableRow key={plan.id}>
                  <TableCell className="text-xs">
                    <p className="font-mono font-semibold">{plan.sale?.invoice_number}</p>
                    <p>{plan.customer?.name} ({plan.customer?.whatsapp || plan.customer?.phone || "-"})</p>
                  </TableCell>
                  <TableCell className="text-xs">
                    <p>DP: {formatTWD(plan.dp_amount)}</p>
                    <p className="text-muted-foreground">Total Piutang: {formatTWD(plan.total_receivable)}</p>
                  </TableCell>
                  <TableCell className="text-xs">
                    <p>{plan.payments?.length || 0} / {plan.tenor_months} bulan</p>
                    <p className="text-muted-foreground">{formatTWD(plan.monthly_amount)}/bln</p>
                  </TableCell>
                  <TableCell className="font-bold text-[var(--red)]">{formatTWD(plan.remaining_balance)}</TableCell>
                  <TableCell className="text-xs">{formatDateID(plan.next_due_date)}</TableCell>
                  <TableCell>
                    <Badge variant={plan.status === "completed" ? "outline" : plan.status === "overdue" ? "destructive" : "secondary"}>
                      {plan.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {Number(plan.remaining_balance) > 0 && (
                      <Button size="sm" onClick={() => openPayDialog(plan)}>
                        <CreditCard className="w-3.5 h-3.5 mr-1" /> Bayar Angsuran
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
          <DialogHeader><DialogTitle>Catat Pembayaran Cicilan ({selectedPlan?.customer?.name})</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2 text-sm">
            <p className="text-xs text-muted-foreground">Sisa Tagihan: <strong>{formatTWD(selectedPlan?.remaining_balance)}</strong></p>
            <div className="space-y-1"><Label>Nominal Bayar (NT$)</Label><Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
            <div className="space-y-1"><Label>Tanggal Pembayaran</Label><Input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} /></div>
            <div className="space-y-1">
              <Label>Masuk ke Akun Kas/Bank</Label>
              <SearchableSelect
                value={accountId}
                searchPlaceholder="Cari akun kas/bank..."
                onValueChange={setAccountId}
                options={paymentAccounts.map((a) => ({
                  value: String(a.id),
                  label: a.name,
                  badge: formatTWD(a.balance),
                }))}
              />
            </div>
            <div className="space-y-1"><Label>Catatan</Label><Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Angsuran bulan ke..." /></div>
            <div className="flex justify-end">
              <Button onClick={submitPayment} disabled={isPaying}>
                {isPaying && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Simpan Angsuran
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
