// @ts-nocheck
"use client";

import { useState } from "react";
import useSWR from "swr";
import { swrFetcher, fetchApi } from "@/lib/api";
import { AccountBalance, Customer, PaginatedResponse, Product, ProductUnit } from "@/types/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ShoppingCart, Trash2, Plus, Loader2, Repeat, CalendarClock, UserPlus } from "lucide-react";
import { formatTWD } from "@/components/shared/ProductCard";
import { ImeiCameraScanner } from "@/components/admin/ImeiCameraScanner";
import { ImeiFieldLookup } from "@/components/admin/ImeiFieldLookup";
import { UnitQuickChips, UnitFormState } from "@/components/admin/UnitQuickChips";
import { QuickCreateProductDialog } from "@/components/admin/QuickCreateProductDialog";
import { InvoiceReceiptDialog, ReceiptSaleData } from "@/components/admin/InvoiceReceiptDialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { useActionLock } from "@/hooks/useActionLock";
import { useAdminI18n } from "@/hooks/useAdminI18n";

interface CartItem {
  key: string;
  product_id: number;
  product_unit_id?: number;
  name: string;
  imei_1?: string | null;
  specs?: string;
  qty: number;
  max_qty?: number;
  unit_price: number;
  warranty_days: number;
}

const emptyTradeInUnit = (): UnitFormState => ({
  imei_1: "",
  imei_2: "",
  storage: "",
  color: "",
  region_code: "TW/A",
  condition: "used",
  battery_health: "",
  cosmetic_grade: "Grade A",
  completeness: "Batangan (Unit Only)",
  icloud_status: "Clean",
  condition_notes: "Trade-in di kasir",
  cost_price: "0",
  selling_price: "",
  warranty_days: "30",
});

