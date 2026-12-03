import { request } from "@/lib/api/request";
import type { ApiResponse } from "@/lib/api/types";
import type { EvaluationTimelineSummaryDto } from "../types/evaluationTimeline";

export const evaluationTimelineApi = {
  getByEvaluationId(evaluationId: number, signal?: AbortSignal) {
    const query = new URLSearchParams({ id: String(evaluationId) });
    return request<ApiResponse<EvaluationTimelineSummaryDto>>(`/KPIEvaluation/get-list-step?${query}`, { signal });
  },
};
