// @ts-nocheck
"use client";

import { useState } from "react";
import useSWR from "swr";
import { swrFetcher, fetchApi } from "@/lib/api";
import { Customer, Supplier } from "@/types/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Edit2, Trash2, Loader2 } from "lucide-react";
import { useActionLock } from "@/hooks/useActionLock";

export default function KontakPage() {
  const { data: custRes, mutate: mutateCust } = useSWR<{ data: Customer[] }>("/admin/customers", swrFetcher);
  const { data: supRes, mutate: mutateSup } = useSWR<{ data: Supplier[] }>("/admin/suppliers", swrFetcher);

  const customers = custRes?.data || [];
  const suppliers = supRes?.data || [];

  const [custOpen, setCustOpen] = useState(false);
  const [custEdit, setCustEdit] = useState<Customer | null>(null);
  const [cName, setCName] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cIdNo, setCIdNo] = useState("");
  const [cAddress, setCAddress] = useState("");

  const [supOpen, setSupOpen] = useState(false);
  const [supEdit, setSupEdit] = useState<Supplier | null>(null);
  const [sName, setSName] = useState("");
  const [sPhone, setSPhone] = useState("");
  const [sAddress, setSAddress] = useState("");
  const { run, isLocked } = useActionLock();
  const isSavingCust = isLocked("save-cust");
  const isSavingSup = isLocked("save-sup");

  const saveCustomer = async () => {
    await run(
      async () => {
        try {
          await fetchApi(custEdit ? `/admin/customers/${custEdit.id}` : "/admin/customers", {
            method: custEdit ? "PUT" : "POST",
            requireAuth: true,
            body: JSON.stringify({ name: cName, phone: cPhone, whatsapp: cPhone, id_number: cIdNo, address: cAddress }),
          });
          toast.success("Data pelanggan disimpan");
          setCustOpen(false);
          await mutateCust();
        } catch (e: any) {
          toast.error("Gagal simpan", { description: e.message });
        }
      },
      { key: "save-cust" }
    );
  };

  const deleteCustomer = async (id: number) => {
    await run(
      async () => {
        try {
          await fetchApi(`/admin/customers/${id}`, { method: "DELETE", requireAuth: true });
          toast.success("Pelanggan dihapus");
          await mutateCust();
        } catch (e: any) {
          toast.error("Gagal menghapus pelanggan", { description: e.message });
        }
      },
      { key: `del-cust-${id}` }
    );
  };

  const saveSupplier = async () => {
    await run(
      async () => {
        try {
          await fetchApi(supEdit ? `/admin/suppliers/${supEdit.id}` : "/admin/suppliers", {
            method: supEdit ? "PUT" : "POST",
            requireAuth: true,
            body: JSON.stringify({ name: sName, phone: sPhone, address: sAddress }),
          });
          toast.success("Data supplier disimpan");
          setSupOpen(false);
          await mutateSup();
        } catch (e: any) {
          toast.error("Gagal simpan", { description: e.message });
        }
      },
      { key: "save-sup" }
    );
  };

  const deleteSupplier = async (id: number) => {
    await run(
      async () => {
        try {
          await fetchApi(`/admin/suppliers/${id}`, { method: "DELETE", requireAuth: true });
          toast.success("Supplier dihapus");
          await mutateSup();
        } catch (e: any) {
          toast.error("Gagal menghapus supplier", { description: e.message });
        }
      },
      { key: `del-sup-${id}` }
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Pelanggan & Supplier</h1>
        <p className="text-muted-foreground mt-1">Database pelanggan (untuk garansi, buyback & cicilan) dan supplier stok toko.</p>
      </div>

      <Tabs defaultValue="customers">
        <TabsList>
          <TabsTrigger value="customers">Pelanggan ({customers.length})</TabsTrigger>
          <TabsTrigger value="suppliers">Supplier ({suppliers.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="customers" className="space-y-4 pt-4">
          <div className="flex justify-end">
            <Button onClick={() => { setCustEdit(null); setCName(""); setCPhone(""); setCIdNo(""); setCAddress(""); setCustOpen(true); }}>
              <Plus className="w-4 h-4 mr-1.5" /> Tambah Pelanggan
            </Button>
          </div>
          <div className="rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama</TableHead>
                  <TableHead>HP / WhatsApp</TableHead>
                  <TableHead>No. ARC / Paspor</TableHead>
                  <TableHead>Transaksi</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell className="text-xs">{c.phone || c.whatsapp || "-"}</TableCell>
                    <TableCell className="text-xs font-mono">{c.id_number || "-"}</TableCell>
                    <TableCell className="text-xs">{c.sales_count || 0} beli • {c.installment_plans_count || 0} cicilan</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => { setCustEdit(c); setCName(c.name); setCPhone(c.phone || ""); setCIdNo(c.id_number || ""); setCAddress(c.address || ""); setCustOpen(true); }}><Edit2 className="w-4 h-4" /></Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive"
                        disabled={isLocked(`del-cust-${c.id}`)}
                        onClick={() => deleteCustomer(c.id)}
                      >
                        {isLocked(`del-cust-${c.id}`) ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="suppliers" className="space-y-4 pt-4">
          <div className="flex justify-end">
            <Button onClick={() => { setSupEdit(null); setSName(""); setSPhone(""); setSAddress(""); setSupOpen(true); }}>
              <Plus className="w-4 h-4 mr-1.5" /> Tambah Supplier
            </Button>
          </div>
          <div className="rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama Supplier</TableHead>
                  <TableHead>Kontak</TableHead>
                  <TableHead>Alamat</TableHead>
                  <TableHead>Pembelian</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {suppliers.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell className="text-xs">{s.phone || "-"}</TableCell>
                    <TableCell className="text-xs">{s.address || "-"}</TableCell>
                    <TableCell className="text-xs">{s.purchases_count || 0} PO</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => { setSupEdit(s); setSName(s.name); setSPhone(s.phone || ""); setSAddress(s.address || ""); setSupOpen(true); }}><Edit2 className="w-4 h-4" /></Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive"
                        disabled={isLocked(`del-sup-${s.id}`)}
                        onClick={() => deleteSupplier(s.id)}
                      >
                        {isLocked(`del-sup-${s.id}`) ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={custOpen} onOpenChange={setCustOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{custEdit ? "Edit Pelanggan" : "Tambah Pelanggan"}</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2">
            <div className="space-y-1"><Label>Nama</Label><Input value={cName} onChange={(e) => setCName(e.target.value)} /></div>
            <div className="space-y-1"><Label>No. HP / WhatsApp</Label><Input value={cPhone} onChange={(e) => setCPhone(e.target.value)} /></div>
            <div className="space-y-1"><Label>No. ARC / Paspor (untuk cicilan & buyback)</Label><Input value={cIdNo} onChange={(e) => setCIdNo(e.target.value)} /></div>
            <div className="space-y-1"><Label>Alamat</Label><Input value={cAddress} onChange={(e) => setCAddress(e.target.value)} /></div>
            <div className="flex justify-end">
              <Button onClick={saveCustomer} disabled={isSavingCust}>
                {isSavingCust && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Simpan
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={supOpen} onOpenChange={setSupOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{supEdit ? "Edit Supplier" : "Tambah Supplier"}</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2">
            <div className="space-y-1"><Label>Nama Supplier</Label><Input value={sName} onChange={(e) => setSName(e.target.value)} /></div>
            <div className="space-y-1"><Label>Kontak</Label><Input value={sPhone} onChange={(e) => setSPhone(e.target.value)} /></div>
            <div className="space-y-1"><Label>Alamat</Label><Input value={sAddress} onChange={(e) => setSAddress(e.target.value)} /></div>
            <div className="flex justify-end">
              <Button onClick={saveSupplier} disabled={isSavingSup}>
                {isSavingSup && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Simpan
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
