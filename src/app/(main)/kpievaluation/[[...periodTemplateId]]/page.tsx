import { notFound } from "next/navigation";
import { KpiEvaluationPage } from "@/features/evaluation/components/KpiEvaluationPage";

export const metadata = { title: "Đánh giá KPI | Đèo Cả" };

export default async function KpiEvaluationRoute({
  params,
}: {
  params: Promise<{ periodTemplateId?: string[] }>;
}) {
  const { periodTemplateId = [] } = await params;
  if (periodTemplateId.length > 1) notFound();

  return <KpiEvaluationPage periodTemplateId={periodTemplateId[0]} />;
}
