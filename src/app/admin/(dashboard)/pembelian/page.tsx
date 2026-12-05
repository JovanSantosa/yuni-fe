// @ts-nocheck
"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import useSWR from "swr";
import { swrFetcher, fetchApi } from "@/lib/api";
import { AccountBalance, Customer, PaginatedResponse, Product, Supplier } from "@/types/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Trash2, Loader2, CreditCard, Archive, Truck, UserCheck, ImagePlus, X } from "lucide-react";
import { formatTWD } from "@/components/shared/ProductCard";
import { toLocalDateInput } from "@/lib/date";
import { ImeiFieldLookup } from "@/components/admin/ImeiFieldLookup";
import { UnitQuickChips, UnitFormState } from "@/components/admin/UnitQuickChips";
import { QuickCreateProductDialog } from "@/components/admin/QuickCreateProductDialog";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { useActionLock } from "@/hooks/useActionLock";
import { useAdminI18n } from "@/hooks/useAdminI18n";

interface StagedPhoto {
  file: File;
  previewUrl: string;
}

interface PurchaseDraftItem {
  key: string;
  product_id: number;
  product_name: string;
  is_serialized: boolean;
  qty: number;
  unit_cost: string;
  unit: UnitFormState;
  unitPhotos: StagedPhoto[];
}

const newEmptyUnit = (): UnitFormState => ({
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
  cost_price: "",
  selling_price: "",
  warranty_days: "30",
});

