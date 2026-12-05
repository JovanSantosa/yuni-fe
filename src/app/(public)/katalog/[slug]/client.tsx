"use client";

import { Product, PublicProductUnit } from "@/types/api";
import { useProduct } from "@/hooks/useProducts";
import Image from "next/image";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { formatTWD, formatIDR, formatPublicBranch } from "@/components/shared/ProductCard";
import { ArrowLeft, MessageCircle, Store, Tag, BatteryCharging, ShieldCheck, Check } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/context/LanguageContext";

interface ClientProps {
  initialData: Product;
  slug: string;
}

const getConditionBadgeClass = (cond: string) => {
  if (cond === "new") {
    return "border-sky-500/40 bg-sky-500/15 text-sky-700 dark:text-sky-300";
  }
  if (cond === "both") {
    return "border-purple-500/40 bg-purple-500/15 text-purple-700 dark:text-purple-300";
  }
  return "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300";
};

export default function ProductDetailClient({ initialData, slug }: ClientProps) {
  const { t } = useLanguage();
  const { product: freshData } = useProduct(slug);
  const product = freshData || initialData;

  const units = product.available_units || [];
  const [selectedUnitId, setSelectedUnitId] = useState<number | null>(
    units.length > 0 ? units[0].id : null
  );
  const selectedUnit: PublicProductUnit | undefined = units.find((u) => u.id === selectedUnitId) || units[0];

  const galleryImages =
    selectedUnit?.images && selectedUnit.images.length > 0
      ? selectedUnit.images
      : (product.images && product.images.length > 0 ? product.images : []);

  const [activeImage, setActiveImage] = useState(
    galleryImages[0]?.url || "/placeholder.svg"
  );

  const displayImage = galleryImages.some((g) => g.url === activeImage)
    ? activeImage
    : (galleryImages[0]?.url || "/placeholder.svg");

  const handleSelectUnit = (unit: PublicProductUnit) => {
    setSelectedUnitId(unit.id);
    const nextImgs = unit.images && unit.images.length > 0 ? unit.images : (product.images || []);
    setActiveImage(nextImgs[0]?.url || "/placeholder.svg");
  };

  const activePrice = selectedUnit ? selectedUnit.price : product.price;
  const activePriceIdr = selectedUnit ? selectedUnit.price_idr : product.price_idr;
  const activeBranch = selectedUnit ? selectedUnit.branch : product.branch;

  // Build WA URL appending selected unit specification if applicable
  let waUrl = product.wa_link;
  if (selectedUnit && waUrl.includes("?text=")) {
    const unitDetails = [
      selectedUnit.storage,
      selectedUnit.color,
      selectedUnit.battery_health ? `BH ${selectedUnit.battery_health}%` : null,
      selectedUnit.cosmetic_grade,
      formatPublicBranch(selectedUnit.branch, t),
      formatTWD(activePrice),
    ]
      .filter(Boolean)
      .join(" | ");
    waUrl = `${waUrl}${encodeURIComponent(` (${unitDetails})`)}`;
  }

  return (
    <div className="container mx-auto px-4 sm:px-8 pt-[120px] md:pt-[140px] pb-16 md:pb-24">
      <Link
        href="/katalog"
        className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-[var(--red)] transition-colors mb-8 group"
      >
        <ArrowLeft className="mr-2 h-4 w-4 transition-transform group-hover:-translate-x-1" />
        {t("product_detail.back_to_catalog", "Kembali ke Katalog")}
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Image Gallery */}
        <div className="md:col-span-5 lg:col-span-4 md:sticky md:top-28 space-y-3">
          <div className="relative aspect-square w-full overflow-hidden rounded-2xl border bg-muted/20">
            <Image
              src={displayImage}
              alt={product.name}
              fill
              unoptimized
              className="object-cover"
              priority
              sizes="(max-width: 768px) 100vw, (max-width: 1024px) 42vw, 33vw"
            />
          </div>

          {galleryImages.length > 1 && (
            <div className="grid grid-cols-5 gap-2.5">
              {galleryImages.map((img) => (
                <button
                  key={img.id}
                  onClick={() => setActiveImage(img.url)}
                  className={cn(
                    "relative aspect-square overflow-hidden rounded-lg border-2 transition-all",
                    displayImage === img.url
                      ? "border-primary ring-2 ring-primary/20"
                      : "border-transparent hover:border-muted-foreground/30 opacity-70 hover:opacity-100"
                  )}
                >
                  <Image src={img.url} alt="Thumbnail" fill unoptimized className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="md:col-span-7 lg:col-span-8 flex flex-col">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            {product.category && (
              <Badge variant="secondary" className="font-medium">
                {product.category.name}
              </Badge>
            )}
            {product.brand && (
              <Badge variant="outline" className="font-medium">
                {product.brand.name}
              </Badge>
            )}
            {product.device_series && (
              <Badge variant="outline" className="text-muted-foreground">
                {product.device_series.name}
              </Badge>
            )}
            {(() => {
              const cond = selectedUnit ? selectedUnit.condition : (product.condition_summary || product.condition);
              return (
                <Badge
                  variant="outline"
                  className={cn("font-semibold rounded-md", getConditionBadgeClass(cond))}
                >
                  {cond === "both"
                    ? `${t("badges.new", "Baru")} & ${t("badges.used", "Bekas")}`
                    : cond === "new"
                    ? t("badges.new", "Baru")
                    : t("badges.used", "Bekas")}
                </Badge>
              );
            })()}
            <Badge
              variant={product.stock_status === "Stok Habis" ? "destructive" : "outline"}
              className={cn(
                product.stock_status === "Tersedia" && "border-green-500/30 text-green-600 dark:text-green-400 bg-green-500/10",
                product.stock_status === "Stok Menipis" && "border-orange-500/30 text-orange-600 dark:text-orange-400 bg-orange-500/10"
              )}
            >
              {product.stock_status === "Stok Habis"
                ? t("badges.out_of_stock", "Stok Habis")
                : product.stock_status === "Stok Menipis"
                ? t("badges.low_stock", "Stok Menipis")
                : t("badges.in_stock", "Tersedia")}
            </Badge>
          </div>

          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-balance mb-6">
            {product.name}
          </h1>

          <div className="space-y-1 mb-6 p-6 rounded-2xl bg-muted/30 border">
            <p className="text-3xl font-bold tracking-tight text-primary">
              {formatTWD(activePrice)}
            </p>
            <p className="text-muted-foreground">
              {t("badges.est", "Est.")} <span className="font-medium">{formatIDR(activePriceIdr)}</span>
            </p>
          </div>

          {/* Selectable Serialized Units */}
          {units.length > 0 && (
            <div className="mb-6 space-y-3">
              <p className="text-sm font-semibold">
                {t("product_detail.select_unit", "Pilih Unit Tersedia ({count} unit):").replace(
                  "{count}",
                  String(units.length)
                )}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {units.map((unit) => {
                  const isSelected = selectedUnit?.id === unit.id;
                  const unitThumb = unit.images?.[0]?.url;
                  return (
                    <button
                      type="button"
                      key={unit.id}
                      onClick={() => handleSelectUnit(unit)}
                      className={cn(
                        "text-left p-3 rounded-xl border transition-all cursor-pointer relative",
                        isSelected
                          ? "border-[var(--red)] bg-[var(--red-soft)]/50 ring-1 ring-[var(--red)]"
                          : "border-border bg-card hover:border-muted-foreground/40"
                      )}
                    >
                      <div className="flex items-start gap-2.5 mb-1.5">
                        {unitThumb && (
                          <div className="relative w-10 h-10 rounded-md overflow-hidden border bg-muted shrink-0">
                            <Image src={unitThumb} alt="" fill unoptimized className="object-cover" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm line-clamp-1">
                            {[unit.storage, unit.color].filter(Boolean).join(" • ") ||
                              t("product_detail.unit_ready", "Unit Ready")}
                          </span>
                          {isSelected && <Check className="w-4 h-4 text-[var(--red)] shrink-0" />}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold leading-none",
                            getConditionBadgeClass(unit.condition)
                          )}
                        >
                          {unit.condition === "new" ? t("badges.new", "Baru") : t("badges.used", "Bekas")}
                        </span>
                        {unit.battery_health !== null && (
                          <span className="inline-flex items-center gap-1">
                            <BatteryCharging className="w-3.5 h-3.5" /> BH {unit.battery_health}%
                          </span>
                        )}
                        {unit.cosmetic_grade && <span>{unit.cosmetic_grade}</span>}
                        {unit.region_code && <span>{unit.region_code}</span>}
                        <span>{formatPublicBranch(unit.branch, t)}</span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-xs">
                        <span className="font-bold text-[var(--red)]">{formatTWD(unit.price)}</span>
                        {unit.warranty_days > 0 && (
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <ShieldCheck className="w-3 h-3" />{" "}
                            {t("product_detail.warranty_days", "Garansi {days} hari").replace(
                              "{days}",
                              String(unit.warranty_days)
                            )}
                          </span>
                        )}
                      </div>
                      {unit.condition_notes && (
                        <p className="text-[11px] text-muted-foreground mt-1 line-clamp-2">
                          {t("product_detail.notes_label", "Catatan")}: {unit.condition_notes}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-6 mb-10 flex-1">
            {product.description && (
              <div>
                <h3 className="text-lg font-semibold mb-3">{t("product_detail.description", "Deskripsi")}</h3>
                <div className="prose prose-sm dark:prose-invert max-w-none text-muted-foreground leading-relaxed whitespace-pre-wrap">
                  {product.description}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 py-4 border-y">
              <div className="flex items-center gap-3">
                <Store className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">{t("product_detail.location", "Lokasi Tersedia")}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatPublicBranch(activeBranch, t)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Tag className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">{t("product_detail.stock_left", "Sisa Stok")}</p>
                  <p className="text-sm text-muted-foreground">
                    {product.stock} {t("product_detail.unit", "Unit")}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-auto">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full h-14 items-center justify-center rounded-md text-base font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none bg-[var(--red)] hover:bg-[var(--red-hover)] text-white shadow-lg shadow-red-500/20 hover:scale-[0.99]"
            >
              <MessageCircle className="mr-2 h-5 w-5 fill-current" />
              {t("product_detail.buy_whatsapp", "Beli via WhatsApp")}
            </a>
            <p className="text-xs text-center text-muted-foreground mt-4 text-balance font-light">
              {t("product_detail.price_notice", "Harga dan ketersediaan stok dapat berubah sewaktu-waktu. Silakan hubungi admin untuk konfirmasi.")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
