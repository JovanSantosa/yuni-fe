"use client";

import { Sidebar } from "@/components/admin/Sidebar";
import { Topbar } from "@/components/admin/Topbar";
import { TourProvider } from "@/components/admin/TourProvider";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <TourProvider>
      <div className="flex h-screen overflow-hidden bg-muted/20 print:block print:h-auto print:overflow-visible print:bg-white">
        <aside className="hidden md:block w-64 shrink-0 h-full print:hidden">
          <Sidebar />
        </aside>
        <div className="flex-1 flex flex-col h-full overflow-hidden print:block print:h-auto print:overflow-visible">
          <Topbar />
          <main className="flex-1 overflow-y-auto p-4 md:p-8 print:overflow-visible print:p-0 print:bg-white">
            <div className="mx-auto max-w-7xl print:max-w-none print:w-full">
              {children}
            </div>
          </main>
        </div>
      </div>
    </TourProvider>
  );
}
