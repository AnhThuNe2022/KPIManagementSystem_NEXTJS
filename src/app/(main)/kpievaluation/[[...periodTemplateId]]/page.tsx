import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KpiPeriodSelectorView } from "@/features/evaluation/components/detail/KpiPeriodSelectorView";
import { KpiSelfEvaluationView } from "@/features/evaluation/components/detail/KpiSelfEvaluationView";

export const metadata: Metadata = {
  title: "Đánh giá KPI | Đèo Cả KPI",
};

export default async function KpiEvaluationRoutePage({
  params,
}: {
  params: Promise<{ periodTemplateId?: string[] }>;
}) {
  const { periodTemplateId } = await params;
  if ((periodTemplateId?.length ?? 0) > 1) {
    notFound();
  }
  const targetId = periodTemplateId?.[0];
  return targetId ? <KpiSelfEvaluationView periodTemplateId={targetId} /> : <KpiPeriodSelectorView />;
}
