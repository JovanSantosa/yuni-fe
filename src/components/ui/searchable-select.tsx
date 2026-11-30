"use client";

import * as React from "react";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SearchableSelectOption {
  value: string;
  label: string;
  description?: string;
  badge?: string;
  keywords?: string;
  disabled?: boolean;
}

export interface SearchableSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  searchable?: boolean;
  disabled?: boolean;
  size?: "sm" | "default";
  className?: string;
  contentClassName?: string;
}

/**
 * Styled dropdown with built-in search input, keyboard navigation, and optional metadata/badges.
 * Built on Base UI Popover so it positions cleanly over tables, cards, and Dialog modals.
 */
export function SearchableSelect({
  value,
  onValueChange,
  options,
  placeholder = "Pilih item...",
  searchPlaceholder = "Cari item...",
  emptyText = "Item tidak ditemukan.",
  searchable = true,
  disabled = false,
  size = "default",
  className,
  contentClassName,
}: SearchableSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [highlightedIdx, setHighlightedIdx] = React.useState(0);
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const optionRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  const selectedOption = React.useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  const filteredOptions = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const haystack = [opt.label, opt.description, opt.badge, opt.keywords]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [options, query]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      setQuery("");
      const currentIdx = options.findIndex((o) => o.value === value && !o.disabled);
      setHighlightedIdx(currentIdx >= 0 ? currentIdx : 0);
    }
  };

  React.useEffect(() => {
    if (open && optionRefs.current[highlightedIdx]) {
      optionRefs.current[highlightedIdx]?.scrollIntoView({ block: "nearest" });
    }
  }, [open, highlightedIdx]);

  const handleSelect = (opt: SearchableSelectOption) => {
    if (opt.disabled) return;
    onValueChange(opt.value);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (filteredOptions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIdx((prev) => {
        let next = prev + 1;
        while (next < filteredOptions.length && filteredOptions[next]?.disabled) next++;
        return next < filteredOptions.length ? next : prev;
      });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIdx((prev) => {
        let next = prev - 1;
        while (next >= 0 && filteredOptions[next]?.disabled) next--;
        return next >= 0 ? next : prev;
      });
    } else if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      const target = filteredOptions[highlightedIdx];
      if (target && !target.disabled) {
        handleSelect(target);
      }
    }
  };

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <PopoverPrimitive.Trigger
        type="button"
        disabled={disabled}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-sm transition-colors outline-none select-none cursor-pointer",
          "hover:border-muted-foreground/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40",
          "disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30 dark:hover:bg-input/50",
          size === "sm" ? "h-8 px-2.5 text-xs rounded-md" : "h-9",
          !selectedOption && "text-muted-foreground",
          className
        )}
      >
        <span className="truncate text-left flex-1 flex items-center gap-2 min-w-0">
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.badge && (
            <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-muted text-muted-foreground">
              {selectedOption.badge}
            </span>
          )}
        </span>
        <ChevronDown className="size-4 text-muted-foreground shrink-0 transition-transform duration-150" />
      </PopoverPrimitive.Trigger>

      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner
          side="bottom"
          sideOffset={4}
          align="start"
          className="isolate z-[70]"
        >
          <PopoverPrimitive.Popup
            initialFocus={searchable ? searchInputRef : undefined}
            onKeyDown={handleKeyDown}
            className={cn(
              "min-w-[var(--anchor-width)] w-max max-w-[min(92vw,440px)] overflow-hidden rounded-xl bg-popover text-popover-foreground shadow-xl ring-1 ring-border outline-none",
              "origin-(--transform-origin) duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
              contentClassName
            )}
          >
            {searchable && (
              <div className="flex items-center gap-2 border-b border-border px-2.5 py-2 bg-muted/20">
                <Search className="size-3.5 text-muted-foreground shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setHighlightedIdx(0);
                  }}
                  placeholder={searchPlaceholder}
                  className="flex-1 bg-transparent text-xs sm:text-sm outline-none placeholder:text-muted-foreground min-w-0"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setHighlightedIdx(0);
                      searchInputRef.current?.focus();
                    }}
                    className="rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                    title="Bersihkan pencarian"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
            )}

            <div className="max-h-64 overflow-y-auto p-1 space-y-0.5">
              {filteredOptions.length === 0 ? (
                <div className="py-6 px-3 text-center text-xs text-muted-foreground">
                  {emptyText}
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === highlightedIdx;
                  return (
                    <button
                      key={`${opt.value}-${idx}`}
                      ref={(el) => {
                        optionRefs.current[idx] = el;
                      }}
                      type="button"
                      disabled={opt.disabled}
                      onMouseEnter={() => setHighlightedIdx(idx)}
                      onClick={() => handleSelect(opt)}
                      className={cn(
                        "flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs sm:text-sm transition-colors cursor-pointer",
                        isHighlighted && "bg-accent text-accent-foreground",
                        isSelected && "font-medium bg-accent/60",
                        opt.disabled && "opacity-45 cursor-not-allowed"
                      )}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="truncate">{opt.label}</span>
                          {opt.badge && (
                            <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-muted text-muted-foreground">
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        {opt.description && (
                          <p className="text-[11px] text-muted-foreground truncate font-mono">
                            {opt.description}
                          </p>
                        )}
                      </div>
                      {isSelected && (
                        <Check className="size-4 text-[var(--red)] shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
