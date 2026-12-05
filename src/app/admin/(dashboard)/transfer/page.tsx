// @ts-nocheck
"use client";

import { useState } from "react";
import useSWR from "swr";
import { swrFetcher, fetchApi } from "@/lib/api";
import { PaginatedResponse, Product, ProductUnit } from "@/types/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { ArrowLeftRight, Loader2 } from "lucide-react";
import { ImeiCameraScanner } from "@/components/admin/ImeiCameraScanner";
import { useActionLock } from "@/hooks/useActionLock";
import { formatTWD } from "@/components/shared/ProductCard";
import { useAdminI18n } from "@/hooks/useAdminI18n";

export default function TransferPage() {
  const { ta, fmtDateTime, branchLabel } = useAdminI18n();
  const [fromBranch, setFromBranch] = useState<"room330" | "room281">("room330");
  const [toBranch, setToBranch] = useState<"room330" | "room281">("room281");
  const [selectedUnitId, setSelectedUnitId] = useState("");
  const [selectedAccId, setSelectedAccId] = useState("");
  const [qty, setQty] = useState("1");
  const [notes, setNotes] = useState("");
  const [mode, setMode] = useState<"unit" | "acc">("unit");
  const { run, isLocked } = useActionLock();
  const isTransferring = isLocked("transfer");

  const { data: unitsRes, mutate: mutateUnits } = useSWR<PaginatedResponse<ProductUnit>>(
    `/admin/units?status=available&branch=${fromBranch}&per_page=100`,
    swrFetcher
  );
  const { data: productsRes, mutate: mutateProducts } = useSWR<PaginatedResponse<Product>>("/admin/products?per_page=100", swrFetcher);
  const { data: transfersRes, mutate: mutateTransfers } = useSWR<{ data: any[] }>("/admin/stock-transfers", swrFetcher);

  const units = unitsRes?.data || [];
  const selectedUnit = units.find((u) => u.id === Number(selectedUnitId));
  const accessories = (productsRes?.data || []).filter((p) => p.is_serialized === false);
  const transfers = transfersRes?.data || [];

  const handleScanTransfer = (imei: string) => {
    const found = units.find((u) => u.imei_1 === imei || u.imei_2 === imei || u.serial_number === imei);
    if (!found) {
      toast.error(ta("transfer.toastScanUnavailable", { imei, branch: branchLabel(fromBranch) }));
      return;
    }
    setMode("unit");
    setSelectedUnitId(String(found.id));
    toast.success(ta("transfer.toastScanSelected", { name: found.product?.name || "Unit", imei: found.imei_1 || found.serial_number || imei }));
  };

  const submitTransfer = async () => {
    await run(
      async () => {
        try {
          const payload: any = { from_branch: fromBranch, to_branch: toBranch, notes };
          if (mode === "unit") {
            const unit = units.find((u) => u.id === Number(selectedUnitId));
            if (!unit) {
              toast.error(ta("transfer.toastSelectUnitErr"));
              return;
            }
            payload.product_id = unit.product_id;
            payload.product_unit_id = unit.id;
          } else {
            if (!selectedAccId) {
              toast.error(ta("transfer.toastSelectAccErr"));
              return;
            }
            payload.product_id = Number(selectedAccId);
            payload.qty = Number(qty || 1);
          }

          await fetchApi("/admin/stock-transfers", {
            method: "POST",
            requireAuth: true,
            body: JSON.stringify(payload),
          });

          toast.success(ta("transfer.toastTransferSuccess"));
          setSelectedUnitId("");
          setNotes("");
          await Promise.all([mutateUnits(), mutateProducts(), mutateTransfers()]);
        } catch (e: any) {
          toast.error(ta("transfer.toastTransferFailed"), { description: e.message });
        }
      },
      { key: "transfer" }
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{ta("transfer.title")}</h1>
        <p className="text-muted-foreground mt-1">{ta("transfer.subtitle")}</p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">{ta("transfer.formTitle")}</CardTitle>
          <ImeiCameraScanner buttonLabel={ta("transfer.scanBtn")} onScan={handleScanTransfer} />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <Label className="text-xs">{ta("transfer.fromBranchLabel")}</Label>
              <SearchableSelect
                value={fromBranch}
                searchable={false}
                onValueChange={(val) => {
                  const next = val as "room330" | "room281";
                  setFromBranch(next);
                  setToBranch(next === "room330" ? "room281" : "room330");
                  setSelectedUnitId("");
                }}
                options={[
                  { value: "room330", label: ta("common.room330") },
                  { value: "room281", label: ta("common.room281") },
                ]}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{ta("transfer.toBranchLabel")}</Label>
              <SearchableSelect
                value={toBranch}
                searchable={false}
                onValueChange={(val) => {
                  const next = val as "room330" | "room281";
                  setToBranch(next);
                  setFromBranch(next === "room330" ? "room281" : "room330");
                  setSelectedUnitId("");
                }}
                options={[
                  { value: "room281", label: ta("common.room281") },
                  { value: "room330", label: ta("common.room330") },
                ]}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{ta("transfer.itemTypeLabel")}</Label>
              <SearchableSelect
                value={mode}
                searchable={false}
                onValueChange={(val) => setMode(val as "unit" | "acc")}
                options={[
                  { value: "unit", label: ta("transfer.typeUnit") },
                  { value: "acc", label: ta("transfer.typeAccessory") },
                ]}
              />
            </div>
          </div>

          {mode === "unit" ? (
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">{ta("transfer.selectUnitLabel", { branch: branchLabel(fromBranch), count: units.length })}</Label>
                <SearchableSelect
                  value={selectedUnitId}
                  placeholder={ta("transfer.selectUnitPh")}
                  searchPlaceholder={ta("transfer.selectUnitSearch")}
                  emptyText={ta("transfer.emptyUnitsInBranch", { branch: branchLabel(fromBranch) })}
                  onValueChange={setSelectedUnitId}
                  options={units.map((u) => {
                    const prodTitle = [u.product?.brand?.name, u.product?.name].filter(Boolean).join(" ") || "Produk";
                    const specs = [
                      u.storage,
                      u.color,
                      u.condition === "new" ? ta("common.newCond") : ta("common.usedCond"),
                      u.battery_health ? `BH ${u.battery_health}%` : null,
                    ].filter(Boolean).join(" • ");
                    const imeiLabel = u.imei_1 || u.serial_number || "-";
                    return {
                      value: String(u.id),
                      label: `${prodTitle}${specs ? ` (${specs})` : ""}`,
                      badge: formatTWD(u.selling_price ?? u.product?.price ?? 0),
                      description: `IMEI 1: ${imeiLabel}${u.imei_2 ? ` • IMEI 2: ${u.imei_2}` : ""}`,
                      keywords: [prodTitle, u.imei_1, u.imei_2, u.serial_number, specs].filter(Boolean).join(" "),
                    };
                  })}
                />
              </div>

              {selectedUnit && (
                <div className="p-3 rounded-lg border bg-muted/30 text-xs flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  <span className="font-semibold text-sm text-foreground">
                    {[selectedUnit.product?.brand?.name, selectedUnit.product?.name].filter(Boolean).join(" ") || "Produk"}
                  </span>
                  <Badge variant={selectedUnit.condition === "new" ? "default" : "secondary"} className="text-[10px]">
                    {selectedUnit.condition === "new" ? ta("common.newCond") : ta("common.usedCond")}
                  </Badge>
                  <span>{[selectedUnit.storage, selectedUnit.color, selectedUnit.battery_health ? `BH ${selectedUnit.battery_health}%` : null].filter(Boolean).join(" • ") || "-"}</span>
                  <span className="font-mono text-muted-foreground">IMEI 1: {selectedUnit.imei_1 || selectedUnit.serial_number || "-"}</span>
                  {selectedUnit.imei_2 && <span className="font-mono text-muted-foreground">IMEI 2: {selectedUnit.imei_2}</span>}
                  <span className="font-semibold text-[var(--red)] ml-auto">
                    {formatTWD(selectedUnit.selling_price ?? selectedUnit.product?.price ?? 0)}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label className="text-xs">{ta("transfer.selectAccessoryLabel")}</Label>
                <SearchableSelect
                  value={selectedAccId}
                  placeholder={ta("transfer.selectAccessoryPh")}
                  searchPlaceholder={ta("transfer.selectAccessorySearch")}
                  onValueChange={setSelectedAccId}
                  options={accessories.map((a) => ({
                    value: String(a.id),
                    label: a.name,
                    badge: ta("transfer.stockBadge", { count: fromBranch === "room330" ? a.stock_room330 : a.stock_room281 }),
                  }))}
                />
              </div>
              <div className="space-y-1"><Label className="text-xs">{ta("transfer.qtyLabel")}</Label><Input type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} /></div>
            </div>
          )}

          <div className="flex gap-3 items-end">
            <div className="flex-1 space-y-1"><Label className="text-xs">{ta("transfer.notesLabel")}</Label><Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={ta("transfer.notesPh")} /></div>
            <Button onClick={submitTransfer} disabled={isTransferring}>
              {isTransferring ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <ArrowLeftRight className="w-4 h-4 mr-1.5" />}
              {ta("transfer.submitBtn")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="rounded-xl border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{ta("transfer.colTime")}</TableHead>
              <TableHead>{ta("transfer.colProductImei")}</TableHead>
              <TableHead>{ta("transfer.colFrom")}</TableHead>
              <TableHead>{ta("transfer.colTo")}</TableHead>
              <TableHead>{ta("transfer.colQty")}</TableHead>
              <TableHead>{ta("transfer.colNotes")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {transfers.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="h-24 text-center text-muted-foreground">{ta("transfer.emptyHistory")}</TableCell></TableRow>
            ) : (
              transfers.map((tr) => (
                <TableRow key={tr.id}>
                  <TableCell className="text-xs">{fmtDateTime(tr.transferred_at)}</TableCell>
                  <TableCell className="text-xs">
                    <p className="font-medium">{tr.product?.name || "-"}</p>
                    {tr.product_unit && (
                      <p className="text-muted-foreground">
                        {[tr.product_unit.storage, tr.product_unit.color].filter(Boolean).join(" • ")}
                        {tr.product_unit.imei_1 ? ` • IMEI: ${tr.product_unit.imei_1}` : ""}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="text-xs font-medium">{branchLabel(tr.from_branch)}</TableCell>
                  <TableCell className="text-xs font-semibold text-[var(--red)]">{branchLabel(tr.to_branch)}</TableCell>
                  <TableCell className="text-xs">{tr.qty}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{tr.notes || "-"}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
