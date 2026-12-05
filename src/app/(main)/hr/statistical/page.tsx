import type { Metadata } from "next";
import { HrStatisticalView } from "@/features/statistics/components/HrStatisticalView";

export const metadata: Metadata = {
  title: "Thống kê & Xếp hạng KPI | Đèo Cả KPI",
};

export default function HrStatisticalPage() {
  return <HrStatisticalView />;
}
