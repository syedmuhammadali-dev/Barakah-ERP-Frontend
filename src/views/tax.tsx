"use client";

import { ReceiptText } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAppLocale } from "@/lib/i18n";
import { useGetSettings } from "@barakah/api-client-react";

export function TaxPage() {
  const { t } = useAppLocale();
  const { data: settings, isLoading } = useGetSettings();
  const rate = Number(settings?.vatRate ?? 0);
  return <div className="mx-auto w-full max-w-5xl space-y-6">
    <header><h1 className="text-2xl font-bold tracking-tight">{t("tax.title")}</h1><p className="mt-1 text-sm text-muted-foreground">{t("tax.description")}</p></header>
    <Card><CardHeader><div className="flex items-center gap-3"><div className="rounded-lg bg-primary/10 p-2 text-primary"><ReceiptText className="h-5 w-5" /></div><div><CardTitle>{t("tax.workspaceTitle")}</CardTitle><CardDescription>{t("tax.status")}</CardDescription></div></div></CardHeader><CardContent className="space-y-4"><div className="rounded-xl border bg-muted/30 p-4"><p className="text-sm text-muted-foreground">{t("tax.activeRate")}</p><p className="mt-1 text-3xl font-semibold">{isLoading ? "…" : `${rate}%`}</p></div><p className="text-sm leading-6 text-muted-foreground">{t("tax.placeholder")}</p></CardContent></Card>
  </div>;
}
