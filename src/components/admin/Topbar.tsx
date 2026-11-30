"use client";

import { useState } from "react";
import Link from "next/link";
import { fetchApi } from "@/lib/api";
import { removeToken } from "@/lib/auth";
import { useRouter } from "next/navigation";
import { useActionLock } from "@/hooks/useActionLock";
import { Button } from "@/components/ui/button";
import { LogOut, User, Menu } from "lucide-react";
import { toast } from "sonner";
import { Sidebar } from "@/components/admin/Sidebar";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function Topbar() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { run, isLocked } = useActionLock();

  const handleLogout = async () => {
    await run(
      async () => {
        try {
          await fetchApi("/logout", { method: "POST", requireAuth: true });
        } catch {
          // Abaikan error jaringan saat logout, yang penting hapus token lokal
        } finally {
          removeToken();
          toast.success("Berhasil Keluar");
          router.push("/admin/login");
          router.refresh();
        }
      },
      { key: "logout", keepLockedOnSuccess: true }
    );
  };

  return (
    <header className="h-16 border-b bg-background flex items-center justify-between px-4 md:px-6 sticky top-0 z-40 print:hidden">
      <div className="flex items-center gap-4">
        {/* Mobile Sidebar Sheet */}
        <div className="md:hidden">
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger
              render={
                <Button variant="ghost" size="icon" className="h-9 w-9">
                  <Menu className="h-5 w-5" />
                  <span className="sr-only">Toggle Sidebar</span>
                </Button>
              }
            />
            <SheetContent side="left" className="p-0 w-64 border-r">
              <SheetHeader className="sr-only">
                <SheetTitle>Navigasi Admin</SheetTitle>
              </SheetHeader>
              <Sidebar onItemClick={() => setMobileMenuOpen(false)} />
            </SheetContent>
          </Sheet>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <ThemeToggle />
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button variant="ghost" className="relative h-9 w-9 rounded-full bg-muted/50 border flex items-center justify-center p-0">
                <User className="h-4 w-4 text-muted-foreground" />
              </Button>
            }
          />
          <DropdownMenuContent className="w-56" align="end">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">Admin</p>
                  <p className="text-xs leading-none text-muted-foreground">
                    admin@yunicounter.com
                  </p>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                onClick={() => {
                  window.location.assign("/admin/profil");
                }}
                className="cursor-pointer"
              >
                <User className="mr-2 h-4 w-4" />
                <span>Profil Akun</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                onClick={handleLogout}
                disabled={isLocked("logout")}
                className="text-destructive cursor-pointer focus:bg-destructive/10 focus:text-destructive"
              >
                <LogOut className="mr-2 h-4 w-4" />
                <span>{isLocked("logout") ? "Keluar..." : "Keluar"}</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
