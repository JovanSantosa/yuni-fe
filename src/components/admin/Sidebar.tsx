"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useAdminI18n } from "@/hooks/useAdminI18n";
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
    titleKey: "shell.groups.main",
    items: [{ href: "/admin/dashboard", labelKey: "shell.nav.dashboard", icon: LayoutDashboard }],
  },
  {
    titleKey: "shell.groups.posSales",
    items: [
      { href: "/admin/kasir", labelKey: "shell.nav.kasir", icon: ShoppingCart },
      { href: "/admin/penjualan", labelKey: "shell.nav.penjualan", icon: ReceiptText },
      { href: "/admin/cicilan", labelKey: "shell.nav.cicilan", icon: CalendarClock },
      { href: "/admin/servis", labelKey: "shell.nav.servis", icon: Wrench },
    ],
  },
  {
    titleKey: "shell.groups.inventory",
    items: [
      { href: "/admin/pembelian", labelKey: "shell.nav.pembelian", icon: Truck },
      { href: "/admin/produk", labelKey: "shell.nav.produk", icon: Package },
      { href: "/admin/transfer", labelKey: "shell.nav.transfer", icon: ArrowLeftRight },
      { href: "/admin/kategori", labelKey: "shell.nav.kategori", icon: Tags },
    ],
  },
  {
    titleKey: "shell.groups.contactsFinance",
    items: [
      { href: "/admin/kontak", labelKey: "shell.nav.kontak", icon: Users },
      { href: "/admin/keuangan", labelKey: "shell.nav.keuangan", icon: Wallet },
      { href: "/admin/laporan", labelKey: "shell.nav.laporan", icon: BarChart3 },
    ],
  },
  {
    titleKey: "shell.groups.system",
    items: [
      { href: "/admin/pengaturan", labelKey: "shell.nav.pengaturan", icon: Settings },
      { href: "/admin/profil", labelKey: "shell.nav.profil", icon: User },
      { href: "/admin/log-aktivitas", labelKey: "shell.nav.logAktivitas", icon: History },
    ],
  },
];

export function Sidebar({ onItemClick }: { onItemClick?: () => void } = {}) {
  const pathname = usePathname();
  const { ta } = useAdminI18n();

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
              {ta("shell.brandSubtitle", "ERP & POS System")}
            </span>
          </div>
        </Link>
      </div>

      <div className="flex-1 px-3 py-2 space-y-4">
        {navGroups.map((group) => (
          <div key={group.titleKey} className="space-y-1">
            <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
              {ta(group.titleKey)}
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
                  <span className="truncate">{ta(item.labelKey)}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
