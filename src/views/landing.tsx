"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ShieldCheck,
  BarChart3,
  Calculator,
  Store,
  Globe,
  Clock,
  ChevronRight,
  CheckCircle2,
} from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@barakah/auth-web";
import { useRouter } from "next/navigation";
import { useAppLocale } from "@/lib/i18n";
import { AppLink, useRouteTransition } from "@/components/route-transition";
import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { PwaInstallButton } from "@/components/pwa-install-button";
import { CONTACT_EMAIL } from "@/lib/site";

export function Landing() {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const { t } = useAppLocale();
  const { beginTransition } = useRouteTransition();

  useEffect(() => {
    void router.prefetch("/login");
    void router.prefetch("/signup");
    void router.prefetch("/dashboard");
    if (!isLoading && isAuthenticated) {
      beginTransition();
      router.replace("/dashboard");
    }
  }, [beginTransition, isAuthenticated, isLoading, router]);

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 selection:text-primary">
      {/* Navbar */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="container mx-auto flex min-w-0 items-center justify-between gap-2 px-3 py-2 sm:h-16 sm:px-6 sm:py-0">
          <div className="flex shrink-0 items-center gap-2">
            <div className="w-8 h-8 bg-primary rounded flex items-center justify-center text-primary-foreground font-bold text-xl">
              B
            </div>
            <span className="text-xl font-bold tracking-tight">
              Barakah ERP
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-muted-foreground">
            <a
              href="#features"
              className="hover:text-foreground transition-colors"
            >
              {t("landing.navFeatures")}
            </a>
            <a
              href="#compliance"
              className="hover:text-foreground transition-colors"
            >
              {t("landing.navCompliance")}
            </a>
            <a
              href="#pricing"
              className="hover:text-foreground transition-colors"
            >
              {t("landing.navPricing")}
            </a>
          </nav>
          <div className="flex min-w-0 shrink-0 items-center gap-1 sm:gap-3">
            <div className="hidden min-[360px]:flex items-center gap-1 sm:gap-2">
              <ThemeToggle compact />
              <LanguageToggle compact />
            </div>
            <Button
              variant="ghost"
              className="inline-flex h-8 px-2 text-xs min-[360px]:px-3 sm:h-9 sm:px-4 sm:text-sm"
              asChild
              data-testid="link-login"
            >
              <AppLink href="/login">{t("landing.login")}</AppLink>
            </Button>
            <Button
              className="hidden min-h-8 px-2 text-xs font-bold min-[480px]:inline-flex sm:px-4 sm:text-sm"
              asChild
              data-testid="button-get-started"
            >
              <AppLink href="/signup">{t("landing.getStarted")}</AppLink>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="px-3 pb-20 pt-32 sm:px-6 md:pb-32 md:pt-40">
        <div className="container mx-auto text-center max-w-4xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium mb-8 border border-primary/20">
              <ShieldCheck className="w-4 h-4" /> {t("landing.trustBadge")}
            </div>
            <h1 className="mb-6 text-3xl font-bold leading-tight tracking-tight min-[360px]:text-4xl md:text-7xl">
              {t("landing.heroTitle")}{" "}
              <span className="text-primary">{t("landing.heroTitleHighlight")}</span>
            </h1>
            <p className="text-xl text-muted-foreground mb-10 max-w-2xl mx-auto leading-relaxed">
              {t("landing.heroSubtitle")}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button
                size="lg"
                className="w-full sm:w-auto text-lg h-14 px-8 font-bold"
                asChild
                data-testid="button-hero-cta"
              >
                <AppLink href="/signup">
                  {t("landing.getStarted")} <ChevronRight className="ml-2 w-5 h-5" />
                </AppLink>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="w-full sm:w-auto text-lg h-14 px-8 border-border"
                asChild
                data-testid="button-book-demo"
              >
                <AppLink href="/contact?plan=demo">{t("landing.bookDemo")}</AppLink>
              </Button>
            </div>
            <div className="mt-4 flex justify-center">
              <PwaInstallButton />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Grid */}
      <section
        id="features"
        className="border-y border-border bg-muted/30 px-3 py-16 sm:px-6 md:py-24"
      >
        <div className="container mx-auto max-w-6xl">
          <motion.div
            className="text-center mb-16"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.5 }}
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              {t("landing.featuresTitle")}
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              {t("landing.featuresSubtitle")}
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              { icon: BarChart3, title: t("landing.feature1Title"), desc: t("landing.feature1Desc") },
              { icon: Store, title: t("landing.feature2Title"), desc: t("landing.feature2Desc") },
              { icon: Calculator, title: t("landing.feature3Title"), desc: t("landing.feature3Desc") },
            ].map(({ icon: Icon, title, desc }, i) => (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
              >
                <Card className="bg-card border-border/50 hover:border-primary/50 hover:-translate-y-1 transition-all h-full">
                  <CardContent className="pt-8">
                    <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center mb-6">
                      <Icon className="w-6 h-6" />
                    </div>
                    <h3 className="text-xl font-bold mb-3">{title}</h3>
                    <p className="text-muted-foreground text-sm leading-relaxed">
                      {desc}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Compliance Section */}
      <section id="compliance" className="overflow-hidden px-3 py-16 sm:px-6 md:py-24">
        <div className="container mx-auto max-w-6xl">
          <div className="flex min-w-0 flex-col items-center gap-10 lg:flex-row lg:gap-16">
            <motion.div
              className="min-w-0 flex-1 space-y-8"
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.6 }}
            >
              <h2 className="text-3xl md:text-5xl font-bold leading-tight">
                {t("landing.complianceTitle")}
              </h2>
              <p className="text-lg text-muted-foreground leading-relaxed">
                {t("landing.complianceDesc")}
              </p>
              <ul className="space-y-4">
                {[
                  t("landing.complianceItem1"),
                  t("landing.complianceItem2"),
                  t("landing.complianceItem3"),
                  t("landing.complianceItem4"),
                ].map((item, i) => (
                  <motion.li
                    key={i}
                    className="flex items-center gap-3"
                    initial={{ opacity: 0, x: -12 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: i * 0.08 }}
                  >
                    <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />
                    <span className="font-medium">{item}</span>
                  </motion.li>
                ))}
              </ul>
            </motion.div>
            <motion.div
              className="relative w-full min-w-0 flex-1"
              initial={{ opacity: 0, x: 30, scale: 0.95 }}
              whileInView={{ opacity: 1, x: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.6 }}
            >
              <div className="absolute inset-0 bg-gradient-to-tr from-primary/20 to-transparent blur-3xl rounded-full" />
              <Card className="relative min-w-0 overflow-hidden border-primary/20 bg-background/50 backdrop-blur-sm">
                <div className="min-w-0 p-4 sm:p-8">
                  <div className="mb-8 flex min-w-0 items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-primary uppercase tracking-wider mb-2">
                        {t("landing.netZakatableAssets")}
                      </p>
                      <h3 className="text-2xl font-bold sm:text-4xl">PKR 485,200</h3>
                    </div>
                    <Calculator className="h-8 w-8 shrink-0 text-primary opacity-50 sm:h-10 sm:w-10" />
                  </div>
                  <div className="space-y-4">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        {t("landing.inventoryValueLabel")}
                      </span>
                      <span className="font-mono">PKR 320,000</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        {t("landing.cashOnHandLabel")}
                      </span>
                      <span className="font-mono">PKR 185,200</span>
                    </div>
                    <div className="flex justify-between text-sm text-destructive">
                      <span>{t("landing.deductibleDebtsLabel")}</span>
                      <span className="font-mono">- PKR 20,000</span>
                    </div>
                    <div className="h-px bg-border my-2" />
                    <div className="flex justify-between font-bold text-primary">
                      <span>{t("landing.zakatDueLabel")}</span>
                      <span>PKR 12,130</span>
                    </div>
                  </div>
                </div>
              </Card>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section
        id="pricing"
        className="border-y border-border bg-muted/30 px-3 py-16 sm:px-6 md:py-24"
      >
        <div className="container mx-auto max-w-5xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.5 }}
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              {t("landing.pricingTitle")}
            </h2>
            <p className="text-muted-foreground mb-16 max-w-2xl mx-auto">
              {t("landing.pricingSubtitle")}
            </p>
          </motion.div>

          <motion.div
            className="grid min-w-0 grid-cols-1 gap-5 text-left md:grid-cols-2 xl:grid-cols-3"
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
            <Card className="relative min-w-0 border-primary shadow-[0_0_30px_-10px_rgba(255,193,7,0.3)]">
              <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">{t("landing.recommended")}</div>
              <CardContent className="p-6 sm:p-8">
                <h3 className="mb-2 text-2xl font-bold">{t("landing.singlePlanName")}</h3>
                <p className="mb-5 min-h-10 text-sm text-muted-foreground">{t("landing.monthlyPlanDescription")}</p>
                <div className="mb-6 flex flex-wrap items-baseline gap-2"><span className="text-3xl font-bold sm:text-4xl">PKR 10,000</span><span className="text-muted-foreground">{t("landing.perMonth")}</span></div>
                <ul className="mb-8 space-y-3">{["singlePlanFeature1", "singlePlanFeature2", "singlePlanFeature3", "singlePlanFeature4", "singlePlanFeature5", "singlePlanFeature6"].map((key) => <li key={key} className="flex items-start gap-3 text-sm"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{t(`landing.${key}`)}</li>)}</ul>
                <Button className="w-full font-bold" asChild data-testid="button-plan-single"><AppLink href="/signup">{t("landing.getStarted")}</AppLink></Button>
                <Button variant="outline" className="mt-3 w-full" asChild data-testid="button-plan-book-demo"><AppLink href="/contact?plan=demo">{t("landing.bookDemo")}</AppLink></Button>
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardContent className="p-6 sm:p-8">
                <h3 className="mb-2 text-2xl font-bold">{t("landing.annualPlanName")}</h3>
                <p className="mb-5 min-h-10 text-sm text-muted-foreground">{t("landing.annualPlanDescription")}</p>
                <div className="mb-2 flex flex-wrap items-baseline gap-2"><span className="text-3xl font-bold sm:text-4xl">PKR 100,000</span><span className="text-muted-foreground">{t("landing.perYear")}</span></div>
                <p className="mb-6 text-sm font-medium text-primary">{t("landing.annualSaving")}</p>
                <ul className="mb-8 space-y-3">{["singlePlanFeature1", "singlePlanFeature2", "singlePlanFeature3", "singlePlanFeature4", "singlePlanFeature5", "singlePlanFeature6"].map((key) => <li key={key} className="flex items-start gap-3 text-sm"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{t(`landing.${key}`)}</li>)}</ul>
                <Button variant="outline" className="w-full" asChild><AppLink href="/contact?plan=annual">{t("landing.askAboutAnnual")}</AppLink></Button>
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardContent className="p-6 sm:p-8">
                <h3 className="mb-2 text-2xl font-bold">{t("landing.customPlanName")}</h3>
                <p className="mb-5 min-h-10 text-sm text-muted-foreground">{t("landing.customPlanDescription")}</p>
                <div className="mb-6 flex flex-wrap items-baseline gap-2"><span className="text-3xl font-bold sm:text-4xl">PKR 20,000</span><span className="text-muted-foreground">{t("landing.perMonth")}</span></div>
                <ul className="mb-8 space-y-3">{["singlePlanFeature1", "singlePlanFeature2", "customFeature1", "customFeature2", "customFeature3"].map((key) => <li key={key} className="flex items-start gap-3 text-sm"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{t(`landing.${key}`)}</li>)}</ul>
                <Button className="w-full" asChild><AppLink href="/contact?plan=custom">{t("landing.talkAboutCustom")}</AppLink></Button>
              </CardContent>
            </Card>
          </motion.div>
          <p className="mx-auto mt-8 max-w-3xl text-center text-sm text-muted-foreground">{t("landing.noRefundPolicy")}</p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-background px-3 py-12 sm:px-6">
        <div className="container mx-auto max-w-6xl flex flex-col md:flex-row justify-between items-center gap-6 text-sm text-muted-foreground">
          <div className="flex items-center gap-2 text-foreground font-bold text-lg">
            <div className="w-6 h-6 bg-primary rounded flex items-center justify-center text-primary-foreground text-xs">
              B
            </div>
            Barakah ERP
          </div>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-3">
            <AppLink href="/privacy" className="hover:text-foreground">
              {t("landing.footerPrivacy")}
            </AppLink>
            <AppLink href="/terms" className="hover:text-foreground">
              {t("landing.footerTerms")}
            </AppLink>
            <AppLink href="/contact" className="hover:text-foreground">
              {t("landing.footerContact")}
            </AppLink>
          </div>
          <a className="text-center hover:text-foreground" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          <p>{"\u00A9"} {new Date().getFullYear()} Barakah ERP. {t("landing.footerRights")}</p>
        </div>
      </footer>
    </div>
  );
}
