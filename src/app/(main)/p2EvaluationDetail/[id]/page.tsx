import type { Metadata } from "next";
import { P2EvaluationDetailView } from "@/features/b2-salary-evaluation/components/P2EvaluationDetailView";

export const metadata: Metadata = {
  title: "Chi tiết đánh giá P2 | Đèo Cả KPI",
};

export default async function P2EvaluationDetailRoutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <P2EvaluationDetailView id={id} />;
}

