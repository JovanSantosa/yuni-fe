// @ts-nocheck
"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { swrFetcher, fetchApi } from "@/lib/api";
import { Brand, Category, DeviceSeries, PaginatedResponse, Product, ProductUnit } from "@/types/api";
import { toast } from "sonner";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Edit2, Trash2, Loader2, ImagePlus, Filter, Wrench, X } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatTWD } from "@/components/shared/ProductCard";
import Link from "next/link";
import { ImeiFieldLookup } from "@/components/admin/ImeiFieldLookup";
import { UnitQuickChips, UnitFormState } from "@/components/admin/UnitQuickChips";
import { useActionLock } from "@/hooks/useActionLock";
import { toLocalDateInput } from "@/lib/date";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { TablePagination, extractPaginationMeta } from "@/components/admin/TablePagination";
import { useAdminI18n } from "@/hooks/useAdminI18n";

const emptyUnitState = (): UnitFormState => ({
  imei_1: "",
  imei_2: "",
  serial_number: "",
  storage: "",
  color: "",
  region_code: "TW/A",
  condition: "used",
  battery_health: "",
  cosmetic_grade: "Like New",
  completeness: "Fullset Box",
  icloud_status: "Clean",
  condition_notes: "",
  cost_price: "0",
  selling_price: "",
  warranty_days: "30",
});

