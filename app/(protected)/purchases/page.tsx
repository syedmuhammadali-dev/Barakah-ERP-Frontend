import type { Metadata } from "next";
import { Bills } from "@/views/bills";

export const metadata: Metadata = {
  title: "Purchase records",
  description: "Record supplier purchases, quantities, costs, and inventory restocks.",
  robots: { index: false, follow: false },
};

export default function PurchasesPage() {
  return <Bills />;
}
