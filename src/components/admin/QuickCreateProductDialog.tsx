"use client";

import { useState } from "react";
import useSWR from "swr";
import { fetchApi, swrFetcher } from "@/lib/api";
import { Brand, Category, DeviceSeries, Product } from "@/types/api";
import { useActionLock } from "@/hooks/useActionLock";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, Plus } from "lucide-react";
import { SearchableSelect } from "@/components/ui/searchable-select";

interface QuickCreateProductDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (product: Product) => void;
  defaultCondition?: "new" | "used";
  defaultSerialized?: boolean;
  suggestedName?: string;
}

/**
 * Modal for creating a new catalog Product (with optional photos, Brand, Series, Description)
 * directly from the single-door Stock-In / Purchase flow or POS Trade-In.
 */
export function QuickCreateProductDialog({
  open,
  onOpenChange,
  onCreated,
  defaultCondition = "used",
  defaultSerialized = true,
  suggestedName = "",
}: QuickCreateProductDialogProps) {
  const { data: catRes } = useSWR<{ data: Category[] }>("/admin/categories", swrFetcher);
  const { data: brandRes, mutate: mutateBrands } = useSWR<{ data: Brand[] }>("/admin/brands", swrFetcher);
  const { data: seriesRes, mutate: mutateSeries } = useSWR<{ data: DeviceSeries[] }>("/admin/device-series", swrFetcher);

  const categories = catRes?.data || [];
  const brands = brandRes?.data || [];
  const seriesList = seriesRes?.data || [];

  const [name, setName] = useState(suggestedName);
  const [categoryId, setCategoryId] = useState<number>(0);
  const [brandId, setBrandId] = useState<string>("none");
  const [seriesId, setSeriesId] = useState<string>("none");
  const [price, setPrice] = useState("0");
  const [description, setDescription] = useState("");
  const [condition, setCondition] = useState<"new" | "used">(defaultCondition);
  const [isSerialized, setIsSerialized] = useState(defaultSerialized);
  const [isActive, setIsActive] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const { run, isLocked } = useActionLock();
  const saving = isLocked("save-product");

  const [addingBrand, setAddingBrand] = useState(false);
  const [newBrandName, setNewBrandName] = useState("");
  const [addingSeries, setAddingSeries] = useState(false);
  const [newSeriesName, setNewSeriesName] = useState("");

  const [prevOpen, setPrevOpen] = useState(open);
  if (open && !prevOpen) {
    setPrevOpen(true);
    setName(suggestedName);
    setCondition(defaultCondition);
    setIsSerialized(defaultSerialized);
    setPrice("0");
    setDescription("");
    setFiles([]);
    setIsActive(true);
    setIsFeatured(false);
    setAddingBrand(false);
    setNewBrandName("");
    setAddingSeries(false);
    setNewSeriesName("");
    if (categories.length > 0 && categoryId === 0) {
      const phoneCat = categories.find((c) => c.slug === "handphone") || categories[0];
      setCategoryId(phoneCat.id);
    }
  } else if (!open && prevOpen) {
    setPrevOpen(false);
  }

  const filteredSeries =
    brandId !== "none"
      ? seriesList.filter((s) => s.brand_id === Number(brandId))
      : seriesList;

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Nama produk wajib diisi.");
      return;
    }
    if (!categoryId) {
      toast.error("Pilih kategori produk.");
      return;
    }

    await run(
      async () => {
        try {
          let resolvedBrandId = brandId !== "none" ? Number(brandId) : null;
          let resolvedSeriesId = seriesId !== "none" ? Number(seriesId) : null;

          if (addingBrand && newBrandName.trim()) {
            const bRes = await fetchApi("/admin/brands", {
              method: "POST",
              requireAuth: true,
              body: JSON.stringify({ name: newBrandName.trim(), order: 0, is_active: true }),
            });
            resolvedBrandId = bRes.data.id;
            await mutateBrands();
          }

          if (addingSeries && newSeriesName.trim() && resolvedBrandId) {
            const sRes = await fetchApi("/admin/device-series", {
              method: "POST",
              requireAuth: true,
              body: JSON.stringify({
                brand_id: resolvedBrandId,
                category_id: categoryId,
                name: newSeriesName.trim(),
                order: 0,
                is_active: true,
              }),
            });
            resolvedSeriesId = sRes.data.id;
            await mutateSeries();
          }

          const formData = new FormData();
          formData.append("category_id", String(categoryId));
          if (resolvedBrandId) formData.append("brand_id", String(resolvedBrandId));
          if (resolvedSeriesId) formData.append("device_series_id", String(resolvedSeriesId));
          formData.append("name", name.trim());
          if (description.trim()) formData.append("description", description.trim());
          formData.append("price", String(Number(price || 0)));
          formData.append("condition", isSerialized ? "used" : condition);
          formData.append("is_serialized", isSerialized ? "1" : "0");
          formData.append("stock", "0");
          formData.append("branch", "room330");
          formData.append("is_active", isActive ? "1" : "0");
          formData.append("is_featured", isFeatured ? "1" : "0");
          files.slice(0, 5).forEach((f) => formData.append("images[]", f));

          const res = await fetchApi("/admin/products", {
            method: "POST",
            requireAuth: true,
            body: formData,
          });

          toast.success(`Produk "${res.data.name}" ditambahkan ke etalase!`);
          onCreated(res.data);
          onOpenChange(false);
        } catch (e: unknown) {
          toast.error("Gagal menambah produk", {
            description: e instanceof Error ? e.message : "Terjadi kesalahan",
          });
        }
      },
      { key: "save-product" }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="w-5 h-5 text-[var(--red)]" />
            Buat Produk Katalog Baru
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-2 text-sm">
          <div className="space-y-1">
            <Label className="text-xs">Nama Model / Produk di Website</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isSerialized ? "cth: iPhone 15 Pro Max" : "cth: Charger Anker 20W USB-C"}
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Kategori</Label>
              <SearchableSelect
                value={categoryId ? String(categoryId) : ""}
                placeholder="-- Pilih Kategori --"
                searchPlaceholder="Cari kategori..."
                onValueChange={(val) => {
                  const nextId = Number(val);
                  setCategoryId(nextId);
                  const chosen = categories.find((c) => c.id === nextId);
                  if (chosen?.slug === "aksesoris") setIsSerialized(false);
                }}
                options={categories.map((c) => ({
                  value: String(c.id),
                  label: c.name,
                  badge: !c.is_active ? "Nonaktif" : undefined,
                }))}
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Brand</Label>
                <button
                  type="button"
                  onClick={() => setAddingBrand((v) => !v)}
                  className="text-[11px] text-[var(--red)] hover:underline cursor-pointer"
                >
                  {addingBrand ? "Pilih dari daftar" : "+ Brand Baru"}
                </button>
              </div>
              {addingBrand ? (
                <Input value={newBrandName} onChange={(e) => setNewBrandName(e.target.value)} placeholder="cth: Google / ASUS" className="h-9 text-sm" />
              ) : (
                <SearchableSelect
                  value={brandId}
                  placeholder="Tanpa Brand"
                  searchPlaceholder="Cari brand..."
                  onValueChange={(val) => {
                    setBrandId(val);
                    setSeriesId("none");
                  }}
                  options={[
                    { value: "none", label: "Tanpa Brand" },
                    ...brands.map((b) => ({ value: String(b.id), label: b.name })),
                  ]}
                />
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Seri Device</Label>
                {(brandId !== "none" || addingBrand) && (
                  <button
                    type="button"
                    onClick={() => setAddingSeries((v) => !v)}
                    className="text-[11px] text-[var(--red)] hover:underline cursor-pointer"
                  >
                    {addingSeries ? "Pilih dari daftar" : "+ Seri Baru"}
                  </button>
                )}
              </div>
              {addingSeries ? (
                <Input value={newSeriesName} onChange={(e) => setNewSeriesName(e.target.value)} placeholder="cth: iPhone 15 Series" className="h-9 text-sm" />
              ) : (
                <SearchableSelect
                  value={seriesId}
                  placeholder="Tanpa Seri"
                  searchPlaceholder="Cari seri device..."
                  onValueChange={setSeriesId}
                  options={[
                    { value: "none", label: "Tanpa Seri" },
                    ...filteredSeries.map((s) => ({
                      value: String(s.id),
                      label: s.name,
                      badge: s.brand?.name,
                    })),
                  ]}
                />
              )}
            </div>

            <div className="space-y-1">
              <Label className="text-xs">{isSerialized ? "Harga Jual Patokan (NT$, Opsional)" : "Harga Jual (NT$)"}</Label>
              <Input type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
          </div>

          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">
                {isSerialized ? "Foto Cover Etalase / Katalog (Opsional, maks 5)" : "Foto Produk Aksesoris (Opsional, maks 5)"}
              </Label>
              <Input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 5))}
                className="h-9 text-xs"
              />
              {isSerialized && (
                <p className="text-[11px] text-muted-foreground">
                  Ditampilkan sebagai foto utama di halaman /katalog (jika kosong, otomatis memakai foto unit pertama).
                </p>
              )}
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Deskripsi (Opsional)</Label>
              <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Info produk di halaman katalog..." />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <label className="flex items-center gap-2 cursor-pointer text-xs">
              <Switch checked={isSerialized} onCheckedChange={setIsSerialized} />
              <span>Wajib IMEI (Per Unit)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-xs">
              <Switch checked={isActive} onCheckedChange={setIsActive} />
              <span>Tampil di Katalog</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-xs">
              <Switch checked={isFeatured} onCheckedChange={setIsFeatured} />
              <span>Unggulan</span>
            </label>
          </div>

          {!isSerialized ? (
            <div className="space-y-1 p-3 rounded-lg border bg-muted/30">
              <Label className="text-xs">Kondisi Barang Non-IMEI</Label>
              <SearchableSelect
                value={condition}
                searchable={false}
                onValueChange={(val) => setCondition(val as "new" | "used")}
                options={[
                  { value: "new", label: "Baru" },
                  { value: "used", label: "Bekas" },
                ]}
              />
            </div>
          ) : (
            <p className="text-xs text-muted-foreground bg-muted/30 px-3 py-2 rounded-lg border">
              Foto fisik, Kondisi (Baru/Bekas), Storage, Warna, Battery Health &amp; Harga diisi <strong>per unit fisik</strong> pada daftar barang masuk setelah ini (atau lewat menu Etalase -&gt; Unit IMEI).
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="button" onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
              Simpan & Pakai Produk
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
