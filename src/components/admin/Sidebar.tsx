"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Package,
  Tags,
  Settings,
  User,
  ShoppingCart,
  ReceiptText,
  CalendarClock,
  Truck,
  ArrowLeftRight,
  Users,
  Wallet,
  BarChart3,
  Wrench,
  History,
} from "lucide-react";

const navGroups = [
  {
    title: "Utama",
    items: [{ href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    title: "Kasir & Penjualan",
    items: [
      { href: "/admin/kasir", label: "Kasir (POS)", icon: ShoppingCart },
      { href: "/admin/penjualan", label: "Penjualan & Retur", icon: ReceiptText },
      { href: "/admin/cicilan", label: "Cicilan Toko", icon: CalendarClock },
      { href: "/admin/servis", label: "Servis Unit HP", icon: Wrench },
    ],
  },
  {
    title: "Inventaris & Stok",
    items: [
      { href: "/admin/pembelian", label: "Stok Masuk & Pembelian", icon: Truck },
      { href: "/admin/produk", label: "Etalase Produk & IMEI", icon: Package },
      { href: "/admin/transfer", label: "Transfer Cabang", icon: ArrowLeftRight },
      { href: "/admin/kategori", label: "Kategori, Brand & Seri", icon: Tags },
    ],
  },
  {
    title: "Kontak & Keuangan",
    items: [
      { href: "/admin/kontak", label: "Pelanggan & Supplier", icon: Users },
      { href: "/admin/keuangan", label: "Keuangan & Kas", icon: Wallet },
      { href: "/admin/laporan", label: "Laba Rugi & Neraca", icon: BarChart3 },
    ],
  },
  {
    title: "Sistem",
    items: [
      { href: "/admin/pengaturan", label: "Pengaturan", icon: Settings },
      { href: "/admin/profil", label: "Profil Akun", icon: User },
      { href: "/admin/log-aktivitas", label: "Log Aktivitas", icon: History },
    ],
  },
];

export function Sidebar({ onItemClick }: { onItemClick?: () => void } = {}) {
  const pathname = usePathname();

  return (
    <div className="flex flex-col h-full bg-sidebar border-r border-sidebar-border overflow-y-auto">
      <div className="p-5 pb-3">
        <Link
          href="/"
          onClick={onItemClick}
          className="flex items-center gap-2.5 text-sidebar-foreground transition-opacity hover:opacity-80"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl overflow-hidden border border-sidebar-border shadow-sm shrink-0 relative">
            <Image
              src="/logo.png"
              alt="Yuni Counter Logo"
              fill
              className="object-cover"
              sizes="36px"
            />
          </div>
          <div>
            <span className="font-semibold text-base tracking-tight block leading-tight">
              Yuni Counter
            </span>
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
              ERP & POS System
            </span>
          </div>
        </Link>
      </div>

      <div className="flex-1 px-3 py-2 space-y-4">
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
              {group.title}
            </p>
            {group.items.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onItemClick}
                  className={cn(
                    "flex w-full justify-start items-center gap-2.5 h-9 px-3 rounded-md text-sm transition-colors",
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                      : "text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
