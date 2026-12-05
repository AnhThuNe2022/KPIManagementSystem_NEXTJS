import type { Metadata } from "next";
import { KpiReadOnlyDetailView } from "@/features/evaluation/components/detail/KpiReadOnlyDetailView";

export const metadata: Metadata = {
  title: "Chi tiết đánh giá KPI | Đèo Cả KPI",
};

export default async function EvaluationDetailRoutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <KpiReadOnlyDetailView id={id} />;
}
