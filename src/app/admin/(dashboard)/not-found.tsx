"use client";

import { Button } from "@/components/ui/button";
import { FileQuestion } from "lucide-react";
import { useAdminI18n } from "@/hooks/useAdminI18n";

export default function NotFound() {
  const { ta } = useAdminI18n();

  return (
    <div className="flex h-[70vh] flex-col items-center justify-center gap-4 text-center">
      <div className="rounded-full bg-muted p-3 text-muted-foreground">
        <FileQuestion className="h-8 w-8" />
      </div>
      <h2 className="text-xl font-semibold">{ta("notFound.title")}</h2>
      <p className="max-w-md text-sm text-muted-foreground">
        {ta("notFound.desc")}
      </p>
      <Button onClick={() => (window.location.href = "/admin/dashboard")}>
        {ta("notFound.backToDashboard")}
      </Button>
    </div>
  );
}
