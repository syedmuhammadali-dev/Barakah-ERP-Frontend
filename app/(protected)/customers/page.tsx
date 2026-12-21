import type { Metadata } from "next";
import { Customers } from "@/views/customers";

export const metadata: Metadata = {
  title: "Customers",
  description: "Keep customer contacts and purchase totals in one place.",
  robots: { index: false, follow: false },
};

export default function CustomersPage() {
  return <Customers />;
}
