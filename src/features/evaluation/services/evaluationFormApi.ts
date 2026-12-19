import { request } from "@/lib/http/request";
import { unwrapApiData, type ApiResponse } from "@/server/api/types";
import type {
  EvaluationTimelineSummaryDto,
  EvaluationTypePeriodDto,
  EvaluationUiBlockDto,
  FormDefinitionDto,
  GeneralReviewRequest,
  InitEvaluationStepItem,
  KPIEvaluationDto,
} from "../types";

function normalizeEvaluation(raw: KPIEvaluationDto | null | undefined): KPIEvaluationDto {
  if (!raw || typeof raw !== "object") {
    throw new Error("Không tìm thấy dữ liệu bản đánh giá KPI.");
  }
  return {
    ...raw,
    items: Array.isArray(raw.items) ? raw.items : [],
    extraData:
      raw.extraData && typeof raw.extraData === "object" && !Array.isArray(raw.extraData)
        ? raw.extraData
        : {},
  };
}

const inFlightGetMy = new Map<number, Promise<KPIEvaluationDto>>();

export function clearEvaluationFormCache(): void {
  inFlightGetMy.clear();
}

export const evaluationFormApi = {
  getMy(
    templatePeriodId: number,
    signal?: AbortSignal,
    listSteps?: InitEvaluationStepItem[],
  ): Promise<KPIEvaluationDto> {
    if (listSteps && listSteps.length > 0) {
      return request<ApiResponse<KPIEvaluationDto> | KPIEvaluationDto>("/kpievaluation/my", {
        method: "POST",
        body: JSON.stringify({
          KpiTemplatePeriod: templatePeriodId,
          StepItem: listSteps.map((step) => ({
            TemplateLevelId: step.templateLevelId,
            UserId: step.userId,
            UserOrganizationId: step.userOrganizationId,
          })),
        }),
        signal,
      }).then((raw) => normalizeEvaluation(unwrapApiData(raw)));
    }

    let pending = inFlightGetMy.get(templatePeriodId);
    if (!pending) {
      pending = request<ApiResponse<KPIEvaluationDto> | KPIEvaluationDto>("/kpievaluation/my", {
        method: "POST",
        body: JSON.stringify({ KpiTemplatePeriod: templatePeriodId }),
      })
        .then((raw) => normalizeEvaluation(unwrapApiData(raw)))
        .finally(() => {
          inFlightGetMy.delete(templatePeriodId);
        });
      inFlightGetMy.set(templatePeriodId, pending);
    }

    if (!signal) return pending;
    if (signal.aborted) {
      return Promise.reject(new DOMException("Aborted", "AbortError"));
    }

    return new Promise<KPIEvaluationDto>((resolve, reject) => {
      const onAbort = () => reject(new DOMException("Aborted", "AbortError"));
      signal.addEventListener("abort", onAbort, { once: true });
      pending.then(
        (value) => {
          signal.removeEventListener("abort", onAbort);
          resolve(value);
        },
        (reason) => {
          signal.removeEventListener("abort", onAbort);
          reject(reason);
        },
      );
    });
  },

  async getDefinition(
    evaluationId: number,
    signal?: AbortSignal,
    stepId?: number,
    isMyEval = true,
  ): Promise<FormDefinitionDto[]> {
    const query = new URLSearchParams({
      evalId: String(evaluationId),
      isMyEval: isMyEval ? "true" : "false",
    });
    if (stepId != null && Number.isSafeInteger(stepId) && stepId >= 1) {
      query.set("stepId", String(stepId));
    }
    const raw = await request<FormDefinitionDto[] | ApiResponse<FormDefinitionDto[]>>(
      `/forms/definition?${query.toString()}`,
      { signal },
    );
    const data = unwrapApiData(raw);
    return Array.isArray(data) ? data : [];
  },

  async getById(
    evaluationId: number,
    stepId: number,
    signal?: AbortSignal,
  ): Promise<KPIEvaluationDto> {
    const raw = await request<ApiResponse<KPIEvaluationDto> | KPIEvaluationDto>(
      `/kpievaluation/${encodeURIComponent(String(evaluationId))}/${encodeURIComponent(String(stepId))}`,
      { signal },
    );
    return normalizeEvaluation(unwrapApiData(raw));
  },

  async buildRows(
    evaluation: KPIEvaluationDto,
    signal?: AbortSignal,
  ): Promise<EvaluationUiBlockDto[]> {
    const raw = await request<ApiResponse<EvaluationUiBlockDto[]> | EvaluationUiBlockDto[]>(
      "/kpievaluation/build-row-eval",
      {
        method: "POST",
        body: JSON.stringify(evaluation),
        signal,
      },
    );
    const data = unwrapApiData(raw);
    return Array.isArray(data) ? data : [];
  },

  async reviewAction(
    evaluationId: number,
    body: GeneralReviewRequest,
    signal?: AbortSignal,
  ): Promise<ApiResponse<string>> {
    const raw = await request<ApiResponse<string> | string>(
      `/evaluation/review-action/${encodeURIComponent(String(evaluationId))}`,
      {
        method: "POST",
        body: JSON.stringify(body),
        signal,
      },
    );
    if (raw && typeof raw === "object" && "success" in raw) {
      const apiRes = raw as ApiResponse<string>;
      if (apiRes.success === false) {
        throw new Error(apiRes.message || "Thao tác trên bản đánh giá KPI thất bại.");
      }
      return apiRes;
    }
    return {
      success: true,
      data: typeof raw === "string" ? raw : "",
      message: null,
    };
  },

  async delete(evaluationId: number, signal?: AbortSignal): Promise<boolean> {
    const raw = await request<boolean | ApiResponse<boolean>>(
      `/evaluation/${encodeURIComponent(String(evaluationId))}`,
      { method: "DELETE", signal },
    );
    const data = unwrapApiData(raw);
    return data !== false;
  },

  async getTimeline(
    evaluationId: number,
    signal?: AbortSignal,
  ): Promise<EvaluationTimelineSummaryDto> {
    const raw = await request<
      ApiResponse<EvaluationTimelineSummaryDto> | EvaluationTimelineSummaryDto
    >(`/kpievaluation/get-list-step?id=${encodeURIComponent(String(evaluationId))}`, { signal });
    const data = unwrapApiData(raw);
    return {
      totalSteps: Number(data?.totalSteps ?? 0),
      completedSteps: Number(data?.completedSteps ?? 0),
      evaluationTimelineDTOs: Array.isArray(data?.evaluationTimelineDTOs)
        ? data.evaluationTimelineDTOs
        : [],
    };
  },

  async getTemplatePeriods(signal?: AbortSignal): Promise<EvaluationTypePeriodDto[] | unknown> {
    const raw = await request<
      EvaluationTypePeriodDto[] | ApiResponse<EvaluationTypePeriodDto[]> | unknown
    >("/templateperiods/all", { signal });
    return unwrapApiData(raw as ApiResponse<unknown> | unknown);
  },
};
