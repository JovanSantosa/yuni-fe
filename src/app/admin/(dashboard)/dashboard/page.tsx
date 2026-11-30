"use client";

import useSWR from "swr";
import Link from "next/link";
import { swrFetcher } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { formatTWD } from "@/components/shared/ProductCard";
import {
  Package,
  Tags,
  AlertTriangle,
  AlertCircle,
  Star,
  ShoppingCart,
  TrendingUp,
  Wallet,
  CalendarClock,
  Truck,
  BarChart3,
  Smartphone,
} from "lucide-react";

interface DashboardData {
  total_products: number;
  total_categories: number;
  out_of_stock: number;
  low_stock: number;
  featured_products: number;
  available_units_count: number;
  inventory_asset_value: number;
  today_revenue: number;
  month_revenue: number;
  month_gross_profit: number;
  month_net_profit: number;
  active_receivables: number;
  overdue_installments_count: number;
  supplier_debt_balance: number;
}

export default function DashboardPage() {
  const { data: response, isLoading, error } = useSWR<{ data: DashboardData }>(
    "/admin/dashboard",
    swrFetcher
  );

  const data = response?.data;

  if (error) {
    return (
      <div className="p-6 bg-destructive/10 text-destructive rounded-xl border border-destructive/20">
        Gagal memuat data dashboard. Pastikan Anda sudah login dan server berjalan.
      </div>
    );
  }

  const financeStats = [
    {
      title: "Omzet Hari Ini",
      value: formatTWD(data?.today_revenue ?? 0),
      icon: ShoppingCart,
      description: "Penjualan selesai hari ini",
    },
    {
      title: "Omzet Bulan Ini",
      value: formatTWD(data?.month_revenue ?? 0),
      icon: TrendingUp,
      description: `Laba Kotor: ${formatTWD(data?.month_gross_profit ?? 0)}`,
    },
    {
      title: "Laba Bersih Bulan Ini",
      value: formatTWD(data?.month_net_profit ?? 0),
      icon: BarChart3,
      description: "Setelah HPP & biaya operasional",
      highlight: (data?.month_net_profit ?? 0) >= 0,
    },
    {
      title: "Nilai Aset Persediaan",
      value: formatTWD(data?.inventory_asset_value ?? 0),
      icon: Smartphone,
      description: `${data?.available_units_count ?? 0} unit IMEI siap jual`,
    },
    {
      title: "Piutang Cicilan Aktif",
      value: formatTWD(data?.active_receivables ?? 0),
      icon: CalendarClock,
      description: `${data?.overdue_installments_count ?? 0} cicilan lewat jatuh tempo`,
      alert: (data?.overdue_installments_count ?? 0) > 0,
    },
    {
      title: "Hutang Supplier",
      value: formatTWD(data?.supplier_debt_balance ?? 0),
      icon: Wallet,
      description: "Sisa hutang pembelian tempo",
      alert: (data?.supplier_debt_balance ?? 0) > 0,
    },
  ];

  const catalogStats = [
    { title: "Total Produk", value: data?.total_products ?? 0, icon: Package, description: "SKU / model katalog" },
    { title: "Total Kategori", value: data?.total_categories ?? 0, icon: Tags, description: "Kategori produk" },
    { title: "Produk Unggulan", value: data?.featured_products ?? 0, icon: Star, description: "Tampil di halaman utama" },
    {
      title: "Stok Menipis",
      value: data?.low_stock ?? 0,
      icon: AlertTriangle,
      description: "Butuh restock segera",
      alert: (data?.low_stock ?? 0) > 0,
    },
    {
      title: "Stok Habis",
      value: data?.out_of_stock ?? 0,
      icon: AlertCircle,
      description: "Tidak tersedia di cabang",
      danger: (data?.out_of_stock ?? 0) > 0,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard ERP</h1>
          <p className="text-muted-foreground mt-1">
            Ringkasan keuangan, inventaris IMEI, piutang cicilan, dan katalog Yuni Counter.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/kasir">
            <Button size="sm">
              <ShoppingCart className="w-4 h-4 mr-1.5" /> Buka Kasir (POS)
            </Button>
          </Link>
          <Link href="/admin/pembelian">
            <Button size="sm" variant="outline">
              <Truck className="w-4 h-4 mr-1.5" /> Stok Masuk
            </Button>
          </Link>
          <Link href="/admin/laporan">
            <Button size="sm" variant="outline">
              <BarChart3 className="w-4 h-4 mr-1.5" /> Laba Rugi & Neraca
            </Button>
          </Link>
        </div>
      </div>

      {/* Financial & ERP KPIs */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Keuangan & Operasional (TWD)
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {isLoading
            ? Array(6)
                .fill(0)
                .map((_, i) => (
                  <Card key={i}>
                    <CardHeader className="pb-2">
                      <Skeleton className="h-4 w-28" />
                    </CardHeader>
                    <CardContent>
                      <Skeleton className="h-7 w-24 mb-1" />
                      <Skeleton className="h-3 w-36" />
                    </CardContent>
                  </Card>
                ))
            : financeStats.map((stat, i) => (
                <Card key={i} className={stat.alert ? "border-orange-500/50 bg-orange-500/5" : ""}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      {stat.title}
                    </CardTitle>
                    <stat.icon className={`h-4 w-4 ${stat.alert ? "text-orange-500" : "text-muted-foreground"}`} />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold tracking-tight">{stat.value}</div>
                    <p className="text-xs text-muted-foreground mt-1">{stat.description}</p>
                  </CardContent>
                </Card>
              ))}
        </div>
      </div>

      {/* Catalog Stats */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Status Katalog
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {isLoading
            ? Array(5)
                .fill(0)
                .map((_, i) => (
                  <Card key={i}>
                    <CardHeader className="pb-2">
                      <Skeleton className="h-4 w-20" />
                    </CardHeader>
                    <CardContent>
                      <Skeleton className="h-7 w-14 mb-1" />
                      <Skeleton className="h-3 w-24" />
                    </CardContent>
                  </Card>
                ))
            : catalogStats.map((stat, i) => (
                <Card
                  key={i}
                  className={
                    stat.danger
                      ? "border-destructive/50 bg-destructive/5"
                      : stat.alert
                      ? "border-orange-500/50 bg-orange-500/5"
                      : ""
                  }
                >
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-xs font-medium text-muted-foreground">
                      {stat.title}
                    </CardTitle>
                    <stat.icon
                      className={`h-4 w-4 ${
                        stat.danger ? "text-destructive" : stat.alert ? "text-orange-500" : "text-muted-foreground"
                      }`}
                    />
                  </CardHeader>
                  <CardContent>
                    <div
                      className={`text-2xl font-bold tracking-tight ${
                        stat.danger ? "text-destructive" : stat.alert ? "text-orange-600 dark:text-orange-400" : ""
                      }`}
                    >
                      {stat.value}
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1">{stat.description}</p>
                  </CardContent>
                </Card>
              ))}
        </div>
      </div>
    </div>
  );
}
