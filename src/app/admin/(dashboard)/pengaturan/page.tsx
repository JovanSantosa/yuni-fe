// @ts-nocheck
"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { swrFetcher, fetchApi } from "@/lib/api";
import { toast } from "sonner";
import { useActionLock } from "@/hooks/useActionLock";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { useAdminI18n } from "@/hooks/useAdminI18n";
import { Loader2, Save, MessageSquareQuote, HelpCircle, Plus, Trash2, Edit2, Upload, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import Image from "next/image";
import { GoogleSheetsSettingsTab } from "@/components/admin/GoogleSheetsSettingsTab";

export default function PengaturanPage() {
  const { ta } = useAdminI18n();
  const settingsSchema = useMemo(
    () =>
      z.object({
        site_title: z.string().optional(),
        hero_image: z.string().optional(),
        about_image: z.string().optional(),
        cta_image: z.string().optional(),
        address_room330: z.string().optional(),
        address_room281: z.string().optional(),
        phone_number: z.string().optional(),
        whatsapp_number: z.string().min(1, ta("pengaturan.waRequiredErr")),
        whatsapp_default_message: z.string().optional(),
        tiktok_account_1: z.string().optional(),
        tiktok_account_2: z.string().optional(),
        operating_hours: z.string().optional(),
        map_url: z.string().optional(),
        stat_customers: z.string().optional(),
        stat_years: z.string().optional(),
        stat_branches: z.string().optional(),
        low_stock_threshold: z.coerce.number().min(1),
        idr_exchange_rate: z.coerce.number().min(0),
        default_warranty_days: z.coerce.number().min(0).default(30),
        imei_api_provider: z.string().optional(),
        imei_api_key: z.string().optional(),
      }),
    [ta]
  );
  type SettingsFormValues = z.infer<typeof settingsSchema>;
  const { run, isLocked } = useActionLock();
  const isSaving = isLocked("save-settings");
  const isSavingTesti = isLocked("save-testi");
  const isSavingFaq = isLocked("save-faq");
  const uploadingKey =
    isLocked("upload-hero_image")
      ? "hero_image"
      : isLocked("upload-about_image")
      ? "about_image"
      : isLocked("upload-cta_image")
      ? "cta_image"
      : null;
  const [contentLang, setContentLang] = useState<"id" | "zh-TW" | "en" | "vi" | "th">("id");

  // Multi-language text state for Hero and About
  const [transValues, setTransValues] = useState({
    hero_title: { id: "", "zh-TW": "", en: "", vi: "", th: "" },
    hero_subtitle: { id: "", "zh-TW": "", en: "", vi: "", th: "" },
    about_text: { id: "", "zh-TW": "", en: "", vi: "", th: "" },
    whatsapp_hero_message: { id: "", "zh-TW": "", en: "", vi: "", th: "" },
  });

  // Settings Data
  const { data: response, isLoading, mutate: mutateSettings } = useSWR<{ data: Record<string, any> }>(
    "/admin/settings",
    swrFetcher
  );
  const data = response?.data;

  // Testimonials Data
  const { data: testResponse, mutate: mutateTestimonials } = useSWR<{ data: any[] }>(
    "/admin/testimonials",
    swrFetcher
  );
  const testimonials = testResponse?.data || [];

  // FAQs Data
  const { data: faqResponse, mutate: mutateFaqs } = useSWR<{ data: any[] }>(
    "/admin/faqs",
    swrFetcher
  );
  const faqs = faqResponse?.data || [];

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      site_title: "Yuni Counter",
      hero_image: "",
      about_image: "",
      cta_image: "",
      address_room330: "",
      address_room281: "",
      phone_number: "",
      whatsapp_number: "",
      whatsapp_default_message: "",
      tiktok_account_1: "",
      tiktok_account_2: "",
      operating_hours: "",
      map_url: "",
      stat_customers: "",
      stat_years: "",
      stat_branches: "",
      low_stock_threshold: 3,
      idr_exchange_rate: 500,
      default_warranty_days: 30,
      imei_api_provider: "none",
      imei_api_key: "",
    },
  });

  useEffect(() => {
    if (data) {
      form.reset({
        site_title: data.site_title || "Yuni Counter",
        hero_image: data.hero_image || "",
        about_image: data.about_image || "",
        cta_image: data.cta_image || "",
        address_room330: data.address_room330 || "",
        address_room281: data.address_room281 || "",
        phone_number: data.phone_number || "",
        whatsapp_number: data.whatsapp_number || "",
        whatsapp_default_message: data.whatsapp_default_message || "Halo Yuni Counter, saya tertarik dengan {product_name}",
        tiktok_account_1: data.tiktok_account_1 || "",
        tiktok_account_2: data.tiktok_account_2 || "",
        operating_hours: data.operating_hours || "",
        map_url: data.map_url || "",
        stat_customers: data.stat_customers || "1000+",
        stat_years: data.stat_years || "20+",
        stat_branches: data.stat_branches || "2",
        low_stock_threshold: Number(data.low_stock_threshold) || 3,
        idr_exchange_rate: Number(data.idr_exchange_rate) || 500,
        default_warranty_days: Number(data.default_warranty_days ?? 30),
        imei_api_provider: data.imei_api_provider || "none",
        imei_api_key: data.imei_api_key || "",
      });

      // Parse translatable values
      const parseField = (val: any) => {
        if (typeof val === "object" && val !== null) {
          return { id: val.id || "", "zh-TW": val["zh-TW"] || "", en: val.en || "", vi: val.vi || "", th: val.th || "" };
        }
        if (typeof val === "string" && val.startsWith("{")) {
          try {
            const parsed = JSON.parse(val);
            return { id: parsed.id || "", "zh-TW": parsed["zh-TW"] || "", en: parsed.en || "", vi: parsed.vi || "", th: parsed.th || "" };
          } catch (e) {
            return { id: val, "zh-TW": "", en: "", vi: "", th: "" };
          }
        }
        return { id: val || "", "zh-TW": "", en: "", vi: "", th: "" };
      };

      setTransValues({
        hero_title: parseField(data.hero_title),
        hero_subtitle: parseField(data.hero_subtitle),
        about_text: parseField(data.about_text),
        whatsapp_hero_message: parseField(data.whatsapp_hero_message),
      });
    }
  }, [data, form]);

  async function onSubmit(values: SettingsFormValues) {
    await run(
      async () => {
        try {
          const payload = {
            ...values,
            hero_title: transValues.hero_title,
            hero_subtitle: transValues.hero_subtitle,
            about_text: transValues.about_text,
            whatsapp_hero_message: transValues.whatsapp_hero_message,
          };

          await fetchApi("/admin/settings", {
            method: "PUT",
            requireAuth: true,
            body: JSON.stringify(payload),
          });
          toast.success(ta("pengaturan.toastSettingsSaved"));
          await mutateSettings();
        } catch (error: any) {
          toast.error(ta("pengaturan.toastSaveFailed"), { description: error.message });
        }
      },
      { key: "save-settings" }
    );
  }

  // Handle direct image file upload to Backend
  const handleUploadImage = async (key: string, file: File) => {
    await run(
      async () => {
        try {
          const formData = new FormData();
          formData.append("key", key);
          formData.append("image", file);

          const res = await fetchApi("/admin/settings/upload-image", {
            method: "POST",
            requireAuth: true,
            body: formData,
          });

          toast.success(ta("pengaturan.toastImageUploaded"));
          form.setValue(key, res.url);
          await mutateSettings();
        } catch (err: any) {
          toast.error(ta("pengaturan.toastImageFailed"), { description: err.message });
        }
      },
      { key: `upload-${key}` }
    );
  };

  // --- Testimonials Modal & Actions ---
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [editingTestId, setEditingTestId] = useState<number | null>(null);
  const [testForm, setTestForm] = useState({
    customer_name: "",
    customer_status: "",
    quote: "",
    avatar_path: "",
  });

  const openAddTestimonial = () => {
    setEditingTestId(null);
    setTestForm({ customer_name: "", customer_status: "", quote: "", avatar_path: "" });
    setTestModalOpen(true);
  };

  const openEditTestimonial = (item: any) => {
    setEditingTestId(item.id);
    setTestForm({
      customer_name: item.customer_name,
      customer_status: item.customer_status,
      quote: item.quote,
      avatar_path: item.avatar_url || "",
    });
    setTestModalOpen(true);
  };

  const handleSaveTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    await run(
      async () => {
        try {
          if (editingTestId) {
            await fetchApi(`/admin/testimonials/${editingTestId}`, {
              method: "PUT",
              requireAuth: true,
              body: JSON.stringify(testForm),
            });
            toast.success(ta("pengaturan.toastTestiUpdated"));
          } else {
            await fetchApi("/admin/testimonials", {
              method: "POST",
              requireAuth: true,
              body: JSON.stringify(testForm),
            });
            toast.success(ta("pengaturan.toastTestiCreated"));
          }
          setTestModalOpen(false);
          await mutateTestimonials();
        } catch (err: any) {
          toast.error(ta("pengaturan.toastTestiFailed"), { description: err.message });
        }
      },
      { key: "save-testi" }
    );
  };

  const handleDeleteTestimonial = async (id: number) => {
    if (!confirm(ta("pengaturan.confirmDeleteTesti"))) return;
    await run(
      async () => {
        try {
          await fetchApi(`/admin/testimonials/${id}`, {
            method: "DELETE",
            requireAuth: true,
          });
          toast.success(ta("pengaturan.toastTestiDeleted"));
          await mutateTestimonials();
        } catch (err: any) {
          toast.error(ta("pengaturan.toastDeleteFailed"), { description: err.message });
        }
      },
      { key: `del-testi-${id}` }
    );
  };

  // --- FAQ Modal & Actions ---
  const [faqModalOpen, setFaqModalOpen] = useState(false);
  const [editingFaqId, setEditingFaqId] = useState<number | null>(null);
  const [faqLang, setFaqLang] = useState<"id" | "zh-TW" | "en" | "vi" | "th">("id");
  const [faqForm, setFaqForm] = useState<{
    question: Record<string, string>;
    answer: Record<string, string>;
  }>({
    question: { id: "", "zh-TW": "", en: "", vi: "", th: "" },
    answer: { id: "", "zh-TW": "", en: "", vi: "", th: "" },
  });

  const parseFaqField = (raw: any, fallback: string = ""): Record<string, string> => {
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      return {
        id: raw.id || fallback || "",
        "zh-TW": raw["zh-TW"] || "",
        en: raw.en || "",
        vi: raw.vi || "",
        th: raw.th || "",
      };
    }
    if (typeof raw === "string" && raw.startsWith("{")) {
      try {
        const parsed = JSON.parse(raw);
        return {
          id: parsed.id || fallback || "",
          "zh-TW": parsed["zh-TW"] || "",
          en: parsed.en || "",
          vi: parsed.vi || "",
          th: parsed.th || "",
        };
      } catch (e) {}
    }
    return {
      id: typeof raw === "string" ? raw : fallback,
      "zh-TW": "",
      en: "",
      vi: "",
      th: "",
    };
  };

  const openAddFaq = () => {
    setEditingFaqId(null);
    setFaqLang("id");
    setFaqForm({
      question: { id: "", "zh-TW": "", en: "", vi: "", th: "" },
      answer: { id: "", "zh-TW": "", en: "", vi: "", th: "" },
    });
    setFaqModalOpen(true);
  };

  const openEditFaq = (item: any) => {
    setEditingFaqId(item.id);
    setFaqLang("id");
    setFaqForm({
      question: parseFaqField(item.raw_question || item.question, item.question),
      answer: parseFaqField(item.raw_answer || item.answer, item.answer),
    });
    setFaqModalOpen(true);
  };

  const handleSaveFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!faqForm.question.id) {
      toast.error(ta("pengaturan.toastFaqIdRequired"));
      return;
    }
    await run(
      async () => {
        try {
          if (editingFaqId) {
            await fetchApi(`/admin/faqs/${editingFaqId}`, {
              method: "PUT",
              requireAuth: true,
              body: JSON.stringify(faqForm),
            });
            toast.success(ta("pengaturan.toastFaqUpdated"));
          } else {
            await fetchApi("/admin/faqs", {
              method: "POST",
              requireAuth: true,
              body: JSON.stringify(faqForm),
            });
            toast.success(ta("pengaturan.toastFaqCreated"));
          }
          setFaqModalOpen(false);
          await mutateFaqs();
        } catch (err: any) {
          toast.error(ta("pengaturan.toastFaqFailed"), { description: err.message });
        }
      },
      { key: "save-faq" }
    );
  };

  const handleDeleteFaq = async (id: number) => {
    if (!confirm(ta("pengaturan.confirmDeleteFaq"))) return;
    await run(
      async () => {
        try {
          await fetchApi(`/admin/faqs/${id}`, {
            method: "DELETE",
            requireAuth: true,
          });
          toast.success(ta("pengaturan.toastFaqDeleted"));
          await mutateFaqs();
        } catch (err: any) {
          toast.error(ta("pengaturan.toastDeleteFailed"), { description: err.message });
        }
      },
      { key: `del-faq-${id}` }
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="space-y-4">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{ta("pengaturan.title")}</h1>
          <p className="text-muted-foreground mt-1">
            {ta("pengaturan.subtitle")}
          </p>
        </div>
      </div>

      <Tabs defaultValue="toko" className="w-full">
        <TabsList className="grid grid-cols-2 sm:grid-cols-5 w-full max-w-3xl mb-6 h-auto">
          <TabsTrigger value="toko">{ta("pengaturan.tabStore")}</TabsTrigger>
          <TabsTrigger value="konten">{ta("pengaturan.tabContent")}</TabsTrigger>
          <TabsTrigger value="testimoni">{ta("pengaturan.tabTestimonials", { count: testimonials.length })}</TabsTrigger>
          <TabsTrigger value="faq">{ta("pengaturan.tabFaq", { count: faqs.length })}</TabsTrigger>
          <TabsTrigger value="sheets">{ta("pengaturan.tabSheets")}</TabsTrigger>
        </TabsList>

        {/* TAB 1: TOKO & KONTAK */}
        <TabsContent value="toko">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              
              <Card>
                <CardHeader>
                  <CardTitle>{ta("pengaturan.contactsCardTitle")}</CardTitle>
                  <CardDescription>{ta("pengaturan.contactsCardDesc")}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <FormField
                    control={form.control}
                    name="site_title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{ta("pengaturan.siteTitleLabel")}</FormLabel>
                        <FormControl>
                          <Input placeholder="Yuni Counter" {...field} />
                        </FormControl>
                        <FormDescription>{ta("pengaturan.siteTitleDesc")}</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid gap-5 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="phone_number"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{ta("pengaturan.phoneLabel")}</FormLabel>
                          <FormControl>
                            <Input placeholder="0987-872-888" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="whatsapp_number"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{ta("pengaturan.waLabel")}</FormLabel>
                          <FormControl>
                            <Input placeholder="886987872888" {...field} />
                          </FormControl>
                          <FormDescription>{ta("pengaturan.waDesc")}</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="whatsapp_default_message"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{ta("pengaturan.waDefaultMsgLabel")}</FormLabel>
                        <FormControl>
                          <Input placeholder="Halo Yuni Counter, saya tertarik dengan {product_name}" {...field} />
                        </FormControl>
                        <FormDescription>
                          {ta("pengaturan.waDefaultMsgDescPrefix")} <code>{'{product_name}'}</code> {ta("pengaturan.waDefaultMsgDescSuffix")}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid gap-5 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="tiktok_account_1"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{ta("pengaturan.tiktok330Label")}</FormLabel>
                          <FormControl>
                            <Input placeholder="https://www.tiktok.com/@..." {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="tiktok_account_2"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{ta("pengaturan.tiktok281Label")}</FormLabel>
                          <FormControl>
                            <Input placeholder="https://www.tiktok.com/@..." {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="address_room281"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{ta("pengaturan.addr281Label")}</FormLabel>
                          <FormControl>
                            <Textarea rows={2} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="address_room330"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{ta("pengaturan.addr330Label")}</FormLabel>
                          <FormControl>
                            <Textarea rows={2} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="operating_hours"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{ta("pengaturan.hoursLabel")}</FormLabel>
                          <FormControl>
                            <Input placeholder="Senin - Minggu: 10:00 - 21:00" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="map_url"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{ta("pengaturan.mapUrlLabel")}</FormLabel>
                          <FormControl>
                            <Input placeholder="https://share.google/..." {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{ta("pengaturan.systemCardTitle")}</CardTitle>
                  <CardDescription>{ta("pengaturan.systemCardDesc")}</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-5 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="idr_exchange_rate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{ta("pengaturan.exchangeRateLabel")}</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormDescription>{ta("pengaturan.exchangeRateDesc")}</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="low_stock_threshold"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{ta("pengaturan.lowStockLabel")}</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormDescription>{ta("pengaturan.lowStockDesc")}</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="default_warranty_days"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{ta("pengaturan.defaultWarrantyLabel")}</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormDescription>{ta("pengaturan.defaultWarrantyDesc")}</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="space-y-4 sm:col-span-2 pt-3 border-t">
                    <div>
                      <h4 className="text-sm font-semibold">{ta("pengaturan.imeiApiTitle")}</h4>
                      <p className="text-xs text-muted-foreground">{ta("pengaturan.imeiApiDesc")}</p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <FormField
                        control={form.control}
                        name="imei_api_provider"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{ta("pengaturan.imeiProviderLabel")}</FormLabel>
                            <FormControl>
                              <SearchableSelect
                                value={field.value || "none"}
                                searchable={false}
                                onValueChange={field.onChange}
                                options={[
                                  { value: "none", label: ta("pengaturan.imeiProviderNone") },
                                  { value: "imeicheck", label: "IMEICheck.com API" },
                                  { value: "sickw", label: "SickW API" },
                                ]}
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="imei_api_key"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{ta("pengaturan.imeiApiKeyLabel")}</FormLabel>
                            <FormControl>
                              <Input type="password" placeholder={ta("pengaturan.imeiApiKeyPh")} {...field} />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="flex justify-end">
                <Button type="submit" disabled={isSaving} className="btn-gradient-cta !text-sm">
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                  {ta("pengaturan.saveStoreBtn")}
                </Button>
              </div>

            </form>
          </Form>
        </TabsContent>

        {/* TAB 2: TEKS & GAMBAR BERANDA (DENGAN SELECTOR BAHASA) */}
        <TabsContent value="konten">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              
              {/* Image Upload Cards */}
              <Card>
                <CardHeader>
                  <CardTitle>{ta("pengaturan.imagesCardTitle")}</CardTitle>
                  <CardDescription>{ta("pengaturan.imagesCardDesc")}</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-6 md:grid-cols-3">
                  
                  {/* Hero Image */}
                  <div className="p-4 border rounded-xl bg-card space-y-3 flex flex-col justify-between">
                    <div>
                      <h4 className="text-sm font-semibold mb-1">{ta("pengaturan.heroImgTitle")}</h4>
                      <p className="text-xs text-muted-foreground mb-3 font-light">{ta("pengaturan.heroImgDesc")}</p>
                      <div className="relative aspect-[4/3] rounded-lg overflow-hidden border bg-muted/20 mb-3">
                        {form.watch("hero_image") ? (
                          <Image src={form.watch("hero_image")!} alt="Hero Preview" fill className="object-cover" unoptimized />
                        ) : (
                          <div className="flex items-center justify-center h-full text-muted-foreground text-xs">{ta("pengaturan.noImageYet")}</div>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className={`btn-secondary w-full !py-2 !text-xs flex items-center justify-center gap-1.5 ${uploadingKey === "hero_image" ? "opacity-50 pointer-events-none" : "cursor-pointer"}`}>
                        {uploadingKey === "hero_image" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                        <span>{ta("pengaturan.heroImgBtn")}</span>
                        <input 
                          type="file" 
                          accept="image/*" 
                          disabled={uploadingKey === "hero_image"}
                          className="hidden" 
                          onChange={(e) => {
                            if (e.target.files?.[0]) handleUploadImage("hero_image", e.target.files[0]);
                            e.target.value = "";
                          }} 
                        />
                      </label>
                    </div>
                  </div>

                  {/* About Image */}
                  <div className="p-4 border rounded-xl bg-card space-y-3 flex flex-col justify-between">
                    <div>
                      <h4 className="text-sm font-semibold mb-1">{ta("pengaturan.aboutImgTitle")}</h4>
                      <p className="text-xs text-muted-foreground mb-3 font-light">{ta("pengaturan.aboutImgDesc")}</p>
                      <div className="relative aspect-[4/3] rounded-lg overflow-hidden border bg-muted/20 mb-3">
                        {form.watch("about_image") ? (
                          <Image src={form.watch("about_image")!} alt="About Preview" fill className="object-cover" unoptimized />
                        ) : (
                          <div className="flex items-center justify-center h-full text-muted-foreground text-xs">{ta("pengaturan.noImageYet")}</div>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className={`btn-secondary w-full !py-2 !text-xs flex items-center justify-center gap-1.5 ${uploadingKey === "about_image" ? "opacity-50 pointer-events-none" : "cursor-pointer"}`}>
                        {uploadingKey === "about_image" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                        <span>{ta("pengaturan.aboutImgBtn")}</span>
                        <input 
                          type="file" 
                          accept="image/*" 
                          disabled={uploadingKey === "about_image"}
                          className="hidden" 
                          onChange={(e) => {
                            if (e.target.files?.[0]) handleUploadImage("about_image", e.target.files[0]);
                            e.target.value = "";
                          }} 
                        />
                      </label>
                    </div>
                  </div>

                  {/* CTA Image */}
                  <div className="p-4 border rounded-xl bg-card space-y-3 flex flex-col justify-between">
                    <div>
                      <h4 className="text-sm font-semibold mb-1">{ta("pengaturan.ctaImgTitle")}</h4>
                      <p className="text-xs text-muted-foreground mb-3 font-light">{ta("pengaturan.ctaImgDesc")}</p>
                      <div className="relative aspect-[4/3] rounded-lg overflow-hidden border bg-muted/20 mb-3">
                        {form.watch("cta_image") ? (
                          <Image src={form.watch("cta_image")!} alt="CTA Preview" fill className="object-cover" unoptimized />
                        ) : (
                          <div className="flex items-center justify-center h-full text-muted-foreground text-xs">{ta("pengaturan.noImageYet")}</div>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className={`btn-secondary w-full !py-2 !text-xs flex items-center justify-center gap-1.5 ${uploadingKey === "cta_image" ? "opacity-50 pointer-events-none" : "cursor-pointer"}`}>
                        {uploadingKey === "cta_image" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                        <span>{ta("pengaturan.ctaImgBtn")}</span>
                        <input 
                          type="file" 
                          accept="image/*" 
                          disabled={uploadingKey === "cta_image"}
                          className="hidden" 
                          onChange={(e) => {
                            if (e.target.files?.[0]) handleUploadImage("cta_image", e.target.files[0]);
                            e.target.value = "";
                          }} 
                        />
                      </label>
                    </div>
                  </div>

                </CardContent>
              </Card>

              {/* Multilingual Text Editor Card */}
              <Card>
                <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Globe className="w-5 h-5 text-[var(--red)]" />
                      {ta("pengaturan.multilangTitle")}
                    </CardTitle>
                    <CardDescription>
                      {ta("pengaturan.multilangDesc")}
                    </CardDescription>
                  </div>

                  {/* Language Selector Pills */}
                  <div className="flex flex-wrap p-1 bg-muted rounded-xl gap-1">
                    <button
                      type="button"
                      onClick={() => setContentLang("id")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        contentLang === "id" ? "bg-[var(--card-bg)] shadow text-[var(--red)]" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      🇮🇩 Indonesia
                    </button>
                    <button
                      type="button"
                      onClick={() => setContentLang("zh-TW")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        contentLang === "zh-TW" ? "bg-[var(--card-bg)] shadow text-[var(--red)]" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      🇹🇼 繁體中文
                    </button>
                    <button
                      type="button"
                      onClick={() => setContentLang("vi")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        contentLang === "vi" ? "bg-[var(--card-bg)] shadow text-[var(--red)]" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      🇻🇳 Tiếng Việt
                    </button>
                    <button
                      type="button"
                      onClick={() => setContentLang("th")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        contentLang === "th" ? "bg-[var(--card-bg)] shadow text-[var(--red)]" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      🇹🇭 ภาษาไทย
                    </button>
                    <button
                      type="button"
                      onClick={() => setContentLang("en")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        contentLang === "en" ? "bg-[var(--card-bg)] shadow text-[var(--red)]" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      🇬🇧 English
                    </button>
                  </div>
                </CardHeader>
                
                <CardContent className="space-y-5">
                  <FormField
                    control={form.control}
                    name="site_title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{ta("pengaturan.siteTitleLabel")}</FormLabel>
                        <FormControl>
                          <Input placeholder="Yuni Counter" {...field} />
                        </FormControl>
                        <FormDescription>{ta("pengaturan.siteTitleDesc")}</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-heading)]">
                        {ta("pengaturan.heroTitleField", { lang: contentLang.toUpperCase() })}
                      </label>
                      <Input
                        value={transValues.hero_title[contentLang] || ""}
                        onChange={(e) =>
                          setTransValues({
                            ...transValues,
                            hero_title: { ...transValues.hero_title, [contentLang]: e.target.value },
                          })
                        }
                        placeholder={
                          contentLang === "zh-TW"
                            ? "台中最值得信賴的手機專賣店"
                            : contentLang === "en"
                            ? "Trusted Phone Store in Taichung"
                            : contentLang === "vi"
                            ? "Cửa hàng Điện thoại Đáng tin cậy tại Taichung"
                            : contentLang === "th"
                            ? "ร้านโทรศัพท์ที่เชื่อถือได้ใน Taichung"
                            : "Konter HP Terpercaya di Taichung"
                        }
                      />
                      <p className="text-[11px] text-muted-foreground font-light">
                        {contentLang === "zh-TW" ? ta("pengaturan.heroTitleHintZh") : ta("pengaturan.heroTitleHintOther")}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-heading)]">
                        {ta("pengaturan.heroSubtitleField", { lang: contentLang.toUpperCase() })}
                      </label>
                      <Input
                        value={transValues.hero_subtitle[contentLang] || ""}
                        onChange={(e) =>
                          setTransValues({
                            ...transValues,
                            hero_subtitle: { ...transValues.hero_subtitle, [contentLang]: e.target.value },
                          })
                        }
                        placeholder={ta("pengaturan.heroSubtitlePh")}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-heading)]">
                      {ta("pengaturan.aboutTextField", { lang: contentLang.toUpperCase() })}
                    </label>
                    <Textarea
                      rows={5}
                      value={transValues.about_text[contentLang] || ""}
                      onChange={(e) =>
                        setTransValues({
                          ...transValues,
                          about_text: { ...transValues.about_text, [contentLang]: e.target.value },
                        })
                      }
                      placeholder={ta("pengaturan.aboutTextPh")}
                    />
                    <p className="text-[11px] text-muted-foreground font-light">{ta("pengaturan.aboutTextHint")}</p>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-heading)]">
                      {ta("pengaturan.waHeroMsgField", { lang: contentLang.toUpperCase() })}
                    </label>
                    <Input
                      value={transValues.whatsapp_hero_message[contentLang] || ""}
                      onChange={(e) =>
                        setTransValues({
                          ...transValues,
                          whatsapp_hero_message: { ...transValues.whatsapp_hero_message, [contentLang]: e.target.value },
                        })
                      }
                      placeholder={
                        contentLang === "zh-TW"
                          ? "您好 Yuni Counter，我對您的商品有興趣..."
                          : contentLang === "en"
                          ? "Hello Yuni Counter, I am interested in your products..."
                          : contentLang === "vi"
                          ? "Xin chào Yuni Counter, tôi quan tâm đến..."
                          : contentLang === "th"
                          ? "สวัสดี Yuni Counter ฉันสนใจสินค้าของคุณ..."
                          : "Halo Yuni Counter, saya tertarik dengan produk Anda dan ingin bertanya."
                      }
                    />
                    <p className="text-[11px] text-muted-foreground">
                      {ta("pengaturan.waHeroMsgHint")}
                    </p>
                  </div>

                  <div className="grid gap-5 grid-cols-3 pt-3 border-t">
                    <FormField
                      control={form.control}
                      name="stat_years"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{ta("pengaturan.statYearsLabel")}</FormLabel>
                          <FormControl>
                            <Input placeholder="20+" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="stat_branches"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{ta("pengaturan.statBranchesLabel")}</FormLabel>
                          <FormControl>
                            <Input placeholder="2" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="stat_customers"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{ta("pengaturan.statCustomersLabel")}</FormLabel>
                          <FormControl>
                            <Input placeholder="1000+" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
              </Card>

              <div className="flex justify-end">
                <Button type="submit" disabled={isSaving} className="btn-gradient-cta !text-sm">
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                  {ta("pengaturan.saveContentBtn")}
                </Button>
              </div>

            </form>
          </Form>
        </TabsContent>

        {/* TAB 3: TESTIMONI */}
        <TabsContent value="testimoni">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>{ta("pengaturan.testiCardTitle")}</CardTitle>
                <CardDescription>{ta("pengaturan.testiCardDesc")}</CardDescription>
              </div>
              <Button onClick={openAddTestimonial} className="btn-gradient-cta !py-2 !px-4 !text-xs">
                <Plus className="w-4 h-4 mr-1.5" />
                {ta("pengaturan.addTestiBtn")}
              </Button>
            </CardHeader>
            <CardContent>
              {testimonials.length === 0 ? (
                <div className="text-center py-12 border border-dashed rounded-xl">
                  <MessageSquareQuote className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">{ta("pengaturan.emptyTesti")}</p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {testimonials.map((t) => (
                    <div key={t.id} className="p-5 border rounded-xl bg-card flex flex-col justify-between space-y-4">
                      <p className="text-xs text-muted-foreground italic leading-relaxed">
                        &ldquo;{t.quote}&rdquo;
                      </p>
                      <div className="flex items-center justify-between pt-3 border-t">
                        <div>
                          <div className="text-sm font-semibold">{t.customer_name}</div>
                          <div className="text-xs text-muted-foreground">{t.customer_status}</div>
                        </div>
                        <div className="flex gap-1.5">
                          <Button variant="ghost" size="icon" onClick={() => openEditTestimonial(t)} className="h-8 w-8">
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={isLocked(`del-testi-${t.id}`)}
                            onClick={() => handleDeleteTestimonial(t.id)}
                            className="h-8 w-8 text-destructive"
                          >
                            {isLocked(`del-testi-${t.id}`) ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: FAQ */}
        <TabsContent value="faq">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>{ta("pengaturan.faqCardTitle")}</CardTitle>
                <CardDescription>{ta("pengaturan.faqCardDesc")}</CardDescription>
              </div>
              <Button onClick={openAddFaq} className="btn-gradient-cta !py-2 !px-4 !text-xs">
                <Plus className="w-4 h-4 mr-1.5" />
                {ta("pengaturan.addFaqBtn")}
              </Button>
            </CardHeader>
            <CardContent>
              {faqs.length === 0 ? (
                <div className="text-center py-12 border border-dashed rounded-xl">
                  <HelpCircle className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">{ta("pengaturan.emptyFaq")}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {faqs.map((f, i) => (
                    <div key={f.id} className="p-4 border rounded-xl bg-card flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="text-sm font-semibold flex items-center gap-2">
                          <span className="text-xs text-muted-foreground font-mono">Q{i + 1}.</span>
                          {f.question}
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed pl-6">
                          {f.answer}
                        </p>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <Button variant="ghost" size="icon" onClick={() => openEditFaq(f)} className="h-8 w-8">
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={isLocked(`del-faq-${f.id}`)}
                          onClick={() => handleDeleteFaq(f.id)}
                          className="h-8 w-8 text-destructive"
                        >
                          {isLocked(`del-faq-${f.id}`) ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 5: GOOGLE SHEETS */}
        <TabsContent value="sheets">
          <GoogleSheetsSettingsTab />
        </TabsContent>

      </Tabs>

      {/* Modal Testimoni */}
      <Dialog open={testModalOpen} onOpenChange={setTestModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingTestId ? ta("pengaturan.modalTestiEdit") : ta("pengaturan.modalTestiCreate")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveTestimonial} className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-semibold">{ta("pengaturan.testiNameLabel")}</label>
              <Input 
                value={testForm.customer_name} 
                onChange={(e) => setTestForm({ ...testForm, customer_name: e.target.value })} 
                placeholder="Andi Saputra" 
                required 
              />
            </div>
            <div>
              <label className="text-xs font-semibold">{ta("pengaturan.testiStatusLabel")}</label>
              <Input 
                value={testForm.customer_status} 
                onChange={(e) => setTestForm({ ...testForm, customer_status: e.target.value })} 
                placeholder={ta("pengaturan.testiStatusPh")} 
                required 
              />
            </div>
            <div>
              <label className="text-xs font-semibold">{ta("pengaturan.testiQuoteLabel")}</label>
              <Textarea 
                value={testForm.quote} 
                onChange={(e) => setTestForm({ ...testForm, quote: e.target.value })} 
                placeholder={ta("pengaturan.testiQuotePh")} 
                rows={3} 
                required 
              />
            </div>
            <div>
              <label className="text-xs font-semibold">{ta("pengaturan.testiAvatarLabel")}</label>
              <Input 
                value={testForm.avatar_path} 
                onChange={(e) => setTestForm({ ...testForm, avatar_path: e.target.value })} 
                placeholder="https://images.unsplash.com/..." 
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" disabled={isSavingTesti} onClick={() => setTestModalOpen(false)}>{ta("common.cancel")}</Button>
              <Button type="submit" disabled={isSavingTesti} className="btn-gradient-cta !text-xs">
                {isSavingTesti && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
                {ta("pengaturan.saveTestiBtn")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal FAQ */}
      <Dialog open={faqModalOpen} onOpenChange={setFaqModalOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editingFaqId ? ta("pengaturan.modalFaqEdit") : ta("pengaturan.modalFaqCreate")}</DialogTitle>
          </DialogHeader>

          {/* Tab Pilihan Bahasa */}
          <div className="flex border-b border-border gap-2 pb-2 overflow-x-auto text-xs">
            {[
              { code: "id", label: "🇮🇩 Indonesia" },
              { code: "zh-TW", label: "🇹🇼 Taiwan (繁中)" },
              { code: "en", label: "🇬🇧 English" },
              { code: "vi", label: "🇻🇳 Tiếng Việt" },
              { code: "th", label: "🇹🇭 ภาษาไทย" },
            ].map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setFaqLang(lang.code as any)}
                className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                  faqLang === lang.code
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-muted"
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSaveFaq} className="space-y-4 pt-1">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold">
                  {ta("pengaturan.faqQuestionLabel", { lang: faqLang.toUpperCase() })}
                </label>
                {faqLang === "id" && (
                  <span className="text-[10px] text-destructive font-medium">{ta("pengaturan.requiredDefaultBadge")}</span>
                )}
              </div>
              <Input 
                value={faqForm.question[faqLang] || ""} 
                onChange={(e) => setFaqForm({
                  ...faqForm,
                  question: { ...faqForm.question, [faqLang]: e.target.value }
                })} 
                placeholder={faqLang === "id" ? ta("pengaturan.faqQuestionPhDefault") : ta("pengaturan.faqQuestionPhOther", { lang: faqLang })} 
                required={faqLang === "id"}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold">
                  {ta("pengaturan.faqAnswerLabel", { lang: faqLang.toUpperCase() })}
                </label>
                {faqLang === "id" && (
                  <span className="text-[10px] text-destructive font-medium">{ta("pengaturan.requiredDefaultBadge")}</span>
                )}
              </div>
              <Textarea 
                value={faqForm.answer[faqLang] || ""} 
                onChange={(e) => setFaqForm({
                  ...faqForm,
                  answer: { ...faqForm.answer, [faqLang]: e.target.value }
                })} 
                placeholder={faqLang === "id" ? ta("pengaturan.faqAnswerPhDefault") : ta("pengaturan.faqAnswerPhOther", { lang: faqLang })} 
                rows={5} 
                required={faqLang === "id"}
              />
            </div>

            <p className="text-[11px] text-muted-foreground bg-muted/40 p-2.5 rounded-md">
              💡 {ta("pengaturan.faqFallbackTip")}
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" disabled={isSavingFaq} onClick={() => setFaqModalOpen(false)}>{ta("common.cancel")}</Button>
              <Button type="submit" disabled={isSavingFaq} className="btn-gradient-cta !text-xs">
                {isSavingFaq && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
                {ta("pengaturan.saveFaqBtn")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

    </div>
  );
}
