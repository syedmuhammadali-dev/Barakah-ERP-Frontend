import type { Metadata } from "next";
import { Mechanics } from "@/views/mechanics";

export const metadata: Metadata = { title: "Mechanics", robots: { index: false, follow: false } };
export default function MechanicsPage() { return <Mechanics />; }
