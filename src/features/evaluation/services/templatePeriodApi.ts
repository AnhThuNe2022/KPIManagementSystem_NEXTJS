import { request } from "@/lib/api/request";
import type { EvaluationTypePeriodDto } from "../types/templatePeriod";

export const templatePeriodApi = {
  getAll(signal?: AbortSignal) {
    return request<EvaluationTypePeriodDto[]>("/TemplatePeriods/all", {
      method: "GET",
      signal,
    });
  },
};
