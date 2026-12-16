import type { Metadata } from "next";
import { Suspense } from "react";
import { Login } from "@/views/login";

export const metadata: Metadata = {
  title: "Login",
  description: "Sign in to Barakah ERP and continue to your dashboard.",
  alternates: { canonical: "/login" },
  robots: {
    index: false,
    follow: false,
  },
};

export default function LoginPage() {
  return (
    <Suspense>
      <Login />
    </Suspense>
  );
}
