import type { Metadata } from "next";
import { TaxPage } from "@/views/tax";

export const metadata: Metadata = { title: "Tax", robots: { index: false, follow: false } };
export default function TaxRoute() { return <TaxPage />; }
