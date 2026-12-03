import { KpiEvaluationReviewDetail } from "@/features/evaluation/components/KpiEvaluationReviewDetail";

export default async function HrReviewPage({ params }: { params: Promise<{ id: string; stepId: string }> }) {
  const { id, stepId } = await params;
  return <KpiEvaluationReviewDetail id={id} stepId={stepId} reviewer="hr" />;
}
