// @ts-nocheck
"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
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
import { Plus, Edit2, Trash2, Loader2, Camera, Upload, X, UserSquare2, ZoomIn } from "lucide-react";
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
  const [cPhotoFile, setCPhotoFile] = useState<File | null>(null);
  const [cPhotoPreview, setCPhotoPreview] = useState<string | null>(null);
  const [cRemovePhoto, setCRemovePhoto] = useState(false);
  const [zoomCustomer, setZoomCustomer] = useState<Customer | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [supOpen, setSupOpen] = useState(false);
  const [supEdit, setSupEdit] = useState<Supplier | null>(null);
  const [sName, setSName] = useState("");
  const [sPhone, setSPhone] = useState("");
  const [sAddress, setSAddress] = useState("");
  const { run, isLocked } = useActionLock();
  const isSavingCust = isLocked("save-cust");
  const isSavingSup = isLocked("save-sup");

  useEffect(() => {
    return () => {
      if (cPhotoPreview && cPhotoPreview.startsWith("blob:")) {
        URL.revokeObjectURL(cPhotoPreview);
      }
    };
  }, [cPhotoPreview]);

  const clearSelectedPhoto = () => {
    if (cPhotoPreview && cPhotoPreview.startsWith("blob:")) {
      URL.revokeObjectURL(cPhotoPreview);
    }
    setCPhotoFile(null);
    setCPhotoPreview(null);
    if (photoInputRef.current) {
      photoInputRef.current.value = "";
    }
  };

  const openAddCustomer = () => {
    clearSelectedPhoto();
    setCustEdit(null);
    setCName("");
    setCPhone("");
    setCIdNo("");
    setCAddress("");
    setCRemovePhoto(false);
    setCustOpen(true);
  };

  const openEditCustomer = (c: Customer) => {
    clearSelectedPhoto();
    setCustEdit(c);
    setCName(c.name);
    setCPhone(c.phone || "");
    setCIdNo(c.id_number || "");
    setCAddress(c.address || "");
    setCPhotoPreview(c.photo_url || null);
    setCRemovePhoto(false);
    setCustOpen(true);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (cPhotoPreview && cPhotoPreview.startsWith("blob:")) {
      URL.revokeObjectURL(cPhotoPreview);
    }
    setCPhotoFile(file);
    setCPhotoPreview(URL.createObjectURL(file));
    setCRemovePhoto(false);
  };

  const handleRemovePhoto = () => {
    clearSelectedPhoto();
    setCRemovePhoto(true);
  };

  const saveCustomer = async () => {
    if (!cName.trim()) {
      toast.error("Nama pelanggan wajib diisi");
      return;
    }

    await run(
      async () => {
        try {
          const formData = new FormData();
          formData.append("name", cName.trim());
          formData.append("phone", cPhone.trim());
          formData.append("whatsapp", cPhone.trim());
          formData.append("id_number", cIdNo.trim());
          formData.append("address", cAddress.trim());
          if (cPhotoFile) {
            formData.append("photo", cPhotoFile);
          } else if (custEdit && cRemovePhoto) {
            formData.append("remove_photo", "1");
          }
          if (custEdit) {
            formData.append("_method", "PUT");
          }

          await fetchApi(custEdit ? `/admin/customers/${custEdit.id}` : "/admin/customers", {
            method: "POST",
            requireAuth: true,
            body: formData,
          });
          toast.success("Data pelanggan disimpan");
          setCustOpen(false);
          clearSelectedPhoto();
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
        <p className="text-muted-foreground mt-1">Database pelanggan (foto verifikasi ARC, garansi, buyback & cicilan) dan supplier stok toko.</p>
      </div>

      <Tabs defaultValue="customers">
        <TabsList>
          <TabsTrigger value="customers">Pelanggan ({customers.length})</TabsTrigger>
          <TabsTrigger value="suppliers">Supplier ({suppliers.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="customers" className="space-y-4 pt-4">
          <div className="flex justify-end">
            <Button onClick={openAddCustomer}>
              <Plus className="w-4 h-4 mr-1.5" /> Tambah Pelanggan
            </Button>
          </div>
          <div className="rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Foto + ARC</TableHead>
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
                    <TableCell>
                      {c.photo_url ? (
                        <button
                          type="button"
                          onClick={() => setZoomCustomer(c)}
                          className="group relative w-12 h-12 rounded-lg overflow-hidden border bg-muted cursor-pointer block"
                          title="Lihat foto pelanggan & ARC"
                        >
                          <Image
                            src={c.photo_url}
                            alt={`Foto ${c.name}`}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                          <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <ZoomIn className="w-4 h-4 text-white" />
                          </span>
                        </button>
                      ) : (
                        <div className="w-12 h-12 rounded-lg border border-dashed flex items-center justify-center text-muted-foreground/50 bg-muted/30">
                          <UserSquare2 className="w-5 h-5" />
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell className="text-xs">{c.phone || c.whatsapp || "-"}</TableCell>
                    <TableCell className="text-xs font-mono">{c.id_number || "-"}</TableCell>
                    <TableCell className="text-xs">{c.sales_count || 0} beli • {c.installment_plans_count || 0} cicilan</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => openEditCustomer(c)}><Edit2 className="w-4 h-4" /></Button>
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

      <Dialog
        open={custOpen}
        onOpenChange={(next) => {
          setCustOpen(next);
          if (!next) clearSelectedPhoto();
        }}
      >
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{custEdit ? "Edit Pelanggan" : "Tambah Pelanggan"}</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2">
            <div className="space-y-1"><Label>Nama</Label><Input value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Nama sesuai ARC / Paspor" /></div>
            <div className="space-y-1"><Label>No. HP / WhatsApp</Label><Input value={cPhone} onChange={(e) => setCPhone(e.target.value)} placeholder="cth: 0912345678" /></div>
            <div className="space-y-1"><Label>No. ARC / Paspor (untuk cicilan & buyback)</Label><Input value={cIdNo} onChange={(e) => setCIdNo(e.target.value)} placeholder="cth: FA12345678" /></div>
            <div className="space-y-1"><Label>Alamat</Label><Input value={cAddress} onChange={(e) => setCAddress(e.target.value)} placeholder="Alamat di Taiwan" /></div>

            <div className="space-y-2 pt-1">
              <Label>Foto Pelanggan Bersama ARC</Label>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
              {cPhotoPreview ? (
                <div className="relative rounded-xl border overflow-hidden bg-muted/30">
                  <div className="relative w-full h-52">
                    <Image
                      src={cPhotoPreview}
                      alt="Pratinjau foto pelanggan dengan ARC"
                      fill
                      unoptimized
                      className="object-contain"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 p-2.5 border-t bg-card">
                    <span className="text-xs text-muted-foreground truncate">
                      {cPhotoFile ? cPhotoFile.name : "Foto tersimpan"}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => photoInputRef.current?.click()}
                      >
                        <Upload className="w-3.5 h-3.5 mr-1" /> Ganti Foto
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        onClick={handleRemovePhoto}
                      >
                        <X className="w-3.5 h-3.5 mr-1" /> Hapus
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="w-full rounded-xl border-2 border-dashed border-border hover:border-foreground/40 bg-muted/20 hover:bg-muted/40 transition-colors p-5 flex flex-col items-center justify-center gap-2 text-center cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                    <Camera className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Upload Foto Pelanggan + ARC</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Foto pelanggan memegang kartu ARC / Paspor untuk verifikasi (JPG/PNG/WebP, maks. 10MB)
                    </p>
                  </div>
                </button>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={saveCustomer} disabled={isSavingCust}>
                {isSavingCust && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Simpan
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!zoomCustomer} onOpenChange={(open) => { if (!open) setZoomCustomer(null); }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Foto Verifikasi ARC — {zoomCustomer?.name}
            </DialogTitle>
          </DialogHeader>
          {zoomCustomer?.photo_url && (
            <div className="space-y-3">
              <div className="relative w-full h-[65vh] max-h-[520px] rounded-xl border bg-muted/30 overflow-hidden">
                <Image
                  src={zoomCustomer.photo_url}
                  alt={`Foto ${zoomCustomer.name} dengan ARC`}
                  fill
                  unoptimized
                  className="object-contain"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>No. ARC / Paspor: <strong className="font-mono text-foreground">{zoomCustomer.id_number || "-"}</strong></span>
                <span>HP / WA: <strong className="text-foreground">{zoomCustomer.phone || zoomCustomer.whatsapp || "-"}</strong></span>
              </div>
            </div>
          )}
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
