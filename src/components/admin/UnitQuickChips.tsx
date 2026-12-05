"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { useAdminI18n } from "@/hooks/useAdminI18n";
import {
  COLOR_PRESETS,
  COMPLETENESS_PRESETS,
  GRADE_PRESETS,
  ICLOUD_PRESETS,
  REGION_PRESETS,
  STORAGE_PRESETS,
} from "@/components/admin/ImeiFieldLookup";

export interface UnitFormState {
  imei_1: string;
  imei_2: string;
  serial_number?: string;
  storage: string;
  ram?: string;
  color: string;
  region_code: string;
  condition: "new" | "used";
  battery_health: string;
  cosmetic_grade: string;
  completeness: string;
  icloud_status: string;
  condition_notes: string;
  cost_price: string;
  selling_price: string;
  warranty_days: string;
}

function QuickPickField({
  label,
  value,
  onChange,
  presets,
  placeholder,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  presets: string[];
  placeholder?: string;
  maxLength?: number;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium">{label}</Label>
      <div className="flex flex-wrap gap-1">
        {presets.map((p) => (
          <button
            type="button"
            key={p}
            onClick={() => onChange(p)}
            className={`px-2 py-0.5 rounded-full text-[11px] border transition-colors cursor-pointer ${
              value === p
                ? "bg-[var(--red)] text-white border-[var(--red)]"
                : "bg-muted/50 text-muted-foreground border-border hover:border-foreground/40"
            }`}
          >
            {p}
          </button>
        ))}
      </div>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder || label}
        maxLength={maxLength}
        className="h-8 text-xs"
      />
    </div>
  );
}

/**
 * Reusable quick-pick + manual specification inputs for serialized device units (IMEI).
 */
export function UnitQuickChips({
  unit,
  onChange,
  showCostAndPrice = true,
  sellingPriceLabel,
  sellingPricePlaceholder,
}: {
  unit: UnitFormState;
  onChange: (next: UnitFormState) => void;
  showCostAndPrice?: boolean;
  sellingPriceLabel?: string;
  sellingPricePlaceholder?: string;
}) {
  const { ta } = useAdminI18n();
  const set = <K extends keyof UnitFormState>(key: K, val: UnitFormState[K]) =>
    onChange({ ...unit, [key]: val });

  return (
    <div className="space-y-3">
      <div className="grid sm:grid-cols-2 gap-3">
        <QuickPickField
          label={ta("sharedComponents.chipStorage")}
          value={unit.storage}
          onChange={(v) => set("storage", v)}
          presets={STORAGE_PRESETS}
          placeholder={ta("sharedComponents.chipStoragePh")}
        />
        <QuickPickField
          label={ta("sharedComponents.chipColor")}
          value={unit.color}
          onChange={(v) => set("color", v)}
          presets={COLOR_PRESETS}
          placeholder={ta("sharedComponents.chipColorPh")}
        />
        <QuickPickField
          label={ta("sharedComponents.chipGrade")}
          value={unit.cosmetic_grade}
          onChange={(v) => set("cosmetic_grade", v)}
          presets={GRADE_PRESETS}
          placeholder={ta("sharedComponents.chipGradePh")}
          maxLength={40}
        />
        <QuickPickField
          label={ta("sharedComponents.chipCompleteness")}
          value={unit.completeness}
          onChange={(v) => set("completeness", v)}
          presets={COMPLETENESS_PRESETS}
          placeholder={ta("sharedComponents.chipCompletenessPh")}
        />
        <QuickPickField
          label={ta("sharedComponents.chipRegion")}
          value={unit.region_code}
          onChange={(v) => set("region_code", v)}
          presets={REGION_PRESETS}
          placeholder={ta("sharedComponents.chipRegionPh")}
        />
        <QuickPickField
          label={ta("sharedComponents.chipIcloud")}
          value={unit.icloud_status}
          onChange={(v) => set("icloud_status", v)}
          presets={ICLOUD_PRESETS}
          placeholder={ta("sharedComponents.chipIcloudPh")}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">{ta("sharedComponents.chipCondition")}</Label>
          <SearchableSelect
            value={unit.condition}
            searchable={false}
            onValueChange={(val) => set("condition", val as "new" | "used")}
            options={[
              { value: "new", label: ta("common.newCond") },
              { value: "used", label: ta("common.usedCond") },
            ]}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">{ta("sharedComponents.chipBattery")}</Label>
          <Input
            type="number"
            min={0}
            max={100}
            value={unit.battery_health}
            onChange={(e) => set("battery_health", e.target.value)}
            placeholder={ta("sharedComponents.chipBatteryPh")}
            className="h-9 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">{ta("sharedComponents.chipWarranty")}</Label>
          <Input
            type="number"
            min={0}
            value={unit.warranty_days}
            onChange={(e) => set("warranty_days", e.target.value)}
            placeholder="30"
            className="h-9 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">{ta("sharedComponents.chipSerial")}</Label>
          <Input
            value={unit.serial_number || ""}
            onChange={(e) => set("serial_number", e.target.value)}
            placeholder="SN..."
            className="h-9 text-xs font-mono"
          />
        </div>
      </div>

      {showCostAndPrice && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">{ta("sharedComponents.chipCostPrice")}</Label>
            <Input
              type="number"
              min={0}
              value={unit.cost_price}
              onChange={(e) => set("cost_price", e.target.value)}
              placeholder="0"
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">
              {sellingPriceLabel ?? ta("sharedComponents.chipSellingPriceDefault")}
            </Label>
            <Input
              type="number"
              min={0}
              value={unit.selling_price}
              onChange={(e) => set("selling_price", e.target.value)}
              placeholder={sellingPricePlaceholder ?? ta("sharedComponents.chipSellingPricePhDefault")}
              className="h-9 text-xs"
            />
          </div>
        </div>
      )}

      <div className="space-y-1">
        <Label className="text-xs">{ta("sharedComponents.chipNotes")}</Label>
        <Input
          value={unit.condition_notes}
          onChange={(e) => set("condition_notes", e.target.value)}
          placeholder={ta("sharedComponents.chipNotesPh")}
          className="h-9 text-xs"
        />
      </div>
    </div>
  );
}
