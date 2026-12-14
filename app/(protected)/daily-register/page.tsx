import type { Metadata } from "next";
import { DailyRegister } from "@/views/daily-register";

export const metadata: Metadata = {
  title: "Daily Register",
  description: "Track daily opening cash, movements, and closing balance.",
  robots: { index: false, follow: false },
};

export default function DailyRegisterPage() {
  return <DailyRegister />;
}
