import type { Metadata } from "next";
import { Companies } from "@/views/companies";

export const metadata: Metadata = {
  title: "Product Companies",
  description: "Manage product manufacturers and company contacts.",
  robots: { index: false, follow: false },
};

export default function CompaniesPage() {
  return <Companies />;
}
