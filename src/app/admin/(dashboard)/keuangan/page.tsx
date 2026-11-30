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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Wallet, LockOpen, Lock, Loader2 } from "lucide-react";
import { formatTWD } from "@/components/shared/ProductCard";
import { useActionLock } from "@/hooks/useActionLock";
import { formatDateID, formatDateTimeID, toLocalDateInput } from "@/lib/date";
import { SearchableSelect } from "@/components/ui/searchable-select";

export default function KeuanganPage() {
  const { data: accountsRes, mutate: mutateAccounts } = useSWR<{ data: AccountBalance[] }>("/admin/accounts", swrFetcher);
  const { data: expensesRes, mutate: mutateExpenses } = useSWR<PaginatedResponse<any>>("/admin/expenses", swrFetcher);
  const { data: capitalRes, mutate: mutateCapital } = useSWR<{ data: any[] }>("/admin/capital-movements", swrFetcher);
  const { data: drawersRes, mutate: mutateDrawers } = useSWR<{ data: any[] }>("/admin/cash-drawers", swrFetcher);

  const accounts = accountsRes?.data || [];
  const paymentAccounts = accounts.filter((a) => ["cash", "bank", "ewallet"].includes(a.subtype || ""));
  const expenseAccounts = accounts.filter((a) => a.type === "expense");
  const expenses = expensesRes?.data || [];
  const capitals = capitalRes?.data || [];
  const drawers = drawersRes?.data || [];

  // Expense form
  const [expBranch, setExpBranch] = useState("general");
  const [expAccountId, setExpAccountId] = useState("");
  const [expCatId, setExpCatId] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(() => toLocalDateInput());
  const [expDesc, setExpDesc] = useState("");

  // Capital form
  const [capType, setCapType] = useState<"injection" | "withdrawal">("injection");
  const [capAccountId, setCapAccountId] = useState("");
  const [capAmount, setCapAmount] = useState("");
  const [capDate, setCapDate] = useState(() => toLocalDateInput());
  const [capNotes, setCapNotes] = useState("");

  // Drawer form
  const [drawerBranch, setDrawerBranch] = useState<"room330" | "room281">("room330");
  const [actualCashMap, setActualCashMap] = useState<Record<number, string>>({});
  const { run, isLocked } = useActionLock();
  const isAddingExp = isLocked("add-exp");
  const isAddingCap = isLocked("add-cap");
  const isOpeningShift = isLocked("open-shift");

  const addExpense = async () => {
    await run(
      async () => {
        try {
          await fetchApi("/admin/expenses", {
            method: "POST",
            requireAuth: true,
            body: JSON.stringify({
              branch: expBranch,
              account_id: Number(expAccountId || paymentAccounts[0]?.id),
              expense_account_id: Number(expCatId || expenseAccounts[0]?.id),
              amount: Number(expAmount),
              expense_date: expDate,
              description: expDesc,
            }),
          });
          toast.success("Pengeluaran dicatat & dijurnal!");
          setExpAmount("");
          setExpDesc("");
          await Promise.all([mutateExpenses(), mutateAccounts()]);
        } catch (e: any) {
          toast.error("Gagal mencatat pengeluaran", { description: e.message });
        }
      },
      { key: "add-exp" }
    );
  };

  const addCapital = async () => {
    await run(
      async () => {
        try {
          await fetchApi("/admin/capital-movements", {
            method: "POST",
            requireAuth: true,
            body: JSON.stringify({
              type: capType,
              account_id: Number(capAccountId || paymentAccounts[0]?.id),
              amount: Number(capAmount),
              movement_date: capDate,
              notes: capNotes,
            }),
          });
          toast.success(capType === "injection" ? "Suntik modal tercatat!" : "Penarikan prive tercatat!");
          setCapAmount("");
          setCapNotes("");
          await Promise.all([mutateCapital(), mutateAccounts()]);
        } catch (e: any) {
          toast.error("Gagal mencatat modal/prive", { description: e.message });
        }
      },
      { key: "add-cap" }
    );
  };

  const openShift = async () => {
    await run(
      async () => {
        try {
          await fetchApi("/admin/cash-drawers/open", {
            method: "POST",
            requireAuth: true,
            body: JSON.stringify({ branch: drawerBranch }),
          });
          toast.success(`Shift kasir ${drawerBranch} dibuka!`);
          await mutateDrawers();
        } catch (e: any) {
          toast.error("Gagal buka shift", { description: e.message });
        }
      },
      { key: "open-shift" }
    );
  };

  const closeShift = async (drawerId: number) => {
    await run(
      async () => {
        try {
          await fetchApi(`/admin/cash-drawers/${drawerId}/close`, {
            method: "POST",
            requireAuth: true,
            body: JSON.stringify({ actual_cash: Number(actualCashMap[drawerId] || 0) }),
          });
          toast.success("Shift kasir ditutup & direkonsiliasi!");
          await mutateDrawers();
        } catch (e: any) {
          toast.error("Gagal tutup shift", { description: e.message });
        }
      },
      { key: `close-shift-${drawerId}` }
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Keuangan, Modal & Kas</h1>
        <p className="text-muted-foreground mt-1">Saldo akun real-time, input biaya operasional, modal/prive owner, serta tutup kasir harian.</p>
      </div>

      {/* Live Cash / Bank Account Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {paymentAccounts.map((acc) => (
          <Card key={acc.id}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">{acc.name}</CardTitle>
              <Wallet className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{formatTWD(acc.balance)}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Kode Akun: {acc.code}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="expenses">
        <TabsList>
          <TabsTrigger value="expenses">Biaya Operasional</TabsTrigger>
          <TabsTrigger value="capital">Modal & Prive Owner</TabsTrigger>
          <TabsTrigger value="drawers">Tutup Kasir (Shift)</TabsTrigger>
        </TabsList>

        {/* EXPENSES */}
        <TabsContent value="expenses" className="space-y-4 pt-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Catat Pengeluaran Operasional</CardTitle></CardHeader>
            <CardContent className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
              <div className="space-y-1">
                <Label className="text-xs">Cabang</Label>
                <SearchableSelect
                  value={expBranch}
                  searchable={false}
                  onValueChange={setExpBranch}
                  options={[
                    { value: "general", label: "Umum" },
                    { value: "room330", label: "Room 330" },
                    { value: "room281", label: "Room 281" },
                  ]}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Kategori Beban</Label>
                <SearchableSelect
                  value={expCatId || (expenseAccounts[0]?.id ? String(expenseAccounts[0].id) : "")}
                  searchPlaceholder="Cari kategori beban..."
                  onValueChange={setExpCatId}
                  options={expenseAccounts.map((a) => ({
                    value: String(a.id),
                    label: a.name,
                    badge: a.code,
                  }))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Sumber Dana</Label>
                <SearchableSelect
                  value={expAccountId || (paymentAccounts[0]?.id ? String(paymentAccounts[0].id) : "")}
                  searchPlaceholder="Cari akun..."
                  onValueChange={setExpAccountId}
                  options={paymentAccounts.map((a) => ({
                    value: String(a.id),
                    label: a.name,
                    badge: formatTWD(a.balance),
                  }))}
                />
              </div>
              <div className="space-y-1"><Label className="text-xs">Nominal (NT$)</Label><Input type="number" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} /></div>
              <div className="space-y-1"><Label className="text-xs">Tanggal</Label><Input type="date" value={expDate} onChange={(e) => setExpDate(e.target.value)} /></div>
              <Button onClick={addExpense} disabled={isAddingExp}>
                {isAddingExp ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Plus className="w-4 h-4 mr-1" />}
                Simpan
              </Button>
              <div className="sm:col-span-2 lg:col-span-6 space-y-1">
                <Label className="text-xs">Keterangan Pengeluaran</Label>
                <Input value={expDesc} onChange={(e) => setExpDesc(e.target.value)} placeholder="cth: Bayar sewa ruko First Square bulan Desember" />
              </div>
            </CardContent>
          </Card>

          <div className="rounded-xl border bg-card">
            <Table>
              <TableHeader><TableRow><TableHead>Tanggal</TableHead><TableHead>Cabang</TableHead><TableHead>Kategori Beban</TableHead><TableHead>Sumber Dana</TableHead><TableHead>Keterangan</TableHead><TableHead className="text-right">Nominal</TableHead></TableRow></TableHeader>
              <TableBody>
                {expenses.map((ex) => (
                  <TableRow key={ex.id}>
                    <TableCell className="text-xs">{formatDateID(ex.expense_date)}</TableCell>
                    <TableCell className="text-xs uppercase">{ex.branch}</TableCell>
                    <TableCell className="text-xs">{ex.expense_account?.name}</TableCell>
                    <TableCell className="text-xs">{ex.payment_account?.name}</TableCell>
                    <TableCell className="text-xs">{ex.description}</TableCell>
                    <TableCell className="text-right font-semibold text-destructive">{formatTWD(ex.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* CAPITAL & PRIVE */}
        <TabsContent value="capital" className="space-y-4 pt-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Catat Modal Disetor / Tarik Prive Owner</CardTitle></CardHeader>
            <CardContent className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div className="space-y-1">
                <Label className="text-xs">Jenis</Label>
                <SearchableSelect
                  value={capType}
                  searchable={false}
                  onValueChange={(v) => setCapType(v as any)}
                  options={[
                    { value: "injection", label: "Suntik Modal Owner (+)" },
                    { value: "withdrawal", label: "Tarik Prive Owner (-)" },
                  ]}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Akun Kas / Bank</Label>
                <SearchableSelect
                  value={capAccountId || (paymentAccounts[0]?.id ? String(paymentAccounts[0].id) : "")}
                  searchPlaceholder="Cari akun..."
                  onValueChange={setCapAccountId}
                  options={paymentAccounts.map((a) => ({
                    value: String(a.id),
                    label: a.name,
                    badge: formatTWD(a.balance),
                  }))}
                />
              </div>
              <div className="space-y-1"><Label className="text-xs">Nominal (NT$)</Label><Input type="number" value={capAmount} onChange={(e) => setCapAmount(e.target.value)} /></div>
              <div className="space-y-1"><Label className="text-xs">Tanggal</Label><Input type="date" value={capDate} onChange={(e) => setCapDate(e.target.value)} /></div>
              <Button onClick={addCapital} disabled={isAddingCap}>
                {isAddingCap && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
                Simpan
              </Button>
              <div className="sm:col-span-2 lg:col-span-5 space-y-1">
                <Label className="text-xs">Catatan</Label>
                <Input value={capNotes} onChange={(e) => setCapNotes(e.target.value)} placeholder="cth: Modal awal operasional toko" />
              </div>
            </CardContent>
          </Card>

          <div className="rounded-xl border bg-card">
            <Table>
              <TableHeader><TableRow><TableHead>Tanggal</TableHead><TableHead>Jenis</TableHead><TableHead>Akun</TableHead><TableHead>Catatan</TableHead><TableHead className="text-right">Nominal</TableHead></TableRow></TableHeader>
              <TableBody>
                {capitals.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="text-xs">{formatDateID(c.movement_date)}</TableCell>
                    <TableCell><Badge variant={c.type === "injection" ? "secondary" : "outline"}>{c.type === "injection" ? "Suntik Modal" : "Prive"}</Badge></TableCell>
                    <TableCell className="text-xs">{c.account?.name}</TableCell>
                    <TableCell className="text-xs">{c.notes || "-"}</TableCell>
                    <TableCell className="text-right font-semibold">{formatTWD(c.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* CASH DRAWERS */}
        <TabsContent value="drawers" className="space-y-4 pt-4">
          <Card>
            <CardContent className="pt-6 flex flex-wrap gap-3 items-end">
              <div className="space-y-1 w-48">
                <Label className="text-xs">Cabang Laci Kasir</Label>
                <SearchableSelect
                  value={drawerBranch}
                  searchable={false}
                  onValueChange={(v) => setDrawerBranch(v as any)}
                  options={[
                    { value: "room330", label: "Room 330" },
                    { value: "room281", label: "Room 281" },
                  ]}
                />
              </div>
              <Button onClick={openShift} disabled={isOpeningShift}>
                {isOpeningShift ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <LockOpen className="w-4 h-4 mr-1.5" />}
                Buka Shift Kasir
              </Button>
            </CardContent>
          </Card>

          <div className="rounded-xl border bg-card">
            <Table>
              <TableHeader><TableRow><TableHead>Cabang</TableHead><TableHead>Buka / Tutup</TableHead><TableHead>Kas Awal</TableHead><TableHead>Kas Sistem</TableHead><TableHead>Kas Fisik / Selisih</TableHead><TableHead className="text-right">Aksi</TableHead></TableRow></TableHeader>
              <TableBody>
                {drawers.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="uppercase font-medium text-xs">{d.branch}</TableCell>
                    <TableCell className="text-xs">
                      <p>Buka: {formatDateTimeID(d.opened_at)}</p>
                      {d.closed_at && <p className="text-muted-foreground">Tutup: {formatDateTimeID(d.closed_at)}</p>}
                    </TableCell>
                    <TableCell className="text-xs">{formatTWD(d.opening_cash)}</TableCell>
                    <TableCell className="text-xs font-semibold">
                      {d.status === "open" ? formatTWD(d.live_account_balance ?? d.opening_cash) : formatTWD(d.expected_cash)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {d.status === "open" ? (
                        <Input
                          type="number"
                          placeholder="Hitung uang fisik..."
                          className="h-8 w-36 text-xs"
                          value={actualCashMap[d.id] || ""}
                          onChange={(e) => setActualCashMap((p) => ({ ...p, [d.id]: e.target.value }))}
                        />
                      ) : (
                        <div>
                          <p>Fisik: {formatTWD(d.actual_cash)}</p>
                          <p className={Number(d.discrepancy) === 0 ? "text-green-600" : "text-orange-500"}>
                            Selisih: {formatTWD(d.discrepancy)}
                          </p>
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {d.status === "open" ? (
                        <Button size="sm" variant="outline" disabled={isLocked(`close-shift-${d.id}`)} onClick={() => closeShift(d.id)}>
                          {isLocked(`close-shift-${d.id}`) ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Lock className="w-3.5 h-3.5 mr-1" />}
                          Tutup Shift
                        </Button>
                      ) : (
                        <Badge variant="outline">Closed</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