export default function ProdukPage() {
  const { ta, branchLabel, accountName } = useAdminI18n();
  const productSchema = useMemo(
    () =>
      z.object({
        category_id: z.coerce.number().min(1, ta("produk.errCategoryRequired")),
        brand_id: z.coerce.number().optional().nullable(),
        device_series_id: z.coerce.number().optional().nullable(),
        name: z.string().min(1, ta("produk.errNameRequired")),
        description: z.string().optional(),
        price: z.coerce.number().min(0),
        cost_price: z.coerce.number().min(0).default(0),
        condition: z.enum(["new", "used"]),
        is_serialized: z.boolean().default(true),
        stock: z.coerce.number().min(0).default(0),
        stock_room330: z.coerce.number().min(0).default(0),
        stock_room281: z.coerce.number().min(0).default(0),
        branch: z.enum(["room330", "room281", "both"]),
        is_featured: z.boolean().default(false),
        is_active: z.boolean().default(true),
        wa_message_template: z.string().optional(),
        meta_title: z.string().optional(),
        meta_description: z.string().optional(),
      }),
    [ta]
  );

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"etalase" | "units">("etalase");
  const [unitPage, setUnitPage] = useState(1);
  const [unitPerPage, setUnitPerPage] = useState(20);
  const [unitSearch, setUnitSearch] = useState("");
  const [unitStatus, setUnitStatus] = useState("available");
  const [unitBranch, setUnitBranch] = useState("all");
  const [unitProductFilter, setUnitProductFilter] = useState("all");

  const { data: productsData, isLoading, mutate } = useSWR<PaginatedResponse<Product>>(
    `/admin/products?page=${page}&per_page=${perPage}${search ? `&search=${encodeURIComponent(search)}` : ""}`,
    swrFetcher
  );
  const { data: allProductsRes, mutate: mutateAllProducts } = useSWR<PaginatedResponse<Product>>(
    "/admin/products?per_page=100",
    swrFetcher
  );
  const { data: categoriesRes } = useSWR<{ data: Category[] }>("/admin/categories", swrFetcher);
  const { data: brandsRes } = useSWR<{ data: Brand[] }>("/admin/brands", swrFetcher);
  const { data: seriesRes } = useSWR<{ data: DeviceSeries[] }>("/admin/device-series", swrFetcher);
  const { data: accountsRes } = useSWR<{ data: any[] }>("/admin/accounts", swrFetcher);
  const { data: unitsRes, isLoading: unitsLoading, mutate: mutateUnits } = useSWR<PaginatedResponse<ProductUnit>>(
    `/admin/units?page=${unitPage}&per_page=${unitPerPage}&status=${unitStatus}&branch=${unitBranch}${unitProductFilter !== "all" ? `&product_id=${unitProductFilter}` : ""}${unitSearch ? `&search=${encodeURIComponent(unitSearch)}` : ""}`,
    swrFetcher
  );

  const categories = categoriesRes?.data || [];
  const brands = brandsRes?.data || [];
  const seriesList = seriesRes?.data || [];
  const products = productsData?.data || [];
  const allProducts = allProductsRes?.data || products;
  const serializedProducts = allProducts.filter((p) => p.is_serialized !== false);
  const catalogMeta = extractPaginationMeta(productsData, perPage);
  const units = unitsRes?.data || [];
  const unitsMeta = extractPaginationMeta(unitsRes, unitPerPage);
  const paymentAccounts = (accountsRes?.data || []).filter((a) => ["cash", "bank", "ewallet"].includes(a.subtype));

  // Edit Catalog Info Dialog & Unified Image Manager Dialog (Unit IMEI or Non-IMEI Accessory)
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [imageTarget, setImageTarget] = useState<{ type: "unit"; unit: ProductUnit } | { type: "product"; product: Product } | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const { run, isLocked } = useActionLock();
  const isSavingProduct = isLocked("save-product");
  const isSavingUnit = isLocked("save-unit");
  const isSavingRepair = isLocked("submit-repair");
  const isUploadingImages = isLocked("upload-images");
  const isSaving = isSavingProduct || isSavingUnit || isSavingRepair || isUploadingImages;

  // Edit Existing Unit Dialog
  const [unitDialogOpen, setUnitDialogOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<ProductUnit | null>(null);
  const [unitProductId, setUnitProductId] = useState<number>(0);
  const [unitBranchInput, setUnitBranchInput] = useState<"room330" | "room281">("room330");
  const [unitForm, setUnitForm] = useState<UnitFormState>(emptyUnitState());

  // Repair Dialog
  const [repairDialogOpen, setRepairDialogOpen] = useState(false);
  const [repairUnit, setRepairUnit] = useState<ProductUnit | null>(null);
  const [repairCost, setRepairCost] = useState("");
  const [repairDesc, setRepairDesc] = useState("");
  const [repairDate, setRepairDate] = useState(() => toLocalDateInput());
  const [repairAccountId, setRepairAccountId] = useState("");

  const form = useForm({
    resolver: zodResolver(productSchema),
    defaultValues: {
      category_id: 0, brand_id: null, device_series_id: null, name: "", description: "",
      price: 0, cost_price: 0, condition: "used", is_serialized: true, stock: 0,
      stock_room330: 0, stock_room281: 0, branch: "room330", is_featured: false, is_active: true,
      wa_message_template: "", meta_title: "", meta_description: "",
    },
  });

  const watchedBrandId = form.watch("brand_id");
  const watchedIsSerialized = form.watch("is_serialized");
  const filteredSeries = watchedBrandId ? seriesList.filter((s) => s.brand_id === Number(watchedBrandId)) : seriesList;

  const openEdit = (prod: Product) => {
    setEditingProduct(prod);
    form.reset({
      category_id: prod.category?.id || prod.category_id || 0,
      brand_id: prod.brand?.id || prod.brand_id || null,
      device_series_id: prod.device_series?.id || prod.device_series_id || null,
      name: prod.name, description: prod.description || "",
      price: Number(prod.price), cost_price: Number(prod.cost_price || 0),
      condition: prod.condition, is_serialized: prod.is_serialized ?? true,
      stock: prod.stock, stock_room330: prod.stock_room330 || 0, stock_room281: prod.stock_room281 || 0,
      branch: prod.branch, is_featured: prod.is_featured, is_active: prod.is_active,
      wa_message_template: prod.wa_message_template || "",
      meta_title: prod.meta_title || "", meta_description: prod.meta_description || "",
    });
    setIsFormOpen(true);
  };

  const onSubmitData = async (values: z.infer<typeof productSchema>) => {
    if (!editingProduct) return;
    await run(
      async () => {
        try {
          const payload = {
            ...values,
            brand_id: values.brand_id || null,
            device_series_id: values.device_series_id || null,
            stock: values.is_serialized ? values.stock : (values.stock_room330 + values.stock_room281),
          };
          await fetchApi(`/admin/products/${editingProduct.id}`, {
            method: "PUT",
            requireAuth: true,
            body: JSON.stringify(payload),
          });
          toast.success(ta("produk.toastCatalogUpdated"));
          setIsFormOpen(false);
          await Promise.all([mutate(), mutateAllProducts()]);
        } catch (e: any) {
          toast.error(ta("produk.toastCatalogSaveErr"), { description: e.message });
        }
      },
      { key: "save-product" }
    );
  };

  const handleDeleteProduct = async (id: number) => {
    await run(
      async () => {
        try {
          await fetchApi(`/admin/products/${id}`, { method: "DELETE", requireAuth: true });
          toast.success(ta("produk.toastCatalogDeleted"));
          if (products.length === 1 && page > 1) {
            setPage((p) => Math.max(1, p - 1));
          }
          if (unitProductFilter === String(id)) {
            setUnitProductFilter("all");
            setUnitPage(1);
          }
          await Promise.all([mutate(), mutateAllProducts(), mutateUnits()]);
        } catch (e: any) {
          toast.error(ta("produk.toastDeleteErr"), { description: e.message });
        }
      },
      { key: `del-prod-${id}` }
    );
  };

  const handleDeleteUnit = async (unitId: number) => {
    await run(
      async () => {
        try {
          await fetchApi(`/admin/units/${unitId}`, { method: "DELETE", requireAuth: true });
          toast.success(ta("produk.toastUnitDeleted"));
          if (units.length === 1 && unitPage > 1) {
            setUnitPage((p) => Math.max(1, p - 1));
          }
          await Promise.all([mutateUnits(), mutate(), mutateAllProducts()]);
        } catch (e: any) {
          toast.error(ta("produk.toastUnitDeleteErr"), { description: e.message });
        }
      },
      { key: `del-unit-${unitId}` }
    );
  };

  const handleUploadImages = async () => {
    if (!imageTarget || selectedFiles.length === 0) return;
    await run(
      async () => {
        try {
          const formData = new FormData();
          selectedFiles.forEach((f) => formData.append("images[]", f));
          const endpoint =
            imageTarget.type === "unit"
              ? `/admin/units/${imageTarget.unit.id}/images`
              : `/admin/products/${imageTarget.product.id}/images`;
          const res = await fetchApi(endpoint, { method: "POST", requireAuth: true, body: formData });
          const created = res?.data || [];
          toast.success(ta("produk.toastPhotoUploaded"));
          setSelectedFiles([]);
          if (imageTarget.type === "unit") {
            setImageTarget({
              type: "unit",
              unit: { ...imageTarget.unit, images: [...(imageTarget.unit.images || []), ...created] },
            });
          } else {
            setImageTarget({
              type: "product",
              product: { ...imageTarget.product, images: [...(imageTarget.product.images || []), ...created] },
            });
          }
          await Promise.all([mutateUnits(), mutate()]);
        } catch (e: any) {
          toast.error(ta("produk.toastUploadErr"), { description: e.message });
        }
      },
      { key: "upload-images" }
    );
  };

  const handleDeleteImage = async (imageId: number) => {
    if (!imageTarget) return;
    await run(
      async () => {
        try {
          const endpoint =
            imageTarget.type === "unit"
              ? `/admin/units/${imageTarget.unit.id}/images/${imageId}`
              : `/admin/products/${imageTarget.product.id}/images/${imageId}`;
          await fetchApi(endpoint, { method: "DELETE", requireAuth: true });
          toast.success(ta("produk.toastPhotoDeleted"));
          if (imageTarget.type === "unit") {
            setImageTarget({
              type: "unit",
              unit: {
                ...imageTarget.unit,
                images: (imageTarget.unit.images || []).filter((i) => i.id !== imageId),
              },
            });
          } else {
            setImageTarget({
              type: "product",
              product: {
                ...imageTarget.product,
                images: (imageTarget.product.images || []).filter((i) => i.id !== imageId),
              },
            });
          }
          await Promise.all([mutateUnits(), mutate()]);
        } catch (e: any) {
          toast.error(ta("produk.toastPhotoDeleteErr"), { description: e.message });
        }
      },
      { key: `del-img-${imageId}` }
    );
  };

  const openEditUnit = (u: ProductUnit) => {
    setEditingUnit(u);
    setUnitProductId(u.product_id);
    setUnitBranchInput(u.branch);
    setUnitForm({
      imei_1: u.imei_1 || "",
      imei_2: u.imei_2 || "",
      serial_number: u.serial_number || "",
      storage: u.storage || "",
      color: u.color || "",
      region_code: u.region_code || "TW/A",
      condition: u.condition,
      battery_health: u.battery_health !== null ? String(u.battery_health) : "",
      cosmetic_grade: u.cosmetic_grade || "",
      completeness: u.completeness || "",
      icloud_status: u.icloud_status || "Clean",
      condition_notes: u.condition_notes || "",
      cost_price: String(u.cost_price || 0),
      selling_price: u.selling_price !== null ? String(u.selling_price) : "",
      warranty_days: String(u.warranty_days ?? 30),
    });
    setUnitDialogOpen(true);
  };

  const saveEditedUnit = async () => {
    if (!editingUnit || !unitProductId) return;
    await run(
      async () => {
        try {
          await fetchApi(`/admin/units/${editingUnit.id}`, {
            method: "PUT",
            requireAuth: true,
            body: JSON.stringify({
              product_id: unitProductId,
              branch: unitBranchInput,
              imei_1: unitForm.imei_1 || null,
              imei_2: unitForm.imei_2 || null,
              serial_number: unitForm.serial_number || null,
              storage: unitForm.storage || null,
              color: unitForm.color || null,
              region_code: unitForm.region_code || null,
              condition: unitForm.condition,
              battery_health: unitForm.battery_health ? Number(unitForm.battery_health) : null,
              cosmetic_grade: unitForm.cosmetic_grade || null,
              completeness: unitForm.completeness || null,
              icloud_status: unitForm.icloud_status || "Clean",
              condition_notes: unitForm.condition_notes || null,
              cost_price: Number(unitForm.cost_price || 0),
              selling_price: unitForm.selling_price !== "" ? Number(unitForm.selling_price) : null,
              warranty_days: Number(unitForm.warranty_days || 30),
            }),
          });
          toast.success(ta("produk.toastUnitUpdated"));
          setUnitDialogOpen(false);
          await Promise.all([mutateUnits(), mutate()]);
        } catch (e: any) {
          toast.error(ta("produk.toastUnitSaveErr"), { description: e.message });
        }
      },
      { key: "save-unit" }
    );
  };

  const submitRepair = async () => {
    if (!repairUnit || !repairCost || !repairDesc) return;
    await run(
      async () => {
        try {
          await fetchApi(`/admin/units/${repairUnit.id}/repairs`, {
            method: "POST",
            requireAuth: true,
            body: JSON.stringify({
              repair_date: repairDate,
              cost: Number(repairCost),
              account_id: repairAccountId ? Number(repairAccountId) : null,
              description: repairDesc,
            }),
          });
          toast.success(ta("produk.toastRepairAdded"));
          setRepairDialogOpen(false);
          await mutateUnits();
        } catch (e: any) {
          toast.error(ta("produk.toastRepairErr"), { description: e.message });
        }
      },
      { key: "submit-repair" }
    );
  };

  const unitStatusLabel = (st: string) => {
    if (st === "available") return ta("common.available");
    if (st === "reserved") return ta("common.reserved");
    if (st === "sold") return ta("common.sold");
    if (st === "in_service") return ta("common.in_service");
    if (st === "returned") return ta("common.returned");
    return st;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{ta("produk.title")}</h1>
        <p className="text-muted-foreground mt-1">
          {ta("produk.subtitlePrefix")}{" "}
          <Link href="/admin/pembelian" className="text-[var(--red)] font-medium hover:underline">
            {ta("produk.subtitleLink")}
          </Link>.
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "etalase" | "units")}>
        <TabsList>
          <TabsTrigger value="etalase">{ta("produk.tabCatalog", { count: catalogMeta.total })}</TabsTrigger>
          <TabsTrigger value="units">{ta("produk.tabUnits", { count: unitsMeta.total })}</TabsTrigger>
        </TabsList>

        {/* TAB 1: ETALASE KATALOG */}
        <TabsContent value="etalase" className="space-y-4 pt-4">
          <div className="flex gap-2 max-w-sm">
            <Input placeholder={ta("produk.searchCatalogPh")} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="bg-card" />
            <Button variant="outline" size="icon" onClick={() => mutate()}><Filter className="h-4 w-4" /></Button>
          </div>

          <div className="rounded-xl border bg-card overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">{ta("produk.colPhoto")}</TableHead>
                  <TableHead>{ta("produk.colCatalogProduct")}</TableHead>
                  <TableHead>{ta("produk.colDisplayPrice")}</TableHead>
                  <TableHead>{ta("produk.colBranchStock")}</TableHead>
                  <TableHead>{ta("produk.colStatus")}</TableHead>
                  <TableHead className="text-right">{ta("produk.colActions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={6} className="h-24 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" /></TableCell></TableRow>
                ) : products.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-28 text-center text-muted-foreground">
                      {ta("produk.emptyCatalogPrefix")}{" "}
                      <Link href="/admin/pembelian" className="text-[var(--red)] font-semibold hover:underline">
                        {ta("produk.subtitleLink")}
                      </Link>.
                    </TableCell>
                  </TableRow>
                ) : (
                  products.map((prod) => {
                    const catalogImgs = prod.images || [];
                    const unitPhotos = (prod.available_units || []).flatMap((u) => u.images || []);
                    const coverUrl = catalogImgs[0]?.url || unitPhotos[0]?.url || null;
                    const catalogCount = catalogImgs.length;
                    const unitPhotoCount = unitPhotos.length;

                    return (
                      <TableRow key={prod.id}>
                        <TableCell>
                          <div className="relative w-12 h-12 rounded-md overflow-hidden bg-muted border">
                            {coverUrl ? (
                              <Image src={coverUrl} alt="" fill unoptimized className="object-cover" />
                            ) : (
                              <div className="flex h-full items-center justify-center text-[10px] text-muted-foreground">{ta("produk.noImg")}</div>
                            )}
                            {catalogCount === 0 && unitPhotoCount > 0 && (
                              <span className="absolute bottom-0 inset-x-0 bg-black/75 text-[8px] text-center text-white py-0.5 leading-none">
                                {ta("produk.autoUnitBadge")}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <p className="font-medium line-clamp-1">{prod.name}</p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <Badge variant="secondary" className="text-[10px]">
                              {prod.category?.name}{prod.category && !prod.category.is_active ? ta("produk.inactiveSuffix") : ""}
                            </Badge>
                            {prod.brand && <Badge variant="outline" className="text-[10px]">{prod.brand.name}</Badge>}
                            {prod.device_series && <Badge variant="outline" className="text-[10px]">{prod.device_series.name}</Badge>}
                            <Badge variant="outline" className="text-[10px]">{prod.is_serialized !== false ? ta("produk.perImeiBadge") : ta("produk.nonImeiBadge")}</Badge>
                            {prod.is_serialized !== false && (
                              <Badge variant="outline" className="text-[10px] text-muted-foreground">
                                {ta("produk.photoCountSummary", { cover: catalogCount, unit: unitPhotoCount })}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="font-medium">{formatTWD(prod.price)}</TableCell>
                        <TableCell>
                          <Badge variant={prod.stock <= 0 ? "destructive" : "outline"}>
                            {ta("produk.stockUnitsSummary", { total: prod.stock, r330: prod.stock_room330 ?? 0, r281: prod.stock_room281 ?? 0 })}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {prod.is_active ? <span className="text-green-600 dark:text-green-400 text-sm">{ta("common.active")}</span> : <span className="text-muted-foreground text-sm">{ta("common.inactive")}</span>}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="outline"
                              size="sm"
                              title={ta("produk.catalogPhotoBtnTitle")}
                              onClick={() => {
                                setImageTarget({ type: "product", product: prod });
                                setSelectedFiles([]);
                              }}
                            >
                              <ImagePlus className="h-3.5 w-3.5 mr-1" />
                              {ta("produk.catalogPhotoBtn", { count: catalogCount })}
                            </Button>
                            {prod.is_serialized !== false && (
                              <Button
                                variant="outline"
                                size="sm"
                                title={ta("produk.unitPhotoBtnTitle")}
                                onClick={() => {
                                  setUnitProductFilter(String(prod.id));
                                  setUnitPage(1);
                                  setActiveTab("units");
                                }}
                              >
                                <ImagePlus className="h-3.5 w-3.5 mr-1" />
                                {ta("produk.unitPhotoBtn", { count: unitPhotoCount })}
                              </Button>
                            )}
                            <Button variant="ghost" size="icon" onClick={() => openEdit(prod)} title={ta("produk.editCatalogTitle")}><Edit2 className="h-4 w-4" /></Button>
                            <AlertDialog>
                              <AlertDialogTrigger render={<Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10" disabled={isLocked(`del-prod-${prod.id}`)} />}>
                                {isLocked(`del-prod-${prod.id}`) ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>{ta("produk.deleteProductTitle")}</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    {ta("produk.deleteProductDesc")}
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel disabled={isLocked(`del-prod-${prod.id}`)}>{ta("common.cancel")}</AlertDialogCancel>
                                  <AlertDialogAction className="bg-destructive text-destructive-foreground" disabled={isLocked(`del-prod-${prod.id}`)} onClick={() => handleDeleteProduct(prod.id)}>{ta("common.delete")}</AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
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
            meta={catalogMeta}
            perPage={perPage}
            itemLabel={ta("produk.paginationProductLabel")}
            isLoading={isLoading}
            onPageChange={setPage}
            onPerPageChange={(next) => {
              setPerPage(next);
              setPage(1);
            }}
          />
        </TabsContent>

        {/* TAB 2: UNIT FISIK & FOTO ETALASE PER UNIT */}
        <TabsContent value="units" className="space-y-4 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              placeholder={ta("produk.searchUnitPh")}
              value={unitSearch}
              onChange={(e) => {
                setUnitSearch(e.target.value);
                setUnitPage(1);
              }}
              className="max-w-xs bg-card font-mono"
            />
            <div className="w-60">
              <SearchableSelect
                value={unitProductFilter}
                searchPlaceholder={ta("produk.searchCatalogFilterPh")}
                onValueChange={(val) => {
                  setUnitProductFilter(val);
                  setUnitPage(1);
                }}
                options={[
                  { value: "all", label: ta("produk.allCatalogProducts") },
                  ...serializedProducts.map((p) => ({ value: String(p.id), label: p.name })),
                ]}
              />
            </div>
            <div className="w-48">
              <SearchableSelect
                value={unitStatus}
                searchable={false}
                onValueChange={(val) => {
                  setUnitStatus(val);
                  setUnitPage(1);
                }}
                options={[
                  { value: "available", label: ta("produk.unitStatusAvailable") },
                  { value: "sold", label: ta("produk.unitStatusSold") },
                  { value: "in_service", label: ta("produk.unitStatusInService") },
                  { value: "returned", label: ta("produk.unitStatusReturned") },
                  { value: "all", label: ta("produk.allStatuses") },
                ]}
              />
            </div>
            <div className="w-40">
              <SearchableSelect
                value={unitBranch}
                searchable={false}
                onValueChange={(val) => {
                  setUnitBranch(val);
                  setUnitPage(1);
                }}
                options={[
                  { value: "all", label: ta("common.allBranches") },
                  { value: "room330", label: ta("common.room330") },
                  { value: "room281", label: ta("common.room281") },
                ]}
              />
            </div>
            {unitProductFilter !== "all" && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setUnitProductFilter("all");
                  setUnitPage(1);
                }}
                className="text-xs"
              >
                <X className="h-3.5 w-3.5 mr-1" /> {ta("produk.resetProductFilter")}
              </Button>
            )}
          </div>

          <div className="rounded-xl border bg-card overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">{ta("produk.colUnitPhoto")}</TableHead>
                  <TableHead>{ta("produk.colProductImei")}</TableHead>
                  <TableHead>{ta("produk.colConditionSpecs")}</TableHead>
                  <TableHead>{ta("produk.colBranch")}</TableHead>
                  <TableHead>{ta("produk.colHpp")}</TableHead>
                  <TableHead>{ta("produk.colSellingPrice")}</TableHead>
                  <TableHead>{ta("produk.colStatus")}</TableHead>
                  <TableHead className="text-right">{ta("produk.colActions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {unitsLoading ? (
                  <TableRow><TableCell colSpan={8} className="h-24 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin" /></TableCell></TableRow>
                ) : units.length === 0 ? (
                  <TableRow><TableCell colSpan={8} className="h-24 text-center text-muted-foreground">{ta("produk.emptyUnits")}</TableCell></TableRow>
                ) : (
                  units.map((u) => {
                    const totalCost = Number(u.cost_price) + Number(u.repair_cost || 0);
                    const unitCover = u.images?.[0]?.url || null;
                    const unitPhotoCount = u.images?.length || 0;
                    return (
                      <TableRow key={u.id}>
                        <TableCell>
                          <button
                            type="button"
                            onClick={() => { setImageTarget({ type: "unit", unit: u }); setSelectedFiles([]); }}
                            className="relative w-12 h-12 rounded-md overflow-hidden bg-muted border block cursor-pointer hover:border-[var(--red)] transition-colors"
                            title={ta("produk.manageUnitPhotoTitle")}
                          >
                            {unitCover ? (
                              <Image src={unitCover} alt="" fill unoptimized className="object-cover" />
                            ) : (
                              <div className="flex h-full items-center justify-center text-[10px] text-muted-foreground">{ta("produk.addPhotoShort")}</div>
                            )}
                            <span className="absolute bottom-0 right-0 px-1 text-[9px] font-bold bg-black/75 text-white rounded-tl">
                              {unitPhotoCount}/5
                            </span>
                          </button>
                        </TableCell>
                        <TableCell>
                          <p className="font-medium text-sm">{u.product?.name}</p>
                          <p className="text-xs font-mono text-muted-foreground">IMEI 1: {u.imei_1 || u.serial_number || "-"}</p>
                          {u.imei_2 && <p className="text-[11px] font-mono text-muted-foreground">IMEI 2: {u.imei_2}</p>}
                        </TableCell>
                        <TableCell className="text-xs space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <Badge variant={u.condition === "new" ? "default" : "secondary"} className="text-[10px]">
                              {u.condition === "new" ? ta("common.newCond") : ta("common.usedCond")}
                            </Badge>
                            <span>{[u.storage, u.color, u.region_code].filter(Boolean).join(" • ") || "-"}</span>
                          </div>
                          <p className="text-muted-foreground">
                            {[u.cosmetic_grade, u.battery_health ? `BH ${u.battery_health}%` : null, u.icloud_status].filter(Boolean).join(" | ")}
                          </p>
                        </TableCell>
                        <TableCell className="text-xs uppercase font-medium">{branchLabel(u.branch)}</TableCell>
                        <TableCell className="text-xs">
                          <p className="font-medium">{formatTWD(totalCost)}</p>
                          {Number(u.repair_cost) > 0 && <span className="text-[10px] text-orange-500">{ta("produk.repairCostPrefix", { amount: formatTWD(u.repair_cost) })}</span>}
                        </TableCell>
                        <TableCell className="font-medium text-sm">
                          {formatTWD(u.selling_price ?? u.product?.price ?? 0)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={u.status === "available" ? "outline" : "secondary"}>{unitStatusLabel(u.status)}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="outline"
                              size="sm"
                              title={ta("produk.manageUnitPhotoTitle")}
                              onClick={() => { setImageTarget({ type: "unit", unit: u }); setSelectedFiles([]); }}
                            >
                              <ImagePlus className="h-3.5 w-3.5 mr-1" /> {ta("produk.unitPhotoActionBtn", { count: unitPhotoCount })}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              title={ta("produk.addRepairBtnTitle")}
                              onClick={() => {
                                setRepairUnit(u);
                                setRepairCost("");
                                setRepairDesc("");
                                setRepairAccountId(paymentAccounts[0]?.id ? String(paymentAccounts[0].id) : "");
                                setRepairDialogOpen(true);
                              }}
                            >
                              <Wrench className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => openEditUnit(u)} title={ta("produk.editUnitBtnTitle")}><Edit2 className="h-4 w-4" /></Button>
                            {u.status !== "sold" && u.status !== "reserved" && (
                              <AlertDialog>
                                <AlertDialogTrigger render={<Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10" title={ta("produk.deleteUnitBtnTitle")} disabled={isLocked(`del-unit-${u.id}`)} />}>
                                  {isLocked(`del-unit-${u.id}`) ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>{ta("produk.deleteUnitConfirmTitle")}</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      {ta("produk.deleteUnitConfirmDesc", {
                                        name: u.product?.name || "Unit",
                                        imei: u.imei_1 || u.serial_number || "-",
                                      })}
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel disabled={isLocked(`del-unit-${u.id}`)}>{ta("common.cancel")}</AlertDialogCancel>
                                    <AlertDialogAction className="bg-destructive text-destructive-foreground" disabled={isLocked(`del-unit-${u.id}`)} onClick={() => handleDeleteUnit(u.id)}>
                                      {ta("produk.deleteUnitConfirmBtn")}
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
            meta={unitsMeta}
            perPage={unitPerPage}
            itemLabel={ta("produk.paginationUnitLabel")}
            isLoading={unitsLoading}
            onPageChange={setUnitPage}
            onPerPageChange={(next) => {
              setUnitPerPage(next);
              setUnitPage(1);
            }}
          />
        </TabsContent>
      </Tabs>

      {/* EDIT INFO KATALOG PRODUK */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{ta("produk.editCatalogModalTitle")}</DialogTitle></DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmitData)} className="space-y-4 pt-2">
              <div className="grid sm:grid-cols-2 gap-4">
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem><FormLabel>{ta("produk.productNameLabel")}</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="category_id" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{ta("produk.categoryLabel")}</FormLabel>
                    <FormControl>
                      <SearchableSelect
                        value={field.value ? String(field.value) : ""}
                        placeholder={ta("produk.categoryPlaceholder")}
                        searchPlaceholder={ta("produk.categorySearch")}
                        onValueChange={(v) => field.onChange(Number(v))}
                        options={categories.map((c) => ({
                          value: String(c.id),
                          label: c.name,
                          badge: !c.is_active ? ta("common.inactive") : undefined,
                        }))}
                      />
                    </FormControl>
                  </FormItem>
                )} />
                <FormField control={form.control} name="brand_id" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{ta("produk.brandLabel")}</FormLabel>
                    <FormControl>
                      <SearchableSelect
                        value={field.value ? String(field.value) : "none"}
                        placeholder={ta("produk.brandNone")}
                        searchPlaceholder={ta("produk.brandSearch")}
                        onValueChange={(v) => { field.onChange(v === "none" ? null : Number(v)); form.setValue("device_series_id", null); }}
                        options={[
                          { value: "none", label: ta("produk.brandNone") },
                          ...brands.map((b) => ({ value: String(b.id), label: b.name })),
                        ]}
                      />
                    </FormControl>
                  </FormItem>
                )} />
                <FormField control={form.control} name="device_series_id" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{ta("produk.seriesLabel")}</FormLabel>
                    <FormControl>
                      <SearchableSelect
                        value={field.value ? String(field.value) : "none"}
                        placeholder={ta("produk.seriesNone")}
                        searchPlaceholder={ta("produk.seriesSearch")}
                        onValueChange={(v) => field.onChange(v === "none" ? null : Number(v))}
                        options={[
                          { value: "none", label: ta("produk.seriesNone") },
                          ...filteredSeries.map((s) => ({
                            value: String(s.id),
                            label: s.name,
                            badge: s.brand?.name,
                          })),
                        ]}
                      />
                    </FormControl>
                  </FormItem>
                )} />
              </div>

              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem><FormLabel>{ta("produk.descriptionLabel")}</FormLabel><FormControl><Textarea rows={3} {...field} /></FormControl></FormItem>
              )} />

              <div className="grid sm:grid-cols-2 gap-4 items-end">
                <FormField control={form.control} name="price" render={({ field }) => (
                  <FormItem><FormLabel>{ta("produk.refPriceLabel")}</FormLabel><FormControl><Input type="number" {...field} /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="is_serialized" render={({ field }) => (
                  <FormItem className="flex flex-col justify-end pb-2">
                    <div className="flex items-center gap-2"><FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl><FormLabel className="m-0">{ta("produk.isSerializedLabel")}</FormLabel></div>
                  </FormItem>
                )} />
              </div>

              {!watchedIsSerialized && (
                <div className="grid sm:grid-cols-4 gap-4 p-3 rounded-lg border bg-muted/30">
                  <FormField control={form.control} name="condition" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{ta("produk.conditionLabel")}</FormLabel>
                      <FormControl>
                        <SearchableSelect
                          value={field.value}
                          searchable={false}
                          onValueChange={field.onChange}
                          options={[
                            { value: "new", label: ta("common.newCond") },
                            { value: "used", label: ta("common.usedCond") },
                          ]}
                        />
                      </FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="cost_price" render={({ field }) => (
                    <FormItem><FormLabel>{ta("produk.hppModalLabel")}</FormLabel><FormControl><Input type="number" {...field} /></FormControl></FormItem>
                  )} />
                  <FormField control={form.control} name="stock_room330" render={({ field }) => (
                    <FormItem><FormLabel>{ta("produk.stock330Label")}</FormLabel><FormControl><Input type="number" {...field} /></FormControl></FormItem>
                  )} />
                  <FormField control={form.control} name="stock_room281" render={({ field }) => (
                    <FormItem><FormLabel>{ta("produk.stock281Label")}</FormLabel><FormControl><Input type="number" {...field} /></FormControl></FormItem>
                  )} />
                </div>
              )}

              <div className="flex gap-8 py-2 border-y">
                <FormField control={form.control} name="is_featured" render={({ field }) => (
                  <FormItem className="flex items-center gap-2"><FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl><FormLabel className="!mt-0">{ta("produk.featuredLabel")}</FormLabel></FormItem>
                )} />
                <FormField control={form.control} name="is_active" render={({ field }) => (
                  <FormItem className="flex items-center gap-2"><FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl><FormLabel className="!mt-0">{ta("produk.activeLabel")}</FormLabel></FormItem>
                )} />
              </div>

              <div className="flex justify-end"><Button type="submit" disabled={isSaving}>{isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{ta("produk.saveChangesBtn")}</Button></div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* EDIT EXISTING UNIT IMEI */}
      <Dialog open={unitDialogOpen} onOpenChange={setUnitDialogOpen}>
        <DialogContent className="sm:max-w-[740px] max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{ta("produk.editUnitModalTitle")}</DialogTitle></DialogHeader>
          <div className="space-y-4 pt-2">
            <ImeiFieldLookup
              value={unitForm.imei_1}
              onChange={(val) => setUnitForm((prev) => ({ ...prev, imei_1: val }))}
              imei2Value={unitForm.imei_2}
              onImei2Change={(val) => setUnitForm((prev) => ({ ...prev, imei_2: val }))}
            />
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">{ta("produk.catalogProductLabel")}</Label>
                <SearchableSelect
                  value={unitProductId ? String(unitProductId) : ""}
                  searchPlaceholder={ta("produk.searchCatalogFilterPh")}
                  onValueChange={(v) => setUnitProductId(Number(v))}
                  options={allProducts.map((p) => ({
                    value: String(p.id),
                    label: p.name,
                    description: [p.brand?.name, p.category?.name].filter(Boolean).join(" • ") || undefined,
                  }))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{ta("produk.colBranch")}</Label>
                <SearchableSelect
                  value={unitBranchInput}
                  searchable={false}
                  onValueChange={(v) => setUnitBranchInput(v as "room330" | "room281")}
                  options={[
                    { value: "room330", label: ta("common.room330") },
                    { value: "room281", label: ta("common.room281") },
                  ]}
                />
              </div>
            </div>
            <UnitQuickChips unit={unitForm} onChange={setUnitForm} />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setUnitDialogOpen(false)}>{ta("common.cancel")}</Button>
              <Button onClick={saveEditedUnit} disabled={isSaving}>{isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{ta("produk.saveUnitBtn")}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* TAMBAH BIAYA SERVIS UNIT */}
      <Dialog open={repairDialogOpen} onOpenChange={setRepairDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{ta("produk.repairModalTitle")}</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2 text-sm">
            <p className="text-muted-foreground text-xs">{ta("produk.repairUnitSummary")} <strong>{repairUnit?.product?.name}</strong> (IMEI: {repairUnit?.imei_1})</p>
            <div className="space-y-1"><Label>{ta("produk.repairDateLabel")}</Label><Input type="date" value={repairDate} onChange={(e) => setRepairDate(e.target.value)} /></div>
            <div className="space-y-1"><Label>{ta("produk.repairDescLabel")}</Label><Input value={repairDesc} onChange={(e) => setRepairDesc(e.target.value)} placeholder={ta("produk.repairDescPh")} /></div>
            <div className="space-y-1"><Label>{ta("produk.repairCostLabel")}</Label><Input type="number" value={repairCost} onChange={(e) => setRepairCost(e.target.value)} /></div>
            <div className="space-y-1">
              <Label>{ta("produk.repairAccountLabel")}</Label>
              <SearchableSelect
                value={repairAccountId}
                searchPlaceholder={ta("produk.repairAccountSearch")}
                onValueChange={setRepairAccountId}
                options={paymentAccounts.map((a) => ({
                  value: String(a.id),
                  label: accountName(a),
                  badge: formatTWD(a.balance),
                }))}
              />
            </div>
            <div className="flex justify-end">
              <Button onClick={submitRepair} disabled={isSavingRepair || !repairCost || !repairDesc}>
                {isSavingRepair && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {ta("produk.repairSaveBtn")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* KELOLA FOTO KATALOG / UNIT / AKSESORIS */}
      <Dialog open={!!imageTarget} onOpenChange={(open) => { if (!open) { setImageTarget(null); setSelectedFiles([]); } }}>
        <DialogContent className="sm:max-w-[620px]">
          <DialogHeader>
            <DialogTitle>
              {imageTarget?.type === "unit"
                ? ta("produk.imageModalUnitTitle", { name: imageTarget.unit.product?.name || "Unit" })
                : ta("produk.imageModalCatalogTitle", { name: imageTarget?.product?.name || "" })}
            </DialogTitle>
          </DialogHeader>
          {(() => {
            const currentImgs = imageTarget?.type === "unit"
              ? (imageTarget.unit.images || [])
              : (imageTarget?.product?.images || []);
            const maxRemaining = Math.max(0, 5 - currentImgs.length);

            return (
              <div className="space-y-5 pt-2">
                {imageTarget?.type === "unit" ? (
                  <div className="p-3 rounded-lg bg-muted/40 border text-xs flex flex-wrap gap-x-4 gap-y-1">
                    <span>IMEI 1: <strong className="font-mono">{imageTarget.unit.imei_1 || imageTarget.unit.serial_number || "-"}</strong></span>
                    {imageTarget.unit.storage && <span>{ta("produk.imageStorageLabel")} <strong>{imageTarget.unit.storage}</strong></span>}
                    {imageTarget.unit.color && <span>{ta("produk.imageColorLabel")} <strong>{imageTarget.unit.color}</strong></span>}
                    {imageTarget.unit.battery_health && <span>{ta("produk.imageBhLabel")} <strong>{imageTarget.unit.battery_health}%</strong></span>}
                    <span className="uppercase">{ta("produk.imageBranchLabel")} <strong>{branchLabel(imageTarget.unit.branch)}</strong></span>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg bg-muted/40 border text-xs text-muted-foreground">
                    {ta("produk.imageCoverHint")}
                  </div>
                )}

                {currentImgs.length === 0 ? (
                  <div className="py-8 border border-dashed rounded-xl text-center text-xs text-muted-foreground">
                    {imageTarget?.type === "unit"
                      ? ta("produk.imageEmptyUnit")
                      : ta("produk.imageEmptyCatalog")}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                    {currentImgs.map((img, i) => (
                      <div key={img.id} className="relative group aspect-square rounded-lg border overflow-hidden bg-muted">
                        <Image src={img.url} alt="" fill unoptimized className="object-cover" />
                        {i === 0 && (
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-[10px] font-semibold text-white">
                            {ta("produk.imagePrimaryBadge")}
                          </span>
                        )}
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <Button
                            variant="destructive"
                            size="icon"
                            className="h-8 w-8"
                            disabled={isLocked(`del-img-${img.id}`)}
                            onClick={() => handleDeleteImage(img.id)}
                          >
                            {isLocked(`del-img-${img.id}`) ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {maxRemaining > 0 && (
                  <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t">
                    <Input
                      key={`upload-${currentImgs.length}`}
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setSelectedFiles(Array.from(e.target.files || []).slice(0, maxRemaining))}
                    />
                    <Button onClick={handleUploadImages} disabled={selectedFiles.length === 0 || isSaving} className="shrink-0">
                      {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      {ta("produk.uploadBtnCount", { count: selectedFiles.length })}
                    </Button>
                  </div>
                )}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
