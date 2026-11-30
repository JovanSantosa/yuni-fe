// @ts-nocheck
"use client";

import { useState } from "react";
import useSWR from "swr";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { swrFetcher, fetchApi } from "@/lib/api";
import { Brand, Category, DeviceSeries } from "@/types/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Edit2, Trash2, Loader2 } from "lucide-react";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { useActionLock } from "@/hooks/useActionLock";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/ui/form";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const categorySchema = z.object({
  name: z.string().min(1, "Nama kategori wajib diisi"),
  icon: z.string().optional(),
  is_active: z.boolean().default(true),
});

const brandSchema = z.object({
  name: z.string().min(1, "Nama brand wajib diisi"),
  is_active: z.boolean().default(true),
});

const seriesSchema = z.object({
  brand_id: z.coerce.number().min(1, "Pilih brand"),
  category_id: z.coerce.number().min(1, "Pilih kategori"),
  name: z.string().min(1, "Nama seri wajib diisi"),
  is_active: z.boolean().default(true),
});

const renderProductTotalCell = (totalProducts?: number, etalaseCount?: number) => {
  const total = totalProducts ?? etalaseCount ?? 0;
  return (
    <div className="flex items-baseline gap-1.5">
      <span className="font-medium tabular-nums">{total}</span>
      {(etalaseCount ?? 0) > 0 && (
        <span className="text-xs text-muted-foreground">({etalaseCount} etalase)</span>
      )}
    </div>
  );
};

