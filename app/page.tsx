import type { Metadata } from "next";
import { Landing } from "@/views/landing";
import { absoluteUrl, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: SITE_NAME,
  description:
    "Cloud ERP for retailers, workshops and small businesses worldwide. Manage stock, sales, purchases, expenses and Zakat in one mobile-ready app.",
  alternates: {
    canonical: "/",
  },
};

export default function HomePage() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: absoluteUrl("/"),
    description:
      "Pakistan-first ERP for inventory, sales, zakat, and retail operations.",
    provider: {
      "@type": "Organization",
      name: SITE_NAME,
      email: "syeadmuhammedalimazhar@gmail.com",
      url: absoluteUrl("/contact"),
      availableLanguage: ["English", "Urdu"],
    },
    offers: [
      { "@type": "Offer", name: "All-in-One monthly", price: "10000", priceCurrency: "PKR", url: absoluteUrl("/#pricing") },
      { "@type": "Offer", name: "All-in-One annual", price: "100000", priceCurrency: "PKR", url: absoluteUrl("/contact?plan=annual") },
      { "@type": "Offer", name: "Customization monthly", price: "20000", priceCurrency: "PKR", url: absoluteUrl("/contact?plan=custom") },
    ],
    areaServed: { "@type": "Place", name: "Worldwide" },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <Landing />
    </>
  );
}
