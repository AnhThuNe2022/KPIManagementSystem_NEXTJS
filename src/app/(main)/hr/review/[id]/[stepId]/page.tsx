import type { Metadata } from "next";
import { KpiReviewDetailView } from "@/features/evaluation/components/detail/KpiReviewDetailView";

export const metadata: Metadata = {
  title: "HR đánh giá KPI | Đèo Cả KPI",
};

export default async function HrReviewRoutePage({
  params,
}: {
  params: Promise<{ id: string; stepId: string }>;
}) {
  const { id, stepId } = await params;
  return <KpiReviewDetailView id={id} stepId={stepId} reviewer="hr" />;
}