export default function KategoriPage() {
  const { data: catData, isLoading: catLoading, mutate: mutateCat } = useSWR<{ data: Category[] }>("/admin/categories", swrFetcher);
  const { data: brandData, isLoading: brandLoading, mutate: mutateBrand } = useSWR<{ data: Brand[] }>("/admin/brands", swrFetcher);
  const { data: seriesData, isLoading: seriesLoading, mutate: mutateSeries } = useSWR<{ data: DeviceSeries[] }>("/admin/device-series", swrFetcher);

  const categories = catData?.data || [];
  const brands = brandData?.data || [];
  const seriesList = seriesData?.data || [];

  const [catOpen, setCatOpen] = useState(false);
  const [catEditId, setCatEditId] = useState<number | null>(null);
  const { run, isLocked } = useActionLock();
  const saving = isLocked("save-cat") || isLocked("save-brand") || isLocked("save-series");
  const catForm = useForm({ resolver: zodResolver(categorySchema), defaultValues: { name: "", icon: "", is_active: true } });

  const [brandOpen, setBrandOpen] = useState(false);
  const [brandEditId, setBrandEditId] = useState<number | null>(null);
  const brandForm = useForm({ resolver: zodResolver(brandSchema), defaultValues: { name: "", is_active: true } });

  const [seriesOpen, setSeriesOpen] = useState(false);
  const [seriesEditId, setSeriesEditId] = useState<number | null>(null);
  const seriesForm = useForm({ resolver: zodResolver(seriesSchema), defaultValues: { brand_id: 0, category_id: 0, name: "", is_active: true } });

  const saveCategory = async (values: z.infer<typeof categorySchema>) => {
    await run(
      async () => {
        try {
          await fetchApi(catEditId ? `/admin/categories/${catEditId}` : "/admin/categories", {
            method: catEditId ? "PUT" : "POST",
            requireAuth: true,
            body: JSON.stringify(values),
          });
          toast.success(catEditId ? "Kategori diperbarui" : "Kategori ditambahkan");
          setCatOpen(false);
          await mutateCat();
        } catch (e: any) {
          toast.error("Gagal menyimpan kategori", { description: e.message });
        }
      },
      { key: "save-cat" }
    );
  };

  const deleteCategory = async (id: number) => {
    await run(
      async () => {
        try {
          await fetchApi(`/admin/categories/${id}`, { method: "DELETE", requireAuth: true });
          toast.success("Kategori dihapus");
          await mutateCat();
        } catch (e: any) {
          toast.error("Gagal menghapus", { description: e.message });
        }
      },
      { key: `del-cat-${id}` }
    );
  };

  const saveBrand = async (values: z.infer<typeof brandSchema>) => {
    await run(
      async () => {
        try {
          await fetchApi(brandEditId ? `/admin/brands/${brandEditId}` : "/admin/brands", {
            method: brandEditId ? "PUT" : "POST",
            requireAuth: true,
            body: JSON.stringify(values),
          });
          toast.success(brandEditId ? "Brand diperbarui" : "Brand ditambahkan");
          setBrandOpen(false);
          await mutateBrand();
        } catch (e: any) {
          toast.error("Gagal menyimpan brand", { description: e.message });
        }
      },
      { key: "save-brand" }
    );
  };

  const deleteBrand = async (id: number) => {
    await run(
      async () => {
        try {
          await fetchApi(`/admin/brands/${id}`, { method: "DELETE", requireAuth: true });
          toast.success("Brand dihapus");
          await mutateBrand();
        } catch (e: any) {
          toast.error("Gagal menghapus", { description: e.message });
        }
      },
      { key: `del-brand-${id}` }
    );
  };

  const saveSeries = async (values: z.infer<typeof seriesSchema>) => {
    await run(
      async () => {
        try {
          await fetchApi(seriesEditId ? `/admin/device-series/${seriesEditId}` : "/admin/device-series", {
            method: seriesEditId ? "PUT" : "POST",
            requireAuth: true,
            body: JSON.stringify(values),
          });
          toast.success(seriesEditId ? "Seri diperbarui" : "Seri ditambahkan");
          setSeriesOpen(false);
          await mutateSeries();
        } catch (e: any) {
          toast.error("Gagal menyimpan seri", { description: e.message });
        }
      },
      { key: "save-series" }
    );
  };

  const deleteSeries = async (id: number) => {
    await run(
      async () => {
        try {
          await fetchApi(`/admin/device-series/${id}`, { method: "DELETE", requireAuth: true });
          toast.success("Seri dihapus");
          await mutateSeries();
        } catch (e: any) {
          toast.error("Gagal menghapus", { description: e.message });
        }
      },
      { key: `del-series-${id}` }
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Kategori, Brand & Seri Device</h1>
        <p className="text-muted-foreground mt-1">
          Kelola struktur filter katalog publik (Kategori → Brand → Seri) dan klasifikasi unit ERP.
        </p>
      </div>

      <Tabs defaultValue="kategori">
        <TabsList>
          <TabsTrigger value="kategori">Kategori ({categories.length})</TabsTrigger>
          <TabsTrigger value="brand">Brand ({brands.length})</TabsTrigger>
          <TabsTrigger value="seri">Seri Device ({seriesList.length})</TabsTrigger>
        </TabsList>

        {/* TAB 1: KATEGORI */}
        <TabsContent value="kategori" className="space-y-4 pt-4">
          <div className="flex justify-end">
            <Button onClick={() => { setCatEditId(null); catForm.reset({ name: "", icon: "", is_active: true }); setCatOpen(true); }}>
              <Plus className="mr-2 h-4 w-4" /> Tambah Kategori
            </Button>
          </div>
          <div className="rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama Kategori</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>Produk</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {catLoading ? (
                  <TableRow><TableCell colSpan={5} className="h-20 text-center"><Skeleton className="h-6 w-full" /></TableCell></TableRow>
                ) : categories.map((cat) => (
                  <TableRow key={cat.id}>
                    <TableCell className="font-medium">{cat.name}</TableCell>
                    <TableCell className="text-muted-foreground">{cat.slug}</TableCell>
                    <TableCell>{renderProductTotalCell(cat.total_products_count, cat.products_count)}</TableCell>
                    <TableCell>
                      {cat.is_active ? <span className="text-green-600 dark:text-green-400">Aktif</span> : <span className="text-muted-foreground">Nonaktif</span>}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => { setCatEditId(cat.id); catForm.reset({ name: cat.name, icon: cat.icon || "", is_active: cat.is_active }); setCatOpen(true); }}>
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger render={<Button variant="ghost" size="icon" className="text-destructive" disabled={isLocked(`del-cat-${cat.id}`)} />}>
                          {isLocked(`del-cat-${cat.id}`) ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Hapus Kategori?</AlertDialogTitle>
                            <AlertDialogDescription>Kategori tidak dapat dihapus jika masih memiliki produk.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel disabled={isLocked(`del-cat-${cat.id}`)}>Batal</AlertDialogCancel>
                            <AlertDialogAction className="bg-destructive text-destructive-foreground" disabled={isLocked(`del-cat-${cat.id}`)} onClick={() => deleteCategory(cat.id)}>Hapus</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* TAB 2: BRAND */}
        <TabsContent value="brand" className="space-y-4 pt-4">
          <div className="flex justify-end">
            <Button onClick={() => { setBrandEditId(null); brandForm.reset({ name: "", is_active: true }); setBrandOpen(true); }}>
              <Plus className="mr-2 h-4 w-4" /> Tambah Brand
            </Button>
          </div>
          <div className="rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Brand</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>Produk</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {brandLoading ? (
                  <TableRow><TableCell colSpan={5} className="h-20 text-center"><Skeleton className="h-6 w-full" /></TableCell></TableRow>
                ) : brands.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-medium">{b.name}</TableCell>
                    <TableCell className="text-muted-foreground">{b.slug}</TableCell>
                    <TableCell>{renderProductTotalCell(b.total_products_count, b.products_count)}</TableCell>
                    <TableCell>{b.is_active ? <span className="text-green-600 dark:text-green-400">Aktif</span> : <span className="text-muted-foreground">Nonaktif</span>}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => { setBrandEditId(b.id); brandForm.reset({ name: b.name, is_active: b.is_active }); setBrandOpen(true); }}>
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive"
                        disabled={isLocked(`del-brand-${b.id}`)}
                        onClick={() => deleteBrand(b.id)}
                      >
                        {isLocked(`del-brand-${b.id}`) ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* TAB 3: SERI DEVICE */}
        <TabsContent value="seri" className="space-y-4 pt-4">
          <div className="flex justify-end">
            <Button onClick={() => { setSeriesEditId(null); seriesForm.reset({ brand_id: brands[0]?.id || 0, category_id: categories[0]?.id || 0, name: "", is_active: true }); setSeriesOpen(true); }}>
              <Plus className="mr-2 h-4 w-4" /> Tambah Seri Device
            </Button>
          </div>
          <div className="rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Seri Device</TableHead>
                  <TableHead>Brand</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead>Produk</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {seriesLoading ? (
                  <TableRow><TableCell colSpan={6} className="h-20 text-center"><Skeleton className="h-6 w-full" /></TableCell></TableRow>
                ) : seriesList.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell>{s.brand?.name || "-"}</TableCell>
                    <TableCell>{s.category?.name || "-"}</TableCell>
                    <TableCell>{renderProductTotalCell(s.total_products_count, s.products_count)}</TableCell>
                    <TableCell>{s.is_active ? <span className="text-green-600 dark:text-green-400">Aktif</span> : <span className="text-muted-foreground">Nonaktif</span>}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => { setSeriesEditId(s.id); seriesForm.reset({ brand_id: s.brand_id, category_id: s.category_id, name: s.name, is_active: s.is_active }); setSeriesOpen(true); }}>
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive"
                        disabled={isLocked(`del-series-${s.id}`)}
                        onClick={() => deleteSeries(s.id)}
                      >
                        {isLocked(`del-series-${s.id}`) ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      {/* Dialog Category */}
      <Dialog open={catOpen} onOpenChange={setCatOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{catEditId ? "Edit Kategori" : "Tambah Kategori"}</DialogTitle></DialogHeader>
          <Form {...catForm}>
            <form onSubmit={catForm.handleSubmit(saveCategory)} className="space-y-4 pt-2">
              <FormField control={catForm.control} name="name" render={({ field }) => (
                <FormItem><FormLabel>Nama Kategori</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={catForm.control} name="is_active" render={({ field }) => (
                <FormItem className="flex items-center gap-2"><FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl><FormLabel className="m-0">Aktif</FormLabel></FormItem>
              )} />
              <div className="flex justify-end"><Button type="submit" disabled={saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Simpan</Button></div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Dialog Brand */}
      <Dialog open={brandOpen} onOpenChange={setBrandOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{brandEditId ? "Edit Brand" : "Tambah Brand"}</DialogTitle></DialogHeader>
          <Form {...brandForm}>
            <form onSubmit={brandForm.handleSubmit(saveBrand)} className="space-y-4 pt-2">
              <FormField control={brandForm.control} name="name" render={({ field }) => (
                <FormItem><FormLabel>Nama Brand (contoh: Apple, Samsung)</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={brandForm.control} name="is_active" render={({ field }) => (
                <FormItem className="flex items-center gap-2"><FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl><FormLabel className="m-0">Aktif</FormLabel></FormItem>
              )} />
              <div className="flex justify-end"><Button type="submit" disabled={saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Simpan</Button></div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Dialog Series */}
      <Dialog open={seriesOpen} onOpenChange={setSeriesOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{seriesEditId ? "Edit Seri Device" : "Tambah Seri Device"}</DialogTitle></DialogHeader>
          <Form {...seriesForm}>
            <form onSubmit={seriesForm.handleSubmit(saveSeries)} className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-4">
                <FormField control={seriesForm.control} name="category_id" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Kategori</FormLabel>
                    <FormControl>
                      <SearchableSelect
                        value={field.value ? String(field.value) : ""}
                        placeholder="Pilih kategori..."
                        searchPlaceholder="Cari kategori..."
                        onValueChange={(v) => field.onChange(Number(v))}
                        options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
                      />
                    </FormControl>
                  </FormItem>
                )} />
                <FormField control={seriesForm.control} name="brand_id" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Brand</FormLabel>
                    <FormControl>
                      <SearchableSelect
                        value={field.value ? String(field.value) : ""}
                        placeholder="Pilih brand..."
                        searchPlaceholder="Cari brand..."
                        onValueChange={(v) => field.onChange(Number(v))}
                        options={brands.map((b) => ({ value: String(b.id), label: b.name }))}
                      />
                    </FormControl>
                  </FormItem>
                )} />
              </div>
              <FormField control={seriesForm.control} name="name" render={({ field }) => (
                <FormItem><FormLabel>Nama Seri (contoh: iPhone 15 Series)</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={seriesForm.control} name="is_active" render={({ field }) => (
                <FormItem className="flex items-center gap-2"><FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl><FormLabel className="m-0">Aktif</FormLabel></FormItem>
              )} />
              <div className="flex justify-end"><Button type="submit" disabled={saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Simpan</Button></div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
