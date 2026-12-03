import { ManagerEvaluationReview } from "@/features/evaluation/components/ManagerEvaluationReview";

export default async function ManagerReviewPage({ params }: { params: Promise<{ id: string; stepId: string }> }) {
  const { id, stepId } = await params;
  return <ManagerEvaluationReview id={id} stepId={stepId} />;
}
