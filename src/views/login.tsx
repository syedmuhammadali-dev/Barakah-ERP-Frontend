"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { setAuthUser, useAuth } from "@barakah/auth-web";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShieldCheck, ArrowRight, Eye, EyeOff, Upload } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppLink, useRouteTransition } from "@/components/route-transition";
import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAppLocale } from "@/lib/i18n";
import { readWorkbookFile } from "@/lib/export-data";
import { GoogleIcon } from "@/components/google-icon";

const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  google_unavailable: "Google sign-in is temporarily unavailable. Please try again or use email/password.",
  google_failed: "Google sign-in didn't complete. Please try again.",
};

export function Login() {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { beginTransition } = useRouteTransition();
  const { t } = useAppLocale();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void router.prefetch("/dashboard");
    void router.prefetch("/signup");
    if (!isLoading && isAuthenticated) {
      beginTransition();
      router.replace("/dashboard");
    }
  }, [beginTransition, isAuthenticated, isLoading, router]);

  useEffect(() => {
    const code = searchParams.get("error");
    if (code) {
      setError(GOOGLE_ERROR_MESSAGES[code] ?? "Sign-in failed. Please try again.");
    }
  }, [searchParams]);

  const demoAttempted = useRef(false);
  useEffect(() => {
    if (searchParams.get("demo") !== "1" || demoAttempted.current) return;
    demoAttempted.current = true;
    setEmail("local@barakah.dev");
    setPassword("03182927392");
    void (async () => {
      setError(null);
      setIsSubmitting(true);
      try {
        const response = await fetch("/api/auth/login", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: "local@barakah.dev",
            password: "03182927392",
          }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(data?.error ?? "Login failed");
        }
        beginTransition();
        router.replace("/dashboard");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Login failed");
      } finally {
        setIsSubmitting(false);
      }
    })();
  }, [beginTransition, router, searchParams]);

  // Only ever pre-fills the email field from an exported backup file — the
  // file never contains a password, so this can't and doesn't skip login.
  // A real password is still required to actually sign in.
  const onUploadBackupFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError(null);
    setNotice(null);
    setIsReadingFile(true);
    try {
      const parsed = await readWorkbookFile(file);
      const foundEmail = parsed.User?.[0]?.email;
      if (typeof foundEmail !== "string" || !foundEmail) {
        throw new Error(t("auth.backupFileNoEmail"));
      }
      setEmail(foundEmail);
      setPassword("");
      setNotice(t("auth.backupFileFound").replace("{email}", foundEmail));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.backupFileReadError"));
    } finally {
      setIsReadingFile(false);
    }
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
        }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error ?? t("auth.loginFailed"));
      }

      setAuthUser(data?.user ?? null);
      beginTransition();
      router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.loginFailed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center px-3 py-6 sm:px-6 sm:py-12">
      <div className="grid w-full min-w-0 max-w-5xl items-center gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="hidden lg:block space-y-6 pr-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium border border-primary/20">
            <ShieldCheck className="h-4 w-4" />
            {t("auth.secureLocalAccess")}
          </div>
          <h1 className="text-5xl font-bold tracking-tight leading-tight">
            {t("auth.signInToBarakah")}
          </h1>
          <p className="text-lg text-muted-foreground max-w-xl leading-relaxed">
            {t("auth.demoAccountHint")}
          </p>
          <div className="rounded-2xl border border-border bg-muted/30 p-6 space-y-3">
            <p className="text-sm font-medium text-muted-foreground">
              {t("auth.demoCredentials")}
            </p>
            <p className="font-mono text-sm">{t("auth.demoEmailLabel")}: local@barakah.dev</p>
            <p className="font-mono text-sm">{t("auth.demoPasswordLabel")}: 03182927392</p>
            <p className="text-xs text-amber-500 dark:text-amber-400 leading-relaxed">
              {t("auth.demoAccountWarning")}
            </p>
          </div>
        </div>

        <Card className="w-full min-w-0 border-border shadow-2xl shadow-black/20">
          <CardHeader className="min-w-0 space-y-2">
            <div className="flex min-w-0 flex-col items-start justify-between gap-3 sm:flex-row sm:items-start">
              <div className="min-w-0">
                <CardTitle className="text-2xl">{t("auth.signInHeading")}</CardTitle>
                <CardDescription>{t("auth.signInSubheading")}</CardDescription>
              </div>
              <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                <ThemeToggle />
                <LanguageToggle />
              </div>
            </div>
          </CardHeader>
          <CardContent className="min-w-0">
            <div className="mb-4">
              <AppLink
                href="/"
                className="inline-flex min-w-0 items-center text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                <ArrowRight className="mr-2 h-4 w-4 rotate-180" />
                {t("auth.backHome")}
              </AppLink>
            </div>
            {/* <div className="mb-4">
              <Button type="button" variant="outline" className="w-full min-w-0 whitespace-normal text-center" asChild>
                <a href="/api/auth/google">
                  <GoogleIcon className="mr-2 h-4 w-4" />
                  {t("auth.signInWithGoogle")}
                </a>
              </Button>
            </div> */}



            <div className="mb-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={onUploadBackupFile}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full min-w-0 whitespace-normal text-center"
                disabled={isReadingFile}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="mr-2 h-4 w-4" />
                {isReadingFile ? t("common.loading") : t("auth.uploadBackupFile")}
              </Button>
              {notice ? (
                <p className="mt-2 text-sm text-primary">{notice}</p>
              ) : null}
            </div>

            <div className="relative mb-4 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              {t("auth.orContinueWith")}
              <span className="h-px flex-1 bg-border" />
            </div>

            <form className="min-w-0 space-y-5" onSubmit={onSubmit}>
              <div className="space-y-2">
                <Label htmlFor="email">{t("auth.email")}</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="local@barakah.dev"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">{t("auth.password")}</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter password"
                    className="pr-12"
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={
                      showPassword ? t("auth.hidePassword") : t("auth.showPassword")
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {error ? (
                <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  {error}
                </div>
              ) : null}

              <Button
                type="submit"
                className="w-full h-11 font-semibold"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  t("common.loading")
                ) : (
                  <>
                    {t("auth.signIn")}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>

              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>{t("auth.needAccount")}</span>
                <AppLink href="/signup" className="text-primary hover:underline">
                  {t("auth.signup")}
                </AppLink>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default Login;
