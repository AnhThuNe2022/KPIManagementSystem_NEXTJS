import { request } from "@/lib/api/request";
import type { ApiResponse } from "@/lib/api/types";
import type { EvaluationUiBlockDto, FormDefinitionDto, GeneralReviewRequest, KPIEvaluationDto } from "../types/kpiEvaluation";

export const kpiEvaluationFormApi = {
  getMy(templatePeriodId: number, signal?: AbortSignal) {
    return request<ApiResponse<KPIEvaluationDto>>("/KPIEvaluation/my", {
      method: "POST",
      body: JSON.stringify({ KpiTemplatePeriod: templatePeriodId }),
      signal,
    });
  },

  getDefinition(evaluationId: number, signal?: AbortSignal, stepId?: number, isMyEval = true) {
    const query = new URLSearchParams({ evalId: String(evaluationId), isMyEval: String(isMyEval) });
    if (stepId != null) query.set("stepId", String(stepId));
    return request<FormDefinitionDto[]>(`/forms/definition?${query}`, { signal });
  },

  getById(evaluationId: number, stepId: number, signal?: AbortSignal) {
    return request<ApiResponse<KPIEvaluationDto>>(`/KPIEvaluation/${encodeURIComponent(String(evaluationId))}/${encodeURIComponent(String(stepId))}`, { signal });
  },

  getByIdForView(evaluationId: number, signal?: AbortSignal) {
    return request<ApiResponse<KPIEvaluationDto>>(`/KPIEvaluation/${encodeURIComponent(String(evaluationId))}`, { signal });
  },

  buildRows(evaluation: KPIEvaluationDto, signal?: AbortSignal) {
    return request<ApiResponse<EvaluationUiBlockDto[]>>("/KPIEvaluation/build-row-eval", {
      method: "POST",
      body: JSON.stringify(evaluation),
      signal,
    });
  },

  update(evaluation: KPIEvaluationDto, signal?: AbortSignal) {
    const payload = {
      ...evaluation,
      items: evaluation.items.map((item) => ({
        ...item,
        score: item.score ?? 0,
        managerScore: item.managerScore ?? null,
      })),
    };
    return request<boolean | string | ApiResponse<boolean | string> | null>(`/evaluation/${encodeURIComponent(String(evaluation.id))}`, {
      method: "PUT",
      body: JSON.stringify(payload),
      signal,
    }).then((response) => {
      const value = response && typeof response === "object" ? response.data : response;
      if (value === false || (typeof value === "string" && value.trim().toLowerCase() === "false")) {
        throw new Error("EVALUATION_UPDATE_REJECTED");
      }
    });
  },

  reviewAction(evaluationId: number, body: GeneralReviewRequest, signal?: AbortSignal) {
    return request<ApiResponse<string>>(`/KPIEvaluation/${encodeURIComponent(String(evaluationId))}/review-action`, {
      method: "POST",
      body: JSON.stringify(body),
      signal,
    });
  },

  delete(evaluationId: number, signal?: AbortSignal) {
    return request<boolean>(`/KPIEvaluation/${encodeURIComponent(String(evaluationId))}`, { method: "DELETE", signal });
  },
};
