import type { Metadata } from "next";
import { Expenses } from "@/views/expenses";

export const metadata: Metadata = {
  title: "Expenses",
  description: "Record shop expenses and payment balances.",
  robots: { index: false, follow: false },
};

export default function ExpensesPage() {
  return <Expenses />;
}
