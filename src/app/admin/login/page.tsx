// @ts-nocheck
"use client";

import { useMemo } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { fetchApi } from "@/lib/api";
import { setToken } from "@/lib/auth";
import { useActionLock } from "@/hooks/useActionLock";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Loader2, ShoppingBag, ArrowLeft, ShieldCheck, Lock } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { AdminLanguageSwitcher } from "@/components/admin/AdminLanguageSwitcher";
import { useAdminI18n } from "@/hooks/useAdminI18n";

export default function LoginPage() {
  const { ta } = useAdminI18n();
  const { run, isLocked } = useActionLock();
  const isLoading = isLocked("login");

  const loginSchema = useMemo(
    () =>
      z.object({
        email: z.string().email({ message: ta("login.emailInvalid") }),
        password: z.string().min(1, { message: ta("login.passwordRequired") }),
      }),
    [ta]
  );

  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: z.infer<typeof loginSchema>) {
    await run(
      async () => {
        try {
          const response = await fetchApi("/login", {
            method: "POST",
            body: JSON.stringify(values),
          });

          setToken(response.token);
          toast.success(ta("login.successTitle"), {
            description: ta("login.successDesc", { name: response.user.name }),
          });

          // Navigate to dashboard while keeping submit locked
          window.location.href = "/admin/dashboard";
        } catch (error: any) {
          toast.error(ta("login.errorTitle"), {
            description: error.message || ta("login.errorFallback"),
          });
          throw error;
        }
      },
      { key: "login", keepLockedOnSuccess: true }
    ).catch(() => {});
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.1fr_0.9fr] bg-[var(--bg-page)] text-[var(--text-heading)]">
      
      {/* Left Pane - Form Card */}
      <div className="flex flex-col justify-between p-6 sm:p-10 lg:p-16">
        <div className="flex items-center justify-between">
          <Link 
            href="/" 
            className="inline-flex items-center gap-2 text-xs font-medium text-[var(--body-text)] hover:text-[var(--red)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{ta("login.backToSite")}</span>
          </Link>
          <div className="flex items-center gap-2">
            <AdminLanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>

        <div className="w-full max-w-md mx-auto my-12 space-y-8">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--red-soft)] text-[var(--red)] text-xs font-semibold uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4" />
              <span>{ta("login.badge")}</span>
            </div>
            <h1 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--text-heading)]">
              {ta("login.title")}
            </h1>
            <p className="text-sm text-[var(--body-text)] font-light leading-relaxed">
              {ta("login.subtitle")}
            </p>
          </div>

          <div className="p-6 sm:p-8 rounded-2xl bg-[var(--card-bg)] border border-[var(--border)] shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold uppercase tracking-wider text-[var(--text-heading)]">
                        {ta("login.emailLabel")}
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder={ta("login.emailPlaceholder")}
                          type="email"
                          autoComplete="email"
                          className="bg-[var(--search-bg)] border-[var(--border)] h-11 text-sm focus:border-[var(--red)] focus:ring-[var(--red-soft)]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-xs text-[var(--red)]" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold uppercase tracking-wider text-[var(--text-heading)]">
                        {ta("login.passwordLabel")}
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="••••••••"
                          type="password"
                          autoComplete="current-password"
                          className="bg-[var(--search-bg)] border-[var(--border)] h-11 text-sm focus:border-[var(--red)] focus:ring-[var(--red-soft)]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-xs text-[var(--red)]" />
                    </FormItem>
                  )}
                />

                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn-gradient-cta w-full !py-3 !text-sm mt-2 disabled:opacity-50 disabled:pointer-events-none"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{ta("login.verifying")}</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      <span>{ta("login.submit")}</span>
                    </>
                  )}
                </button>
              </form>
            </Form>
          </div>
        </div>

        <div className="text-xs text-[var(--body-text)] font-light text-center lg:text-left">
          {ta("login.footerCopy", { year: new Date().getFullYear() })}
        </div>
      </div>

      {/* Right Pane - Visual Branding Display */}
      <div className="hidden lg:relative lg:flex flex-col justify-between p-12 bg-[#0E1015] text-white border-l border-white/10 overflow-hidden">
        {/* Background glow and image */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(227,48,56,0.25)_0%,transparent_60%)] pointer-events-none z-0"></div>
        <Image
          src="https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1600&q=80"
          alt="Tech Pattern"
          fill
          className="object-cover opacity-20 grayscale contrast-125 pointer-events-none"
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl overflow-hidden border border-white/20 shrink-0 shadow-lg shadow-black/50 relative">
            <Image
              src="/logo.png"
              alt="Yuni Counter Logo"
              fill
              className="object-cover"
              sizes="48px"
              priority
            />
          </div>
          <div>
            <h3 className="font-heading text-xl font-bold text-white leading-tight">Yuni Counter</h3>
            <span className="text-[10px] tracking-[2px] font-semibold text-[var(--red-light)] uppercase">Taichung, Taiwan</span>
          </div>
        </div>

        <div className="relative z-10 max-w-md my-auto space-y-4">
          <span className="text-xs font-semibold uppercase tracking-[2px] text-[var(--red-light)]">{ta("login.rightTag")}</span>
          <h2 className="font-heading text-3xl font-extrabold leading-tight text-white">
            {ta("login.rightTitle")}
          </h2>
          <p className="text-sm text-white/70 font-light leading-relaxed">
            {ta("login.rightDesc")}
          </p>
        </div>

        <div className="relative z-10 pt-6 border-t border-white/10 flex items-center justify-between text-xs text-white/40 font-light">
          <span>{ta("login.rightLocation")}</span>
          <span>{ta("login.rightVersion")}</span>
        </div>
      </div>

    </div>
  );
}
