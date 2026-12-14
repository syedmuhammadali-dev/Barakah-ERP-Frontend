import type { Metadata } from "next";
import { PriceHistory } from "@/views/prices";

export const metadata: Metadata = {
  title: "Price History",
  description: "Review historical product price changes.",
  robots: { index: false, follow: false },
};

export default function PriceHistoryPage() {
  return <PriceHistory />;
}
