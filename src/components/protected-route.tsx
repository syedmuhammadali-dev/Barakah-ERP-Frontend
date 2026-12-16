"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@barakah/auth-web";
import { useGetBusinessProfile } from "@barakah/api-client-react";
import { AppLayout } from "@/components/layout";
import { SubscriptionGuard } from "@/components/subscription-guard";
import { AppShellSkeleton } from "@/components/app-shell-skeleton";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading: isAuthLoading, isAuthenticated } = useAuth();
  const {
    data: businessProfile,
    isLoading: isProfileLoading,
    error: businessProfileError,
  } = useGetBusinessProfile({
    query: {
      queryKey: ["businessProfile"],
      enabled: isAuthenticated,
      retry: false,
    },
  });
  const profileStatus = businessProfileError && typeof businessProfileError === "object" && "status" in businessProfileError
    ? Number((businessProfileError as { status?: unknown }).status)
    : null;
  const profileUnavailable = Boolean(businessProfileError && profileStatus !== 404);

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      router.replace("/");
      return;
    }

    if (isAuthenticated && !isProfileLoading) {
      const isProfileMissing = profileStatus === 404 || (!businessProfileError && businessProfile == null);

      if (isProfileMissing && pathname !== "/onboarding") {
        router.replace("/onboarding");
      } else if (
        businessProfile?.onboardingCompleted &&
        pathname === "/onboarding"
      ) {
        router.replace("/dashboard");
      }
    }
  }, [
    isAuthLoading,
    isAuthenticated,
    isProfileLoading,
    businessProfile,
    businessProfileError,
    profileStatus,
    pathname,
    router,
  ]);

  if (isAuthLoading) {
    return <AppShellSkeleton />;
  }

  if (!isAuthenticated) {
    return null;
  }

  // Do not block route entry on the profile request. The shell and page can
  // render their own loading/error states while profile data loads in parallel.
  if (isProfileLoading) {
    return (
      <AppLayout>
        <SubscriptionGuard>{children}</SubscriptionGuard>
      </AppLayout>
    );
  }

  const isProfileMissing = profileStatus === 404 || (!businessProfileError && businessProfile == null);

  if (profileUnavailable) {
    return (
      <AppLayout>
        <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200" role="status">
          The server is temporarily unavailable. You can still view this page; actions that need the server may not work.
        </div>
        <SubscriptionGuard>{children}</SubscriptionGuard>
      </AppLayout>
    );
  }

  if (isProfileMissing) {
    if (pathname === "/onboarding") {
      return <>{children}</>;
    }
    return <AppShellSkeleton />;
  }

  return (
    <AppLayout>
      <SubscriptionGuard>{children}</SubscriptionGuard>
    </AppLayout>
  );
}
