import { KpiEvaluationReadOnlyDetail } from "@/features/evaluation/components/KpiEvaluationReadOnlyDetail";

export default async function EvaluationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <KpiEvaluationReadOnlyDetail id={id} />;
}
