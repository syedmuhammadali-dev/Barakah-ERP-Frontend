"use client";

import { ReceiptText } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAppLocale } from "@/lib/i18n";

/** Reserved tax workspace. Tax rates and filing calculations intentionally stay inactive until a later task. */
export function TaxPage() {
  const { t } = useAppLocale();
  return <div className="mx-auto w-full max-w-5xl space-y-6">
    <header><h1 className="text-2xl font-bold tracking-tight">{t("tax.title")}</h1><p className="mt-1 text-sm text-muted-foreground">{t("tax.description")}</p></header>
    <Card><CardHeader><div className="flex items-center gap-3"><div className="rounded-lg bg-primary/10 p-2 text-primary"><ReceiptText className="h-5 w-5" /></div><div><CardTitle>{t("tax.workspaceTitle")}</CardTitle><CardDescription>{t("tax.status")}</CardDescription></div></div></CardHeader><CardContent><p className="text-sm leading-6 text-muted-foreground">{t("tax.placeholder")}</p></CardContent></Card>
  </div>;
}
