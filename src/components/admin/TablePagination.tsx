"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAdminI18n } from "@/hooks/useAdminI18n";
import type { PaginatedResponse, PaginationMeta } from "@/types/api";

/**
 * Normalizes pagination metadata from either Laravel ResourceCollection (`res.meta`)
 * or raw LengthAwarePaginator JSON (`res.*` at root).
 */
export function extractPaginationMeta<T>(
  res?: PaginatedResponse<T> | null,
  fallbackPerPage = 20
): PaginationMeta {
  const source = res?.meta ?? res;
  const currentPage = Math.max(1, Number(source?.current_page ?? 1));
  const lastPage = Math.max(1, Number(source?.last_page ?? 1));
  const perPage = Math.max(1, Number(source?.per_page ?? fallbackPerPage));
  const total = Math.max(0, Number(source?.total ?? res?.data?.length ?? 0));
  const from = source?.from ?? (total > 0 ? (currentPage - 1) * perPage + 1 : null);
  const to = source?.to ?? (total > 0 ? Math.min(currentPage * perPage, total) : null);

  return {
    current_page: currentPage,
    last_page: lastPage,
    per_page: perPage,
    total,
    from,
    to,
  };
}

function buildPageNumbers(currentPage: number, lastPage: number): Array<number | "ellipsis"> {
  if (lastPage <= 7) {
    return Array.from({ length: lastPage }, (_, i) => i + 1);
  }

  const pages: Array<number | "ellipsis"> = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(lastPage - 1, currentPage + 1);

  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < lastPage - 1) pages.push("ellipsis");
  pages.push(lastPage);

  return pages;
}

interface TablePaginationProps {
  meta: PaginationMeta;
  perPage: number;
  perPageOptions?: number[];
  itemLabel?: string;
  isLoading?: boolean;
  onPageChange: (page: number) => void;
  onPerPageChange: (perPage: number) => void;
}

export function TablePagination({
  meta,
  perPage,
  perPageOptions = [10, 20, 50, 100],
  itemLabel = "data",
  isLoading = false,
  onPageChange,
  onPerPageChange,
}: TablePaginationProps) {
  const { ta } = useAdminI18n();
  const pageNumbers = buildPageNumbers(meta.current_page, meta.last_page);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border bg-card px-4 py-2.5 text-xs text-muted-foreground">
      <div className="flex flex-wrap items-center gap-3">
        <span className="tabular-nums">
          {meta.total > 0 && meta.from != null && meta.to != null ? (
            <>
              {ta("pagination.showingPrefix", "Menampilkan")}{" "}
              <strong className="font-semibold text-foreground">
                {meta.from}–{meta.to}
              </strong>{" "}
              {ta("pagination.of", "dari")}{" "}
              <strong className="font-semibold text-foreground">{meta.total}</strong> {itemLabel}
            </>
          ) : (
            <>{ta("pagination.showingZero", { label: itemLabel })}</>
          )}
        </span>

        <span className="hidden sm:block h-4 w-px bg-border" aria-hidden="true" />

        <div className="flex items-center gap-2">
          <span>{ta("pagination.rowsLabel", "Per halaman")}</span>
          <Select
            value={String(perPage)}
            onValueChange={(val) => {
              if (!val) return;
              const next = Number(val);
              if (next !== perPage) onPerPageChange(next);
            }}
          >
            <SelectTrigger
              size="sm"
              className="h-8 w-[88px] px-2.5 gap-1.5 bg-background text-foreground text-xs font-medium tabular-nums"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent
              align="start"
              sideOffset={6}
              className="min-w-[88px] border border-border bg-popover shadow-xl"
            >
              {perPageOptions.map((opt) => (
                <SelectItem key={opt} value={String(opt)} className="text-xs tabular-nums">
                  {opt}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center gap-1.5 self-end sm:self-auto">
        <Button
          variant="outline"
          size="sm"
          disabled={isLoading || meta.current_page <= 1}
          onClick={() => onPageChange(meta.current_page - 1)}
          className="gap-1 h-8 px-2.5"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{ta("pagination.prev", "Sebelumnya")}</span>
        </Button>

        <div className="hidden md:flex items-center gap-1">
          {pageNumbers.map((item, idx) =>
            item === "ellipsis" ? (
              <span key={`ellipsis-${idx}`} className="px-1.5 text-muted-foreground select-none">
                ...
              </span>
            ) : (
              <Button
                key={item}
                variant={item === meta.current_page ? "default" : "outline"}
                size="sm"
                disabled={isLoading}
                onClick={() => {
                  if (item !== meta.current_page) onPageChange(item);
                }}
                className="h-8 min-w-8 px-2 text-xs tabular-nums"
              >
                {item}
              </Button>
            )
          )}
        </div>

        <span className="md:hidden px-2 text-xs font-medium text-foreground whitespace-nowrap tabular-nums">
          {ta("pagination.page", "Hal.")} {meta.current_page} {ta("pagination.pageOf", { total: meta.last_page })}
        </span>

        <Button
          variant="outline"
          size="sm"
          disabled={isLoading || meta.current_page >= meta.last_page}
          onClick={() => onPageChange(meta.current_page + 1)}
          className="gap-1 h-8 px-2.5"
        >
          <span className="hidden sm:inline">{ta("pagination.next", "Berikutnya")}</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
