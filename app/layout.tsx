import type { Metadata, Viewport } from "next";
import { Providers } from "./providers";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "../src/index.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Cloud ERP for retailers, repair workshops and small businesses worldwide. Manage inventory, sales, purchases, expenses and Zakat with a simple web app and mobile installation support.",
  keywords: [
    "ERP Pakistan",
    "retail ERP software",
    "inventory management Pakistan",
    "zakat calculator app",
    "shop management software",
    "sales and billing software",
    "mechanic shop software",
    "Barakah ERP",
    "small business ERP software",
    "cloud inventory and sales management",
    "mobile shop management software",
    "workshop job card software",
  ],
  authors: [{ name: SITE_NAME }],
  icons: {
    icon: "/favicon.svg",
    apple: "/icons/apple-touch-icon.png",
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Barakah ERP",
  },
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: SITE_NAME,
    description:
      "Cloud ERP for retailers and repair workshops worldwide. Manage inventory, sales, purchases and expenses from desktop or mobile.",
    url: SITE_URL,
    siteName: SITE_NAME,
    type: "website",
    locale: "en_PK",
    images: [{ url: "/opengraph.jpg", width: 1200, height: 630, alt: "Barakah ERP for Pakistani retailers" }],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description:
      "Cloud ERP for retailers and repair workshops worldwide. Manage inventory, sales, purchases and expenses from desktop or mobile.",
    images: ["/opengraph.jpg"],
  },
  verification: {
    google: "GpHhXEyVLO5e1ymBoRKB6LHuXG-4_A2T661EpwiYaJ4",
  },
  category: "business",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f59e0b",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