export default function KasirPosPage() {
  const { ta, branchLabel, accountName } = useAdminI18n();
  const [branch, setBranch] = useState<"room330" | "room281">("room330");
  const [searchUnit, setSearchUnit] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [paymentType, setPaymentType] = useState<"full" | "installment">("full");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "transfer" | "linepay" | "mixed">("cash");
  const [accountId, setAccountId] = useState("");
  const [notes, setNotes] = useState("");

  // Installment inputs
  const [dpAmount, setDpAmount] = useState("0");
  const [tenorMonths, setTenorMonths] = useState("3");
  const [adminFee, setAdminFee] = useState("0");

  // Trade-In inputs
  const [enableTradeIn, setEnableTradeIn] = useState(false);
  const [tradeInProdId, setTradeInProdId] = useState<number>(0);
  const [tradeInValue, setTradeInValue] = useState("0");
  const [tradeInUnit, setTradeInUnit] = useState<UnitFormState>(emptyTradeInUnit());
  const [quickProductOpen, setQuickProductOpen] = useState(false);

  // Quick Customer Modal
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");

  // Receipt Modal
  const [receiptSale, setReceiptSale] = useState<ReceiptSaleData | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const { run, isLocked } = useActionLock();
  const submitting = isLocked("checkout");
  const addingCustomer = isLocked("quick-cust");

  const { data: unitsRes, mutate: mutateUnits } = useSWR<PaginatedResponse<ProductUnit>>(
    `/admin/units?status=available&branch=${branch}&per_page=50${searchUnit ? `&search=${encodeURIComponent(searchUnit)}` : ""}`,
    swrFetcher
  );
  const { data: productsRes, mutate: mutateProducts } = useSWR<PaginatedResponse<Product>>(
    "/admin/products?per_page=50",
    swrFetcher
  );
  const { data: customersRes, mutate: mutateCustomers } = useSWR<{ data: Customer[] }>("/admin/customers", swrFetcher);
  const { data: accountsRes, mutate: mutateAccounts } = useSWR<{ data: AccountBalance[] }>("/admin/accounts", swrFetcher);

  const availableUnits = unitsRes?.data || [];
  const allProducts = productsRes?.data || [];
  const accessories = allProducts.filter((p) => p.is_serialized === false);
  const customers = customersRes?.data || [];
  const paymentAccounts = (accountsRes?.data || []).filter((a) => ["cash", "bank", "ewallet"].includes(a.subtype || ""));
  const defaultCashAcc = paymentAccounts.find((a) => a.branch === branch) || paymentAccounts[0];
  const selectedAccountId = accountId || (defaultCashAcc ? String(defaultCashAcc.id) : "");

  const addUnitToCart = (unit: ProductUnit) => {
    if (cart.some((c) => c.product_unit_id === unit.id)) {
      toast.info(ta("kasir.toastAlreadyInCart"));
      return;
    }
    const price = Number(unit.selling_price ?? unit.product?.price ?? 0);
    setCart((prev) => [
      ...prev,
      {
        key: `unit-${unit.id}`,
        product_id: unit.product_id,
        product_unit_id: unit.id,
        name: unit.product?.name || "Unit",
        imei_1: unit.imei_1,
        specs: [unit.storage, unit.color, unit.battery_health ? `BH ${unit.battery_health}%` : null].filter(Boolean).join(" • "),
        qty: 1,
        unit_price: price,
        warranty_days: unit.warranty_days ?? 30,
      },
    ]);
  };

  const addAccessoryToCart = (prod: Product) => {
    const branchStock = branch === "room281" ? (prod.stock_room281 || 0) : (prod.stock_room330 || 0);
    if (branchStock <= 0) {
      toast.error(ta("kasir.toastAccEmpty", { name: prod.name, branch: branchLabel(branch) }));
      return;
    }
    setCart((prev) => {
      const existing = prev.find((c) => !c.product_unit_id && c.product_id === prod.id);
      if (existing) {
        if (existing.qty >= branchStock) {
          toast.error(ta("kasir.toastAccMax"));
          return prev;
        }
        return prev.map((c) => (c.key === existing.key ? { ...c, qty: c.qty + 1 } : c));
      }
      return [
        ...prev,
        {
          key: `acc-${prod.id}`,
          product_id: prod.id,
          name: prod.name,
          qty: 1,
          max_qty: branchStock,
          unit_price: Number(prod.price),
          warranty_days: 0,
        },
      ];
    });
  };

  const handleCameraScanPos = async (imei: string) => {
    await run(
      async () => {
        try {
          const res = await fetchApi(`/admin/units?status=available&branch=${branch}&search=${encodeURIComponent(imei)}`, { requireAuth: true });
          const found: ProductUnit | undefined = res.data?.find((u: ProductUnit) => u.imei_1 === imei || u.imei_2 === imei || u.serial_number === imei) || res.data?.[0];
          if (!found) {
            toast.error(ta("kasir.toastScanNotFound", { imei, branch: branchLabel(branch) }));
            return;
          }
          addUnitToCart(found);
          toast.success(ta("kasir.toastScanAdded", { name: found.product?.name || "Unit", imei: found.imei_1 || imei }));
        } catch {
          toast.error(ta("kasir.toastScanFailed"));
        }
      },
      { key: `scan-${imei}` }
    );
  };

  const subtotal = cart.reduce((s, c) => s + c.unit_price * c.qty, 0);
  const discount = Number(discountAmount || 0);
  const tradeInDeduction = enableTradeIn ? Number(tradeInValue || 0) : 0;
  const totalNet = Math.max(0, subtotal - discount);
  const rawNetAfterTradeIn = totalNet - tradeInDeduction;
  const payableAfterTradeIn = Math.max(0, rawNetAfterTradeIn);
  const tradeInPayout = rawNetAfterTradeIn < 0 ? Math.abs(rawNetAfterTradeIn) : 0;
  const isDowngrade = enableTradeIn && tradeInPayout > 0;
  const effectivePaymentType = isDowngrade ? "full" : paymentType;

  const dp = effectivePaymentType === "installment" ? Number(dpAmount || 0) : payableAfterTradeIn;
  const principal = Math.max(0, payableAfterTradeIn - dp);
  const fee = effectivePaymentType === "installment" ? Number(adminFee || 0) : 0;
  const totalReceivable = principal + fee;
  const monthlyEstimate = Number(tenorMonths || 1) > 0 ? totalReceivable / Number(tenorMonths || 1) : 0;

  const handleCheckout = async () => {
    if (cart.length === 0) {
      toast.error(ta("kasir.toastCartEmpty"));
      return;
    }
    if (enableTradeIn && (!tradeInProdId || tradeInDeduction <= 0)) {
      toast.error(ta("kasir.toastIncompleteTradeIn"));
      return;
    }
    if (effectivePaymentType === "installment" && !customerId) {
      toast.error(ta("kasir.toastCustomerRequired"));
      return;
    }

    await run(
      async () => {
        try {
          const defaultCashAcc = paymentAccounts.find((a) => a.branch === branch) || paymentAccounts[0];
          const payload: any = {
            branch,
            customer_id: customerId ? Number(customerId) : null,
            discount_amount: discount,
            payment_type: effectivePaymentType,
            payment_method: paymentMethod,
            account_id: selectedAccountId ? Number(selectedAccountId) : defaultCashAcc?.id,
            notes,
            items: cart.map((c) => ({
              product_id: c.product_id,
              product_unit_id: c.product_unit_id || null,
              qty: c.qty,
              unit_price: c.unit_price,
              warranty_days: c.warranty_days,
            })),
          };

          if (enableTradeIn && tradeInProdId && tradeInDeduction > 0) {
            payload.trade_ins = [
              {
                product_id: tradeInProdId,
                agreed_value: tradeInDeduction,
                imei_1: tradeInUnit.imei_1 || null,
                imei_2: tradeInUnit.imei_2 || null,
                storage: tradeInUnit.storage || null,
                color: tradeInUnit.color || null,
                battery_health: tradeInUnit.battery_health ? Number(tradeInUnit.battery_health) : null,
                cosmetic_grade: tradeInUnit.cosmetic_grade || null,
                icloud_status: tradeInUnit.icloud_status || "Clean",
                condition_notes: tradeInUnit.condition_notes || "Tukar tambah kasir",
                selling_price: tradeInUnit.selling_price ? Number(tradeInUnit.selling_price) : null,
              },
            ];
          }

          if (effectivePaymentType === "installment") {
            payload.installment = {
              dp_amount: dp,
              tenor_months: Number(tenorMonths || 3),
              admin_fee: fee,
            };
          }

          const res = await fetchApi("/admin/pos/checkout", {
            method: "POST",
            requireAuth: true,
            body: JSON.stringify(payload),
          });

          toast.success(ta("kasir.toastCheckoutSuccess"));
          setReceiptSale(res.data);
          setReceiptOpen(true);
          setCart([]);
          setDiscountAmount("0");
          setEnableTradeIn(false);
          setTradeInProdId(0);
          setTradeInValue("0");
          setTradeInUnit(emptyTradeInUnit());
          setCustomerId("");
          setAccountId("");
          setPaymentType("full");
          setPaymentMethod("cash");
          setDpAmount("0");
          setTenorMonths("3");
          setAdminFee("0");
          setNotes("");
          await Promise.all([mutateUnits(), mutateProducts(), mutateAccounts()]);
        } catch (e: any) {
          toast.error(ta("kasir.toastCheckoutFailed"), { description: e.message });
        }
      },
      { key: "checkout" }
    );
  };

  const quickAddCustomer = async () => {
    if (!custName.trim()) return;
    await run(
      async () => {
        try {
          const res = await fetchApi("/admin/customers", {
            method: "POST",
            requireAuth: true,
            body: JSON.stringify({ name: custName, phone: custPhone, whatsapp: custPhone }),
          });
          await mutateCustomers();
          setCustomerId(String(res.data.id));
          setNewCustomerOpen(false);
          setCustName("");
          setCustPhone("");
          toast.success(ta("kasir.toastCustomerAdded"));
        } catch (e: any) {
          toast.error(ta("kasir.toastCustomerFailed"), { description: e.message });
        }
      },
      { key: "quick-cust" }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{ta("kasir.title")}</h1>
          <p className="text-muted-foreground text-sm">
            {ta("kasir.subtitle")}
          </p>
        </div>
        <div className="flex items-center gap-2" data-tour="kasir-branch">
          <Label className="text-xs font-semibold shrink-0">{ta("kasir.branchLabel")}</Label>
          <div className="w-36">
            <SearchableSelect
              value={branch}
              searchable={false}
              onValueChange={(val) => {
                setBranch(val as "room330" | "room281");
                setCart([]);
                setAccountId("");
              }}
              options={[
                { value: "room330", label: ta("common.room330") },
                { value: "room281", label: ta("common.room281") },
              ]}
            />
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* LEFT PANE: UNIT & ACCESSORY PICKER */}
        <div className="lg:col-span-7 space-y-5">
          <Card data-tour="kasir-unit-picker">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">{ta("kasir.unitListTitle", { branch: branchLabel(branch) })}</CardTitle>
                <div data-tour="kasir-imei-scanner">
                  <ImeiCameraScanner buttonLabel={ta("kasir.scanButton")} buttonVariant="default" onScan={handleCameraScanPos} />
                </div>
              </div>
              <Input
                placeholder={ta("kasir.searchUnitPlaceholder")}
                value={searchUnit}
                onChange={(e) => setSearchUnit(e.target.value)}
                className="mt-2 font-mono text-sm"
              />
            </CardHeader>
            <CardContent className="grid sm:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto">
              {availableUnits.length === 0 ? (
                <p className="col-span-full text-sm text-muted-foreground py-6 text-center">
                  {ta("kasir.emptyUnits", { branch: branchLabel(branch) })}
                </p>
              ) : (
                availableUnits.map((u) => (
                  <button
                    type="button"
                    key={u.id}
                    onClick={() => addUnitToCart(u)}
                    className="text-left p-3 rounded-xl border bg-card hover:border-[var(--red)] transition-all cursor-pointer space-y-1"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <span className="font-semibold text-sm line-clamp-1">{u.product?.name}</span>
                      <span className="text-xs font-bold text-[var(--red)] shrink-0">
                        {formatTWD(u.selling_price ?? u.product?.price ?? 0)}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-muted-foreground">{ta("kasir.imeiLabel", { imei: u.imei_1 || u.serial_number || "-" })}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {[u.storage, u.color, u.battery_health ? `BH ${u.battery_health}%` : null, u.cosmetic_grade].filter(Boolean).join(" • ")}
                    </p>
                  </button>
                ))
              )}
            </CardContent>
          </Card>

          {accessories.length > 0 && (
            <Card data-tour="kasir-accessories">
              <CardHeader className="pb-3"><CardTitle className="text-base">{ta("kasir.accessoriesTitle")}</CardTitle></CardHeader>
              <CardContent className="grid sm:grid-cols-3 gap-2.5">
                {accessories.map((acc) => {
                  const st = branch === "room281" ? (acc.stock_room281 || 0) : (acc.stock_room330 || 0);
                  return (
                    <button
                      type="button"
                      key={acc.id}
                      disabled={st <= 0}
                      onClick={() => addAccessoryToCart(acc)}
                      className="text-left p-3 rounded-xl border bg-card hover:border-[var(--red)] disabled:opacity-40 cursor-pointer space-y-1"
                    >
                      <p className="font-medium text-sm line-clamp-1">{acc.name}</p>
                      <div className="flex justify-between text-xs">
                        <span className="font-bold text-[var(--red)]">{formatTWD(acc.price)}</span>
                        <span className="text-muted-foreground">{ta("kasir.stockCount", { count: st })}</span>
                      </div>
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>

        {/* RIGHT PANE: CART, TRADE-IN, INSTALLMENT & CHECKOUT */}
        <div className="lg:col-span-5 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <ShoppingCart className="w-4 h-4" /> {ta("kasir.cartTitle", { count: cart.length })}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Customer */}
              <div className="flex gap-2 items-end" data-tour="kasir-customer">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs">{ta("kasir.customerLabel")} {paymentType === "installment" && <span className="text-destructive">*{ta("common.required")}</span>}</Label>
                  <SearchableSelect
                    value={customerId}
                    placeholder={ta("kasir.customerWalkIn")}
                    searchPlaceholder={ta("kasir.customerSearchPlaceholder")}
                    onValueChange={setCustomerId}
                    options={[
                      { value: "", label: ta("kasir.customerWalkIn") },
                      ...customers.map((c) => ({
                        value: String(c.id),
                        label: c.name,
                        description: c.phone || c.whatsapp || undefined,
                      })),
                    ]}
                  />
                </div>
                <Button type="button" variant="outline" size="icon" onClick={() => setNewCustomerOpen(true)} title={ta("kasir.newCustomerBtnTitle")}>
                  <UserPlus className="w-4 h-4" />
                </Button>
              </div>

              {/* Cart Items */}
              <div className="space-y-2 max-h-[240px] overflow-y-auto" data-tour="kasir-cart-items">
                {cart.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-6 border border-dashed rounded-lg">
                    {ta("kasir.emptyCartHint")}
                  </p>
                ) : (
                  cart.map((item, idx) => (
                    <div key={item.key} className="p-2.5 rounded-lg border bg-muted/20 text-xs space-y-1.5">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <p className="font-semibold text-sm">{item.name}</p>
                          {item.imei_1 && <p className="font-mono text-muted-foreground">{ta("kasir.imeiLabel", { imei: item.imei_1 })}</p>}
                          {item.specs && <p className="text-muted-foreground">{item.specs}</p>}
                        </div>
                        <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setCart((p) => p.filter((_, i) => i !== idx))}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <Label className="text-[10px]">{ta("kasir.priceLabel")}</Label>
                          <Input
                            type="number"
                            className="h-7 text-xs"
                            value={item.unit_price}
                            onChange={(e) => setCart((p) => p.map((it, i) => (i === idx ? { ...it, unit_price: Number(e.target.value) } : it)))}
                          />
                        </div>
                        <div>
                          <Label className="text-[10px]">{ta("kasir.qtyLabel")}</Label>
                          <Input
                            type="number"
                            min={1}
                            max={item.product_unit_id ? 1 : item.max_qty}
                            disabled={Boolean(item.product_unit_id)}
                            className="h-7 text-xs"
                            value={item.qty}
                            onChange={(e) => setCart((p) => p.map((it, i) => (i === idx ? { ...it, qty: Number(e.target.value) } : it)))}
                          />
                        </div>
                        <div>
                          <Label className="text-[10px]">{ta("kasir.warrantyDaysLabel")}</Label>
                          <Input
                            type="number"
                            min={0}
                            className="h-7 text-xs"
                            value={item.warranty_days}
                            onChange={(e) => setCart((p) => p.map((it, i) => (i === idx ? { ...it, warranty_days: Number(e.target.value) } : it)))}
                          />
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Trade-In Toggle */}
              <div className="p-3 rounded-lg border space-y-3" data-tour="kasir-trade-in">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs font-semibold flex items-center gap-1.5">
                    <Repeat className="w-3.5 h-3.5 text-blue-500" /> {ta("kasir.tradeInToggle")}
                  </span>
                  <input type="checkbox" checked={enableTradeIn} onChange={(e) => setEnableTradeIn(e.target.checked)} />
                </label>

                {enableTradeIn && (
                  <div className="space-y-3 pt-2 border-t">
                    <ImeiFieldLookup
                      value={tradeInUnit.imei_1}
                      onChange={(val) => setTradeInUnit((prev) => ({ ...prev, imei_1: val }))}
                      imei2Value={tradeInUnit.imei_2}
                      onImei2Change={(val) => setTradeInUnit((prev) => ({ ...prev, imei_2: val }))}
                      onLookupResolved={(res) => {
                        if (res.suggested.product_id) setTradeInProdId(res.suggested.product_id);
                        setTradeInUnit((prev) => ({
                          ...prev,
                          storage: res.suggested.storage || prev.storage,
                          color: res.suggested.color || prev.color,
                        }));
                      }}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs">{ta("kasir.tradeInModelLabel")}</Label>
                          <button
                            type="button"
                            onClick={() => setQuickProductOpen(true)}
                            className="text-[11px] font-medium text-[var(--red)] hover:underline cursor-pointer"
                          >
                            {ta("kasir.tradeInAddProduct")}
                          </button>
                        </div>
                        <SearchableSelect
                          size="sm"
                          value={tradeInProdId ? String(tradeInProdId) : ""}
                          placeholder={ta("kasir.tradeInModelPlaceholder")}
                          searchPlaceholder={ta("kasir.tradeInModelSearch")}
                          onValueChange={(v) => setTradeInProdId(Number(v))}
                          options={allProducts.map((p) => ({
                            value: String(p.id),
                            label: p.name,
                          }))}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">{ta("kasir.tradeInValueLabel")}</Label>
                        <Input type="number" className="h-8 text-xs" value={tradeInValue} onChange={(e) => setTradeInValue(e.target.value)} />
                      </div>
                    </div>
                    <UnitQuickChips unit={tradeInUnit} onChange={setTradeInUnit} showCostAndPrice={false} />
                  </div>
                )}
              </div>

              {/* Payment Scheme */}
              <div className="space-y-3 border-t pt-3" data-tour="kasir-payment">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">{ta("kasir.discountLabel")}</Label>
                    <Input type="number" min={0} value={discountAmount} onChange={(e) => setDiscountAmount(e.target.value)} className="h-8 text-xs" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">{ta("kasir.paymentSchemeLabel")}</Label>
                    <SearchableSelect
                      size="sm"
                      value={effectivePaymentType}
                      searchable={false}
                      onValueChange={(v) => {
                        if (isDowngrade && v === "installment") {
                          toast.info(ta("kasir.toastInstallmentDowngrade"));
                          return;
                        }
                        setPaymentType(v as any);
                      }}
                      options={[
                        { value: "full", label: ta("kasir.schemeFull") },
                        ...(isDowngrade ? [] : [{ value: "installment", label: ta("kasir.schemeInstallment") }]),
                      ]}
                    />
                  </div>
                </div>

                {effectivePaymentType === "installment" && (
                  <div className="p-3 rounded-lg bg-orange-500/5 border border-orange-500/30 space-y-2 text-xs">
                    <p className="font-semibold flex items-center gap-1.5 text-orange-600 dark:text-orange-400">
                      <CalendarClock className="w-3.5 h-3.5" /> {ta("kasir.installmentDetailTitle")}
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      <div><Label className="text-[10px]">{ta("kasir.dpLabel")}</Label><Input type="number" className="h-7 text-xs" value={dpAmount} onChange={(e) => setDpAmount(e.target.value)} /></div>
                      <div><Label className="text-[10px]">{ta("kasir.tenorLabel")}</Label><Input type="number" min={1} className="h-7 text-xs" value={tenorMonths} onChange={(e) => setTenorMonths(e.target.value)} /></div>
                      <div><Label className="text-[10px]">{ta("kasir.adminFeeLabel")}</Label><Input type="number" min={0} className="h-7 text-xs" value={adminFee} onChange={(e) => setAdminFee(e.target.value)} /></div>
                    </div>
                    <p className="text-muted-foreground">
                      {ta("kasir.receivableSummary")} <strong className="text-foreground">{formatTWD(totalReceivable)}</strong> •{" "}
                      <strong className="text-foreground">{ta("kasir.monthlyEstimate", { amount: formatTWD(monthlyEstimate) })}</strong>
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">
                      {isDowngrade ? ta("kasir.methodOutLabel") : ta("kasir.methodInLabel")}
                    </Label>
                    <SearchableSelect
                      size="sm"
                      value={paymentMethod}
                      searchable={false}
                      onValueChange={(v) => setPaymentMethod(v as any)}
                      options={[
                        { value: "cash", label: ta("common.cash") },
                        { value: "transfer", label: ta("common.transfer") },
                        { value: "linepay", label: ta("common.linepay") },
                      ]}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">
                      {isDowngrade ? ta("kasir.accountOutLabel") : ta("kasir.accountInLabel")}
                    </Label>
                    <SearchableSelect
                      size="sm"
                      value={selectedAccountId}
                      searchPlaceholder={ta("kasir.accountSearch")}
                      onValueChange={setAccountId}
                      options={paymentAccounts.map((a) => ({
                        value: String(a.id),
                        label: accountName(a),
                        badge: formatTWD(a.balance),
                      }))}
                    />
                  </div>
                </div>
              </div>

              {/* Totals */}
              <div className="border-t pt-3 space-y-1 text-sm" data-tour="kasir-totals">
                <div className="flex justify-between text-muted-foreground"><span>{ta("kasir.subtotalLabel")}</span><span>{formatTWD(subtotal)}</span></div>
                {discount > 0 && <div className="flex justify-between text-orange-500"><span>{ta("kasir.discountSummaryLabel")}</span><span>-{formatTWD(discount)}</span></div>}
                {tradeInDeduction > 0 && <div className="flex justify-between text-blue-500"><span>{ta("kasir.tradeInDeductionLabel")}</span><span>-{formatTWD(tradeInDeduction)}</span></div>}
                {isDowngrade ? (
                  <>
                    <div className="flex justify-between text-xs text-muted-foreground pt-1">
                      <span>{ta("kasir.buyerPaidLabel")}</span>
                      <span>{formatTWD(0)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-lg text-amber-500 pt-0.5">
                      <span>{ta("kasir.downgradePayoutLabel")}</span>
                      <span>{formatTWD(tradeInPayout)}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between font-bold text-lg pt-1">
                    <span>{effectivePaymentType === "installment" ? ta("kasir.dpPaidNowLabel") : ta("kasir.totalDueLabel")}</span>
                    <span className="text-[var(--red)]">{formatTWD(dp)}</span>
                  </div>
                )}
              </div>

              <Button data-tour="kasir-checkout-btn" className="w-full h-11" disabled={submitting || cart.length === 0} onClick={handleCheckout}>
                {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} {ta("kasir.checkoutBtn")}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Quick Customer Modal */}
      <Dialog open={newCustomerOpen} onOpenChange={setNewCustomerOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{ta("kasir.quickCustomerTitle")}</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2">
            <div className="space-y-1"><Label>{ta("kasir.quickCustomerName")}</Label><Input value={custName} onChange={(e) => setCustName(e.target.value)} /></div>
            <div className="space-y-1"><Label>{ta("kasir.quickCustomerPhone")}</Label><Input value={custPhone} onChange={(e) => setCustPhone(e.target.value)} /></div>
            <div className="flex justify-end">
              <Button onClick={quickAddCustomer} disabled={addingCustomer || !custName.trim()}>
                {addingCustomer && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                {ta("common.save")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <InvoiceReceiptDialog sale={receiptSale} open={receiptOpen} onOpenChange={setReceiptOpen} />

      <QuickCreateProductDialog
        open={quickProductOpen}
        onOpenChange={setQuickProductOpen}
        defaultCondition="used"
        defaultSerialized={true}
        onCreated={(created) => {
          setTradeInProdId(created.id);
          mutateProducts();
        }}
      />
    </div>
  );
}
