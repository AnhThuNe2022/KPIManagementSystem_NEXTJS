import type { Metadata } from "next";
import { Dashboard2View } from "@/features/dashboard/components/Dashboard2View";

export const metadata: Metadata = {
  title: "Tổng quan & Bảng xếp hạng KPI | Đèo Cả KPI",
};

export default function DashboardPage() {
  return <Dashboard2View />;
}
