import type { Metadata } from "next";
import { Contact } from "@/views/contact";

export const metadata: Metadata = {
  title: "Contact Barakah ERP",
  description: "Ask about Barakah ERP plans, annual pricing, custom software changes, or request a product demo.",
  alternates: { canonical: "/contact" },
  openGraph: {
    title: "Contact Barakah ERP",
    description: "Discuss ERP plans, annual pricing, software customization, or book a demo.",
    url: "/contact",
    type: "website",
  },
};

export default function ContactPage() {
  return <Contact />;
}