function PembelianContent() {
  const { ta, fmtDate, branchLabel, accountName } = useAdminI18n();
  const searchParams = useSearchParams();
  const initialProductIdParam = Number(searchParams.get("product_id") || 0);

  const { data: purchasesRes, mutate: mutatePurchases } = useSWR<PaginatedResponse<any>>("/admin/purchases", swrFetcher);
  const { data: productsRes, mutate: mutateProducts } = useSWR<PaginatedResponse<Product>>("/admin/products?per_page=100", swrFetcher);
  const { data: suppliersRes } = useSWR<{ data: Supplier[] }>("/admin/suppliers", swrFetcher);
  const { data: customersRes } = useSWR<{ data: Customer[] }>("/admin/customers", swrFetcher);
  const { data: accountsRes, mutate: mutateAccounts } = useSWR<{ data: AccountBalance[] }>("/admin/accounts", swrFetcher);

  const purchases = purchasesRes?.data || [];
  const products = productsRes?.data || [];
  const suppliers = suppliersRes?.data || [];
  const customers = customersRes?.data || [];
  const paymentAccounts = (accountsRes?.data || []).filter((a) => ["cash", "bank", "ewallet"].includes(a.subtype || ""));

  // Single-door Stock-In Type
  const [sourceType, setSourceType] = useState<"opening_stock" | "supplier" | "customer_buyback">("supplier");
  const [supplierId, setSupplierId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [branch, setBranch] = useState<"room330" | "room281">("room330");
  const [purchaseDate, setPurchaseDate] = useState(() => toLocalDateInput());
  const [accountId, setAccountId] = useState("");
  const [paidAmount, setPaidAmount] = useState("");
  const [payFull, setPayFull] = useState(true);
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<PurchaseDraftItem[]>([]);
  const { run, isLocked } = useActionLock();
  const isCreatingPurchase = isLocked("create-purchase");
  const isPayingDebt = isLocked("pay-debt");

  const [selectedProdId, setSelectedProdId] = useState<number>(0);
  const [quickProductOpen, setQuickProductOpen] = useState(false);
  const [preloadedFromUrl, setPreloadedFromUrl] = useState(false);

  // Pay Debt Dialog
  const [debtDialogOpen, setDebtDialogOpen] = useState(false);
  const [payingPurchase, setPayingPurchase] = useState<any>(null);
  const [debtPayAmount, setDebtPayAmount] = useState("");
  const [debtPayAccountId, setDebtPayAccountId] = useState("");
  const [debtPayDate, setDebtPayDate] = useState(() => toLocalDateInput());

  if (initialProductIdParam > 0 && !preloadedFromUrl && products.length > 0) {
    const target = products.find((p) => p.id === initialProductIdParam);
    if (target) {
      setPreloadedFromUrl(true);
      setSelectedProdId(target.id);
      setItems([
        {
          key: `init-${target.id}`,
          product_id: target.id,
          product_name: target.name,
          is_serialized: target.is_serialized !== false,
          qty: 1,
          unit_cost: String(target.cost_price || 0),
          unit: newEmptyUnit(),
          unitPhotos: [],
        },
      ]);
    }
  }

  const addDraftItem = (prodId?: number) => {
    const prod = products.find((p) => p.id === (prodId || selectedProdId)) || products[0];
    if (!prod) {
      setQuickProductOpen(true);
      return;
    }
    setItems((prev) => [
      ...prev,
      {
        key: `${Date.now()}-${Math.random()}`,
        product_id: prod.id,
        product_name: prod.name,
        is_serialized: prod.is_serialized !== false,
        qty: 1,
        unit_cost: String(prod.cost_price || 0),
        unit: newEmptyUnit(),
        unitPhotos: [],
      },
    ]);
  };

  const handleAddUnitPhotos = (idx: number, fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const incoming = Array.from(fileList);
    updateItem(idx, (prev) => {
      const remaining = Math.max(0, 5 - prev.unitPhotos.length);
      if (remaining === 0) {
        toast.info(ta("pembelian.toastMaxUnitPhotos"));
        return prev;
      }
      const next = incoming.slice(0, remaining).map((file) => ({
        file,
        previewUrl: URL.createObjectURL(file),
      }));
      return { ...prev, unitPhotos: [...prev.unitPhotos, ...next] };
    });
  };

  const handleRemoveUnitPhoto = (idx: number, photoIdx: number) => {
    updateItem(idx, (prev) => {
      const target = prev.unitPhotos[photoIdx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return {
        ...prev,
        unitPhotos: prev.unitPhotos.filter((_, i) => i !== photoIdx),
      };
    });
  };

  const updateItem = (idx: number, patch: Partial<PurchaseDraftItem> | ((prev: PurchaseDraftItem) => PurchaseDraftItem)) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? (typeof patch === "function" ? patch(it) : { ...it, ...patch }) : it)));
  };

  const totalAmount = items.reduce((sum, item) => {
    if (item.is_serialized) {
      return sum + Number(item.unit.cost_price || 0);
    }
    return sum + Number(item.unit_cost || 0) * Number(item.qty || 1);
  }, 0);

  const handleCreatePurchase = async () => {
    if (items.length === 0) {
      toast.error(ta("pembelian.toastMinOneItem"));
      return;
    }

    await run(
      async () => {
        try {
          const isOpening = sourceType === "opening_stock";
          const payload = {
            source_type: sourceType,
            supplier_id: sourceType === "supplier" && supplierId ? Number(supplierId) : null,
            customer_id: sourceType === "customer_buyback" && customerId ? Number(customerId) : null,
            branch,
            purchase_date: purchaseDate,
            account_id: isOpening ? null : (accountId ? Number(accountId) : (paymentAccounts[0]?.id || null)),
            paid_amount: isOpening ? 0 : (payFull ? totalAmount : Number(paidAmount || 0)),
            due_date: !isOpening && !payFull && dueDate ? dueDate : null,
            notes,
            items: items.map((it) => {
              if (it.is_serialized) {
                return {
                  product_id: it.product_id,
                  units: [
                    {
                      imei_1: it.unit.imei_1 || null,
                      imei_2: it.unit.imei_2 || null,
                      serial_number: it.unit.serial_number || null,
                      storage: it.unit.storage || null,
                      color: it.unit.color || null,
                      region_code: it.unit.region_code || null,
                      condition: it.unit.condition,
                      battery_health: it.unit.battery_health ? Number(it.unit.battery_health) : null,
                      cosmetic_grade: it.unit.cosmetic_grade || null,
                      completeness: it.unit.completeness || null,
                      icloud_status: it.unit.icloud_status || "Clean",
                      condition_notes: it.unit.condition_notes || null,
                      cost_price: Number(it.unit.cost_price || 0),
                      selling_price: it.unit.selling_price !== "" ? Number(it.unit.selling_price) : null,
                      warranty_days: Number(it.unit.warranty_days || 30),
                    },
                  ],
                };
              }
              return {
                product_id: it.product_id,
                qty: Number(it.qty || 1),
                unit_cost: Number(it.unit_cost || 0),
              };
            }),
          };

          const purchaseRes = await fetchApi("/admin/purchases", {
            method: "POST",
            requireAuth: true,
            body: JSON.stringify(payload),
          });

          const createdItems = purchaseRes?.data?.items || [];
          let photoErrorCount = 0;

          for (let i = 0; i < items.length; i++) {
            const draft = items[i];
            const createdUnit = createdItems[i]?.units?.[0];
            if (draft.is_serialized && draft.unitPhotos.length > 0 && createdUnit?.id) {
              try {
                const fd = new FormData();
                draft.unitPhotos.forEach((p) => fd.append("images[]", p.file));
                await fetchApi(`/admin/units/${createdUnit.id}/images`, {
                  method: "POST",
                  requireAuth: true,
                  body: fd,
                });
              } catch {
                photoErrorCount++;
              }
            }
            draft.unitPhotos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
          }

          if (photoErrorCount > 0) {
            toast.warning(ta("pembelian.toastPartialPhotoErr"));
          } else {
            toast.success(
              isOpening
                ? ta("pembelian.toastOpeningSaved")
                : ta("pembelian.toastPurchaseSaved")
            );
          }
          setItems([]);
          setNotes("");
          setPaidAmount("");
          await Promise.all([mutatePurchases(), mutateProducts(), mutateAccounts()]);
        } catch (e: any) {
          toast.error(ta("pembelian.toastCreateFailed"), { description: e.message });
        }
      },
      { key: "create-purchase" }
    );
  };

  const handlePayDebt = async () => {
    if (!payingPurchase) return;
    await run(
      async () => {
        try {
          await fetchApi(`/admin/purchases/${payingPurchase.id}/pay-debt`, {
            method: "POST",
            requireAuth: true,
            body: JSON.stringify({
              amount: Number(debtPayAmount),
              payment_date: debtPayDate,
              account_id: Number(debtPayAccountId || paymentAccounts[0]?.id),
            }),
          });
          toast.success(ta("pembelian.toastDebtPaid"));
          setDebtDialogOpen(false);
          await Promise.all([mutatePurchases(), mutateAccounts()]);
        } catch (e: any) {
          toast.error(ta("pembelian.toastDebtFailed"), { description: e.message });
        }
      },
      { key: "pay-debt" }
    );
  };

  const sourceLabel = (t: string) => {
    if (t === "opening_stock") return ta("common.opening_stock");
    if (t === "customer_buyback") return ta("common.customer_buyback");
    return ta("pembelian.sourceSupplierTitle");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{ta("pembelian.title")}</h1>
        <p className="text-muted-foreground mt-1">
          {ta("pembelian.subtitle")}
        </p>
      </div>

      <Tabs defaultValue="new">
        <TabsList>
          <TabsTrigger value="new">{ta("pembelian.tabNew")}</TabsTrigger>
          <TabsTrigger value="history">{ta("pembelian.tabHistory", { count: purchases.length })}</TabsTrigger>
        </TabsList>

        <TabsContent value="new" className="space-y-6 pt-4">
          {/* STEP 1: SELECT TYPE */}
          <Card>
            <CardHeader><CardTitle className="text-base">{ta("pembelian.step1Title")}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setSourceType("opening_stock")}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                    sourceType === "opening_stock"
                      ? "border-[var(--red)] bg-[var(--red-soft)]/40 ring-1 ring-[var(--red)]"
                      : "border-border hover:border-muted-foreground/40"
                  }`}
                >
                  <Archive className="w-5 h-5 text-[var(--red)] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-sm">{ta("pembelian.sourceOpeningTitle")}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {ta("pembelian.sourceOpeningDesc")}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSourceType("supplier")}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                    sourceType === "supplier"
                      ? "border-[var(--red)] bg-[var(--red-soft)]/40 ring-1 ring-[var(--red)]"
                      : "border-border hover:border-muted-foreground/40"
                  }`}
                >
                  <Truck className="w-5 h-5 text-[var(--red)] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-sm">{ta("pembelian.sourceSupplierTitle")}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {ta("pembelian.sourceSupplierDesc")}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSourceType("customer_buyback")}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                    sourceType === "customer_buyback"
                      ? "border-[var(--red)] bg-[var(--red-soft)]/40 ring-1 ring-[var(--red)]"
                      : "border-border hover:border-muted-foreground/40"
                  }`}
                >
                  <UserCheck className="w-5 h-5 text-[var(--red)] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-sm">{ta("pembelian.sourceBuybackTitle")}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {ta("pembelian.sourceBuybackDesc")}
                    </p>
                  </div>
                </button>
              </div>

              <div className="grid sm:grid-cols-3 gap-4 pt-2">
                {sourceType === "supplier" && (
                  <div className="space-y-1">
                    <Label className="text-xs">{ta("pembelian.supplierLabel")}</Label>
                    <SearchableSelect
                      value={supplierId}
                      placeholder={ta("pembelian.supplierPlaceholder")}
                      searchPlaceholder={ta("pembelian.supplierSearch")}
                      onValueChange={setSupplierId}
                      options={[
                        { value: "", label: ta("pembelian.supplierPlaceholder") },
                        ...suppliers.map((s) => ({
                          value: String(s.id),
                          label: s.name,
                          description: s.phone || undefined,
                        })),
                      ]}
                    />
                  </div>
                )}
                {sourceType === "customer_buyback" && (
                  <div className="space-y-1">
                    <Label className="text-xs">{ta("pembelian.customerSellerLabel")}</Label>
                    <SearchableSelect
                      value={customerId}
                      placeholder={ta("pembelian.customerSellerPlaceholder")}
                      searchPlaceholder={ta("pembelian.customerSellerSearch")}
                      onValueChange={setCustomerId}
                      options={[
                        { value: "", label: ta("pembelian.customerSellerPlaceholder") },
                        ...customers.map((c) => ({
                          value: String(c.id),
                          label: c.name,
                          description: c.phone || c.whatsapp || undefined,
                        })),
                      ]}
                    />
                  </div>
                )}
                <div className="space-y-1">
                  <Label className="text-xs">{ta("pembelian.branchToLabel")}</Label>
                  <SearchableSelect
                    value={branch}
                    searchable={false}
                    onValueChange={(val) => setBranch(val as any)}
                    options={[
                      { value: "room330", label: ta("common.room330") },
                      { value: "room281", label: ta("common.room281") },
                    ]}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{ta("pembelian.dateInLabel")}</Label>
                  <Input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* STEP 2: ITEMS */}
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <CardTitle className="text-base">{ta("pembelian.step2Title")}</CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-64 sm:w-72">
                  <SearchableSelect
                    value={selectedProdId ? String(selectedProdId) : ""}
                    placeholder={ta("pembelian.catalogSelectPlaceholder")}
                    searchPlaceholder={ta("pembelian.catalogSelectSearch")}
                    onValueChange={(val) => setSelectedProdId(Number(val))}
                    options={products.map((p) => ({
                      value: String(p.id),
                      label: p.name,
                      badge: p.is_serialized !== false ? "IMEI" : "Qty",
                      description: [p.brand?.name, p.category?.name].filter(Boolean).join(" • ") || undefined,
                    }))}
                  />
                </div>
                <Button type="button" size="sm" variant="outline" onClick={() => setQuickProductOpen(true)}><Plus className="w-4 h-4 mr-1" /> {ta("pembelian.newProductBtn")}</Button>
                <Button type="button" size="sm" onClick={() => addDraftItem()}><Plus className="w-4 h-4 mr-1" /> {ta("pembelian.addRowBtn")}</Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {items.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8 border border-dashed rounded-lg">
                  {products.length === 0
                    ? ta("pembelian.emptyCatalogHint")
                    : ta("pembelian.emptyDraftHint")}
                </p>
              ) : (
                items.map((item, idx) => (
                  <div key={item.key} className="p-4 rounded-xl border bg-muted/20 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <Badge>{idx + 1}</Badge>
                        <div className="w-full max-w-sm">
                          <SearchableSelect
                            size="sm"
                            value={String(item.product_id)}
                            searchPlaceholder={ta("pembelian.productSearch")}
                            onValueChange={(val) => {
                              const p = products.find((pr) => pr.id === Number(val));
                              if (p) {
                                updateItem(idx, {
                                  product_id: p.id,
                                  product_name: p.name,
                                  is_serialized: p.is_serialized !== false,
                                });
                              }
                            }}
                            options={products.map((p) => ({
                              value: String(p.id),
                              label: p.name,
                              badge: p.is_serialized !== false ? "IMEI" : "Qty",
                            }))}
                          />
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-destructive"
                        onClick={() => {
                          item.unitPhotos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
                          setItems((prev) => prev.filter((_, i) => i !== idx));
                        }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>

                    {item.is_serialized ? (
                      <div className="space-y-3">
                        <ImeiFieldLookup
                          value={item.unit.imei_1}
                          onChange={(val) => updateItem(idx, (prev) => ({ ...prev, unit: { ...prev.unit, imei_1: val } }))}
                          imei2Value={item.unit.imei_2}
                          onImei2Change={(val) => updateItem(idx, (prev) => ({ ...prev, unit: { ...prev.unit, imei_2: val } }))}
                          onLookupResolved={(res) => {
                            const matchedProd = res.suggested.product_id ? products.find((p) => p.id === res.suggested.product_id) : null;
                            updateItem(idx, (prev) => ({
                              ...prev,
                              product_id: matchedProd ? matchedProd.id : prev.product_id,
                              product_name: matchedProd ? matchedProd.name : prev.product_name,
                              unit: {
                                ...prev.unit,
                                storage: res.suggested.storage || prev.unit.storage,
                                color: res.suggested.color || prev.unit.color,
                                region_code: res.suggested.region_code || prev.unit.region_code,
                                icloud_status: res.suggested.icloud_status || prev.unit.icloud_status,
                              },
                            }));
                          }}
                        />
                        <UnitQuickChips
                          unit={item.unit}
                          onChange={(nextUnit) => updateItem(idx, { unit: nextUnit })}
                          sellingPriceLabel={ta("pembelian.sellingPriceUnitLabel")}
                          sellingPricePlaceholder={ta("pembelian.sellingPriceUnitPh")}
                        />
                        <div className="space-y-2 pt-2 border-t border-border/60">
                          <div className="flex items-center justify-between gap-2">
                            <Label className="text-xs flex items-center gap-1.5">
                              <ImagePlus className="w-3.5 h-3.5 text-[var(--red)]" />
                              {ta("pembelian.unitPhotosLabel", { count: item.unitPhotos.length })}
                            </Label>
                            {item.unitPhotos.length < 5 && (
                              <label className="text-xs font-medium text-[var(--red)] hover:underline cursor-pointer">
                                {ta("pembelian.addUnitPhotosBtn")}
                                <input
                                  type="file"
                                  multiple
                                  accept="image/jpeg,image/png,image/webp"
                                  className="hidden"
                                  onChange={(e) => {
                                    handleAddUnitPhotos(idx, e.target.files);
                                    e.target.value = "";
                                  }}
                                />
                              </label>
                            )}
                          </div>
                          {item.unitPhotos.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {item.unitPhotos.map((photo, pIdx) => (
                                <div key={photo.previewUrl} className="relative w-16 h-16 rounded-lg border overflow-hidden bg-muted group">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img src={photo.previewUrl} alt={`Preview ${pIdx + 1}`} className="w-full h-full object-cover" />
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveUnitPhoto(idx, pIdx)}
                                    className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-destructive cursor-pointer"
                                    title={ta("pembelian.removePhotoTitle")}
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">{ta("pembelian.qtyInLabel")}</Label>
                          <Input type="number" min={1} value={item.qty} onChange={(e) => updateItem(idx, { qty: Number(e.target.value) })} />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">{ta("pembelian.unitCostLabel")}</Label>
                          <Input type="number" min={0} value={item.unit_cost} onChange={(e) => updateItem(idx, { unit_cost: e.target.value })} />
                        </div>
                        <div className="space-y-1 flex flex-col justify-end">
                          <p className="text-xs text-muted-foreground">{ta("pembelian.subtotalLabel")} <strong className="text-foreground">{formatTWD(Number(item.unit_cost || 0) * item.qty)}</strong></p>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* STEP 3: ACCOUNTING / PAYMENT */}
          <Card>
            <CardContent className="pt-6 space-y-4">
              {sourceType === "opening_stock" ? (
                <div className="p-3.5 rounded-lg border bg-muted/30 text-xs text-muted-foreground">
                  {ta("pembelian.openingModeNotice", { amount: formatTWD(totalAmount) })}
                </div>
              ) : (
                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <Label className="text-xs">{ta("pembelian.paymentAccountLabel")}</Label>
                    <SearchableSelect
                      value={accountId || (paymentAccounts[0]?.id ? String(paymentAccounts[0].id) : "")}
                      placeholder={ta("pembelian.paymentAccountPlaceholder")}
                      searchPlaceholder={ta("pembelian.paymentAccountSearch")}
                      onValueChange={setAccountId}
                      options={paymentAccounts.map((a) => ({
                        value: String(a.id),
                        label: accountName(a),
                        badge: formatTWD(a.balance),
                        description: ta("pembelian.accountCodePrefix", { code: a.code }),
                      }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">{ta("pembelian.paymentStatusLabel")}</Label>
                    <div className="flex gap-4 pt-1 text-sm">
                      <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" checked={payFull} onChange={() => setPayFull(true)} /> {ta("pembelian.payFullRadio")}</label>
                      <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" checked={!payFull} onChange={() => setPayFull(false)} /> {ta("pembelian.payDebtRadio")}</label>
                    </div>
                  </div>
                  {!payFull && (
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1"><Label className="text-xs">{ta("pembelian.paidAmountLabel")}</Label><Input type="number" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} placeholder="0" /></div>
                      <div className="space-y-1"><Label className="text-xs">{ta("pembelian.dueDateLabel")}</Label><Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t">
                <div>
                  <p className="text-xs text-muted-foreground">
                    {ta("pembelian.totalCapitalLabel", { source: sourceLabel(sourceType) })}
                  </p>
                  <p className="text-2xl font-bold text-[var(--red)]">{formatTWD(totalAmount)}</p>
                </div>
                <Button size="lg" onClick={handleCreatePurchase} disabled={isCreatingPurchase || items.length === 0}>
                  {isCreatingPurchase && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  {sourceType === "opening_stock" ? ta("pembelian.saveOpeningBtn") : ta("pembelian.savePurchaseBtn")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="pt-4">
          <div className="rounded-xl border bg-card overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{ta("pembelian.colNumber")}</TableHead>
                  <TableHead>{ta("pembelian.colTypeBranch")}</TableHead>
                  <TableHead>{ta("pembelian.colDate")}</TableHead>
                  <TableHead>{ta("pembelian.colTotal")}</TableHead>
                  <TableHead>{ta("pembelian.colPaid")}</TableHead>
                  <TableHead>{ta("pembelian.colDebt")}</TableHead>
                  <TableHead className="text-right">{ta("pembelian.colActions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {purchases.map((po) => (
                  <TableRow key={po.id}>
                    <TableCell className="font-mono text-xs font-medium">{po.invoice_number}</TableCell>
                    <TableCell className="text-xs">
                      <p className="font-medium">{po.supplier?.name || po.customer?.name || sourceLabel(po.source_type)}</p>
                      <span className="text-muted-foreground uppercase">{branchLabel(po.branch)} • {sourceLabel(po.source_type)}</span>
                    </TableCell>
                    <TableCell className="text-xs">
                      <p>{fmtDate(po.purchase_date)}</p>
                      {po.due_date && Number(po.remaining_debt) > 0 && (
                        <span className="text-[11px] text-orange-500">{ta("pembelian.duePrefix", { date: fmtDate(po.due_date) })}</span>
                      )}
                    </TableCell>
                    <TableCell className="font-medium">{formatTWD(po.total_amount)}</TableCell>
                    <TableCell>{formatTWD(po.paid_amount)}</TableCell>
                    <TableCell>
                      {po.source_type === "opening_stock" ? (
                        <Badge variant="secondary">{ta("pembelian.badgeOpeningStock")}</Badge>
                      ) : Number(po.remaining_debt) > 0 ? (
                        <Badge variant="destructive">{formatTWD(po.remaining_debt)}</Badge>
                      ) : (
                        <Badge variant="outline" className="text-green-600">{ta("pembelian.badgePaid")}</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {Number(po.remaining_debt) > 0 && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setPayingPurchase(po);
                            setDebtPayAmount(String(po.remaining_debt));
                            setDebtPayAccountId(paymentAccounts[0]?.id ? String(paymentAccounts[0].id) : "");
                            setDebtDialogOpen(true);
                          }}
                        >
                          <CreditCard className="w-3.5 h-3.5 mr-1" /> {ta("pembelian.payDebtBtn")}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={debtDialogOpen} onOpenChange={setDebtDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{ta("pembelian.payDebtDialogTitle", { invoice: payingPurchase?.invoice_number || "-" })}</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2">
            <div className="space-y-1"><Label>{ta("pembelian.payDebtAmountLabel")}</Label><Input type="number" value={debtPayAmount} onChange={(e) => setDebtPayAmount(e.target.value)} /></div>
            <div className="space-y-1"><Label>{ta("pembelian.payDebtDateLabel")}</Label><Input type="date" value={debtPayDate} onChange={(e) => setDebtPayDate(e.target.value)} /></div>
            <div className="space-y-1">
              <Label>{ta("pembelian.payDebtAccountLabel")}</Label>
              <SearchableSelect
                value={debtPayAccountId}
                placeholder={ta("pembelian.payDebtAccountPlaceholder")}
                searchPlaceholder={ta("pembelian.paymentAccountSearch")}
                onValueChange={setDebtPayAccountId}
                options={paymentAccounts.map((a) => ({
                  value: String(a.id),
                  label: accountName(a),
                  badge: formatTWD(a.balance),
                }))}
              />
            </div>
            <div className="flex justify-end">
              <Button onClick={handlePayDebt} disabled={isPayingDebt}>
                {isPayingDebt && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {ta("pembelian.payDebtSaveBtn")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <QuickCreateProductDialog
        open={quickProductOpen}
        onOpenChange={setQuickProductOpen}
        defaultCondition="used"
        defaultSerialized={true}
        onCreated={(created) => {
          setSelectedProdId(created.id);
          mutateProducts();
          setItems((prev) => [
            ...prev,
            {
              key: `${Date.now()}-${Math.random()}`,
              product_id: created.id,
              product_name: created.name,
              is_serialized: created.is_serialized !== false,
              qty: 1,
              unit_cost: String(created.cost_price || 0),
              unit: newEmptyUnit(),
              unitPhotos: [],
            },
          ]);
        }}
      />
    </div>
  );
}

function PembelianLoadingFallback() {
  const { ta } = useAdminI18n();
  return <div className="p-8 text-sm text-muted-foreground">{ta("pembelian.loadingPage")}</div>;
}

export default function PembelianPage() {
  return (
    <Suspense fallback={<PembelianLoadingFallback />}>
      <PembelianContent />
    </Suspense>
  );
}
