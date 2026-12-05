"use client";

import { useState } from "react";
import useSWR from "swr";
import { fetchApi, swrFetcher } from "@/lib/api";
import { Brand, Category, DeviceSeries, Product } from "@/types/api";
import { useActionLock } from "@/hooks/useActionLock";
import { useAdminI18n } from "@/hooks/useAdminI18n";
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
  const { ta } = useAdminI18n();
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
      toast.error(ta("sharedComponents.quickProdErrName"));
      return;
    }
    if (!categoryId) {
      toast.error(ta("sharedComponents.quickProdErrCategory"));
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

          toast.success(ta("sharedComponents.quickProdCreatedToast", { name: res.data.name }));
          onCreated(res.data);
          onOpenChange(false);
        } catch (e: unknown) {
          toast.error(ta("sharedComponents.quickProdFailedToast"), {
            description: e instanceof Error ? e.message : ta("errorBoundary.fallbackMsg"),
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
            {ta("sharedComponents.quickProdTitle")}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-2 text-sm">
          <div className="space-y-1">
            <Label className="text-xs">{ta("sharedComponents.quickProdNameLabel")}</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isSerialized ? ta("sharedComponents.quickProdNameSerializedPh") : ta("sharedComponents.quickProdNameNonSerializedPh")}
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">{ta("sharedComponents.quickProdCategoryLabel")}</Label>
              <SearchableSelect
                value={categoryId ? String(categoryId) : ""}
                placeholder={ta("sharedComponents.quickProdCategoryPh")}
                searchPlaceholder={ta("sharedComponents.quickProdCategorySearch")}
                onValueChange={(val) => {
                  const nextId = Number(val);
                  setCategoryId(nextId);
                  const chosen = categories.find((c) => c.id === nextId);
                  if (chosen?.slug === "aksesoris") setIsSerialized(false);
                }}
                options={categories.map((c) => ({
                  value: String(c.id),
                  label: c.name,
                  badge: !c.is_active ? ta("common.inactive") : undefined,
                }))}
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs">{ta("sharedComponents.quickProdBrandLabel")}</Label>
                <button
                  type="button"
                  onClick={() => setAddingBrand((v) => !v)}
                  className="text-[11px] text-[var(--red)] hover:underline cursor-pointer"
                >
                  {addingBrand ? ta("sharedComponents.quickProdBrandSelectFromList") : ta("sharedComponents.quickProdBrandAddBtn")}
                </button>
              </div>
              {addingBrand ? (
                <Input value={newBrandName} onChange={(e) => setNewBrandName(e.target.value)} placeholder={ta("sharedComponents.quickProdBrandNewPh")} className="h-9 text-sm" />
              ) : (
                <SearchableSelect
                  value={brandId}
                  placeholder={ta("sharedComponents.quickProdBrandNone")}
                  searchPlaceholder={ta("sharedComponents.quickProdBrandSearch")}
                  onValueChange={(val) => {
                    setBrandId(val);
                    setSeriesId("none");
                  }}
                  options={[
                    { value: "none", label: ta("sharedComponents.quickProdBrandNone") },
                    ...brands.map((b) => ({ value: String(b.id), label: b.name })),
                  ]}
                />
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs">{ta("sharedComponents.quickProdSeriesLabel")}</Label>
                {(brandId !== "none" || addingBrand) && (
                  <button
                    type="button"
                    onClick={() => setAddingSeries((v) => !v)}
                    className="text-[11px] text-[var(--red)] hover:underline cursor-pointer"
                  >
                    {addingSeries ? ta("sharedComponents.quickProdBrandSelectFromList") : ta("sharedComponents.quickProdSeriesAddBtn")}
                  </button>
                )}
              </div>
              {addingSeries ? (
                <Input value={newSeriesName} onChange={(e) => setNewSeriesName(e.target.value)} placeholder={ta("sharedComponents.quickProdSeriesNewPh")} className="h-9 text-sm" />
              ) : (
                <SearchableSelect
                  value={seriesId}
                  placeholder={ta("sharedComponents.quickProdSeriesNone")}
                  searchPlaceholder={ta("sharedComponents.quickProdSeriesSearch")}
                  onValueChange={setSeriesId}
                  options={[
                    { value: "none", label: ta("sharedComponents.quickProdSeriesNone") },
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
              <Label className="text-xs">
                {isSerialized ? ta("sharedComponents.quickProdPriceSerialized") : ta("sharedComponents.quickProdPriceNonSerialized")}
              </Label>
              <Input type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
          </div>

          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">
                {isSerialized ? ta("sharedComponents.quickProdPhotosSerialized") : ta("sharedComponents.quickProdPhotosNonSerialized")}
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
                  {ta("sharedComponents.quickProdPhotosHint")}
                </p>
              )}
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{ta("sharedComponents.quickProdDescLabel")}</Label>
              <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={ta("sharedComponents.quickProdDescPh")} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <label className="flex items-center gap-2 cursor-pointer text-xs">
              <Switch checked={isSerialized} onCheckedChange={setIsSerialized} />
              <span>{ta("sharedComponents.quickProdSerializedSwitch")}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-xs">
              <Switch checked={isActive} onCheckedChange={setIsActive} />
              <span>{ta("sharedComponents.quickProdActiveSwitch")}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-xs">
              <Switch checked={isFeatured} onCheckedChange={setIsFeatured} />
              <span>{ta("sharedComponents.quickProdFeaturedSwitch")}</span>
            </label>
          </div>

          {!isSerialized ? (
            <div className="space-y-1 p-3 rounded-lg border bg-muted/30">
              <Label className="text-xs">{ta("sharedComponents.quickProdConditionNonSerialized")}</Label>
              <SearchableSelect
                value={condition}
                searchable={false}
                onValueChange={(val) => setCondition(val as "new" | "used")}
                options={[
                  { value: "new", label: ta("common.newCond") },
                  { value: "used", label: ta("common.usedCond") },
                ]}
              />
            </div>
          ) : (
            <p className="text-xs text-muted-foreground bg-muted/30 px-3 py-2 rounded-lg border">
              {ta("sharedComponents.quickProdSerializedHint")}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {ta("common.cancel")}
            </Button>
            <Button type="button" onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
              {ta("sharedComponents.quickProdSaveBtn")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
