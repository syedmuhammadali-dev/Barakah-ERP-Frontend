 "use client";

import { useEffect, useCallback, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import type { AuthUser } from "@barakah/api-client-react";

export type { AuthUser };

type AuthSnapshot = { user: AuthUser | null; isLoading: boolean };
const initialAuthSnapshot: AuthSnapshot = { user: null, isLoading: true };
let authSnapshot = initialAuthSnapshot;
let authRequestVersion = 0;
let pendingAuthRequest: Promise<void> | null = null;
const authListeners = new Set<() => void>();

function subscribeToAuth(listener: () => void) {
  authListeners.add(listener);
  return () => authListeners.delete(listener);
}

function getAuthSnapshot() {
  return authSnapshot;
}

function publishAuthSnapshot(snapshot: AuthSnapshot) {
  authSnapshot = snapshot;
  authListeners.forEach((listener) => listener());
}

/** Publish a successful login/signup immediately to every mounted auth consumer. */
export function setAuthUser(user: AuthUser | null) {
  authRequestVersion += 1;
  publishAuthSnapshot({ user, isLoading: false });
}

/** Fetch the current session once; late responses cannot overwrite a newer login/logout. */
export function refreshAuthUser() {
  if (pendingAuthRequest) return pendingAuthRequest;
  const requestVersion = authRequestVersion;
  const request = (async () => {
    try {
      const response = await fetch("/api/auth/me", { credentials: "include" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as { user: AuthUser | null };
      if (requestVersion === authRequestVersion) {
        publishAuthSnapshot({ user: data.user ?? null, isLoading: false });
      }
    } catch {
      if (requestVersion === authRequestVersion) {
        publishAuthSnapshot({ user: null, isLoading: false });
      }
    }
  })();
  pendingAuthRequest = request;
  void request.finally(() => {
    if (pendingAuthRequest === request) pendingAuthRequest = null;
  });
  return request;
}

interface AuthState {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: () => void;
  logout: () => Promise<void>;
}

export function useAuth(): AuthState {
  const { user, isLoading } = useSyncExternalStore(
    subscribeToAuth,
    getAuthSnapshot,
    () => initialAuthSnapshot,
  );
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    void refreshAuthUser();

    function onPageShow(e: PageTransitionEvent) {
      if (e.persisted) {
        void refreshAuthUser();
      }
    }

    window.addEventListener("pageshow", onPageShow);

    return () => {
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  const login = useCallback(() => {
    void router.push("/login");
  }, [router]);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
      setAuthUser(null);
      queryClient.clear();
    } finally {
      await router.replace("/login?loggedOut=1");
    }
  }, [queryClient, router]);

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    login,
    logout,
  };
}
