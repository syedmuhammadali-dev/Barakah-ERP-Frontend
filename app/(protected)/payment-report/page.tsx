import type { Metadata } from "next";
import { PaymentReport } from "@/views/payment-report";

export const metadata: Metadata = {
  title: "Payment Report",
  robots: { index: false, follow: false },
};

export default function PaymentReportPage() {
  return <PaymentReport />;
}
