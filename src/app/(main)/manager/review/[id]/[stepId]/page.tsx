import type { Metadata } from "next";
import { KpiReviewDetailView } from "@/features/evaluation/components/detail/KpiReviewDetailView";

export const metadata: Metadata = {
  title: "Quản lý đánh giá KPI | Đèo Cả KPI",
};

export default async function ManagerReviewRoutePage({
  params,
}: {
  params: Promise<{ id: string; stepId: string }>;
}) {
  const { id, stepId } = await params;
  return <KpiReviewDetailView id={id} stepId={stepId} reviewer="manager" />;
}
