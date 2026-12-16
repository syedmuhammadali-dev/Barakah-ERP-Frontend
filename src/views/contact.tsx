"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, Mail, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppLink } from "@/components/route-transition";
import { useAppLocale } from "@/lib/i18n";
import { CONTACT_EMAIL } from "@/lib/site";
import { apiRequest } from "@/lib/api";

type Plan = "monthly" | "annual" | "custom" | "demo" | "general";

const PLAN_VALUES: Plan[] = ["monthly", "annual", "custom", "demo", "general"];

export function Contact() {
  const { t } = useAppLocale();
  const [plan, setPlan] = useState<Plan>("general");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [business, setBusiness] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const requestedPlan = new URLSearchParams(window.location.search).get("plan");
    if (requestedPlan && PLAN_VALUES.includes(requestedPlan as Plan)) {
      setPlan(requestedPlan as Plan);
    }
  }, []);

  const planLabels = useMemo<Record<Plan, string>>(() => ({
    monthly: t("landing.contactPlanMonthly"),
    annual: t("landing.contactPlanAnnual"),
    custom: t("landing.contactPlanCustom"),
    demo: t("landing.contactPlanDemo"),
    general: t("landing.contactPlanGeneral"),
  }), [t]);

  const submitInquiry = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSending(true);
    setSent(false);
    setError("");
    try {
      await apiRequest("/api/contact", {
        method: "POST",
        body: JSON.stringify({ name, email, phone, business, plan, message, website }),
      });
      setSent(true);
      setName(""); setEmail(""); setPhone(""); setBusiness(""); setMessage(""); setWebsite("");
    } catch {
      setError(t("landing.contactSendFailed"));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <main className="min-h-screen overflow-x-hidden bg-background px-3 py-8 text-foreground sm:px-6 sm:py-14">
      <div className="mx-auto w-full max-w-2xl">
        <AppLink href="/" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> {t("landing.contactBackHome")}
        </AppLink>
        <Card className="min-w-0">
          <CardHeader className="space-y-3 p-5 sm:p-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Mail className="h-5 w-5" /></div>
            <CardTitle className="text-2xl sm:text-3xl">{t("landing.contactTitle")}</CardTitle>
            <CardDescription className="break-words text-sm leading-relaxed">{t("landing.contactDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="p-5 pt-0 sm:p-8 sm:pt-0">
            <form onSubmit={submitInquiry} className="space-y-5">
              <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="min-w-0 space-y-2"><Label htmlFor="contact-name">{t("landing.contactName")}</Label><Input id="contact-name" autoComplete="name" required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /></div>
                <div className="min-w-0 space-y-2"><Label htmlFor="contact-email">{t("landing.contactEmail")}</Label><Input id="contact-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></div>
                <div className="min-w-0 space-y-2"><Label htmlFor="contact-phone">{t("landing.contactPhone")}</Label><Input id="contact-phone" type="tel" autoComplete="tel" maxLength={40} value={phone} onChange={(event) => setPhone(event.target.value)} /></div>
                <div className="min-w-0 space-y-2"><Label htmlFor="contact-business">{t("landing.contactBusiness")}</Label><Input id="contact-business" autoComplete="organization" maxLength={160} value={business} onChange={(event) => setBusiness(event.target.value)} /></div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="contact-plan">{t("landing.contactPlan")}</Label>
                <select id="contact-plan" value={plan} onChange={(event) => setPlan(event.target.value as Plan)} className="h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 text-base shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
                  {PLAN_VALUES.map((value) => <option key={value} value={value}>{planLabels[value]}</option>)}
                </select>
              </div>
              <div className="space-y-2"><Label htmlFor="contact-message">{t("landing.contactMessage")}</Label><textarea id="contact-message" required minLength={10} maxLength={2000} rows={5} value={message} onChange={(event) => setMessage(event.target.value)} className="w-full min-w-0 resize-y rounded-md border border-input bg-background px-3 py-2 text-base shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" placeholder={t("landing.contactMessagePlaceholder")} /></div>
              <input aria-hidden="true" tabIndex={-1} autoComplete="off" className="absolute -left-[9999px] h-px w-px opacity-0" value={website} onChange={(event) => setWebsite(event.target.value)} />
              <p className="text-xs leading-relaxed text-muted-foreground">{t("landing.contactEmailNotice")}</p>
              {sent ? <p role="status" className="rounded-md border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-700">{t("landing.contactSent")}</p> : null}
              {error ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}
              <Button type="submit" disabled={isSending} className="w-full"><Send className="mr-2 h-4 w-4" />{isSending ? t("landing.contactSending") : t("landing.contactSend")}</Button>
            </form>
            <p className="mt-6 break-all text-center text-sm text-muted-foreground">{t("landing.contactDirectEmail")} <a className="font-medium text-primary underline-offset-4 hover:underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
