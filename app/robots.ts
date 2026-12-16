import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/login",
        "/signup",
        "/onboarding",
        "/companies",
        "/expenses",
        "/daily-register",
        "/prices",
        "/dashboard",
        "/inventory",
        "/sales",
        "/mechanic-bills",
        "/bills",
        "/purchases",
        "/reports",
        "/zakat",
        "/salesmen",
        "/suppliers",
        "/settings",
        "/data-viewer",
        "/notes",
        "/subscription",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
