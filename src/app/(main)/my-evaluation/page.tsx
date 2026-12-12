import { Suspense } from "react";
import { MyEvaluationListView } from "@/features/evaluation/components/MyEvaluationListView";

export default function MyEvaluationPage() {
  return (
    <Suspense fallback={null}>
      <MyEvaluationListView />
    </Suspense>
  );
}
