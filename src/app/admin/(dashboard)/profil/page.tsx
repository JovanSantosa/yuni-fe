"use client";

import { useState } from "react";
import useSWR from "swr";
import { fetchApi } from "@/lib/api";
import { useActionLock } from "@/hooks/useActionLock";
import { useAdminI18n } from "@/hooks/useAdminI18n";
import { toast } from "sonner";
import { User, Mail, Shield, KeyRound, Loader2, CheckCircle2 } from "lucide-react";

interface UserData {
  user: { id: number; name: string; email: string };
}

export default function ProfilPage() {
  const { ta } = useAdminI18n();
  const { data: userData, isLoading } = useSWR<UserData>(
    "/user",
    (url: string) => fetchApi(url, { requireAuth: true })
  );

  const name = userData?.user?.name || "Administrator";
  const email = userData?.user?.email || "admin@yunicounter.com";
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const { run, isLocked } = useActionLock();
  const isUpdating = isLocked("password");

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword) {
      toast.error(ta("profil.toastPwRequired"));
      return;
    }
    if (newPassword.length < 6) {
      toast.error(ta("profil.toastPwMin"));
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error(ta("profil.toastPwMismatch"));
      return;
    }

    await run(
      async () => {
        try {
          await fetchApi("/admin/profile/password", {
            method: "PUT",
            requireAuth: true,
            body: JSON.stringify({
              current_password: currentPassword,
              new_password: newPassword,
            }),
          });
          toast.success(ta("profil.toastPwUpdated"));
          setCurrentPassword("");
          setNewPassword("");
          setConfirmPassword("");
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : ta("profil.toastPwFailed");
          toast.error(message);
        }
      },
      { key: "password" }
    );
  };

  if (isLoading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{ta("profil.title")}</h1>
        <p className="text-sm text-muted-foreground">
          {ta("profil.subtitle")}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Info Akun */}
        <div className="rounded-xl border bg-card p-6 text-card-foreground shadow-sm ring-1 ring-foreground/10">
          <div className="flex items-center gap-2 mb-1">
            <User className="h-5 w-5 text-primary" />
            <h2 className="text-base font-semibold">{ta("profil.infoCardTitle")}</h2>
          </div>
          <p className="text-sm text-muted-foreground mb-5">
            {ta("profil.infoCardDesc")}
          </p>
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="admin-name" className="text-sm font-medium">{ta("profil.fullNameLabel")}</label>
              <input
                id="admin-name"
                value={name}
                readOnly
                className="flex h-9 w-full rounded-lg border border-input bg-muted/50 px-3 py-1 text-sm shadow-sm cursor-default opacity-70"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="admin-email" className="text-sm font-medium">{ta("profil.emailLabel")}</label>
              <div className="relative">
                <input
                  id="admin-email"
                  value={email}
                  readOnly
                  className="flex h-9 w-full rounded-lg border border-input bg-muted/50 px-3 py-1 pr-10 text-sm shadow-sm cursor-default opacity-70"
                />
                <Mail className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
              </div>
            </div>
            <div className="pt-2 flex items-center gap-2 text-xs text-muted-foreground">
              <Shield className="h-4 w-4 text-emerald-500" />
              <span>{ta("profil.roleLabel")}</span>
            </div>
          </div>
        </div>

        {/* Ganti Password */}
        <div className="rounded-xl border bg-card p-6 text-card-foreground shadow-sm ring-1 ring-foreground/10">
          <div className="flex items-center gap-2 mb-1">
            <KeyRound className="h-5 w-5 text-primary" />
            <h2 className="text-base font-semibold">{ta("profil.securityCardTitle")}</h2>
          </div>
          <p className="text-sm text-muted-foreground mb-5">
            {ta("profil.securityCardDesc")}
          </p>
          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="current-pw" className="text-sm font-medium">{ta("profil.currentPwLabel")}</label>
              <input
                id="current-pw"
                type="password"
                placeholder="••••••••"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="new-pw" className="text-sm font-medium">{ta("profil.newPwLabel")}</label>
              <input
                id="new-pw"
                type="password"
                placeholder={ta("profil.newPwPh")}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="confirm-pw" className="text-sm font-medium">{ta("profil.confirmPwLabel")}</label>
              <input
                id="confirm-pw"
                type="password"
                placeholder={ta("profil.confirmPwPh")}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
            <button
              type="submit"
              disabled={isUpdating}
              className="inline-flex w-full items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
            >
              {isUpdating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {ta("profil.updatingBtn")}
                </>
              ) : (
                <>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  {ta("profil.savePwBtn")}
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
